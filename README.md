<div align="right">

[English](README.en-US.md) | 简体中文

</div>

# stylus

面向 AI 编码智能体的**学术写作、科研绘图、通用视觉设计、演示与交互审阅技能集**（共 9 个正交技能），遵循 [Agent Skills](https://agentskills.io/specification) 规范，适用于 Claude Code、Codex、Zed、dsh、zcode、opencode、pi 等兼容环境。

stylus 覆盖从成稿到展示的完整工作流：**论文写作、科研制图、视觉画布、演示文稿与交互审阅**。每个技能均可独立安装、按需组合：写作规范零运行时依赖，出版级科研制图结合 Python 与 Typst，无限画布与幻灯片由 [Open Artifacts](https://github.com/openartifactsai/open-artifacts)（`@openartifactsai/cli`）驱动，浏览器预览与批注审阅则由 MarkInk 与 TeXInk 提供。

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/stylus-overview.zh-CN.dark.svg">
    <img alt="stylus 三层技能架构与共享工作区示意图" src="assets/stylus-overview.zh-CN.light.svg" width="100%">
  </picture>
</p>

## 技能列表

| 技能 | 简介 | 适用场景 |
|---|---|---|
| [qpaper](skills/qpaper/) | LaTeX/REVTeX 论文工程规范：语义宏与导言区、typed labels、`\cite`/`\rcite` 引用、附录/SM 与最小模板资产。 | 初始化量子信息/物理 LaTeX 论文工程，检查宏冲突、标签引用与编译规范。 |
| [scientific-paper-writing](skills/scientific-paper-writing/) | 英文科研论文写作：融合 Whitesides 结构、Gopen & Swan 句式与曼彻斯特短语库，支持 Fast 与 Learn 双模式。 | 规划、起草、重构或润色高水平英文期刊稿件（PRL、Nature 系列、PRX 等）。 |
| [math-writing](skills/math-writing/) | 数学写作规范：定理证明散文结构、公式语法标点、记号一致性与四 C（Correct/Clear/Consistent/Concise）审校。 | 撰写、修改、翻译或审校数学定理、证明推导与 LaTeX 数学段落。 |
| [clear-writing](skills/clear-writing/) | 中英文清晰写作：借鉴 Karpathy 推荐的 ASD-STE100 原则，涵盖短句、主动语态、术语一致、拆解长定语与去 AI 腔。 | 撰写或改写简洁直接的中英文技术说明、文档教程、通俗解释或严格 STE 草稿。 |
| [scifig](skills/scifig/) | 出版级科研制图特化工具箱：Python (`matplotlib`) 绘定量数据图，Typst 绘纯矢量方法图与多面板拼版，支持 Nature / Science / APS (PRL) / NeurIPS 等期刊配置，内置统一 `check.py`（`.py`/`.typ`/`.svg`/`.pdf`）校验与预览。 | 绘制代码可复现的期刊定量结果图、算法流程图、纯矢量 PDF 方法总览与多子图拼版。 |
| [design](skills/design/) | 通用视觉设计与无限画板画布：由独立 [Open Artifacts](https://github.com/openartifactsai/open-artifacts)（`@openartifactsai/cli`）驱动，以 `canvas.json` + `.dc.html` 编排多画板与实时批注协作，并附可选科研草图规范。 | 制作 UI 界面与可点击原型、网页/海报/卡片视觉排版、架构示意图、设计系统探索，以及人机协同科研配图草图。 |
| [slides](skills/slides/) | 演说幻灯片与可视化画板：由独立 [Open Artifacts](https://github.com/openartifactsai/open-artifacts)（`@openartifactsai/cli`）驱动，以 `deck.json` + `deck.css` + `slides/<id>.html` 构建清晰叙事的分页演示文稿，支持实时评论批注、原生可编辑图表与公式，并一键导出可编辑 PPTX、离线 HTML 与 PDF（亦支持导入 PPTX/PDF）。 | 制作组会报告、学术会议演讲、学位答辩、产品评审幻灯片与课程讲义。 |
| [markdown-preview](skills/markdown-preview/) | 离线交互式 Markdown 可视化画布与审阅指南（由 [MarkInk](https://github.com/iluluyu/markink) 驱动）：Vue 3、`<math-expand>` 公式展开、主题自适应 SVG、沙箱 HTML、双链与多轮批注。 | 将复杂方法/笔记做成易懂的交互画布、离线单文件 HTML，或在浏览器中多轮批注修订。 |
| [tex-preview](skills/tex-preview/) | 本地 LaTeX 论文 SyncTeX 预览与审阅工作流（由 [TeXInk](https://github.com/iluluyu/texink) 驱动）：`⌘K` 章节大纲/文件导航、PDF↔TeX 双向跳转、行内报错定位、防冲突轻量快改、暗纸阅读、框选/手绘批注与 SSE 实时回复。 | 单篇或多篇 LaTeX 论文（及混合 Markdown 笔记）的本地编译预览与多轮协同审阅。 |

## 技能分层与人机协作

### 三层职责与产物衔接

- **写作与稿件层**（`qpaper` · `scientific-paper-writing` · `math-writing` · `clear-writing`）：纯规则零运行时依赖，分别负责 LaTeX 工程规范、英文期刊叙事、定理证明四 C 审校与中英清晰去 AI 腔表达，触发边界互不重叠。
- **视觉、制图与演示层**（`design` · `scifig` · `slides`）：全面采用 **SVG 矢量优先**——`design` 与 `slides` 共享外部 `@openartifactsai/cli` 实时可视化编辑与评论服务，分别负责自由无限画布（`canvas.json`）与分页演示文稿（`deck.json`，原生导出可编辑 PPTX / 离线 HTML / PDF）；`scifig` 特化编译出版级定量图与精确毫米拼版，其纯矢量 `.svg` 可直接供 `design`、`slides` 与 `markdown-preview` 复用，`.pdf` 直接供 LaTeX 论文插图。
- **交互阅读与审阅层**（`markdown-preview` · `tex-preview`）：将 `.md` 笔记与多篇 `.tex` 论文统一到浏览器阅读与手绘/划词批注台，通过本地 Git 历史与实时 SSE 连接人机修订闭环。

### 统一三态审阅回路与共享工作区

`design`、`markdown-preview` 与 `tex-preview` 共享项目内 `designs/` 目录，实现跨会话定位画布与对称的 **异步 + 实时 SSE** 人机协同审阅：

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/stylus-collab.zh-CN.dark.svg">
    <img alt="stylus 三态人机审阅回路示意图" src="assets/stylus-collab.zh-CN.light.svg" width="100%">
  </picture>
</p>

```text
your-project/
├── paper/                 # LaTeX 论文源文件
├── notes/                 # Markdown 笔记与交互画布
└── designs/               # 由 Agent 与工具维护（不写入宿主 README/docs）
    ├── ROADMAP.md         # Agent 维护：画布 ↔ 论文章节、导出目标与状态
    ├── fig1-overview/     # design 通用/科研交互画布（project/canvas.json）
    └── rev/               # MarkInk & TeXInk 共享审阅状态（自动 .gitignore）
        ├── index.json     # 活跃入口、启动参数与 open/replied/resolved 计数
        ├── history.git/   # 本地裸 Git 批注历史（每篇 TeX/MD 独立分支）
        └── tex/           # PDF、SyncTeX 与源码定位缓存
```

**多论文与混合审阅台**：将多篇 `.tex` 主文件与 Markdown 目录传入同一条命令，在同一标签页左上角随时切换（其余篇目按需延迟编译；依赖就绪后可全程离线）：

```bash
texink paper-a/main.tex paper-b/main.tex notes/ --detach
```

**统一三态流转（`open` → `replied` → `resolved`）**：
1. **待办（`open`）**：审阅者在浏览器划词、框选或手绘保存批注，自动提交到 `designs/rev/history.git` 并更新 `designs/rev/index.json`。
2. **已回复 / 待确认（`replied`）**：Agent 通过 `markink/texink review list` 与 `designs/ROADMAP.md` 恢复上下文，拉取 `review annotations --brief --status open`：疑问类批注**仅在线程答复、不改正文**；修改类批注自下而上批量改稿、更新关联画布并验证预览/编译无误后执行 `review reply`。回复通过 **SSE 实时推送**至已打开的浏览器标签页，并自动移出下一轮 `--status open` 队列。
3. **已完成（`resolved`）与自动重开**：审阅者在浏览器继续追问时，线程自动重开为 `open` 进入下一轮；确认满意后可在浏览器点击解决，或由 Agent 执行 `review reply ... --resolve` / `review resolve` 归档为 `resolved`。

## 安装指南

整仓克隆后，将所需技能软链或复制到智能体的 skills 目录：

```bash
git clone https://github.com/iluluyu/stylus.git
cd stylus
```

### 1. 软链接至智能体（推荐）

以标准共享目录 `~/.agents/skills/` 为例（Codex、Zed、dsh 默认支持）：

```bash
mkdir -p ~/.agents/skills
ln -s "$(pwd)/skills/qpaper"                   ~/.agents/skills/
ln -s "$(pwd)/skills/scientific-paper-writing" ~/.agents/skills/
ln -s "$(pwd)/skills/math-writing"             ~/.agents/skills/
ln -s "$(pwd)/skills/clear-writing"            ~/.agents/skills/
ln -s "$(pwd)/skills/scifig"                   ~/.agents/skills/
ln -s "$(pwd)/skills/design"                   ~/.agents/skills/
ln -s "$(pwd)/skills/slides"                   ~/.agents/skills/
ln -s "$(pwd)/skills/markdown-preview"         ~/.agents/skills/
ln -s "$(pwd)/skills/tex-preview"              ~/.agents/skills/
```

### 2. 单技能独立获取

如需单独提取某个技能，可直接复制或使用 `npx degit`：

```bash
# 复制现有目录
mkdir -p ~/.agents/skills
cp -r skills/math-writing ~/.agents/skills/

# 或无需克隆直接下载
mkdir -p ~/.agents/skills
npx degit iluluyu/stylus/skills/math-writing ~/.agents/skills/math-writing
```

### 常见智能体技能目录

| 智能体 | 技能目录路径 |
|---|---|
| Codex (OpenAI) / Zed / dsh | `~/.agents/skills/` |
| Claude Code | `~/.claude/skills/` |
| dsh (专属) | `~/.dsh/skills/` |
| zcode (Z.ai) | `~/.zcode/skills/` |
| opencode | `~/.config/opencode/skills/` |
| pi | `~/.pi/agent/skills/` |

## 依赖与快速使用

各技能按需声明运行时依赖：

- **qpaper / scientific-paper-writing / math-writing / clear-writing**：纯 Markdown 规则与参考清单，无额外运行依赖，安装后即可直接加载；其中 `qpaper` 在 [skills/qpaper/assets/](skills/qpaper/assets/) 内置最小 `.tex`/`.bib` 启动模板，本地存在 TeX 工具链时可用于编译检查。
- **scifig**：使用 Python（`matplotlib`、`numpy` 等绘制定量数据图）与 Typst（绘制纯矢量方法图与多面板拼版），支持 `aps`/`prl`、Nature、NeurIPS 等期刊规格；统一 `check.py` 支持 `.py`/`.typ`/`.svg`/`.pdf` 校验：
  ```bash
  python skills/scifig/scripts/check.py skills/scifig/examples/fig_method.typ
  ```
  完整环境与字体要求见 [scifig SKILL.md](skills/scifig/SKILL.md)。
- **design / slides**：均需 Node.js 22.18+ 与同一个独立开源 CLI `@openartifactsai/cli`（画布与幻灯片编辑器、静态校验及 PDF/HTML/可编辑 PPTX 导出运行时统一外置，本仓不打包任何重型编辑器或浏览器快照，两者自动共用同一本地后台服务）：
  ```bash
  npm install -g @openartifactsai/cli
  node skills/design/scripts/design.mjs open skills/design/examples/product-cards --json
  node skills/slides/scripts/slides.mjs open skills/slides/examples/research-deck --json
  ```
- **markdown-preview / tex-preview**：轻量创作与审阅技能，运行时分别由独立 npm CLI [MarkInk](https://github.com/iluluyu/markink)（`markink`，需 Node.js 22.18+，批注需 Git）与 [TeXInk](https://github.com/iluluyu/texink)（`texink`，另需 `latexmk`、`synctex` 与 TeX 发行版）提供：
  ```bash
  npm install -g markink texink
  markink notes/ --detach
  texink paper/main.tex --detach --wait
  ```
  也可免全局安装通过 `npx -y markink` / `npx -y texink` 运行。完整参数与审阅命令见 [markdown-preview SKILL.md](skills/markdown-preview/SKILL.md) 与 [tex-preview SKILL.md](skills/tex-preview/SKILL.md)。
- **仓库自检（开发与维护）**：运行 `node scripts/verify.mjs` 可一键校验全部 9 个技能的元数据规范、文档/SVG 链接、评测集与单元契约测试；修改示意图文案后可通过 `node scripts/generate-readme-assets.mjs` 重新生成 `assets/*.svg`。

## 内容来源

- **qpaper**：提炼自 MQSECG 论文与 `arXiv:2606.20003v1` 两篇量子信息论文的实证 LaTeX 写作习惯与最小工程模板。
- **scientific-paper-writing**：源自 Gopen & Swan *The Science of Scientific Writing*、Whitesides *Whitesides' Group: Writing a Paper* 与曼彻斯特大学 *Academic Phrasebank*。
- **math-writing**：改编自 John M. Lee *Guidelines for Writing Proofs*（华盛顿大学）及学术写作四 C 审校标准。
- **clear-writing**：改编自 [ashryaagr/karpathy-output-style](https://github.com/ashryaagr/karpathy-output-style/tree/main/skills/clear-writing)（受 Andrej Karpathy 推荐 ASD-STE100 启发），补充简体中文清晰写作规范，详见 [clear-writing 来源说明](skills/clear-writing/PROVENANCE.md)。
- **scifig**：面向 Nature/Science/APS (PRL)/NeurIPS 风格的原创 Python (`matplotlib`) + Typst (`@preview/fletcher`) 出版级矢量科研制图编译器与统一 `check.py` 自动校验脚本。
- **design / slides**：原创 MIT 通用视觉设计（`canvas.json`）与演说幻灯片（`deck.json`）技能、启动器与示例；可视化编辑器、静态校验与导出运行时统一委托外部 Apache-2.0 项目 [openartifactsai/open-artifacts](https://github.com/openartifactsai/open-artifacts)（`@openartifactsai/cli`，演进自 `baoyu-design`），详见 [design 来源说明](skills/design/PROVENANCE.md) 与 [slides 来源说明](skills/slides/PROVENANCE.md)。
- **markdown-preview / tex-preview**：原创人机协同可视化预览与三态审阅工作流，配套独立开源 CLI [MarkInk](https://github.com/iluluyu/markink) 与 [TeXInk](https://github.com/iluluyu/texink)。

## 许可证

本仓内所有技能源码、脚本与示例均采用 [MIT](LICENSE) 许可证（`clear-writing` 所附第三方历史参考截图除外，详见 [clear-writing 来源说明](skills/clear-writing/PROVENANCE.md)）；外部运行时 `@openartifactsai/cli` 采用 Apache-2.0（详见 [design 来源说明](skills/design/PROVENANCE.md) 与 [slides 来源说明](skills/slides/PROVENANCE.md)）。
