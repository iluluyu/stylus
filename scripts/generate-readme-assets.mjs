#!/usr/bin/env node
// Deterministic zero-dependency SVG schematic generator for stylus READMEs.
// Built on scifig visual grammar (true G2 curvature-continuous squircles ported from
// skills/scifig/scripts/scifig.typ, stealth arrowheads, near-black ink, single focal
// vermillion accent) and Apple minimalist Swiss grid geometry.

import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ASSETS_DIR = resolve(ROOT, "assets");

const FONT_SANS =
  "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', 'Noto Sans CJK SC', Helvetica, Arial, sans-serif";
const FONT_MONO =
  "ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, 'Liberation Mono', monospace";

// Exact G2 smooth-corner construction ported from skills/scifig/scripts/scifig.typ (_g2-corner & squircle-segments).
const G2_SCALE = 1.3;

function g2CornerSegments(P, r, sm) {
  const deg = Math.PI / 180;
  const am = 90 * deg * (1 - sm);
  const arc = Math.sin(am / 2) * r * Math.SQRT2;
  const alpha = (90 * deg - am) / 2;
  const p34 = r * Math.tan(alpha / 2);
  const beta = 45 * deg * sm;
  const c = p34 * Math.cos(beta);
  const d = c * Math.tan(beta);
  const b = (P - arc - c - d) / 3;
  const a = 2 * b;
  const k = (4 / 3) * Math.tan(am / 4) * r;
  const Ax = -P + a + b + c;
  const Ay = d;
  const Bx = Ax + arc;
  const By = Ay + arc;
  return [
    [[-P, 0], [-P + a, 0], [-P + a + b, 0], [Ax, Ay]],
    [
      [Ax, Ay],
      [Ax + k * Math.cos(beta), Ay + k * Math.sin(beta)],
      [Bx - k * Math.sin(beta), By - k * Math.cos(beta)],
      [Bx, By],
    ],
    [[Bx, By], [Bx + d, By + c], [Bx + d, By + b + c], [0, P]],
  ];
}

function fmt(n) {
  return Number(n.toFixed(2));
}

function g2RectPath(x, y, w, h, visualRadius, smoothing = 0.6) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const half = Math.min(w, h) / 2;
  const r = Math.min(visualRadius * G2_SCALE, half);
  if (r <= 0.01) {
    return `M ${fmt(x)} ${fmt(y)} H ${fmt(x + w)} V ${fmt(y + h)} H ${fmt(x)} Z`;
  }
  const sm = Math.max(0, Math.min(smoothing, half / r - 1));
  const segs = g2CornerSegments((1 + sm) * r, r, sm);
  const corners = [
    [w / 2, -h / 2, ([px, py]) => [px, py]],
    [w / 2, h / 2, ([px, py]) => [-py, px]],
    [-w / 2, h / 2, ([px, py]) => [-px, -py]],
    [-w / 2, -h / 2, ([px, py]) => [py, -px]],
  ];
  const all = [];
  for (const [ox, oy, rot] of corners) {
    for (const seg of segs) {
      all.push(
        seg.map((pt) => {
          const [qx, qy] = rot(pt);
          return [cx + ox + qx, cy + oy + qy];
        })
      );
    }
  }
  const d = [];
  all.forEach(([p0, c1, c2, p1], i) => {
    if (i === 0) {
      d.push(`M ${fmt(p0[0])} ${fmt(p0[1])}`);
    } else {
      const prev = all[i - 1][3];
      if (Math.abs(prev[0] - p0[0]) + Math.abs(prev[1] - p0[1]) > 0.01) {
        d.push(`L ${fmt(p0[0])} ${fmt(p0[1])}`);
      }
    }
    d.push(`C ${fmt(c1[0])} ${fmt(c1[1])}, ${fmt(c2[0])} ${fmt(c2[1])}, ${fmt(p1[0])} ${fmt(p1[1])}`);
  });
  d.push("Z");
  return d.join(" ");
}

