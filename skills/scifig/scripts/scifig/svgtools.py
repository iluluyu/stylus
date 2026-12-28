"""SVG post-processing, embedded-SVG unpacking, and pure-Python SVG linting (also used by check.py).

* normalize font stacks so files open with Arial/Helvetica on any machine
* merge per-glyph <tspan>s that matplotlib writes for mathtext (one editable string instead of 20)
* unpack embedded `data:image/svg+xml` `<image>` elements (e.g. from Typst composite figures) into
  live, structurally editable `<g>` vector subtrees with scoped IDs
* strip metadata noise, keep ids
* pure-Python geometry & lint helpers (no numpy/matplotlib required)
"""
from __future__ import annotations

import base64
import math
import re
import urllib.parse
import xml.etree.ElementTree as ET

from .color import contrast_ratio, hex_to_rgb, rgb_to_lab

SVG_NS = "http://www.w3.org/2000/svg"
XLINK_NS = "http://www.w3.org/1999/xlink"
INK_NS = "http://www.inkscape.org/namespaces/inkscape"
NS = {"svg": SVG_NS, "xlink": XLINK_NS}
for p, u in [("", SVG_NS), ("xlink", XLINK_NS), ("inkscape", INK_NS),
             ("sodipodi", "http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd"),
             ("dc", "http://purl.org/dc/elements/1.1/"), ("cc", "http://creativecommons.org/ns#"),
             ("rdf", "http://www.w3.org/1999/02/22-rdf-syntax-ns#")]:
    ET.register_namespace(p, u)

FONT_STACK = "'Arial', 'Helvetica', 'Liberation Sans', 'Arimo', sans-serif"
_ARIAL_COMPATIBLE = {"liberation sans", "arimo", "tex gyre heros", "nimbus sans", "nimbus sans l",
                     "helvetica neue", "arial", "helvetica"}
ARIAL_LIKE = _ARIAL_COMPATIBLE | {"sans-serif"}

IDENTITY_3X3 = [[1.0, 0.0, 0.0], [0.0, 1.0, 0.0], [0.0, 0.0, 1.0]]

ACTION_REQUIRED = (
    "ACTION REQUIRED — resolve all ERROR/WARN items and re-run before handoff "
    "(never leave warnings deferred)."
)

FIX_HINTS: dict[str, str] = {
    "overlap": "increase spacing, move direct labels, or enlarge figure height",
    "text-overlap": "widen box/cell spacing or shorten overlapping labels",
    "clipped": "shrink content, tighten spacing, or increase figure width/height",
    "font-min": "raise text/sub-script font size to at least the journal floor",
    "font-max": "reduce non-label text size into the journal range",
    "text-on-data": "reposition annotation/direct label into clear whitespace",
    "legend-on-data": "switch to direct_labels() or move legend to an empty quadrant",
    "line-through-text": "reroute edge/curve or nudge the label off the stroke",
    "edge-through": "add bend/waypoint or reorder nodes so edges never cross boxes",
    "inset-on-data": "move inset_zoom() bounds to an empty region",
    "text-on-axes": "adjust label offset or increase subplot padding",
    "width": "use a journal column width ('single', 'onehalf', 'double')",
    "height": "reduce figure height within the journal page limit",
    "raster": "replace raster <image>/imshow with native vector SVG or sf.heatmap()",
    "default-colors": "replace matplotlib tab10 with sf.method_colors() / sf.palette()",
    "contrast": "darken text color or call sf.readable(color)",
    "too-many-colors": "reduce to <= 6 hue families or group/grey baselines",
    "too-many-hues": "reduce to <= 6 hue families or group/grey baselines",
    "stale-deliverable": "re-run the source build so .svg, .pdf, and .png are regenerated together",
}


def q(tag: str) -> str:
    return f"{{{SVG_NS}}}{tag}"


