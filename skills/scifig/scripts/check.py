#!/usr/bin/env python3
# /// script
# requires-python = ">=3.10"
# dependencies = ["numpy", "matplotlib>=3.8", "pillow", "pdfplumber", "scipy"]
# ///
"""Build, render and audit any figure: a Python script, a Typst source, a PDF, or an SVG.

    python check.py fig2.py --strict        # Python: execute + lint (auto-uses `uv run` if needed)
    python check.py fig1.typ --strict       # Typst: compile -> fig1.pdf / .svg / .png + geometry & PDF lint
    python check.py fig2.pdf                # any PDF: lint + PNG preview
    python check.py fig2.svg --pdf          # any SVG: lint + PNG (+ PDF) via an SVG renderer
    python check.py fig.py --out out/ --cvd # also <name>.cvd.png: normal | deutan | protan | grayscale
    python check.py fig.svg --journal prl --dpi 400

SVG renderers, first that works: rsvg-convert CLI, cairosvg, librsvg via ctypes, inkscape CLI,
playwright/chromium, ImageMagick. PDF previews: pdftocairo (poppler), pypdfium2 or PyMuPDF.
Exit code 1 if lint finds ERRORs (or ERRORs/WARNs with --strict).
"""
from __future__ import annotations

import argparse
import ctypes
import ctypes.util
import math
import os
import re
import runpy
import shutil
import subprocess
import sys
import xml.etree.ElementTree as ET

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from scifig.style import resolve_journal_name  # noqa: E402
from scifig.svgtools import svg_size_pt, lint_svg, format_lint_report  # noqa: E402
from scifig.color import simulate_cvd  # noqa: E402


# ------------------------------------------------------------------ rendering
def _lib(*names):
    for n in names:
        if not n:
            continue
        try:
            return ctypes.CDLL(n)
        except OSError:
            continue
    return None


def _render_librsvg(svg, png=None, pdf=None, dpi=300):
    rsvg = _lib("librsvg-2.so.2", "librsvg-2.2.dylib", "/opt/homebrew/lib/librsvg-2.2.dylib",
                "/usr/local/lib/librsvg-2.2.dylib", "librsvg-2-2.dll", ctypes.util.find_library("rsvg-2"))
    cairo = _lib("libcairo.so.2", "libcairo.2.dylib", "/opt/homebrew/lib/libcairo.2.dylib",
                 "/usr/local/lib/libcairo.2.dylib", "libcairo-2.dll", ctypes.util.find_library("cairo"))
    if not rsvg or not cairo:
        raise RuntimeError("librsvg/cairo shared libraries not found")

    class GError(ctypes.Structure):
        _fields_ = [("domain", ctypes.c_uint32), ("code", ctypes.c_int), ("message", ctypes.c_char_p)]

    class Rect(ctypes.Structure):
        _fields_ = [("x", ctypes.c_double), ("y", ctypes.c_double), ("width", ctypes.c_double),
                    ("height", ctypes.c_double)]

    vp_, d_ = ctypes.c_void_p, ctypes.c_double
    rsvg.rsvg_handle_new_from_file.restype = vp_
    rsvg.rsvg_handle_new_from_file.argtypes = [ctypes.c_char_p, ctypes.POINTER(ctypes.POINTER(GError))]
    rsvg.rsvg_handle_set_dpi.argtypes = [vp_, d_]
    rsvg.rsvg_handle_get_intrinsic_size_in_pixels.argtypes = [vp_, ctypes.POINTER(d_), ctypes.POINTER(d_)]
    rsvg.rsvg_handle_get_intrinsic_size_in_pixels.restype = ctypes.c_int
    rsvg.rsvg_handle_render_document.argtypes = [vp_, vp_, ctypes.POINTER(Rect), ctypes.POINTER(ctypes.POINTER(GError))]
    rsvg.rsvg_handle_render_document.restype = ctypes.c_int
    for fn, res, args in [("cairo_image_surface_create", vp_, [ctypes.c_int, ctypes.c_int, ctypes.c_int]),
                          ("cairo_pdf_surface_create", vp_, [ctypes.c_char_p, d_, d_]),
                          ("cairo_create", vp_, [vp_]), ("cairo_set_source_rgb", None, [vp_, d_, d_, d_]),
                          ("cairo_paint", None, [vp_]), ("cairo_surface_write_to_png", ctypes.c_int, [vp_, ctypes.c_char_p]),
                          ("cairo_destroy", None, [vp_]), ("cairo_surface_finish", None, [vp_]),
                          ("cairo_surface_destroy", None, [vp_])]:
        f = getattr(cairo, fn)
        f.restype, f.argtypes = res, args
    err = ctypes.POINTER(GError)()
    h = rsvg.rsvg_handle_new_from_file(os.path.abspath(svg).encode(), ctypes.byref(err))
    if not h:
        raise RuntimeError(f"librsvg could not parse: {err.contents.message.decode() if err else '?'}")
    rsvg.rsvg_handle_set_dpi(h, 72.0)
    w, hh = d_(), d_()
    if not rsvg.rsvg_handle_get_intrinsic_size_in_pixels(h, ctypes.byref(w), ctypes.byref(hh)):
        raise RuntimeError("SVG has no intrinsic size (set width/height)")
    if png:
        s = dpi / 72.0
        W, H = int(math.ceil(w.value * s)), int(math.ceil(hh.value * s))
        surf = cairo.cairo_image_surface_create(0, W, H)
        cr = cairo.cairo_create(surf)
        cairo.cairo_set_source_rgb(cr, 1.0, 1.0, 1.0)
        cairo.cairo_paint(cr)
        rect = Rect(0, 0, W, H)
        rsvg.rsvg_handle_render_document(h, cr, ctypes.byref(rect), ctypes.byref(err))
        cairo.cairo_surface_write_to_png(surf, os.path.abspath(png).encode())
        cairo.cairo_destroy(cr)
        cairo.cairo_surface_destroy(surf)
    if pdf:
        surf = cairo.cairo_pdf_surface_create(os.path.abspath(pdf).encode(), w.value, hh.value)
        cr = cairo.cairo_create(surf)
        rect = Rect(0, 0, w.value, hh.value)
        rsvg.rsvg_handle_render_document(h, cr, ctypes.byref(rect), ctypes.byref(err))
        cairo.cairo_destroy(cr)
        cairo.cairo_surface_finish(surf)
        cairo.cairo_surface_destroy(surf)
    return "librsvg(ctypes)"