function g2El(x, y, w, h, r, attrs = "") {
  return `<path d="${g2RectPath(x, y, w, h, r)}" ${attrs}/>`;
}

// Orthogonal polyline with smooth quadratic rounded corners (radius cr).
function orthoRoundedPath(points, cr = 9) {
  if (points.length < 2) return "";
  const d = [`M ${fmt(points[0][0])} ${fmt(points[0][1])}`];
  for (let i = 1; i < points.length - 1; i++) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    const [x2, y2] = points[i + 1];
    const vx1 = x1 - x0;
    const vy1 = y1 - y0;
    const len1 = Math.hypot(vx1, vy1);
    const vx2 = x2 - x1;
    const vy2 = y2 - y1;
    const len2 = Math.hypot(vx2, vy2);
    const r = Math.min(cr, len1 / 2, len2 / 2);
    const sx = x1 - (vx1 / len1) * r;
    const sy = y1 - (vy1 / len1) * r;
    const ex = x1 + (vx2 / len2) * r;
    const ey = y1 + (vy2 / len2) * r;
    d.push(`L ${fmt(sx)} ${fmt(sy)} Q ${fmt(x1)} ${fmt(y1)} ${fmt(ex)} ${fmt(ey)}`);
  }
  const last = points[points.length - 1];
  d.push(`L ${fmt(last[0])} ${fmt(last[1])}`);
  return d.join(" ");
}

// Calm Apple + scifig Okabe-Ito palette: borderless sheet, near-black ink, single vermillion accent.
const THEMES = {
  light: {
    sheetFill: "#FFFFFF",
    groupFill: "#F4F6F9",
    divider: "#E1E6EE",
    nodeFill: "#FFFFFF",
    nodeStroke: "#D4DCE6",
    ink: "#1D1D1F",
    statusInk: "#4B5565",
    muted: "#5E6775",
    edge: "#555F6E",
    blue: "#1A5FA0",
    blueFill: "#EFF6FC",
    blueStroke: "#9BC0E4",
    teal: "#118C6E",
    accent: "#CF5B2A",
    accentFill: "#FDF1EB",
    accentStroke: "#D4693B",
  },
  dark: {
    sheetFill: "#0D1117",
    groupFill: "#151C26",
    divider: "#253041",
    nodeFill: "#1C2431",
    nodeStroke: "#303C4F",
    ink: "#F2F5F8",
    statusInk: "#A8B3C4",
    muted: "#939FB0",
    edge: "#8C98AA",
    blue: "#63A7EB",
    blueFill: "#172538",
    blueStroke: "#3A6B9E",
    teal: "#39C6A7",
    accent: "#EE7D4D",
    accentFill: "#281A16",
    accentStroke: "#D96F42",
  },
};