def _fix_font_family(style: str) -> str:
    def repl(m):
        fams = [f.strip().strip("'\"") for f in m.group(1).split(",")]
        if fams and fams[0].lower() in _ARIAL_COMPATIBLE:
            return f"font-family: {FONT_STACK}"
        return m.group(0)
    return re.sub(r"font-family:\s*([^;\"]+)", repl, style)


def _parse_style(s: str) -> dict:
    out = {}
    for part in (s or "").split(";"):
        if ":" in part:
            k, v = part.split(":", 1)
            out[k.strip()] = v.strip()
    return out


def merge_tspans(text_el) -> int:
    """Merge consecutive <tspan> children with identical style and y. Returns merges done."""
    kids = [c for c in list(text_el) if c.tag == q("tspan")]
    if len(kids) < 2:
        return 0

    def fx(el):
        try:
            return float(el.get("x"))
        except (TypeError, ValueError):
            return None

    xs = [(fx(k), k) for k in kids]
    merged = 0
    prev, prev_x0 = None, None
    for t in kids:
        tx = fx(t)
        ok = (prev is not None and tx is not None and prev_x0 is not None and tx > prev_x0
              and t.get("style") == prev.get("style") and t.get("y") == prev.get("y")
              and len(t) == 0 and len(prev) == 0 and t.get("dy") is None)
        if ok:
            # matplotlib emits glyphs grouped by font, not in reading order: never merge across
            # a glyph of another run (e.g. a subscript) that sits between the two positions
            ok = not any(u is not t and u is not prev and ux is not None and prev_x0 < ux <= tx
                         for ux, u in xs)
        if ok:
            prev.text = (prev.text or "") + (t.text or "")
            text_el.remove(t)
            xs = [(x, k) for x, k in xs if k is not t]
            merged += 1
        else:
            prev, prev_x0 = t, tx
    # preserve spaces inside merged runs
    for t in text_el:
        if t.tag == q("tspan") and t.text and (" " in t.text):
            st = t.get("style", "")
            if "white-space" not in st:
                t.set("style", (st + "; white-space: pre").lstrip("; "))
    return merged


def tidy_svg(path: str, out: str | None = None, inkscape_layers: bool = False, merge_math=True) -> dict:
    tree = ET.parse(path)
    root = tree.getroot()
    stats = {"fonts_fixed": 0, "tspans_merged": 0, "metadata_removed": 0}
    # metadata
    for md in root.findall(q("metadata")):
        root.remove(md)
        stats["metadata_removed"] += 1
    for el in root.iter():
        st = el.get("style")
        if st and "font-family" in st:
            new = _fix_font_family(st)
            if new != st:
                el.set("style", new)
                stats["fonts_fixed"] += 1
        ff = el.get("font-family")
        if ff:
            fams = [f.strip().strip("'\"").lower() for f in ff.split(",")]
            if fams and fams[0] in _ARIAL_COMPATIBLE and len(fams) == 1:
                el.set("font-family", FONT_STACK.replace("'", ""))
                stats["fonts_fixed"] += 1
    if merge_math:
        for t in root.iter(q("text")):
            stats["tspans_merged"] += merge_tspans(t)
    if inkscape_layers:
        for g in root.iter(q("g")):
            gid = g.get("id", "")
            if gid.startswith(("panel-", "layer-")):
                g.set(f"{{{INK_NS}}}groupmode", "layer")
                g.set(f"{{{INK_NS}}}label", gid)
    tree.write(out or path, encoding="utf-8", xml_declaration=True)
    return stats


# ---------- geometry helpers (pure Python, used by unpack & check.py) ----------
_UNIT_PT = {"pt": 1.0, "px": 0.75, "mm": 72 / 25.4, "cm": 720 / 25.4, "in": 72.0, "pc": 12.0, "": 0.75}