def _render_cli_rsvg(svg, png=None, pdf=None, dpi=300):
    exe = shutil.which("rsvg-convert")
    if not exe:
        raise RuntimeError("rsvg-convert not installed")
    if png:
        subprocess.run([exe, "-d", str(dpi), "-p", str(dpi), "-b", "white", "-o", png, svg], check=True,
                       capture_output=True)
    if pdf:
        subprocess.run([exe, "-f", "pdf", "-o", pdf, svg], check=True, capture_output=True)
    return "rsvg-convert"


def _render_cairosvg(svg, png=None, pdf=None, dpi=300):
    import cairosvg  # noqa
    if png:
        cairosvg.svg2png(url=svg, write_to=png, dpi=dpi, scale=dpi / 96.0, background_color="white")
    if pdf:
        cairosvg.svg2pdf(url=svg, write_to=pdf)
    return "cairosvg"


def _render_inkscape(svg, png=None, pdf=None, dpi=300):
    exe = shutil.which("inkscape") or ("/Applications/Inkscape.app/Contents/MacOS/inkscape"
                                       if os.path.exists("/Applications/Inkscape.app") else None)
    if not exe:
        raise RuntimeError("inkscape not installed")
    if png:
        subprocess.run([exe, svg, "--export-type=png", f"--export-dpi={dpi}", "--export-background=white",
                        "--export-background-opacity=1", f"--export-filename={png}"], check=True, capture_output=True)
    if pdf:
        subprocess.run([exe, svg, "--export-type=pdf", f"--export-filename={pdf}"], check=True, capture_output=True)
    return "inkscape"


def _render_playwright(svg, png=None, pdf=None, dpi=300):
    from playwright.sync_api import sync_playwright  # noqa
    root = ET.parse(svg).getroot()
    wpt, hpt, _ = svg_size_pt(root)
    wpx, hpx = wpt / 0.75, hpt / 0.75
    html = (f"<html><body style='margin:0;background:white'><img src='file://{os.path.abspath(svg)}' "
            f"style='width:{wpx}px;height:{hpx}px;display:block'></body></html>")
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page(viewport={"width": int(math.ceil(wpx)), "height": int(math.ceil(hpx))},
                        device_scale_factor=dpi / 96.0)
        pg.set_content(html)
        pg.wait_for_timeout(200)
        if png:
            pg.screenshot(path=png, full_page=True)
        if pdf:
            pg.pdf(path=pdf, width=f"{wpx}px", height=f"{hpx}px", print_background=True)
        b.close()
    return "playwright"