const COPY = {
  "zh-CN": {
    overview: {
      aria: "stylus 三层九项技能架构与共享工作区示意图",
      g1: "写作",
      g2: "视觉与演示",
      g3: "预览与审阅",
      writing: [
        ["qpaper", "LaTeX · REVTeX", false],
        ["scientific-paper-writing", "期刊论文", false],
        ["math-writing", "定理 · 证明", false],
        ["clear-writing", "简明写作", false],
      ],
      visual: [
        ["scifig", "Python · Typst", false],
        ["design", "canvas.json", true],
        ["slides", "deck.json", true],
      ],
      review: [
        ["markdown-preview", "MarkInk", false],
        ["tex-preview", "TeXInk", false],
      ],
      deskMeta: "SyncTeX  ·  Git 历史  ·  实时 SSE",
      workspaceNote: "ROADMAP.md  ·  canvas.json  ·  rev/history.git",
    },
    collab: {
      aria: "stylus 三态人机审阅回路示意图",
      noteTitle: "浏览器批注",
      qaTitle: "线程内答复",
      qaSub: "不改动正文",
      editTitle: "自下而上改稿",
      editSub: "同步图表与编译",
      sse: "SSE 推送",
      repliedTitle: "待确认回复",
      confirm: "确认",
      resolvedTitle: "已解决",
      loop: "追问自动重开",
    },
  },
  "en-US": {
    overview: {
      aria: "stylus three-layer skill architecture and shared workspace",
      g1: "Writing",
      g2: "Visuals & Decks",
      g3: "Preview & Review",
      writing: [
        ["qpaper", "LaTeX · REVTeX", false],
        ["scientific-paper-writing", "Journals", false],
        ["math-writing", "Proofs · notation", false],
        ["clear-writing", "Plain prose", false],
      ],
      visual: [
        ["scifig", "Python · Typst", false],
        ["design", "canvas.json", true],
        ["slides", "deck.json", true],
      ],
      review: [
        ["markdown-preview", "MarkInk", false],
        ["tex-preview", "TeXInk", false],
      ],
      deskMeta: "SyncTeX · Git history · Live SSE",
      workspaceNote: "ROADMAP.md  ·  canvas.json  ·  rev/history.git",
    },
    collab: {
      aria: "stylus three-state review loop",
      noteTitle: "Browser Note",
      qaTitle: "Reply in Thread",
      qaSub: "no source edit",
      editTitle: "Revise & Verify",
      editSub: "sync figures & build",
      sse: "Live SSE",
      repliedTitle: "In-Tab Reply",
      confirm: "confirm",
      resolvedTitle: "Closed",
      loop: "follow-up reopens",
    },
  },
};

