"""Color science helpers: conversions, contrast, CIEDE2000, color-vision-deficiency (CVD) simulation.

Pure Python for scalar color math (zero numpy/matplotlib required for Typst/SVG/PDF linting);
numpy is imported lazily only for multi-dimensional array/image inputs in simulate_cvd / rgb_to_lab.
"""
from __future__ import annotations

import math

# Machado, Oliveira & Fernandes (2009), severity 1.0, applied in linear sRGB.
CVD_MATRICES = {
    "protan": ((0.152286, 1.052583, -0.204868),
               (0.114503, 0.786281, 0.099216),
               (-0.003882, -0.048116, 1.051998)),
    "deutan": ((0.367322, 0.860646, -0.227968),
               (0.280085, 0.672501, 0.047413),
               (-0.011820, 0.042940, 0.968881)),
    "tritan": ((1.255528, -0.076749, -0.178779),
               (-0.078411, 0.930809, 0.147602),
               (0.004733, 0.691367, 0.303900)),
}

_SRGB_TO_XYZ = (
    (0.4124564, 0.3575761, 0.1804375),
    (0.2126729, 0.7151522, 0.0721750),
    (0.0193339, 0.1191920, 0.9503041),
)
_D65_WHITE = (0.95047, 1.0, 1.08883)


def _is_scalar_seq(x, length: int | None = None) -> bool:
    if not isinstance(x, (tuple, list)):
        return False
    if length is not None and len(x) != length:
        return False
    return all(isinstance(v, (int, float)) for v in x)


def hex_to_rgb(c) -> tuple[float, float, float]:
    """'#RRGGBB' | '#RGB' | (r,g,b) in 0..1 | (r,g,b) in 0..255 -> float 3-tuple in 0..1."""
    if isinstance(c, str):
        s = c.strip().lstrip("#")
        if len(s) == 3:
            s = "".join(ch * 2 for ch in s)
        if len(s) == 8:  # drop alpha
            s = s[:6]
        return tuple(int(s[i:i + 2], 16) / 255.0 for i in (0, 2, 4))
    vals = [float(v) for v in list(c)[:3]]
    if max(vals) > 1.0:
        return (vals[0] / 255.0, vals[1] / 255.0, vals[2] / 255.0)
    return (vals[0], vals[1], vals[2])


def rgb_to_hex(rgb) -> str:
    vals = [min(1.0, max(0.0, float(v))) for v in list(rgb)[:3]]
    return "#{:02X}{:02X}{:02X}".format(*(int(round(v * 255)) for v in vals))


def _srgb_to_linear_scalar(v: float) -> float:
    return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4


def _linear_to_srgb_scalar(v: float) -> float:
    v = min(1.0, max(0.0, v))
    return 12.92 * v if v <= 0.0031308 else 1.055 * (v ** (1.0 / 2.4)) - 0.055


def srgb_to_linear(c):
    if isinstance(c, (int, float)):
        return _srgb_to_linear_scalar(float(c))
    if _is_scalar_seq(c):
        return tuple(_srgb_to_linear_scalar(float(v)) for v in c)
    import numpy as np
    arr = np.asarray(c, dtype=float)
    return np.where(arr <= 0.04045, arr / 12.92, ((arr + 0.055) / 1.055) ** 2.4)


def linear_to_srgb(c):
    if isinstance(c, (int, float)):
        return _linear_to_srgb_scalar(float(c))
    if _is_scalar_seq(c):
        return tuple(_linear_to_srgb_scalar(float(v)) for v in c)
    import numpy as np
    arr = np.clip(np.asarray(c, dtype=float), 0, 1)
    return np.where(arr <= 0.0031308, 12.92 * arr, 1.055 * arr ** (1 / 2.4) - 0.055)


def relative_luminance(c) -> float:
    lin = srgb_to_linear(hex_to_rgb(c))
    return float(0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2])


def contrast_ratio(c1, c2="#FFFFFF") -> float:
    """WCAG contrast ratio. Nature asks for > 4.5 for text."""
    l1, l2 = relative_luminance(c1), relative_luminance(c2)
    hi, lo = max(l1, l2), min(l1, l2)
    return (hi + 0.05) / (lo + 0.05)


