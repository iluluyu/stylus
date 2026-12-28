"""Automated regression test suite for scifig.

Run from repo root:
    python3 -m unittest discover -s skills/scifig/test -v
"""
from __future__ import annotations

import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
import unittest
import xml.etree.ElementTree as ET

TEST_DIR = os.path.dirname(os.path.abspath(__file__))
SKILL_DIR = os.path.dirname(TEST_DIR)
SCRIPTS_DIR = os.path.join(SKILL_DIR, "scripts")
CHECK_PY = os.path.join(SCRIPTS_DIR, "check.py")
BUNDLE_PY = os.path.join(SCRIPTS_DIR, "bundle.py")
SCIFIG_TYP = os.path.join(SCRIPTS_DIR, "scifig.typ")
EXAMPLES_DIR = os.path.join(SKILL_DIR, "examples")
SYS_PYTHON = "/usr/bin/python3" if os.path.exists("/usr/bin/python3") else sys.executable

sys.path.insert(0, SCRIPTS_DIR)
from scifig.style import JOURNAL_ALIASES, JOURNALS, resolve_journal_name  # noqa: E402
from scifig.svgtools import svg_size_pt  # noqa: E402


PRL_SCHEMATIC_TYP = """\
#import "{scifig_typ}" as sf
#show: sf.setup.with(journal: "prl", width: "single")

#sf.diagram(
  spacing: (18pt, 16pt),
  sf.node((0, 0), [Hamiltonian $H_0$], tone: "primary", name: <h0>),
  sf.node((1, 0), [Pulse $U(t)$], tone: "accent", emphasis: true, name: <u>),
  sf.edge(<h0>, <u>),
)
"""


def _mixed_py_source(scripts_dir: str) -> str:
    return f"""\
#!/usr/bin/env python3
# /// script
# requires-python = ">=3.10"
# dependencies = ["numpy", "matplotlib>=3.8", "pillow", "pdfplumber", "scipy"]
# ///
\"\"\"Compact mixed Python + Typst APS/PRL single-column test figure.\"\"\"
import os, sys
import numpy as np
sys.path.insert(0, {scripts_dir!r})
import scifig as sf

out = sys.argv[1] if len(sys.argv) > 1 else os.path.dirname(os.path.abspath(__file__))
sf.use("prl")
colors = sf.method_colors(["Baseline", "Ours"], highlight="Ours")
x = np.linspace(0.0, 8.0, 80)
fig, ax = sf.subplots(width="single", height=52)
y1 = 0.25 + 0.70 * np.exp(-0.25 * x)
y2 = 0.04 + 0.70 * np.exp(-0.70 * x)
ax.plot(x, y1, color=colors["Baseline"], lw=1.0, label="Baseline")
ax.plot(x, y2, color=colors["Ours"], lw=1.4, label="Ours")
ax.set_xlabel("Time $t$ (ms)"); ax.set_ylabel("Infidelity"); ax.set_ylim(0, 1.05)
sf.direct_labels(ax, [("Baseline", x[-1], y1[-1], colors["Baseline"]), ("Ours", x[-1], y2[-1], colors["Ours"])])
panel_svg = sf.save(fig, os.path.join(out, "panel"))["paths"]["svg"]
LAYOUT = r'''
#import "scifig.typ" as sf
#show: sf.setup.with(journal: "prl", width: "single")
#let top = sf.diagram(
  spacing: (16pt, 14pt),
  sf.node((0, 0), [Init $rho_0$], tone: "primary", name: <a0>),
  sf.node((1, 0), [Control $U_theta$], tone: "accent", emphasis: true, name: <a1>),
  sf.edge(<a0>, <a1>),
)
#sf.panel("a", top)
#v(4pt)
#sf.panel("b", image("panel.svg"))
'''
sf.typst_figure(LAYOUT, os.path.join(out, "fig_prl_mixed"), files={{"panel.svg": panel_svg}})
"""


