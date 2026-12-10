# brand-motion-promo

An Agent Skill for producing studio-grade, beat-synced **brand, university, and product promotional motion-graphics videos** in [Remotion](https://www.remotion.dev/) (React + TypeScript).

一套用于 **Remotion（React + TypeScript）** 的高定品牌 / 高校 / 产品踩点动态宣传片制作 Agent Skill，沉淀了从参考解构、真实媒体报道像素级锚定频闪、后期修图调色、3D 建筑/产品蓝图无缝 Match-Cut 到局部预览省额度工作流与逐帧视觉质检的完整实战方法论。

---

## Highlights / 核心特性

- **Exact BPM Beat-Sync Architecture**：按音乐 BPM（如 120 BPM = 15 frames/beat @ 30fps）规划多幕节奏与零静态帧（Zero Static Frames）动效。
- **Real Authoritative Press Pixel-Locked Strobe（告别 AI 感）**：内置零依赖 Chrome CDP 脚本 [`scripts/capture_press_anchor.mjs`](./scripts/capture_press_anchor.mjs)，以 `2.5× Retina` 抓取真实权威媒体/百科/排名网页，自动清理常见 Cookie 弹窗、严格跳过验证码与反爬页、支持原生 Dark Mode，并精测品牌关键词的精确 CSS 像素坐标；在 Remotion 中实现多网页极速快闪时关键词 **0 像素漂移锁定 + 明暗交替 6 层后期修图**。
- **3D Blueprint → Aerial Match-Cut**：透视 3D 线框/建筑模型从 36° 俯冲至 90° 顶视，与实拍航拍或 360° 环形表盘无缝匹配切镜。
- **Partial Preview First（省额度工作流）**：修改局部段落时先渲染独立短预览片（如 6.5s / 195 帧）供验收，确认后再合并进全片并输出递增版本号，不覆盖已验证旧版。
- **Frame-Level Visual QA & Pitfalls Guide**：沉淀了 Chromium `mix-blend-mode` 丢层避坑、Remotion 内置 `ffmpeg` 抽帧指令、四边满屏无黑边数学验算等实战经验（详见 [`references/cinematography-and-pitfalls.md`](./references/cinematography-and-pitfalls.md)）。

---

## Repository Structure / 目录结构

```text
brand-motion-promo/
├── SKILL.md                                     # Main Agent Skill instructions (6-phase workflow)
├── scripts/
│   └── capture_press_anchor.mjs                 # Zero-dependency Chrome CDP 2.5x screenshot & box-measurement CLI
├── references/
│   └── cinematography-and-pitfalls.md           # Color grading recipes, edge-coverage math & Chromium/ffmpeg pitfalls
├── README.md
└── LICENSE
```

---

## Installation / 安装方式

### Option 1: Install via CLI (recommended)

```bash
npx skills add zhengduan374-lab/brand-motion-promo
```

### Option 2: Manual install (Antigravity / Claude Code / Agent Skills compatible)

Clone into your global skills directory:

```bash
git clone https://github.com/zhengduan374-lab/brand-motion-promo.git ~/.agents/skills/brand-motion-promo
```

---

## Quick Usage / 使用示例

1. **In your AI coding agent**: Ask the agent to create a beat-synced brand/university/product promo using `brand-motion-promo`.
2. **Standalone press capture CLI** (requires Node 22+ and local Google Chrome):

```bash
node scripts/capture_press_anchor.mjs \
  --keyword "YOUR_BRAND" \
  --targets targets.json \
  --out-dir public/assets/press \
  --manifest src/pressManifest.json
```

---

## License

[MIT](./LICENSE)