def mix(c1, c2, t: float) -> str:
    """Linear mix in sRGB: t=0 -> c1, t=1 -> c2."""
    a, b = hex_to_rgb(c1), hex_to_rgb(c2)
    return rgb_to_hex(((1.0 - t) * a[0] + t * b[0],
                       (1.0 - t) * a[1] + t * b[1],
                       (1.0 - t) * a[2] + t * b[2]))


def tint(c, amount: float) -> str:
    """Mix toward white. amount=0.85 gives a very light tint (good for fills)."""
    return mix(c, "#FFFFFF", amount)


def shade(c, amount: float) -> str:
    """Mix toward black."""
    return mix(c, "#000000", amount)


def readable(c, bg="#FFFFFF", min_ratio=4.5) -> str:
    """Darken a color until it reaches the contrast ratio needed for text on bg."""
    out = rgb_to_hex(hex_to_rgb(c))
    for k in range(40):
        if contrast_ratio(out, bg) >= min_ratio:
            return out
        out = shade(c, 0.025 * (k + 1))
    return out


# ---------- CIELAB / CIEDE2000 ----------

def _rgb3_to_lab(rgb: tuple[float, float, float]) -> tuple[float, float, float]:
    lin = (_srgb_to_linear_scalar(float(rgb[0])),
           _srgb_to_linear_scalar(float(rgb[1])),
           _srgb_to_linear_scalar(float(rgb[2])))
    eps, kap = 216.0 / 24389.0, 24389.0 / 27.0
    f = []
    for row, w in zip(_SRGB_TO_XYZ, _D65_WHITE):
        xyz = (row[0] * lin[0] + row[1] * lin[1] + row[2] * lin[2]) / w
        f.append(xyz ** (1.0 / 3.0) if xyz > eps else (kap * xyz + 16.0) / 116.0)
    L = 116.0 * f[1] - 16.0
    a = 500.0 * (f[0] - f[1])
    b = 200.0 * (f[1] - f[2])
    return (L, a, b)


def rgb_to_lab(rgb):
    if _is_scalar_seq(rgb, 3):
        return _rgb3_to_lab((float(rgb[0]), float(rgb[1]), float(rgb[2])))
    import numpy as np
    arr = np.asarray(rgb, dtype=float)
    if arr.ndim == 1 and arr.shape[0] == 3:
        return np.array(_rgb3_to_lab((float(arr[0]), float(arr[1]), float(arr[2]))), dtype=float)
    lin = srgb_to_linear(arr)
    M = np.array(_SRGB_TO_XYZ, dtype=float)
    xyz = (lin @ M.T) / np.array(_D65_WHITE, dtype=float)
    eps, kap = 216 / 24389, 24389 / 27
    f = np.where(xyz > eps, np.cbrt(xyz), (kap * xyz + 16) / 116)
    L = 116 * f[..., 1] - 16
    a = 500 * (f[..., 0] - f[..., 1])
    b = 200 * (f[..., 1] - f[..., 2])
    return np.stack([L, a, b], axis=-1)