class TestScifig(unittest.TestCase):
    def test_00_journal_aliases(self):
        self.assertIn("aps", JOURNALS)
        aps = JOURNALS["aps"]
        self.assertAlmostEqual(aps.widths["single"], 86.0)
        self.assertAlmostEqual(aps.widths["onehalf"], 129.0)
        self.assertAlmostEqual(aps.widths["double"], 178.0)
        self.assertAlmostEqual(aps.max_height, 225.0)
        for alias in ("prl", "pra", "prb", "prc", "prd", "pre", "prx", "prresearch", "rmp"):
            self.assertEqual(resolve_journal_name(alias), "aps")
            self.assertEqual(resolve_journal_name(alias.upper()), "aps")
        self.assertEqual(resolve_journal_name("iclr"), "neurips")
        self.assertEqual(resolve_journal_name("iccv"), "cvpr")
        self.assertEqual(resolve_journal_name("eccv"), "cvpr")
        self.assertEqual(JOURNAL_ALIASES["prl"], "aps")
        with self.assertRaises(KeyError):
            resolve_journal_name("nonexistent_journal_xyz")

    def test_01_typst_zero_dep_prl_and_flowchart(self):
        """Zero-dep Typst & SVG compile + lint (--strict) on PRL schematic and fig_flowchart.typ."""
        with tempfile.TemporaryDirectory(prefix="scifig-test-typ-") as tmp:
            typ_path = os.path.join(tmp, "prl_schematic.typ")
            rel_lib = os.path.relpath(SCIFIG_TYP, tmp).replace(os.sep, "/")
            with open(typ_path, "w", encoding="utf-8") as fh:
                fh.write(PRL_SCHEMATIC_TYP.format(scifig_typ=rel_lib))

            r = subprocess.run(
                [SYS_PYTHON, CHECK_PY, typ_path, "--strict"],
                capture_output=True, text=True,
            )
            self.assertEqual(r.returncode, 0, f"stdout:\n{r.stdout}\nstderr:\n{r.stderr}")

            base = os.path.splitext(typ_path)[0]
            for ext in (".svg", ".pdf", ".png"):
                self.assertTrue(os.path.exists(base + ext), f"missing {base + ext}")

            root = ET.parse(base + ".svg").getroot()
            wpt, _, _ = svg_size_pt(root)
            wmm = wpt * 25.4 / 72.0
            self.assertAlmostEqual(wmm, 86.0, delta=0.2)

            # Also compile examples/fig_flowchart.typ into tmp (do not dirty examples/)
            flow_out = os.path.join(tmp, "flow_out")
            os.makedirs(flow_out, exist_ok=True)
            r2 = subprocess.run(
                [SYS_PYTHON, CHECK_PY, os.path.join(EXAMPLES_DIR, "fig_flowchart.typ"),
                 "--out", flow_out, "--strict"],
                capture_output=True, text=True,
            )
            self.assertEqual(r2.returncode, 0, f"stdout:\n{r2.stdout}\nstderr:\n{r2.stderr}")
            for ext in (".svg", ".pdf", ".png"):
                self.assertTrue(os.path.exists(os.path.join(flow_out, "fig_flowchart" + ext)))

    def test_02_stale_deliverable_strict_gate(self):
        """Outdated sibling .svg relative to .pdf must exit 1 with stale-deliverable + ACTION REQUIRED."""
        with tempfile.TemporaryDirectory(prefix="scifig-test-stale-") as tmp:
            typ_path = os.path.join(tmp, "prl_stale.typ")
            rel_lib = os.path.relpath(SCIFIG_TYP, tmp).replace(os.sep, "/")
            with open(typ_path, "w", encoding="utf-8") as fh:
                fh.write(PRL_SCHEMATIC_TYP.format(scifig_typ=rel_lib))

            r0 = subprocess.run(
                [SYS_PYTHON, CHECK_PY, typ_path, "--strict"],
                capture_output=True, text=True,
            )
            self.assertEqual(r0.returncode, 0, r0.stdout + r0.stderr)

            base = os.path.splitext(typ_path)[0]
            svg_p, pdf_p = base + ".svg", base + ".pdf"
            now = time.time()
            os.utime(svg_p, (now - 120, now - 120))
            os.utime(pdf_p, (now, now))

            r1 = subprocess.run(
                [SYS_PYTHON, CHECK_PY, pdf_p, "--journal", "prl", "--no-render", "--strict"],
                capture_output=True, text=True,
            )
            combined = r1.stdout + r1.stderr
            self.assertEqual(r1.returncode, 1, f"expected exit 1, got {r1.returncode}:\n{combined}")
            self.assertIn("stale-deliverable", combined)
            self.assertIn("ACTION REQUIRED", combined)

    def test_03_py_mixed_execution_and_unpacked_svg(self):
        """Run mixed Python + Typst figure via /usr/bin/python3 check.py (auto-uv fallback)."""
        with tempfile.TemporaryDirectory(prefix="scifig-test-py-") as tmp:
            fig_py = os.path.join(tmp, "fig_mixed.py")
            out_dir = os.path.join(tmp, "out")
            with open(fig_py, "w", encoding="utf-8") as fh:
                fh.write(_mixed_py_source(SCRIPTS_DIR))

            r = subprocess.run(
                [SYS_PYTHON, CHECK_PY, fig_py, "--out", out_dir, "--strict"],
                capture_output=True, text=True,
            )
            self.assertEqual(r.returncode, 0, f"stdout:\n{r.stdout}\nstderr:\n{r.stderr}")

            comp_svg = os.path.join(out_dir, "fig_prl_mixed.svg")
            comp_pdf = os.path.join(out_dir, "fig_prl_mixed.pdf")
            comp_png = os.path.join(out_dir, "fig_prl_mixed.png")
            for p in (comp_svg, comp_pdf, comp_png):
                self.assertTrue(os.path.exists(p), f"missing {p}")

            # Composite SVG: 0 <image> tags and > 0 <text> elements (unpacked!)
            root = ET.parse(comp_svg).getroot()
            wpt, _, _ = svg_size_pt(root)
            self.assertAlmostEqual(wpt * 25.4 / 72.0, 86.0, delta=0.2)
            images = [el for el in root.iter() if el.tag.split("}")[-1] == "image"]
            texts = [el for el in root.iter() if el.tag.split("}")[-1] == "text"]
            self.assertEqual(len(images), 0, f"expected 0 <image> tags in composite SVG, found {len(images)}")
            self.assertGreater(len(texts), 0, "expected > 0 <text> elements in composite SVG")

            # Composite PDF: passes lint_pdf with real embedded glyphs
            pdf_check_code = (
                f"import json, sys; sys.path.insert(0, {SCRIPTS_DIR!r}); "
                "from scifig.pdflint import lint_pdf; "
                f"issues, stats = lint_pdf({comp_pdf!r}, journal='prl'); "
                "print(json.dumps({'issues': issues, 'stats': stats}))"
            )
            uv = shutil.which("uv")
            if uv:
                pr = subprocess.run(
                    [uv, "run", "--with", "pdfplumber", "python3", "-c", pdf_check_code],
                    capture_output=True, text=True,
                )
            else:
                pr = subprocess.run([SYS_PYTHON, "-c", pdf_check_code], capture_output=True, text=True)
            self.assertEqual(pr.returncode, 0, f"pdf lint subprocess failed:\n{pr.stdout}\n{pr.stderr}")
            data = json.loads(pr.stdout.strip().splitlines()[-1])
            blocking = [i for i in data["issues"] if i[0] in ("ERROR", "WARN")]
            self.assertEqual(blocking, [], f"unexpected PDF lint issues: {blocking}")
            self.assertGreater(data["stats"]["texts"], 0, "expected real embedded glyphs in composite PDF")
            self.assertAlmostEqual(data["stats"]["size_mm"][0], 86.0, delta=0.2)

    def test_04_standalone_bundle_typ_and_py(self):
        """Bundle .typ and .py into standalone/, verify PEP 723 preserved, and pass check.py --strict."""
        with tempfile.TemporaryDirectory(prefix="scifig-test-bundle-") as tmp:
            src_typ = os.path.join(tmp, "prl_src.typ")
            rel_lib = os.path.relpath(SCIFIG_TYP, tmp).replace(os.sep, "/")
            with open(src_typ, "w", encoding="utf-8") as fh:
                fh.write(PRL_SCHEMATIC_TYP.format(scifig_typ=rel_lib))

            src_py = os.path.join(tmp, "mixed_src.py")
            with open(src_py, "w", encoding="utf-8") as fh:
                fh.write(_mixed_py_source(SCRIPTS_DIR))

            standalone_dir = os.path.join(tmp, "standalone")
            os.makedirs(standalone_dir, exist_ok=True)
            rb = subprocess.run(
                [SYS_PYTHON, BUNDLE_PY, src_typ, src_py, "-o", standalone_dir],
                capture_output=True, text=True,
            )
            self.assertEqual(rb.returncode, 0, f"bundle failed:\n{rb.stdout}\n{rb.stderr}")

            bundled_typ = os.path.join(standalone_dir, "prl_src.typ")
            bundled_py = os.path.join(standalone_dir, "mixed_src.py")
            self.assertTrue(os.path.exists(bundled_typ))
            self.assertTrue(os.path.exists(bundled_py))

            # Verify PEP 723 header preserved at top of bundled .py
            with open(bundled_py, encoding="utf-8") as fh:
                py_head = fh.read(400)
            self.assertTrue(py_head.startswith("#!/usr/bin/env python3\n# /// script\n"),
                            f"PEP 723 header not preserved at top:\n{py_head}")
            self.assertIn("matplotlib>=3.8", py_head)
            self.assertIn("# ///\n", py_head)

            # Verify bundled .typ passes check.py --strict
            rt = subprocess.run(
                [SYS_PYTHON, CHECK_PY, bundled_typ, "--strict"],
                capture_output=True, text=True,
            )
            self.assertEqual(rt.returncode, 0, f"bundled .typ failed:\n{rt.stdout}\n{rt.stderr}")

            # Verify bundled .py passes check.py --strict
            py_out = os.path.join(tmp, "bundled_py_out")
            rp = subprocess.run(
                [SYS_PYTHON, CHECK_PY, bundled_py, "--out", py_out, "--strict"],
                capture_output=True, text=True,
            )
            self.assertEqual(rp.returncode, 0, f"bundled .py failed:\n{rp.stdout}\n{rp.stderr}")
            self.assertTrue(os.path.exists(os.path.join(py_out, "fig_prl_mixed.svg")))
            self.assertTrue(os.path.exists(os.path.join(py_out, "fig_prl_mixed.pdf")))


if __name__ == "__main__":
    unittest.main()
