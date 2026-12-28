#!/usr/bin/env node
/**
 * Deterministic zero-dependency SVG generator for Stylus README schematics.
 * Emits 8 pure-vector, CSP-safe SVGs (zh-CN / en-US × light / dark):
 *   - assets/stylus-overview.{zh-CN,en-US}.{light,dark}.svg
 *   - assets/stylus-collab.{zh-CN,en-US}.{light,dark}.svg
 */
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ASSETS_DIR = resolve(ROOT, "assets");

const FONT_SANS =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', 'Noto Sans CJK SC', Helvetica, Arial, sans-serif";
const FONT_MONO =
  "ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, 'Liberation Mono', monospace";

const THEMES = {
  light: {
    canvasBg: "#F8FAFC",
    canvasBorder: "#DCE4EE",
    cardBg: "#FFFFFF",
    cardBorder: "#D5DFEB",
    innerBg: "#F8FAFC",
    innerBorder: "#E2E8F0",
    ink: "#0F172A",
    inkSecondary: "#334155",
    inkMuted: "#64748B",
    pillBg: "#EEF2F7",
    pillBorder: "#CBD5E1",
    line: "#64748B",
    lineSoft: "#94A3B8",
    blue: {
      accent: "#1A5FA0",
      headerBg: "#EAF3FC",
      border: "#BFD8F2",
      badgeBg: "#DCEBFA",
      cardTint: "#F5F9FF",
    },
    amber: {
      accent: "#C65322",
      headerBg: "#FDF0E9",
      border: "#F3C9B3",
      badgeBg: "#FCE3D5",
      cardTint: "#FFF8F4",
    },
    teal: {
      accent: "#0E7C66",
      headerBg: "#E7F7F3",
      border: "#B2E3D8",
      badgeBg: "#D2F1E9",
      cardTint: "#F3FCFA",
    },
     dockBg: "#EFF4F9",
    dockBorder: "#CBD5E1",
  },
  dark: {
    canvasBg: "#0F141C",
    canvasBorder: "#263244",
    cardBg: "#161E2A",
    cardBorder: "#2A374B",
    innerBg: "#1C2635",
    innerBorder: "#2E3D54",
    ink: "#F1F5F9",
    inkSecondary: "#CBD5E1",
    inkMuted: "#8B9BB0",
    pillBg: "#1F2A3A",
    pillBorder: "#33435A",
    line: "#7D8FA6",
    lineSoft: "#586980",
    blue: {
      accent: "#6BB2F8",
      headerBg: "#16263C",
      border: "#294973",
      badgeBg: "#1D3452",
      cardTint: "#162234",
    },
    amber: {
      accent: "#FA9664",
      headerBg: "#2C1D18",
      border: "#683B26",
      badgeBg: "#3D261C",
      cardTint: "#241A18",
    },
    teal: {
      accent: "#42D7B8",
      headerBg: "#132B28",
      border: "#205950",
      badgeBg: "#193A35",
      cardTint: "#152627",
    },
    dockBg: "#141C27",
    dockBorder: "#2C3B50",
  },
};