def _render_magick(svg, png=None, pdf=None, dpi=300):
    exe = shutil.which("magick") or shutil.which("convert")
    if not exe or not png:
        raise RuntimeError("ImageMagick not installed")
    subprocess.run([exe, "-density", str(dpi), "-background", "white", svg, "-flatten", png], check=True,
                   capture_output=True)
    return "imagemagick"


BACKENDS = [_render_cli_rsvg, _render_cairosvg, _render_librsvg, _render_inkscape, _render_playwright, _render_magick]


def render(svg, png=None, pdf=None, dpi=300):
    errors = []
    for fn in BACKENDS:
        if pdf and fn is _render_magick:
            continue
        try:
            return fn(svg, png, pdf, dpi)
        except Exception as e:  # noqa: BLE001
            errors.append(f"{fn.__name__[8:]}: {str(e).splitlines()[0] if str(e) else type(e).__name__}")
    raise RuntimeError("no SVG renderer available. Install one of: `brew install librsvg` / "
                       "`apt install librsvg2-bin` (rsvg-convert), `pip install cairosvg`, Inkscape, "
                       "or `pip install playwright && playwright install chromium`.\n  " + "\n  ".join(errors))


# ------------------------------------------------------------------ sibling freshness
def _check_siblings(path: str, ext: str, written: dict | None = None) -> list[tuple[str, str, str]]:
    """Verify sibling .svg / .pdf deliverables exist and are not stale relative to each other."""
    issues = []
    base = os.path.splitext(path)[0]
    svg_p = (written or {}).get("svg") or (base + ".svg")
    pdf_p = (written or {}).get("pdf") or (base + ".pdf")
    if "{p}" in svg_p:
        return issues
    has_svg = os.path.exists(svg_p)
    has_pdf = os.path.exists(pdf_p)
    if ext == ".typ":
        src_t = os.path.getmtime(path)
        for label, p in ((".svg", svg_p), (".pdf", pdf_p)):
            if not os.path.exists(p):
                issues.append(("INFO", "missing-sibling",
                               f"no sibling {os.path.basename(p)} found — compile with default formats=('svg','pdf','png')"))
            elif src_t - os.path.getmtime(p) > 2.0:
                issues.append(("WARN", "stale-deliverable",
                               f"{os.path.basename(p)} is older than {os.path.basename(path)}"))
    elif ext == ".pdf":
        if not has_svg:
            issues.append(("INFO", "missing-sibling",
                           f"no sibling {os.path.basename(svg_p)} found — emit native .svg alongside .pdf "
                           "for browser, design, and slides"))
        elif os.path.getmtime(path) - os.path.getmtime(svg_p) > 5.0:
            issues.append(("WARN", "stale-deliverable",
                           f"{os.path.basename(svg_p)} is older than {os.path.basename(path)} — regenerate all formats together"))
    elif ext == ".svg":
        if not has_pdf:
            issues.append(("INFO", "missing-sibling",
                           f"no sibling {os.path.basename(pdf_p)} found — emit .pdf alongside .svg for LaTeX/journal submission"))
        elif os.path.getmtime(path) - os.path.getmtime(pdf_p) > 5.0:
            issues.append(("WARN", "stale-deliverable",
                           f"{os.path.basename(pdf_p)} is older than {os.path.basename(path)} — regenerate all formats together"))
    return issues