def length_pt(v: str | None) -> float | None:
    if v is None:
        return None
    m = re.match(r"^\s*([0-9.eE+-]+)\s*([a-z%]*)\s*$", v)
    if not m or m.group(2) == "%":
        return None
    return float(m.group(1)) * _UNIT_PT.get(m.group(2), 0.75)


def _user_length(v: str | None, unit_pt: float = 1.0) -> float | None:
    """Parse an SVG user-space coordinate/length; unitless values stay in user units."""
    if v is None:
        return None
    m = re.match(r"^\s*([0-9.eE+-]+)\s*([a-z%]*)\s*$", v)
    if not m or m.group(2) == "%":
        return None
    val, unit = float(m.group(1)), m.group(2)
    if not unit:
        return val
    return (val * _UNIT_PT.get(unit, 0.75)) / (unit_pt or 1.0)


def svg_size_pt(root) -> tuple[float, float, list[float]]:
    """(width_pt, height_pt, viewBox) of an SVG root."""
    vb = root.get("viewBox")
    vbv = [float(x) for x in re.split(r"[ ,]+", vb.strip())] if vb else None
    w, h = length_pt(root.get("width")), length_pt(root.get("height"))
    if vbv and (w is None or h is None):
        if w is None and h is None:
            w, h = vbv[2] * 0.75, vbv[3] * 0.75
        elif w is None:
            w = h * vbv[2] / vbv[3]
        else:
            h = w * vbv[3] / vbv[2]
    if vbv is None:
        vbv = [0.0, 0.0, (w or 0.0) / 0.75, (h or 0.0) / 0.75]
    return w, h, vbv


def mat_mul(A, B) -> list[list[float]]:
    """3x3 matrix multiplication (pure Python)."""
    return [
        [A[i][0] * B[0][j] + A[i][1] * B[1][j] + A[i][2] * B[2][j] for j in range(3)]
        for i in range(3)
    ]


def matrix_scale(M) -> float:
    return math.sqrt(abs(M[0][0] * M[1][1] - M[0][1] * M[1][0]))


def parse_transform(s: str | None) -> list[list[float]]:
    """SVG transform attribute -> 3x3 affine matrix (pure Python nested list)."""
    M = [[1.0, 0.0, 0.0], [0.0, 1.0, 0.0], [0.0, 0.0, 1.0]]
    if not s:
        return M
    for name, args in re.findall(r"(matrix|translate|scale|rotate|skewX|skewY)\s*\(([^)]*)\)", s):
        a = [float(x) for x in re.split(r"[ ,]+", args.strip()) if x]
        if name == "matrix":
            T = [[a[0], a[2], a[4]], [a[1], a[3], a[5]], [0.0, 0.0, 1.0]]
        elif name == "translate":
            T = [[1.0, 0.0, a[0]], [0.0, 1.0, a[1] if len(a) > 1 else 0.0], [0.0, 0.0, 1.0]]
        elif name == "scale":
            sx = a[0]
            sy = a[1] if len(a) > 1 else a[0]
            T = [[sx, 0.0, 0.0], [0.0, sy, 0.0], [0.0, 0.0, 1.0]]
        elif name == "rotate":
            th = math.radians(a[0])
            c, s_ = math.cos(th), math.sin(th)
            R = [[c, -s_, 0.0], [s_, c, 0.0], [0.0, 0.0, 1.0]]
            if len(a) == 3:
                T = mat_mul(mat_mul([[1.0, 0.0, a[1]], [0.0, 1.0, a[2]], [0.0, 0.0, 1.0]], R),
                            [[1.0, 0.0, -a[1]], [0.0, 1.0, -a[2]], [0.0, 0.0, 1.0]])
            else:
                T = R
        elif name == "skewX":
            T = [[1.0, math.tan(math.radians(a[0])), 0.0], [0.0, 1.0, 0.0], [0.0, 0.0, 1.0]]
        else:
            T = [[1.0, 0.0, 0.0], [math.tan(math.radians(a[0])), 1.0, 0.0], [0.0, 0.0, 1.0]]
        M = mat_mul(M, T)
    return M