function esc(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function defs(t) {
  return `<defs>
  <marker id="sf-arr" viewBox="0 0 10 8" refX="7.8" refY="4" markerWidth="6" markerHeight="5" orient="auto-start-reverse">
    <path d="M 0.6 1.1 L 8.6 4 L 0.6 6.9 L 2.3 4 Z" fill="${t.edge}"/>
  </marker>
  <marker id="sf-acc" viewBox="0 0 10 8" refX="7.8" refY="4" markerWidth="6" markerHeight="5" orient="auto-start-reverse">
    <path d="M 0.6 1.1 L 8.6 4 L 0.6 6.9 L 2.3 4 Z" fill="${t.accent}"/>
  </marker>
  <marker id="sf-acc-sm" viewBox="0 0 10 8" refX="7.8" refY="4" markerWidth="4.8" markerHeight="4" orient="auto-start-reverse">
    <path d="M 0.6 1.1 L 8.6 4 L 0.6 6.9 L 2.3 4 Z" fill="${t.accent}"/>
  </marker>
</defs>`;
}

function groupHeader(x, y, dotColor, label, t, rightMono = "") {
  const parts = [
    g2El(x, y - 8, 7, 7, 1.8, `fill="${dotColor}"`),
    `<text x="${x + 12.5}" y="${y}" font-family="${FONT_SANS}" font-size="12" font-weight="600" fill="${t.ink}">${esc(label)}</text>`,
  ];
  if (rightMono) {
    parts.push(
      `<text x="${rightMono.x}" y="${y}" text-anchor="end" font-family="${FONT_MONO}" font-size="10.5" fill="${t.muted}">${esc(rightMono.text)}</text>`
    );
  }
  return parts.join("\n");
}

function skillCard(x, y, w, h, name, tag, monoTag, t) {
  const tagFont = monoTag ? FONT_MONO : FONT_SANS;
  const tagSize = monoTag ? "10.5" : "10.8";
  return [
    g2El(x, y, w, h, 6.2, `fill="${t.nodeFill}" stroke="${t.nodeStroke}" stroke-width="1"`),
    `<text x="${x + 13}" y="${y + 23.5}" font-family="${FONT_MONO}" font-size="11.5" font-weight="600" fill="${t.ink}">${esc(name)}</text>`,
    `<text x="${x + w - 13}" y="${y + 23.5}" text-anchor="end" font-family="${tagFont}" font-size="${tagSize}" fill="${t.muted}">${esc(tag)}</text>`,
  ].join("\n");
}

function renderOverviewSvg(lang, themeName) {
  const t = THEMES[themeName];
  const c = COPY[lang].overview;
  const W = 920;
  const H = 288;

  // Swiss 4-row grid: all 9 skill cards share identical height (39px), radius (6.2), padding, and row Ys.
  const rowsY = [46, 105, 164, 223]; // card centers: 65.5, 124.5, 183.5, 242.5; Row 3 bottom = 262
  const nh = 39;
  const pad = 13;

  const gy = 12;
  const g1 = { x: 12, w: 304, h: 264 }; // bottom = 276 (exact symmetric 12px outer margin on all 4 sides)
  const g2 = { x: 370, w: 238, h: 205 }; // bottom = 217 (54px gutter, 14px below Row 2 bottom 203)
  const g3 = { x: 662, w: 246, h: 205 }; // bottom = 217 (54px gutter, right margin = 12)

  const out = [];
  out.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(c.aria)}">`
  );
  out.push(defs(t));

  // Borderless outer sheet (blends cleanly into GitHub Light #FFFFFF & Dark #0D1117)
  out.push(g2El(0, 0, W, H, 12, `fill="${t.sheetFill}"`));

  // Three soft-tinted G2 group fields
  out.push(g2El(g1.x, gy, g1.w, g1.h, 9.5, `fill="${t.groupFill}"`));
  out.push(g2El(g2.x, gy, g2.w, g2.h, 9.5, `fill="${t.groupFill}"`));
  out.push(g2El(g3.x, gy, g3.w, g3.h, 9.5, `fill="${t.groupFill}"`));

  // Group headers (cool-to-warm micro dots: blue -> teal -> vermillion)
  out.push(
    groupHeader(g1.x + pad + 2, gy + 22, t.blue, c.g1, t, {
      x: g1.x + g1.w - pad - 2,
      text: ".tex · .md",
    })
  );
  out.push(groupHeader(g2.x + pad + 2, gy + 22, t.teal, c.g2, t));
  out.push(
    groupHeader(g3.x + pad + 2, gy + 22, t.accent, c.g3, t, {
      x: g3.x + g3.w - pad - 2,
      text: ".md · .tex",
    })
  );

  // Group 1: 4 uniform skill cards
  c.writing.forEach(([name, tag, mono], i) => {
    out.push(skillCard(g1.x + pad, rowsY[i], g1.w - 2 * pad, nh, name, tag, mono, t));
  });

  // Group 2: 3 uniform skill cards
  c.visual.forEach(([name, tag, mono], i) => {
    out.push(skillCard(g2.x + pad, rowsY[i], g2.w - 2 * pad, nh, name, tag, mono, t));
  });

  // Group 3: 2 uniform skill cards + unboxed footer capability line in Row 2 (keeps strict 9-card visual count)
  c.review.forEach(([name, tag, mono], i) => {
    out.push(skillCard(g3.x + pad, rowsY[i], g3.w - 2 * pad, nh, name, tag, mono, t));
  });
  const metaY = rowsY[2];
  out.push(
    `<line x1="${g3.x + pad + 6}" y1="${metaY - 3}" x2="${g3.x + g3.w - pad - 6}" y2="${metaY - 3}" stroke="${t.divider}" stroke-width="1"/>`
  );
  out.push(
    `<text x="${g3.x + g3.w / 2}" y="${metaY + 27}" text-anchor="middle" font-family="${FONT_SANS}" font-size="10.5" fill="${t.muted}">${esc(c.deskMeta)}</text>`
  );

  // Direct card-to-card vector artifact flows on Row 0 (cy = 65.5)
  const r0Cy = rowsY[0] + nh / 2;
  // scifig -> qpaper (.pdf)
  out.push(
    `<line x1="${g2.x + pad}" y1="${r0Cy}" x2="${g1.x + g1.w - pad + 4}" y2="${r0Cy}" stroke="${t.edge}" stroke-width="1.15" marker-end="url(#sf-arr)"/>`
  );
  out.push(
    `<text x="${(g1.x + g1.w + g2.x) / 2}" y="${r0Cy - 7}" text-anchor="middle" font-family="${FONT_MONO}" font-size="10.5" fill="${t.muted}">.pdf</text>`
  );

  // scifig -> markdown-preview (.svg)
  out.push(
    `<line x1="${g2.x + g2.w - pad}" y1="${r0Cy}" x2="${g3.x + pad - 4}" y2="${r0Cy}" stroke="${t.edge}" stroke-width="1.15" marker-end="url(#sf-arr)"/>`
  );
  out.push(
    `<text x="${(g2.x + g2.w + g3.x) / 2}" y="${r0Cy - 7}" text-anchor="middle" font-family="${FONT_MONO}" font-size="10.5" fill="${t.muted}">.svg</text>`
  );

  // Single focal accent bar: designs/ shared workspace, bottom-aligned flush with Group 1 (y = 240..276)
  const dx = g2.x;
  const dw = g3.x + g3.w - g2.x;
  const dh = 36;
  const dy = gy + g1.h - dh; // 276 - 36 = 240 (23px clean corridor below 217)
  out.push(
    g2El(dx, dy, dw, dh, 7, `fill="${t.accentFill}" stroke="${t.accentStroke}" stroke-width="1.3"`)
  );
  out.push(
    `<text x="${dx + 16}" y="${dy + 22}" font-family="${FONT_MONO}" font-size="12" font-weight="700" fill="${t.ink}">designs/</text>`
  );
  out.push(
    `<text x="${dx + dw - 16}" y="${dy + 22}" text-anchor="end" font-family="${FONT_MONO}" font-size="10.8" fill="${t.muted}">${esc(c.workspaceNote)}</text>`
  );

  // Bidirectional read/write connectors between Visuals / Review and shared designs/ workspace
  for (const cx of [g2.x + g2.w / 2, g3.x + g3.w / 2]) {
    out.push(
      `<line x1="${cx}" y1="${gy + g2.h + 3.6}" x2="${cx}" y2="${dy - 4.2}" stroke="${t.accent}" stroke-width="1.1" marker-start="url(#sf-acc-sm)" marker-end="url(#sf-acc-sm)"/>`
    );
  }

  out.push(`</svg>\n`);
  return out.join("\n");
}

