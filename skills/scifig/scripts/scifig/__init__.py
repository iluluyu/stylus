"""scifig — publication-grade vector figures for algorithm & optimization papers (Python + Typst).

    import sys; sys.path.insert(0, "<skill>/scripts")
    import scifig as sf
    sf.use("nature")
    fig, ax = sf.subplots(width="single", height=55)
    colors = sf.method_colors(["Adam", "SGD", "Ours"], highlight="Ours")
    sf.convergence(ax, runs, colors=colors, highlight="Ours")
    sf.save(fig, "figures/fig2")          # -> fig2.svg / .pdf / .png + lint report

Schematics are Typst (scripts/scifig.typ); build them with sf.compile_typst("fig1.typ") or, for a
layout kept inside a Python script, sf.typst_figure(SOURCE, "figures/fig1", files={...}).
"""
from __future__ import annotations

import importlib

__version__ = "2.0.0"

_EXPORTS: dict[str, str] = {
    # style
    "use": ".style",
    "journal": ".style",
    "JOURNALS": ".style",
    "JOURNAL_ALIASES": ".style",
    "resolve_journal_name": ".style",
    "figsize": ".style",
    "subplots": ".style",
    "mosaic": ".style",
    "panel_labels": ".style",
    "MM": ".style",
    "width_mm": ".style",
    "available_sans": ".style",
    "export_mplstyle": ".style",
    # palette
    "PALETTES": ".palette",
    "ACCENT": ".palette",
    "INK": ".palette",
    "NEUTRALS": ".palette",
    "palette": ".palette",
    "method_colors": ".palette",
    "cmap": ".palette",
    "tint": ".palette",
    "shade": ".palette",
    "mix": ".palette",
    "readable": ".palette",
    "palette_report": ".palette",
    "text_color_for": ".palette",
    # plots
    "convergence": ".plots",
    "rate_guide": ".plots",
    "slope_triangle": ".plots",
    "performance_profile": ".plots",
    "pareto": ".plots",
    "landscape": ".plots",
    "ablation": ".plots",
    "grouped_bars": ".plots",
    "heatmap": ".plots",
    "cd_diagram": ".plots",
    "critical_difference": ".plots",
    "average_ranks": ".plots",
    "tradeoff": ".plots",
    "dist": ".plots",
    "direct_labels": ".plots",
    "better_arrow": ".plots",
    "inset_zoom": ".plots",
    "tidy_log": ".plots",
    # export
    "save": ".export",
    "assign_ids": ".export",
    "unclip": ".export",
    # lint
    "lint_figure": ".lint",
    "report": ".lint",
    # typstbuild
    "compile_typst": ".typstbuild",
    "typst_figure": ".typstbuild",
    "library_source": ".typstbuild",
    # pdflint
    "lint_pdf": ".pdflint",
    # svgtools
    "tidy_svg": ".svgtools",
    "unpack_embedded_svgs": ".svgtools",
    "lint_svg": ".svgtools",
}

__all__ = [*_EXPORTS.keys(), "__version__"]


def __getattr__(name: str):
    if name in _EXPORTS:
        mod = importlib.import_module(_EXPORTS[name], __name__)
        val = getattr(mod, name)
        globals()[name] = val
        return val
    raise AttributeError(f"module {__name__!r} has no attribute {name!r}")


def __dir__():
    return sorted(set(globals()) | set(__all__))