# ---------- unpack embedded data:image/svg+xml into live vector <g> DOM ----------

def _decode_svg_data_uri(href: str) -> bytes | None:
    s = (href or "").strip()
    if not s.lower().startswith("data:image/svg+xml"):
        return None
    comma = s.find(",")
    if comma < 0:
        return None
    header, payload = s[:comma].lower(), s[comma + 1:]
    if ";base64" in header:
        return base64.b64decode(re.sub(r"\s+", "", payload))
    return urllib.parse.unquote_to_bytes(payload)


def _rewrite_inner_ids(inner_root, prefix: str, gid: str) -> None:
    id_map: dict[str, str] = {}
    for el in inner_root.iter():
        old = el.get("id")
        if old:
            new = f"{prefix}{old}"
            id_map[old] = new
            el.set("id", new)

    url_pat = re.compile(r"url\(\s*(['\"]?)#([^)'\"\s]+)\1\s*\)")

    def _repl_url(m):
        old = m.group(2)
        if old in id_map:
            return f"url(#{id_map[old]})"
        return m.group(0)

    for el in inner_root.iter():
        for k, v in list(el.attrib.items()):
            if k == "id":
                continue
            nv = v
            if "url(#" in nv or "url('#" in nv or 'url("#' in nv:
                nv = url_pat.sub(_repl_url, nv)
            if k in ("href", f"{{{XLINK_NS}}}href") and nv.startswith("#"):
                ref = nv[1:]
                if ref in id_map:
                    nv = f"#{id_map[ref]}"
            if nv != v:
                el.set(k, nv)
        if el.tag.split("}")[-1] == "style" and el.text:
            txt = url_pat.sub(_repl_url, el.text)
            # Scope global `*` rules (e.g. matplotlib's `*{stroke-linejoin: round}`) to this group
            txt = re.sub(r"(?<![\w#.\-])\*(?=\s*\{)", f"#{gid} *", txt)
            if id_map:
                for old, new in id_map.items():
                    txt = re.sub(rf"#{re.escape(old)}(?![\w\-])", f"#{new}", txt)
            el.text = txt


def _fmt_num(x: float) -> str:
    return f"{x:.6f}".rstrip("0").rstrip(".") or "0"