const COPY = {
  "zh-CN": {
    overview: {
      aria: "stylus 九项正交技能分层与跨工具产物协同架构图",
      title: "stylus · 九项正交技能与跨工具产物协同",
      subtitle: "Agent Skills 规范  ·  按需加载  ·  SVG 矢量优先",
      pillars: [
        {
          key: "blue",
          title: "写作与稿件层",
          tag: "零运行时依赖",
          items: [
            ["qpaper", "LaTeX / REVTeX 宏、标签与引用工程"],
            ["scientific-paper-writing", "英文期刊叙事结构 · Fast / Learn 改稿"],
            ["math-writing", "定理证明散文 · 公式语法与四 C 审校"],
            ["clear-writing", "中英清晰技术写作 · 拆长句与去 AI 腔"],
          ],
        },
        {
          key: "amber",
          title: "视觉、制图与演示层",
          tag: "SVG 矢量优先",
          items: [
            ["design", "通用视觉与无限画板", "Open Artifacts · canvas.json + .dc.html"],
            ["scifig", "出版级科研制图特化编译器", "Python + Typst → 纯矢量 .svg / .pdf"],
            ["slides", "16:9 演说幻灯片与可视化编辑", "Open Artifacts · deck.json → HTML / PDF / PPTX"],
          ],
        },
        {
          key: "teal",
          title: "交互阅读与审阅台",
          tag: "离线 + 实时 SSE",
          items: [
            ["markdown-preview", "离线交互解释画布", "MarkInk · Vue 3 / 公式展开 / 自适应 SVG"],
            ["tex-preview", "PDF ↔ TeX 双向跳转审阅", "TeXInk · SyncTeX / 暗纸阅读 / 框选手绘"],
            ["texink a.tex b.tex notes/", "单标签页多论文与笔记混合切换", "按需延迟编译 · 全程离线可用"],
          ],
        },
      ],
      flows: {
        pdfToTex: "矢量 .pdf 插图",
        svgToVisual: "纯矢量 .svg 复用 (design / slides)",
        texMdToDesk: "章节 ↔ 画布映射",
      },
      dock: {
        badge: "designs/",
        label: "共享工作区",
        modules: [
          ["ROADMAP.md", "画布 ↔ 论文章节映射"],
          ["designs/<slug>/", "canvas.json 交互画板"],
          ["designs/rev/history.git", "open → replied → resolved 批注历史"],
        ],
      },
    },
    collab: {
      aria: "stylus 统一三态人机协同审阅回路示意图",
      title: "统一三态人机审阅回路（MarkInk · TeXInk · Open Artifacts）",
      subtitle: "批注历史存于本地 designs/rev/history.git（自动 .gitignore）",
      step1: {
        header: "1 · 审阅者（浏览器端）",
        line1: "Markdown 划词 / PDF 框选与手绘",
        line2: "SyncTeX 双向定位 · 画板定点评论",
        pill: "open · 待处理批注",
      },
      arrow12Top: "history.git",
      arrow12Bot: "index.json",
      step2: {
        header: "2 · Agent 恢复上下文与分流",
        qaTitle: "疑问类（“为什么？”）",
        qaDesc: "仅在线程内解释答复 · 不改动正文源码",
        editTitle: "修改类批注",
        editDesc: "自下而上改稿 + 更新关联图表 + 编译预览校验",
      },
      arrow23Top: "review reply",
      arrow23Bot: "SSE 实时推送",
      step3: {
        header: "3 · 实时反馈与确认归档",
        repliedBadge: "replied",
        repliedDesc: "标签页即时显示 · 移出 open 队列",
        resolvedBadge: "resolved",
        resolvedDesc: "审阅者点击解决 或 --resolve 归档",
      },
      loopLabel: "浏览器继续追问  →  线程自动重开为 open 进入下一轮",
    },
  },
  "en-US": {
    overview: {
      aria: "stylus 9 orthogonal skills layering and cross-tool artifact architecture",
      title: "stylus · 9 Orthogonal Skills & Cross-Tool Artifact Flow",
      subtitle: "Agent Skills Spec  ·  On-Demand Loading  ·  SVG-First",
      pillars: [
        {
          key: "blue",
          title: "Writing & Manuscript",
          tag: "Zero-Dep Rules",
          items: [
            ["qpaper", "LaTeX / REVTeX macros, typed labels & refs"],
            ["scientific-paper-writing", "Journal narrative flow · Fast / Learn modes"],
            ["math-writing", "Proof prose, equation grammar & Four-C"],
            ["clear-writing", "Clear EN/ZH technical prose · Anti-AI filler"],
          ],
        },
        {
          key: "amber",
          title: "Design, Figures & Slides",
          tag: "SVG-First Vector",
          items: [
            ["design", "General visual & infinite canvas", "Open Artifacts · canvas.json + .dc.html"],
            ["scifig", "Publication scientific figure compiler", "Python + Typst → pure-vector .svg / .pdf"],
            ["slides", "Presentation decks & visual editor", "Open Artifacts · deck.json → HTML / PDF / PPTX"],
          ],
        },
        {
          key: "teal",
          title: "Preview & Review Desk",
          tag: "Offline + Live SSE",
          items: [
            ["markdown-preview", "Offline interactive visual canvas", "MarkInk · Vue 3 / math-expand / theme SVG"],
            ["tex-preview", "PDF ↔ TeX SyncTeX review desk", "TeXInk · two-way jump / dark paper / ink"],
            ["texink a.tex b.tex notes/", "Multi-paper & Markdown in one tab", "On-demand build · works fully offline"],
          ],
        },
      ],
      flows: {
        pdfToTex: "Vector .pdf figures",
        svgToVisual: "Unpacked .svg reuse",
        texMdToDesk: "Section ↔ canvas map",
      },
      dock: {
        badge: "designs/",
        label: "Shared Workspace",
        modules: [
          ["ROADMAP.md", "Canvas ↔ section map"],
          ["designs/<slug>/", "canvas.json artboards"],
          ["designs/rev/history.git", "open → replied → resolved store"],
        ],
      },
    },
    collab: {
      aria: "stylus unified 3-state human-agent review loop diagram",
      title: "Unified 3-State Review Loop (MarkInk · TeXInk · Open Artifacts)",
      subtitle: "Stored in designs/rev/history.git (auto-gitignored)",
      step1: {
        header: "1 · Reviewer (In Browser)",
        line1: "Highlight / PDF box & pen ink",
        line2: "SyncTeX jump · Canvas pins",
        pill: "open · Pending thread",
      },
      arrow12Top: "history.git",
      arrow12Bot: "index.json",
      step2: {
        header: "2 · Agent Context & Triage",
        qaTitle: 'Explanatory ("why?")',
        qaDesc: "Reply in thread only · keep source intact",
        editTitle: "Revision request",
        editDesc: "Bottom-to-top edit + figure + build check",
      },
      arrow23Top: "review reply",
      arrow23Bot: "Live SSE push",
      step3: {
        header: "3 · Live Push & Resolution",
        repliedBadge: "replied",
        repliedDesc: "Live in tab · leaves open queue",
        resolvedBadge: "resolved",
        resolvedDesc: "Confirmed in UI or via --resolve",
      },
      loopLabel: "Reviewer follow-up in browser  →  Auto-reopens thread to open",
    },
  },
};