# ------------------------------------------------------------------ CVD montage
def cvd_montage(png, out):
    import numpy as np
    from PIL import Image, ImageDraw
    im = Image.open(png).convert("RGB")
    maxw = 1100
    if im.width > maxw:
        im = im.resize((maxw, int(im.height * maxw / im.width)), Image.LANCZOS)
    a = np.asarray(im).astype(float) / 255.0
    tiles = [("normal", a)] + [(k, simulate_cvd(a, k)) for k in ("deutan", "protan", "gray")]
    pad = 24
    W = im.width * 2 + 3 * 10
    H = (im.height + pad) * 2 + 10
    canvas = Image.new("RGB", (W, H), "white")
    d = ImageDraw.Draw(canvas)
    for i, (name, arr) in enumerate(tiles):
        x = 10 + (i % 2) * (im.width + 10)
        y = (i // 2) * (im.height + pad)
        canvas.paste(Image.fromarray((np.clip(arr, 0, 1) * 255).astype("uint8")), (x, y + pad))
        d.text((x, y + 6), {"normal": "normal vision", "deutan": "deuteranopia", "protan": "protanopia",
                            "gray": "grayscale print"}[name], fill=(60, 60, 60))
    canvas.save(out)
    return out


def render_pdf_png(pdf, png, dpi=300):
    """PDF page 1 -> PNG on white."""
    exe = shutil.which("pdftocairo")
    if exe:
        subprocess.run([exe, "-png", "-singlefile", "-r", str(dpi), pdf, os.path.splitext(png)[0]],
                       check=True, capture_output=True)
        return "pdftocairo"
    try:
        import pypdfium2 as pdfium  # noqa
        page = pdfium.PdfDocument(pdf)[0]
        page.render(scale=dpi / 72.0, fill_color=(255, 255, 255, 255)).to_pil().save(png)
        return "pypdfium2"
    except ImportError:
        pass
    try:
        import fitz  # noqa  (PyMuPDF)
        fitz.open(pdf)[0].get_pixmap(dpi=dpi, alpha=False).save(png)
        return "pymupdf"
    except ImportError:
        pass
    raise RuntimeError("no PDF renderer: install poppler (pdftocairo), `pip install pypdfium2` or `pip install pymupdf`")


def _print_issues(issues):
    print(format_lint_report(issues, header="lint"))


def _has_blocking(issues, strict: bool) -> bool:
    levels = ("ERROR", "WARN") if strict else ("ERROR",)
    return any(i[0] in levels for i in issues)


def _run_python_figure(a, raw_argv: list[str], journal: str | None) -> int:
    os.environ.setdefault("MPLBACKEND", "Agg")
    missing = []
    for mod in ("numpy", "matplotlib"):
        try:
            __import__(mod)
        except ImportError:
            missing.append(mod)
    if missing:
        uv = shutil.which("uv")
        if uv and os.environ.get("_SCIFIG_UV_REEXEC") != "1":
            env = dict(os.environ, _SCIFIG_UV_REEXEC="1")
            env.setdefault("MPLBACKEND", "Agg")
            cmd = [
                uv, "run",
                "--with", "numpy",
                "--with", "matplotlib>=3.8",
                "--with", "pillow",
                "--with", "pdfplumber",
                "--with", "scipy",
                "python3", os.path.abspath(__file__), *raw_argv,
            ]
            return subprocess.run(cmd, env=env).returncode
        print(
            f"error: missing {', '.join(missing)} to run .py figures — "
            "install with `pip install numpy matplotlib pillow pdfplumber` or run via `uv run`.",
            file=sys.stderr,
        )
        return 1

    import scifig
    import scifig.export as _sf_export
    import scifig.typstbuild as _sf_typstbuild

    fig_abs = os.path.abspath(a.figure)
    recorded: list[dict] = []
    old_exp_rec = _sf_export._RECORD_RESULTS
    old_typ_rec = _sf_typstbuild._RECORD_RESULTS
    old_emb_typ = _sf_typstbuild.EMBEDDED_TYP
    old_argv = sys.argv
    _sf_export._RECORD_RESULTS = recorded
    _sf_typstbuild._RECORD_RESULTS = recorded
    sys.argv = [fig_abs] + ([a.out] if a.out else [])
    try:
        if journal:
            scifig.use(journal)
        runpy.run_path(fig_abs, run_name="__main__")
    finally:
        sys.argv = old_argv
        _sf_export._RECORD_RESULTS = old_exp_rec
        _sf_typstbuild._RECORD_RESULTS = old_typ_rec
        _sf_typstbuild.EMBEDDED_TYP = old_emb_typ

    if not recorded:
        print(f"error: {a.figure} wrote 0 figures (expected sf.save or sf.typst_figure)", file=sys.stderr)
        return 1

    if a.cvd:
        for res in recorded:
            png_p = res.get("paths", {}).get("png")
            if png_p and "{p}" not in png_p and os.path.exists(png_p):
                cvd_out = os.path.splitext(png_p)[0] + ".cvd.png"
                cvd_montage(png_p, cvd_out)
                print(f"cvd: {cvd_out}")

    all_issues = []
    for res in recorded:
        for i in res.get("issues", []):
            all_issues.append((i.level, i.code, i.msg) if hasattr(i, "level") else tuple(i))
    return 1 if _has_blocking(all_issues, a.strict) else 0


def main(argv=None):
    raw_argv = list(sys.argv[1:] if argv is None else argv)
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("figure", help=".py, .typ, .pdf or .svg")
    ap.add_argument("--out", help="output directory for .py scripts (passed as sys.argv[1]) or output dir/base for .typ")
    ap.add_argument("--png", help="output PNG path (default: next to the input)")
    ap.add_argument("--dpi", type=int, default=300)
    ap.add_argument("--pdf", action="store_true", help="SVG input: also write a PDF next to it")
    ap.add_argument("--cvd", action="store_true", help="also write <name>.cvd.png (color-vision simulation)")
    ap.add_argument("--journal", default=None, help="profile for the lint (default: nature, or the .typ setup)")
    ap.add_argument("--no-render", action="store_true")
    ap.add_argument("--quiet", action="store_true", help="only print problems and output paths")
    ap.add_argument("--strict", action="store_true", help="fail with exit 1 on any ERROR or WARN (not just ERROR)")
    a = ap.parse_args(raw_argv)

    journal = None
    if a.journal:
        try:
            journal = resolve_journal_name(a.journal)
        except KeyError as e:
            print(f"error: {e}", file=sys.stderr)
            return 1

    ext = os.path.splitext(a.figure)[1].lower()
    base = os.path.splitext(a.figure)[0]
    png = a.png or base + ".png"

    if ext == ".py":
        return _run_python_figure(a, raw_argv, journal)

    if ext == ".typ":
        from scifig.typstbuild import compile_typst
        fmts = ("svg", "pdf") if a.no_render else ("svg", "pdf", "png")
        typ_out = None
        if a.out:
            if os.path.isdir(a.out) or a.out.endswith(os.sep):
                os.makedirs(a.out, exist_ok=True)
                typ_out = os.path.join(a.out, os.path.basename(base))
            else:
                typ_out = a.out
        res = compile_typst(a.figure, out=typ_out, formats=fmts, ppi=a.dpi, journal=journal, quiet=a.quiet)
        issues = list(res["issues"]) + _check_siblings(a.figure, ext, res["paths"])
        png = res["paths"].get("png")
        if a.quiet:
            _print_issues(issues)
            print("files: " + ", ".join(res["paths"].values()))
        elif len(issues) > len(res["issues"]):
            _print_issues(issues[len(res["issues"]):])
        if a.cvd and png and "{p}" not in png:
            cvd_out = os.path.splitext(png)[0] + ".cvd.png"
            cvd_montage(png, cvd_out)
            print(f"cvd: {cvd_out}")
        return 1 if _has_blocking(issues, a.strict) else 0

    if ext == ".pdf":
        from scifig.pdflint import lint_pdf
        issues, stats = lint_pdf(a.figure, journal or "nature")
        issues += _check_siblings(a.figure, ext)
        backend = None
        if a.no_render:
            png = None
        else:
            try:
                backend = render_pdf_png(a.figure, png, a.dpi)
            except Exception as e:  # noqa: BLE001
                print(f"[render] {e}")
                png = None
        if a.cvd and png:
            cvd_montage(png, base + ".cvd.png")
        if not a.quiet and stats:
            print(f"pdf: {a.figure}  {stats['size_mm'][0]} x {stats['size_mm'][1]} mm, {stats['texts']} glyphs, "
                  f"font {stats['font_pt'][0] if stats['font_pt'] else '-'}-{stats['font_pt'][1] if stats['font_pt'] else '-'} pt, "
                  f"fonts {dict(stats['fonts'])}, {stats['hue_families']} hue families")
        _print_issues(issues)
        if png:
            print(f"preview: {png}" + (f"  (rendered with {backend})" if backend and not a.quiet else ""))
        if a.cvd and png:
            print(f"cvd: {base}.cvd.png")
        return 1 if _has_blocking(issues, a.strict) else 0

    issues, stats = lint_svg(a.figure, journal or "nature")
    issues += _check_siblings(a.figure, ext)
    backend = None
    if a.no_render:
        png = None
    else:
        try:
            backend = render(a.figure, png=png, pdf=(base + ".pdf") if a.pdf else None, dpi=a.dpi)
        except Exception as e:  # noqa: BLE001
            print(f"[render] {e}")
            png = None
    if a.cvd and png:
        cvd_montage(png, base + ".cvd.png")
    if not a.quiet:
        print(f"svg: {a.figure}  {stats['size_mm'][0]} x {stats['size_mm'][1]} mm, {stats['texts']} text elements, "
              f"font {stats['font_pt'][0] if stats['font_pt'] else '-'}-{stats['font_pt'][1] if stats['font_pt'] else '-'} pt, "
              f"fonts {dict(stats['fonts'])}, {stats['hue_families']} hue families")
    _print_issues(issues)
    if png:
        print(f"preview: {png}" + (f"  (rendered with {backend})" if not a.quiet else ""))
    if a.pdf and backend:
        print(f"pdf: {base}.pdf")
    if a.cvd and png:
        print(f"cvd: {base}.cvd.png")
    return 1 if _has_blocking(issues, a.strict) else 0


if __name__ == "__main__":
    sys.exit(main())