function renderCollabSvg(lang, themeName) {
  const t = THEMES[themeName];
  const c = COPY[lang].collab;
  const W = 920;
  const H = 196;

  const cy = 78;
  const topY = 42;
  const botY = 114;

  const out = [];
  out.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(c.aria)}">`
  );
  out.push(defs(t));

  // Borderless outer sheet
  out.push(g2El(0, 0, W, H, 12, `fill="${t.sheetFill}"`));

  // Node 1: Browser Note + state `open` (x = 22..186, w = 164, h = 50)
  const n1 = { x: 22, y: cy - 25, w: 164, h: 50 };
  out.push(g2El(n1.x, n1.y, n1.w, n1.h, 6.5, `fill="${t.nodeFill}" stroke="${t.nodeStroke}" stroke-width="1.1"`));
  out.push(
    `<text x="${n1.x + n1.w / 2}" y="${n1.y + 21}" text-anchor="middle" font-family="${FONT_SANS}" font-size="12" font-weight="600" fill="${t.ink}">${esc(c.noteTitle)}</text>`
  );
  out.push(
    `<text x="${n1.x + n1.w / 2}" y="${n1.y + 37.5}" text-anchor="middle" font-family="${FONT_MONO}" font-size="10.8" fill="${t.statusInk}">open</text>`
  );

  // Tangential uniform-grey Y-fork from Node 1 -> Top (Q&A) & Bottom (Edit)
  const stemEndX = 214;
  const forkX = 224;
  const bX = 262;
  const bW = 204;
  const bH = 46;
  out.push(`<line x1="${n1.x + n1.w}" y1="${cy}" x2="${stemEndX}" y2="${cy}" stroke="${t.edge}" stroke-width="1.15"/>`);
  out.push(
    `<path d="M ${stemEndX} ${cy} Q ${forkX} ${cy} ${forkX} ${cy - 10} L ${forkX} ${topY + 10} Q ${forkX} ${topY} ${forkX + 10} ${topY} L ${bX - 4} ${topY}" fill="none" stroke="${t.edge}" stroke-width="1.15" marker-end="url(#sf-arr)"/>`
  );
  out.push(
    `<path d="M ${stemEndX} ${cy} Q ${forkX} ${cy} ${forkX} ${cy + 10} L ${forkX} ${botY - 10} Q ${forkX} ${botY} ${forkX + 10} ${botY} L ${bX - 4} ${botY}" fill="none" stroke="${t.edge}" stroke-width="1.15" marker-end="url(#sf-arr)"/>`
  );

  // Top Branch: Reply in Thread (neutral G2 node)
  out.push(g2El(bX, topY - bH / 2, bW, bH, 6.5, `fill="${t.nodeFill}" stroke="${t.nodeStroke}" stroke-width="1"`));
  out.push(
    `<text x="${bX + bW / 2}" y="${topY - 3}" text-anchor="middle" font-family="${FONT_SANS}" font-size="12" font-weight="600" fill="${t.ink}">${esc(c.qaTitle)}</text>`
  );
  out.push(
    `<text x="${bX + bW / 2}" y="${topY + 13}" text-anchor="middle" font-family="${FONT_SANS}" font-size="10.5" fill="${t.muted}">${esc(c.qaSub)}</text>`
  );

  // Bottom Branch: Revise & Verify (single focal vermillion emphasis G2 node)
  out.push(
    g2El(bX, botY - bH / 2, bW, bH, 6.5, `fill="${t.accentFill}" stroke="${t.accentStroke}" stroke-width="1.35"`)
  );
  out.push(
    `<text x="${bX + bW / 2}" y="${botY - 3}" text-anchor="middle" font-family="${FONT_SANS}" font-size="12" font-weight="700" fill="${t.ink}">${esc(c.editTitle)}</text>`
  );
  out.push(
    `<text x="${bX + bW / 2}" y="${botY + 13}" text-anchor="middle" font-family="${FONT_SANS}" font-size="10.5" fill="${t.muted}">${esc(c.editSub)}</text>`
  );

  // Tangential uniform-grey Y-merge -> SSE push -> Node 3 (replied)
  const joinX = 498;
  const mergeStartX = 508;
  const n3X = 576;
  const n3W = 152;
  out.push(
    `<path d="M ${bX + bW} ${topY} L ${joinX - 10} ${topY} Q ${joinX} ${topY} ${joinX} ${topY + 10} L ${joinX} ${cy - 10} Q ${joinX} ${cy} ${mergeStartX} ${cy}" fill="none" stroke="${t.edge}" stroke-width="1.15"/>`
  );
  out.push(
    `<path d="M ${bX + bW} ${botY} L ${joinX - 10} ${botY} Q ${joinX} ${botY} ${joinX} ${botY - 10} L ${joinX} ${cy + 10} Q ${joinX} ${cy} ${mergeStartX} ${cy}" fill="none" stroke="${t.edge}" stroke-width="1.15"/>`
  );
  out.push(
    `<line x1="${mergeStartX}" y1="${cy}" x2="${n3X - 4}" y2="${cy}" stroke="${t.edge}" stroke-width="1.15" marker-end="url(#sf-arr)"/>`
  );
  out.push(
    `<text x="${(mergeStartX + n3X) / 2}" y="${cy - 8}" text-anchor="middle" font-family="${FONT_SANS}" font-size="10.5" fill="${t.muted}">${esc(c.sse)}</text>`
  );

  // Node 3: In-Tab Reply + state `replied` (calm primary blue G2 node)
  out.push(
    g2El(n3X, cy - 25, n3W, 50, 6.5, `fill="${t.blueFill}" stroke="${t.blueStroke}" stroke-width="1.15"`)
  );
  out.push(
    `<text x="${n3X + n3W / 2}" y="${cy - 4}" text-anchor="middle" font-family="${FONT_SANS}" font-size="12" font-weight="600" fill="${t.ink}">${esc(c.repliedTitle)}</text>`
  );
  out.push(
    `<text x="${n3X + n3W / 2}" y="${cy + 12.5}" text-anchor="middle" font-family="${FONT_MONO}" font-size="10.8" fill="${t.statusInk}">replied</text>`
  );

  // Edge -> Terminal Pill (`resolved`, true semicircular arc rx = 24, symmetric 22px right margin)
  const pillX = 786;
  const pillW = 112;
  const pillH = 48;
  out.push(
    `<line x1="${n3X + n3W}" y1="${cy}" x2="${pillX - 4}" y2="${cy}" stroke="${t.edge}" stroke-width="1.15" marker-end="url(#sf-arr)"/>`
  );
  out.push(
    `<text x="${(n3X + n3W + pillX) / 2}" y="${cy - 8}" text-anchor="middle" font-family="${FONT_SANS}" font-size="10.5" fill="${t.muted}">${esc(c.confirm)}</text>`
  );
  out.push(
    `<rect x="${pillX}" y="${cy - pillH / 2}" width="${pillW}" height="${pillH}" rx="${pillH / 2}" fill="${t.groupFill}" stroke="${t.nodeStroke}" stroke-width="1.1"/>`
  );
  out.push(
    `<text x="${pillX + pillW / 2}" y="${cy - 3}" text-anchor="middle" font-family="${FONT_SANS}" font-size="12" font-weight="600" fill="${t.ink}">${esc(c.resolvedTitle)}</text>`
  );
  out.push(
    `<text x="${pillX + pillW / 2}" y="${cy + 13}" text-anchor="middle" font-family="${FONT_MONO}" font-size="10.8" fill="${t.statusInk}">resolved</text>`
  );

  // Orthogonal scifig feedback loop below (replied -> open)
  const loopY = 172;
  const fromX = n3X + n3W / 2;
  const toX = n1.x + n1.w / 2;
  const loopPath = orthoRoundedPath(
    [
      [fromX, cy + 25],
      [fromX, loopY],
      [toX, loopY],
      [toX, cy + 29],
    ],
    10
  );
  out.push(
    `<path d="${loopPath}" fill="none" stroke="${t.accent}" stroke-width="1.2" marker-end="url(#sf-acc)"/>`
  );
  out.push(
    `<text x="${(fromX + toX) / 2}" y="${loopY - 8}" text-anchor="middle" font-family="${FONT_SANS}" font-size="10.5" fill="${t.muted}">${esc(c.loop)}</text>`
  );

  out.push(`</svg>\n`);
  return out.join("\n");
}

await mkdir(ASSETS_DIR, { recursive: true });
for (const lang of ["zh-CN", "en-US"]) {
  for (const theme of ["light", "dark"]) {
    await writeFile(resolve(ASSETS_DIR, `stylus-overview.${lang}.${theme}.svg`), renderOverviewSvg(lang, theme), "utf8");
    await writeFile(resolve(ASSETS_DIR, `stylus-collab.${lang}.${theme}.svg`), renderCollabSvg(lang, theme), "utf8");
  }
}
console.log("Generated 8 Swiss-grid G2 SVG schematics in", ASSETS_DIR);