function esc(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderOverviewSvg(lang, themeName) {
  const t = THEMES[themeName];
  const c = COPY[lang].overview;
  const W = 960;
  const H = 468;
  const pillarX = [24, 334, 644];
  const pillarW = 292;
  const pillarY = 58;
  const pillarH = 282;

  const out = [];
  out.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(c.aria)}">`
  );
  out.push(`<defs>
  <marker id="arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
    <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="${t.line}"/>
  </marker>
  <marker id="arr-amber" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
    <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="${t.amber.accent}"/>
  </marker>
  <marker id="arr-blue" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
    <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="${t.blue.accent}"/>
  </marker>
</defs>`);

  // Outer canvas frame
  out.push(
    `<rect x="1.5" y="1.5" width="${W - 3}" height="${H - 3}" rx="16" fill="${t.canvasBg}" stroke="${t.canvasBorder}" stroke-width="1.5"/>`
  );

  // Header bar
  out.push(
    `<text x="26" y="36" font-family="${FONT_SANS}" font-size="16" font-weight="700" fill="${t.ink}">${esc(c.title)}</text>`
  );
  out.push(
    `<text x="${W - 26}" y="36" text-anchor="end" font-family="${FONT_SANS}" font-size="12" font-weight="500" fill="${t.inkMuted}">${esc(c.subtitle)}</text>`
  );

  // Three Pillars
  c.pillars.forEach((p, idx) => {
    const x = pillarX[idx];
    const pal = t[p.key];

    // Pillar container
    out.push(
      `<rect x="${x}" y="${pillarY}" width="${pillarW}" height="${pillarH}" rx="12" fill="${t.cardBg}" stroke="${pal.border}" stroke-width="1.25"/>`
    );
    // Header tint strip (clipped nicely via path with rounded top corners)
    const r = 11;
    const hh = 40;
    out.push(
      `<path d="M ${x + 0.75} ${pillarY + hh} L ${x + 0.75} ${pillarY + r} A ${r} ${r} 0 0 1 ${x + r} ${pillarY + 0.75} L ${x + pillarW - r} ${pillarY + 0.75} A ${r} ${r} 0 0 1 ${x + pillarW - 0.75} ${pillarY + r} L ${x + pillarW - 0.75} ${pillarY + hh} Z" fill="${pal.headerBg}"/>`
    );
    out.push(
      `<line x1="${x + 1}" y1="${pillarY + hh}" x2="${x + pillarW - 1}" y2="${pillarY + hh}" stroke="${pal.border}" stroke-width="1"/>`
    );

    // Pillar title & tag pill
    out.push(
      `<text x="${x + 14}" y="${pillarY + 25}" font-family="${FONT_SANS}" font-size="13.5" font-weight="700" fill="${pal.accent}">${esc(p.title)}</text>`
    );
    const tagW = lang === "zh-CN" ? 86 : 98;
    const tagX = x + pillarW - 12 - tagW;
    out.push(
      `<rect x="${tagX}" y="${pillarY + 10}" width="${tagW}" height="20" rx="10" fill="${pal.badgeBg}"/>`
    );
    out.push(
      `<text x="${tagX + tagW / 2}" y="${pillarY + 24}" text-anchor="middle" font-family="${FONT_SANS}" font-size="10.5" font-weight="600" fill="${pal.accent}">${esc(p.tag)}</text>`
    );

    // Skill cards inside pillar
    const innerX = x + 12;
    const innerW = pillarW - 24;
    const topY = pillarY + 50; // 108

    if (p.items.length === 4) {
      // 4 compact 2-line rows: 4 * 49 + 3 * 8 = 196 + 24 = 220 -> ends at 328
      const cardH = 49;
      const gap = 8;
      p.items.forEach((item, i) => {
        const cy = topY + i * (cardH + gap);
        out.push(
          `<rect x="${innerX}" y="${cy}" width="${innerW}" height="${cardH}" rx="8" fill="${t.innerBg}" stroke="${t.innerBorder}" stroke-width="1"/>`
        );
        out.push(
          `<circle cx="${innerX + 12}" cy="${cy + 17}" r="3" fill="${pal.accent}"/>`
        );
        out.push(
          `<text x="${innerX + 21}" y="${cy + 21}" font-family="${FONT_MONO}" font-size="12" font-weight="700" fill="${t.ink}">${esc(item[0])}</text>`
        );
        out.push(
          `<text x="${innerX + 12}" y="${cy + 39}" font-family="${FONT_SANS}" font-size="11.2" fill="${t.inkSecondary}">${esc(item[1])}</text>`
        );
      });
    } else {
      // 3 cards: 3 * 66 + 2 * 11 = 198 + 22 = 220 -> ends at exact same y = 328!
      const cardH = 66;
      const gap = 11;
      p.items.forEach((item, i) => {
        const cy = topY + i * (cardH + gap);
        const isDashed = idx === 2 && i === 2;
        out.push(
          `<rect x="${innerX}" y="${cy}" width="${innerW}" height="${cardH}" rx="8" fill="${isDashed ? pal.cardTint : t.innerBg}" stroke="${isDashed ? pal.border : t.innerBorder}" stroke-width="1"${isDashed ? ' stroke-dasharray="4 3"' : ""}/>`
        );
        if (!isDashed) {
          out.push(
            `<circle cx="${innerX + 12}" cy="${cy + 17}" r="3" fill="${pal.accent}"/>`
          );
        }
        out.push(
          `<text x="${innerX + (isDashed ? 12 : 21)}" y="${cy + 21}" font-family="${FONT_MONO}" font-size="${isDashed ? "11.2" : "12"}" font-weight="700" fill="${isDashed ? pal.accent : t.ink}">${esc(item[0])}</text>`
        );
        out.push(
          `<text x="${innerX + 12}" y="${cy + 40}" font-family="${FONT_SANS}" font-size="11.5" font-weight="600" fill="${t.inkSecondary}">${esc(item[1])}</text>`
        );
        out.push(
          `<text x="${innerX + 12}" y="${cy + 56}" font-family="${FONT_SANS}" font-size="10.8" fill="${t.inkMuted}">${esc(item[2])}</text>`
        );
      });
    }
  });

  // Mid Corridor: Cross-pillar artifact handoff badges & connectors (y = 340..396)
  // 1) Pillar 2 -> Pillar 1 (.pdf figures into LaTeX manuscript): x = 416 -> 170
  out.push(
    `<path d="M 416 340 L 416 365 L 170 365 L 170 343" fill="none" stroke="${t.amber.accent}" stroke-width="1.4" marker-end="url(#arr-amber)"/>`
  );
  const b1W = lang === "zh-CN" ? 100 : 122;
  out.push(
    `<rect x="${293 - b1W / 2}" y="355" width="${b1W}" height="20" rx="10" fill="${t.amber.headerBg}" stroke="${t.amber.border}" stroke-width="1"/>`
  );
  out.push(
    `<text x="293" y="369" text-anchor="middle" font-family="${FONT_SANS}" font-size="10.5" font-weight="600" fill="${t.amber.accent}">${esc(c.flows.pdfToTex)}</text>`
  );

  // 2) Pillar 2 -> Pillar 3 (.svg unpacked vector reuse): x = 532 -> 778 (pill centered at 655, wide clearance from arrowheads)
  out.push(
    `<path d="M 532 340 L 532 365 L 778 365 L 778 343" fill="none" stroke="${t.amber.accent}" stroke-width="1.4" marker-end="url(#arr-amber)"/>`
  );
  const b2W = lang === "zh-CN" ? 196 : 148;
  out.push(
    `<rect x="${655 - b2W / 2}" y="355" width="${b2W}" height="20" rx="10" fill="${t.amber.headerBg}" stroke="${t.amber.border}" stroke-width="1"/>`
  );
  out.push(
    `<text x="655" y="369" text-anchor="middle" font-family="${FONT_SANS}" font-size="10.5" font-weight="600" fill="${t.amber.accent}">${esc(c.flows.svgToVisual)}</text>`
  );

  // 3) Vertical connectors straight down to the 3 Shared designs/ Dock modules (y = 340..396)
  // Aligns cleanly with dock modules (x = 92, 560, 846) without crossing the two U-loops
  for (const cx of [92, 474, 862]) {
    out.push(
      `<line x1="${cx}" y1="340" x2="${cx}" y2="395" stroke="${t.lineSoft}" stroke-width="1.3" stroke-dasharray="3.5 3" marker-end="url(#arr)"/>`
    );
  }

  // Bottom Shared Workspace Dock (x = 24..936, y = 398..452, h = 54)
  const dockY = 398;
  const dockH = 54;
  out.push(
    `<rect x="24" y="${dockY}" width="${W - 48}" height="${dockH}" rx="11" fill="${t.dockBg}" stroke="${t.dockBorder}" stroke-width="1.25"/>`
  );

  // Left dock title
  out.push(
    `<rect x="38" y="${dockY + 15}" width="74" height="24" rx="6" fill="${t.teal.badgeBg}" stroke="${t.teal.border}" stroke-width="1"/>`
  );
  out.push(
    `<text x="75" y="${dockY + 31}" text-anchor="middle" font-family="${FONT_MONO}" font-size="12" font-weight="700" fill="${t.teal.accent}">${esc(c.dock.badge)}</text>`
  );
  out.push(
    `<text x="122" y="${dockY + 31}" font-family="${FONT_SANS}" font-size="12.5" font-weight="700" fill="${t.ink}">${esc(c.dock.label)}</text>`
  );

  // Three dock sub-modules aligned cleanly to the right
  const modX = [242, 456, 676];
  const modW = [202, 208, 246];
  c.dock.modules.forEach((m, i) => {
    const mx = modX[i];
    const mw = modW[i];
    out.push(
      `<rect x="${mx}" y="${dockY + 8}" width="${mw}" height="38" rx="8" fill="${t.cardBg}" stroke="${t.innerBorder}" stroke-width="1"/>`
    );
    out.push(
      `<text x="${mx + 12}" y="${dockY + 24}" font-family="${FONT_MONO}" font-size="11" font-weight="700" fill="${t.ink}">${esc(m[0])}</text>`
    );
    out.push(
      `<text x="${mx + 12}" y="${dockY + 39}" font-family="${FONT_SANS}" font-size="10.5" fill="${t.inkMuted}">${esc(m[1])}</text>`
    );
  });

  out.push(`</svg>\n`);
  return out.join("\n");
}