def delta_e2000(lab1, lab2) -> float:
    L1, a1, b1 = float(lab1[0]), float(lab1[1]), float(lab1[2])
    L2, a2, b2 = float(lab2[0]), float(lab2[1]), float(lab2[2])
    C1, C2 = math.hypot(a1, b1), math.hypot(a2, b2)
    Cb = (C1 + C2) / 2.0
    G = 0.5 * (1.0 - math.sqrt(Cb ** 7 / (Cb ** 7 + 25.0 ** 7)))
    a1p, a2p = (1.0 + G) * a1, (1.0 + G) * a2
    C1p, C2p = math.hypot(a1p, b1), math.hypot(a2p, b2)
    h1p = math.degrees(math.atan2(b1, a1p)) % 360.0
    h2p = math.degrees(math.atan2(b2, a2p)) % 360.0
    dLp, dCp = L2 - L1, C2p - C1p
    dh = h2p - h1p
    if C1p * C2p == 0.0:
        dh = 0.0
    elif dh > 180.0:
        dh -= 360.0
    elif dh < -180.0:
        dh += 360.0
    dHp = 2.0 * math.sqrt(C1p * C2p) * math.sin(math.radians(dh / 2.0))
    Lbp, Cbp = (L1 + L2) / 2.0, (C1p + C2p) / 2.0
    if C1p * C2p == 0.0:
        hbp = h1p + h2p
    elif abs(h1p - h2p) > 180.0:
        hbp = (h1p + h2p + 360.0) / 2.0 if (h1p + h2p) < 360.0 else (h1p + h2p - 360.0) / 2.0
    else:
        hbp = (h1p + h2p) / 2.0
    T = (1.0 - 0.17 * math.cos(math.radians(hbp - 30.0)) + 0.24 * math.cos(math.radians(2.0 * hbp))
         + 0.32 * math.cos(math.radians(3.0 * hbp + 6.0)) - 0.20 * math.cos(math.radians(4.0 * hbp - 63.0)))
    dtheta = 30.0 * math.exp(-(((hbp - 275.0) / 25.0) ** 2))
    Rc = 2.0 * math.sqrt(Cbp ** 7 / (Cbp ** 7 + 25.0 ** 7))
    Sl = 1.0 + (0.015 * (Lbp - 50.0) ** 2) / math.sqrt(20.0 + (Lbp - 50.0) ** 2)
    Sc = 1.0 + 0.045 * Cbp
    Sh = 1.0 + 0.015 * Cbp * T
    Rt = -math.sin(math.radians(2.0 * dtheta)) * Rc
    return float(math.sqrt((dLp / Sl) ** 2 + (dCp / Sc) ** 2 + (dHp / Sh) ** 2
                           + Rt * (dCp / Sc) * (dHp / Sh)))


def _simulate_cvd_scalar(rgb: tuple[float, float, float], kind: str) -> tuple[float, float, float]:
    lin = (_srgb_to_linear_scalar(float(rgb[0])),
           _srgb_to_linear_scalar(float(rgb[1])),
           _srgb_to_linear_scalar(float(rgb[2])))
    if kind == "gray":
        y = lin[0] * 0.2126 + lin[1] * 0.7152 + lin[2] * 0.0722
        g = _linear_to_srgb_scalar(y)
        return (g, g, g)
    M = CVD_MATRICES[kind]
    return tuple(_linear_to_srgb_scalar(r[0] * lin[0] + r[1] * lin[1] + r[2] * lin[2]) for r in M)


def simulate_cvd(rgb, kind: str):
    """Simulate CVD on colors or images (..., 3) in sRGB 0..1. kind: protan|deutan|tritan|gray."""
    if _is_scalar_seq(rgb, 3):
        return _simulate_cvd_scalar((float(rgb[0]), float(rgb[1]), float(rgb[2])), kind)
    import numpy as np
    arr = np.asarray(rgb, dtype=float)
    if kind == "gray":
        lin = srgb_to_linear(arr)
        y = lin[..., 0] * 0.2126 + lin[..., 1] * 0.7152 + lin[..., 2] * 0.0722
        g = linear_to_srgb(y)
        return np.stack([g, g, g], axis=-1)
    M = np.array(CVD_MATRICES[kind], dtype=float)
    return linear_to_srgb(srgb_to_linear(arr) @ M.T)


def palette_report(colors, bg="#FFFFFF") -> dict:
    """Minimum pairwise CIEDE2000 under normal vision, each CVD type and grayscale,
    plus contrast of each color against the background.
    Rule of thumb: min dE >= 10 is comfortably distinct for lines; >= 6 for large areas."""
    rgbs = [hex_to_rgb(c) for c in colors]
    out = {}
    for kind in ["normal", "deutan", "protan", "tritan", "gray"]:
        sim = rgbs if kind == "normal" else [_simulate_cvd_scalar(c, kind) for c in rgbs]
        labs = [_rgb3_to_lab(c) for c in sim]
        best = (math.inf, None)
        for i in range(len(colors)):
            for j in range(i + 1, len(colors)):
                d = delta_e2000(labs[i], labs[j])
                if d < best[0]:
                    best = (d, (colors[i], colors[j]))
        out[kind] = {"min_dE": round(best[0], 1), "closest_pair": best[1]}
    out["contrast_vs_bg"] = {c: round(contrast_ratio(c, bg), 2) for c in colors}
    return out