def unpack_embedded_svgs(svg_path: str, out: str | None = None) -> int:
    """Replace embedded `data:image/svg+xml` `<image>` elements with live `<g>` vector subtrees.

    Preserves exact coordinates and scale, strips inner `<metadata>`, and scopes all inner IDs
    (`sf_embed<n>_<id>`) so `<clipPath>`, `<marker>`, and `<symbol>` definitions never collide
    with the host SVG. Returns the number of unpacked embedded SVGs.
    """
    tree = ET.parse(svg_path)
    root = tree.getroot()
    wpt, hpt, vb = svg_size_pt(root)
    outer_unit_pt = (wpt / vb[2]) if (vb and vb[2] and wpt) else 1.0
    used_ids = {el.get("id") for el in root.iter() if el.get("id")}

    count = 0

    def _next_embed_ids():
        nonlocal count
        idx = count + 1
        while f"panel-embed-{idx}" in used_ids or any(u.startswith(f"sf_embed{idx}_") for u in used_ids):
            idx += 1
        gid = f"panel-embed-{idx}"
        prefix = f"sf_embed{idx}_"
        used_ids.add(gid)
        return gid, prefix

    def _walk_parent(parent):
        nonlocal count
        for i, el in enumerate(list(parent)):
            tag = el.tag.split("}")[-1]
            if tag == "image":
                href = el.get("href") or el.get(f"{{{XLINK_NS}}}href") or ""
                raw = _decode_svg_data_uri(href)
                if raw is None:
                    continue
                try:
                    inner = ET.fromstring(raw)
                except ET.ParseError:
                    continue
                if inner.tag.split("}")[-1] != "svg":
                    continue
                for md in list(inner.findall(q("metadata"))) + list(inner.findall("metadata")):
                    inner.remove(md)

                gid, prefix = _next_embed_ids()
                _rewrite_inner_ids(inner, prefix, gid)
                for sub in inner.iter():
                    if sub.get("id"):
                        used_ids.add(sub.get("id"))

                # Compute exact placement transform from <image> rect and inner viewBox/size
                ix = _user_length(el.get("x"), outer_unit_pt) or 0.0
                iy = _user_length(el.get("y"), outer_unit_pt) or 0.0
                iw = _user_length(el.get("width"), outer_unit_pt)
                ih = _user_length(el.get("height"), outer_unit_pt)

                ivb = inner.get("viewBox")
                if ivb:
                    vb_x, vb_y, vb_w, vb_h = [float(x) for x in re.split(r"[ ,]+", ivb.strip())[:4]]
                else:
                    iw_pt, ih_pt, ivb_vals = svg_size_pt(inner)
                    vb_x, vb_y = 0.0, 0.0
                    vb_w = ivb_vals[2] if ivb_vals[2] else (iw_pt / outer_unit_pt if iw_pt else (iw or 1.0))
                    vb_h = ivb_vals[3] if ivb_vals[3] else (ih_pt / outer_unit_pt if ih_pt else (ih or 1.0))

                if iw is None:
                    iw = vb_w
                if ih is None:
                    ih = vb_h

                par = (el.get("preserveAspectRatio") or "xMidYMid meet").strip()
                if vb_w > 0 and vb_h > 0:
                    if par == "none":
                        sx, sy = iw / vb_w, ih / vb_h
                        dx, dy = 0.0, 0.0
                    else:
                        s = min(iw / vb_w, ih / vb_h)
                        sx, sy = s, s
                        dx, dy = (iw - vb_w * s) / 2.0, (ih - vb_h * s) / 2.0
                else:
                    sx, sy, dx, dy = 1.0, 1.0, 0.0, 0.0

                parts = []
                img_tf = (el.get("transform") or "").strip()
                if img_tf:
                    parts.append(img_tf)
                tx, ty = ix + dx, iy + dy
                if abs(tx) > 1e-6 or abs(ty) > 1e-6:
                    parts.append(f"translate({_fmt_num(tx)} {_fmt_num(ty)})")
                if abs(sx - 1.0) > 1e-6 or abs(sy - 1.0) > 1e-6:
                    if abs(sx - sy) <= 1e-6:
                        parts.append(f"scale({_fmt_num(sx)})")
                    else:
                        parts.append(f"scale({_fmt_num(sx)} {_fmt_num(sy)})")
                if abs(vb_x) > 1e-6 or abs(vb_y) > 1e-6:
                    parts.append(f"translate({_fmt_num(-vb_x)} {_fmt_num(-vb_y)})")

                g = ET.Element(q("g"), {"id": gid})
                if parts:
                    g.set("transform", " ".join(parts))
                for child in list(inner):
                    g.append(child)
                parent.remove(el)
                parent.insert(i, g)
                count += 1
                _walk_parent(g)
            else:
                _walk_parent(el)

    _walk_parent(root)
    if count > 0:
        tree.write(out or svg_path, encoding="utf-8", xml_declaration=True)
    return count


# ---------- pure-Python SVG lint (used by check.py and typstbuild.py) ----------

def _svg_style(el) -> dict:
    out = {}
    st_raw = el.get("style") or ""
    for part in st_raw.split(";"):
        if ":" in part:
            k, v = part.split(":", 1)
            out[k.strip()] = v.strip()
    for k in ("font-size", "font-family", "fill", "stroke", "font-weight"):
        if el.get(k) is not None and k not in out:
            out[k] = el.get(k)
    m = re.search(r"font:\s*(?:(?:italic|oblique)\s+)?(?:(bold|bolder|[1-9]00)\s+)?([\d.]+)(?:px|pt)\s+([^;]+)", st_raw)
    if m:
        if m.group(1):
            out.setdefault("font-weight", m.group(1))
        out.setdefault("font-size", m.group(2) + "px")
        out.setdefault("font-family", m.group(3).strip())
    return out