function renderCollabSvg(lang, themeName) {
  const t = THEMES[themeName];
  const c = COPY[lang].collab;
  const W = 960;
  const H = 282;

  const out = [];
  out.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(c.aria)}">`
  );
  out.push(`<defs>
  <marker id="c-arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
    <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="${t.line}"/>
  </marker>
  <marker id="c-teal" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
    <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="${t.teal.accent}"/>
  </marker>
  <marker id="c-blue" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
    <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="${t.blue.accent}"/>
  </marker>
</defs>`);

  // Outer canvas frame
  out.push(
    `<rect x="1.5" y="1.5" width="${W - 3}" height="${H - 3}" rx="16" fill="${t.canvasBg}" stroke="${t.canvasBorder}" stroke-width="1.5"/>`
  );

  // Header
  out.push(
    `<text x="26" y="34" font-family="${FONT_SANS}" font-size="15" font-weight="700" fill="${t.ink}">${esc(c.title)}</text>`
  );
  out.push(
    `<text x="${W - 26}" y="34" text-anchor="end" font-family="${FONT_SANS}" font-size="11.5" font-weight="500" fill="${t.inkMuted}">${esc(c.subtitle)}</text>`
  );

  const boxY = 54;
  const boxH = 156;

  // Box 1: Reviewer (x = 24..242, w = 218)
  const b1X = 24;
  const b1W = 218;
  out.push(
    `<rect x="${b1X}" y="${boxY}" width="${b1W}" height="${boxH}" rx="12" fill="${t.cardBg}" stroke="${t.blue.border}" stroke-width="1.25"/>`
  );
  out.push(
    `<path d="M ${b1X + 0.75} ${boxY + 36} L ${b1X + 0.75} ${boxY + 11} A 11 11 0 0 1 ${b1X + 11} ${boxY + 0.75} L ${b1X + b1W - 11} ${boxY + 0.75} A 11 11 0 0 1 ${b1X + b1W - 0.75} ${boxY + 11} L ${b1X + b1W - 0.75} ${boxY + 36} Z" fill="${t.blue.headerBg}"/>`
  );
  out.push(
    `<line x1="${b1X + 1}" y1="${boxY + 36}" x2="${b1X + b1W - 1}" y2="${boxY + 36}" stroke="${t.blue.border}" stroke-width="1"/>`
  );
  out.push(
    `<text x="${b1X + 14}" y="${boxY + 23}" font-family="${FONT_SANS}" font-size="12.8" font-weight="700" fill="${t.blue.accent}">${esc(c.step1.header)}</text>`
  );
  out.push(
    `<text x="${b1X + 14}" y="${boxY + 62}" font-family="${FONT_SANS}" font-size="11.5" fill="${t.inkSecondary}">${esc(c.step1.line1)}</text>`
  );
  out.push(
    `<text x="${b1X + 14}" y="${boxY + 84}" font-family="${FONT_SANS}" font-size="11.5" fill="${t.inkSecondary}">${esc(c.step1.line2)}</text>`
  );
  out.push(
    `<rect x="${b1X + 14}" y="${boxY + 106}" width="${b1W - 28}" height="34" rx="8" fill="${t.blue.badgeBg}" stroke="${t.blue.border}" stroke-width="1"/>`
  );
  out.push(
    `<text x="${b1X + b1W / 2}" y="${boxY + 127}" text-anchor="middle" font-family="${FONT_MONO}" font-size="12" font-weight="700" fill="${t.blue.accent}">${esc(c.step1.pill)}</text>`
  );

  // Arrow 1 -> 2 (x = 242..330, span = 88)
  const midY = boxY + boxH / 2;
  out.push(
    `<line x1="246" y1="${midY}" x2="325" y2="${midY}" stroke="${t.line}" stroke-width="1.6" marker-end="url(#c-arr)"/>`
  );
  out.push(
    `<text x="286" y="${midY - 9}" text-anchor="middle" font-family="${FONT_MONO}" font-size="10.5" font-weight="600" fill="${t.inkSecondary}">${esc(c.arrow12Top)}</text>`
  );
  out.push(
    `<text x="286" y="${midY + 18}" text-anchor="middle" font-family="${FONT_MONO}" font-size="10.3" fill="${t.inkMuted}">${esc(c.arrow12Bot)}</text>`
  );

  // Box 2: Agent Triage & Revision (x = 330..610, w = 280)
  const b2X = 330;
  const b2W = 280;
  out.push(
    `<rect x="${b2X}" y="${boxY}" width="${b2W}" height="${boxH}" rx="12" fill="${t.cardBg}" stroke="${t.amber.border}" stroke-width="1.35"/>`
  );
  out.push(
    `<path d="M ${b2X + 0.75} ${boxY + 36} L ${b2X + 0.75} ${boxY + 11} A 11 11 0 0 1 ${b2X + 11} ${boxY + 0.75} L ${b2X + b2W - 11} ${boxY + 0.75} A 11 11 0 0 1 ${b2X + b2W - 0.75} ${boxY + 11} L ${b2X + b2W - 0.75} ${boxY + 36} Z" fill="${t.amber.headerBg}"/>`
  );
  out.push(
    `<line x1="${b2X + 1}" y1="${boxY + 36}" x2="${b2X + b2W - 1}" y2="${boxY + 36}" stroke="${t.amber.border}" stroke-width="1"/>`
  );
  out.push(
    `<text x="${b2X + 14}" y="${boxY + 23}" font-family="${FONT_SANS}" font-size="12.8" font-weight="700" fill="${t.amber.accent}">${esc(c.step2.header)}</text>`
  );

  // Branch A: Q&A
  out.push(
    `<rect x="${b2X + 12}" y="${boxY + 46}" width="${b2W - 24}" height="46" rx="8" fill="${t.innerBg}" stroke="${t.innerBorder}" stroke-width="1"/>`
  );
  out.push(
    `<text x="${b2X + 22}" y="${boxY + 65}" font-family="${FONT_SANS}" font-size="11.5" font-weight="700" fill="${t.ink}">${esc(c.step2.qaTitle)}</text>`
  );
  out.push(
    `<text x="${b2X + 22}" y="${boxY + 82}" font-family="${FONT_SANS}" font-size="10.8" fill="${t.inkMuted}">${esc(c.step2.qaDesc)}</text>`
  );

  // Branch B: Edit
  out.push(
    `<rect x="${b2X + 12}" y="${boxY + 100}" width="${b2W - 24}" height="46" rx="8" fill="${t.amber.cardTint}" stroke="${t.amber.border}" stroke-width="1"/>`
  );
  out.push(
    `<text x="${b2X + 22}" y="${boxY + 119}" font-family="${FONT_SANS}" font-size="11.5" font-weight="700" fill="${t.amber.accent}">${esc(c.step2.editTitle)}</text>`
  );
  out.push(
    `<text x="${b2X + 22}" y="${boxY + 136}" font-family="${FONT_SANS}" font-size="10.8" fill="${t.inkSecondary}">${esc(c.step2.editDesc)}</text>`
  );

  // Arrow 2 -> 3 (x = 610..698, span = 88)
  out.push(
    `<line x1="614" y1="${midY}" x2="693" y2="${midY}" stroke="${t.teal.accent}" stroke-width="1.7" marker-end="url(#c-teal)"/>`
  );
  out.push(
    `<text x="654" y="${midY - 9}" text-anchor="middle" font-family="${FONT_MONO}" font-size="10.4" font-weight="600" fill="${t.inkSecondary}">${esc(c.arrow23Top)}</text>`
  );
  out.push(
    `<text x="654" y="${midY + 18}" text-anchor="middle" font-family="${FONT_SANS}" font-size="10.6" font-weight="700" fill="${t.teal.accent}">${esc(c.arrow23Bot)}</text>`
  );

  // Box 3: Replied & Resolved (x = 698..936, w = 238)
  const b3X = 698;
  const b3W = 238;
  out.push(
    `<rect x="${b3X}" y="${boxY}" width="${b3W}" height="${boxH}" rx="12" fill="${t.cardBg}" stroke="${t.teal.border}" stroke-width="1.25"/>`
  );
  out.push(
    `<path d="M ${b3X + 0.75} ${boxY + 36} L ${b3X + 0.75} ${boxY + 11} A 11 11 0 0 1 ${b3X + 11} ${boxY + 0.75} L ${b3X + b3W - 11} ${boxY + 0.75} A 11 11 0 0 1 ${b3X + b3W - 0.75} ${boxY + 11} L ${b3X + b3W - 0.75} ${boxY + 36} Z" fill="${t.teal.headerBg}"/>`
  );
  out.push(
    `<line x1="${b3X + 1}" y1="${boxY + 36}" x2="${b3X + b3W - 1}" y2="${boxY + 36}" stroke="${t.teal.border}" stroke-width="1"/>`
  );
  out.push(
    `<text x="${b3X + 14}" y="${boxY + 23}" font-family="${FONT_SANS}" font-size="12.8" font-weight="700" fill="${t.teal.accent}">${esc(c.step3.header)}</text>`
  );

  // Replied sub-card
  out.push(
    `<rect x="${b3X + 12}" y="${boxY + 46}" width="${b3W - 24}" height="46" rx="8" fill="${t.teal.cardTint}" stroke="${t.teal.border}" stroke-width="1"/>`
  );
  out.push(
    `<text x="${b3X + 22}" y="${boxY + 65}" font-family="${FONT_MONO}" font-size="11.5" font-weight="700" fill="${t.teal.accent}">${esc(c.step3.repliedBadge)}</text>`
  );
  out.push(
    `<text x="${b3X + 22}" y="${boxY + 82}" font-family="${FONT_SANS}" font-size="10.6" fill="${t.inkSecondary}">${esc(c.step3.repliedDesc)}</text>`
  );

  // Resolved sub-card
  out.push(
    `<rect x="${b3X + 12}" y="${boxY + 100}" width="${b3W - 24}" height="46" rx="8" fill="${t.innerBg}" stroke="${t.innerBorder}" stroke-width="1"/>`
  );
  out.push(
    `<text x="${b3X + 22}" y="${boxY + 119}" font-family="${FONT_MONO}" font-size="11.5" font-weight="700" fill="${t.ink}">${esc(c.step3.resolvedBadge)}</text>`
  );
  out.push(
    `<text x="${b3X + 22}" y="${boxY + 136}" font-family="${FONT_SANS}" font-size="10.6" fill="${t.inkMuted}">${esc(c.step3.resolvedDesc)}</text>`
  );

  // Clean bottom detour loop: from Box 3 bottom (x=817, y=210) -> down to y=248 -> left to x=133 -> up to Box 1 bottom (y=213)
  const loopY = 248;
  out.push(
    `<path d="M 817 ${boxY + boxH} L 817 ${loopY} L 133 ${loopY} L 133 ${boxY + boxH + 3}" fill="none" stroke="${t.blue.accent}" stroke-width="1.4" stroke-dasharray="5 3.5" marker-end="url(#c-blue)"/>`
  );

  const pillW = lang === "zh-CN" ? 376 : 396;
  const pillX = 480 - pillW / 2;
  out.push(
    `<rect x="${pillX}" y="${loopY - 13}" width="${pillW}" height="24" rx="12" fill="${t.blue.headerBg}" stroke="${t.blue.border}" stroke-width="1"/>`
  );
  out.push(
    `<text x="480" y="${loopY + 3}" text-anchor="middle" font-family="${FONT_SANS}" font-size="11" font-weight="600" fill="${t.blue.accent}">${esc(c.loopLabel)}</text>`
  );

  out.push(`</svg>\n`);
  return out.join("\n");
}

await mkdir(ASSETS_DIR, { recursive: true });
const written = [];
for (const lang of ["zh-CN", "en-US"]) {
  for (const theme of ["light", "dark"]) {
    const p1 = resolve(ASSETS_DIR, `stylus-overview.${lang}.${theme}.svg`);
    const p2 = resolve(ASSETS_DIR, `stylus-collab.${lang}.${theme}.svg`);
    await writeFile(p1, renderOverviewSvg(lang, theme), "utf8");
    await writeFile(p2, renderCollabSvg(lang, theme), "utf8");
    written.push(p1, p2);
  }
}
console.log(`Generated ${written.length} SVG files in ${ASSETS_DIR}`);