def _is_svg_image_href(href: str) -> bool:
    s = (href or "").strip().lower()
    if s.startswith("data:image/svg+xml"):
        return True
    clean = s.split("?", 1)[0].split("#", 1)[0]
    return clean.endswith(".svg")


def lint_svg(path: str, journal: str = "nature"):
    """Pure-Python SVG lint (zero numpy/matplotlib). Returns (issues, stats)."""
    from .style import JOURNALS, Journal, resolve_journal_name
    if isinstance(journal, Journal):
        j = journal
    else:
        try:
            j = JOURNALS[resolve_journal_name(str(journal))]
        except KeyError:
            j = JOURNALS["nature"]

    issues = []
    add = lambda lvl, code, msg: issues.append((lvl, code, msg))  # noqa: E731
    tree = ET.parse(path)
    root = tree.getroot()
    wpt, hpt, vb = svg_size_pt(root)
    unit = wpt / vb[2] if vb and vb[2] else 1.0     # pt per user unit
    wmm, hmm = wpt * 25.4 / 72.0, hpt * 25.4 / 72.0
    widths = sorted(set(j.widths.values()))
    if not any(abs(wmm - w) <= 1.0 for w in widths):
        add("WARN", "width", f"{wmm:.1f} mm wide; {j.name} widths are {widths} mm")
    if hmm > j.max_height + 0.5:
        add("WARN", "height", f"{hmm:.1f} mm tall (> {j.max_height} mm)")
    raw = open(path, encoding="utf-8").read()
    if "inkscape:" in raw or "sodipodi:" in raw:
        add("INFO", "inkscape-svg", "file contains Inkscape namespaces; Nature asks for plain SVG "
                                    "(Inkscape: Save As > Plain SVG)")
    sizes, fams, colors, n_text, n_path, n_img = [], {}, set(), 0, 0, 0

    def walk(el, M, inh):
        nonlocal n_text, n_path, n_img
        tag = el.tag.split("}")[-1]
        if tag in ("defs", "clipPath", "mask", "symbol", "metadata", "title", "desc", "style"):
            return
        M = mat_mul(M, parse_transform(el.get("transform")))
        st = _svg_style(el)
        cur = dict(inh)
        for k in ("font-size", "font-family", "fill", "font-weight"):
            if k in st:
                cur[k] = st[k]
        if tag in ("path", "rect", "circle", "ellipse", "line", "polyline", "polygon"):
            n_path += 1
            for k in ("fill", "stroke"):
                v = st.get(k)
                if v and v.startswith("#") and len(v) in (4, 7):
                    colors.add(v.lower())
        if tag == "image":
            href = el.get("href") or el.get(f"{{{XLINK_NS}}}href") or ""
            if not _is_svg_image_href(href):
                n_img += 1
        if tag in ("text", "tspan"):
            txt = (el.text or "").strip()
            if tag == "text":
                n_text += 1
            if txt:
                fs_match = re.match(r"[\d.]+", str(cur.get("font-size", "16")))
                fs_user = float(fs_match.group(0)) if fs_match else 16.0
                eff = fs_user * matrix_scale(M) * unit
                weight = str(cur.get("font-weight", "normal"))
                sizes.append((eff, txt, weight))
                fam = str(cur.get("font-family", "?")).split(",")[0].strip().strip("'\"")
                fams[fam] = fams.get(fam, 0) + 1
                fill = str(cur.get("fill", "#000000"))
                if fill.startswith("#") and fill.lower() not in ("#ffffff", "#fff"):
                    try:
                        if contrast_ratio(fill) < 4.5:
                            add("WARN", "contrast", f"text '{txt[:24]}' fill {fill} contrast "
                                                    f"{contrast_ratio(fill):.1f} < 4.5")
                    except Exception:
                        pass
        for ch in el:
            walk(ch, M, cur)

    walk(root, IDENTITY_3X3, {"font-size": "16", "fill": "#000000"})
    if n_img:
        add("WARN", "raster", f"{n_img} embedded raster <image>(s); fine for photos, not for plots/diagrams")
    if n_text == 0 and n_path > 50:
        if 'data-typst' in raw or '<use xlink:href="#g' in raw or 'href="#g' in raw:
            add("INFO", "outlined-text", "Typst SVG: glyphs are outlines by design; lint and edit the PDF "
                                         "(python check.py fig.typ) — its text is real text")
        else:
            add("ERROR", "outlined-text", "no <text> elements: text was converted to paths and is not editable")
    for eff, txt, weight in sizes:
        is_label = weight in ("bold", "bolder", "600", "700", "800", "900") and len(txt) <= 2
        if eff < j.min_font - 0.05:
            add("ERROR", "font-min", f"'{txt[:24]}' renders at {eff:.1f} pt (< {j.min_font} pt)")
        elif eff > j.max_font + 0.05 and not (is_label and eff <= j.label + 0.1):
            add("WARN", "font-max", f"'{txt[:24]}' renders at {eff:.1f} pt (> {j.max_font} pt)")
    for f, n in fams.items():
        if f.lower() not in ARIAL_LIKE:
            lvl = "INFO" if n <= 3 else "WARN"
            add(lvl, "font", f"{n} text run(s) in '{f}' (journals expect Arial/Helvetica)")
    # hue families
    hues = []
    for c in colors:
        L, a, b = rgb_to_lab(hex_to_rgb(c))
        if math.hypot(a, b) > 14:
            hues.append(math.degrees(math.atan2(b, a)) % 360)
    fam = []
    for h in sorted(hues):
        if not any(min(abs(h - x), 360 - abs(h - x)) < 22 for x in fam):
            fam.append(h)
    if len(fam) > 7:
        add("WARN", "too-many-hues", f"{len(fam)} hue families; aim for <= 6")
    stats = {"size_mm": (round(wmm, 1), round(hmm, 1)), "texts": n_text, "shapes": n_path,
             "font_pt": (round(min(s[0] for s in sizes), 2), round(max(s[0] for s in sizes), 2)) if sizes else None,
             "fonts": fams, "hue_families": len(fam)}
    return issues, stats


def format_lint_report(issues, header: str = "lint") -> str:
    """Format (level, code, msg) tuples or Issue objects with actionable fix hints."""
    if not issues:
        return f"{header}: PASS (no issues)"
    norm = [(i.level, i.code, i.msg) if hasattr(i, "level") else (i[0], i[1], i[2]) for i in issues]
    order = {"ERROR": 0, "WARN": 1, "INFO": 2}
    n_err = sum(1 for lvl, _, _ in norm if lvl == "ERROR")
    n_warn = sum(1 for lvl, _, _ in norm if lvl == "WARN")
    n_info = sum(1 for lvl, _, _ in norm if lvl == "INFO")
    lines = [f"{header}: {n_err} error(s), {n_warn} warning(s), {n_info} info"]
    for lvl, code, msg in sorted(norm, key=lambda x: order.get(x[0], 3)):
        hint = FIX_HINTS.get(code) if lvl in ("ERROR", "WARN") else None
        suffix = f" [fix: {hint}]" if (hint and "fix:" not in msg and "—" not in msg) else ""
        lines.append(f"  [{lvl}] {code}: {msg}{suffix}")
    if n_err or n_warn:
        lines.append(f"  {ACTION_REQUIRED}")
    return "\n".join(lines)
