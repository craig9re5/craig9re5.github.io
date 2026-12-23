# MyWeb 改版设计方案稿（对标 Shinokawa Editorial 风格）

> **状态**：方案评审与原型阶段（未改动线上 Jekyll 模板文件）  
> **参考站点**：[Rongguang Liang (Shinokawa)](https://shinokawa.top/)  
> **目标站点**：Craig Tateishi / クレゴ（`d:\Codes\MyWeb`）  
> **核心要求**：模仿参考站视觉与布局设计，**移除 `Photos` 与 `Publications`**，将 **`CV` 改为 `About Me`**。  
> **可交互原型**：[`docs/prototype/index.html`](./prototype/index.html)（零构建原生 HTML/CSS/JS，支持直接双击打开或本地 HTTP 预览）

---

## 一、设计目标与对标拆解

参考站 `shinokawa.top` 的视觉气质可以概括为 **「学术期刊目录 × 安静个人笔记本」**。与其现有站点常用的厚重卡片阴影、玻璃拟态或强装饰色块不同，它的完成度来自以下 5 个克制的支柱：

1. **暖纸面与深炭黑双主题**：浅色底采用带纸张暖意的 `#faf9f6` 搭配近黑墨色 `#1c1c1e`；深色底切换为 `#0f1012` 与柔和象牙字 `#ebe9e4`，辅以极低饱和度的雾霾蓝（`#3e5b74` / `#a7bdd1`）作为唯一强调色。
2. **Newsreader + Figtree + Tabular Mono 三字体层级**：标题与文章题名用优雅衬线体 `Newsreader`，正文与导航用干净无衬线体 `Figtree`，日期、字数、标签与编号全部交给开启等宽数字（`tabular-nums`）的等宽字体。
3. **左栏粘性章节索引（`.chap`）**：`Home` 与 `About Me` 共用「顶部分割线 + 左侧 `212px` 粘性大写栏目标签 + 右侧主内容区」的专著式双栏网格，长页面滚动时阅读定位极清晰。
4. **Notes 顶部横幅叠层双栏（`.banner` + `.shell`）**：与纸面极简的首页形成节奏反差——文章列表与详情页顶部引入 `400–420px` 横幅插画并向 `--bg` 渐变消隐，下方由 `-112px` 负边距上浮的左侧栏（`272px`）与文章卡片流承接。
5. **克制的微交互与暗色图片降亮**：链接仅保留浅色 `1px` 下划线并在悬停时转向 `--accent`；深色模式下自动压低插画与正文配图亮度（`--img-dim` / `--fig-dim`，悬停恢复），并为深色徽章提供浅灰白衬底。

---

## 二、信息架构调整（裁剪与重构）

### 1. 顶部导航对照

| 原站（Shinokawa）导航 | 改版后（MyWeb）导航 | 调整说明 |
| :--- | :--- | :--- |
| `About` (`/`) | **`Home`** (`#home` / `/`) | 由于 `CV` 已改名为 `About Me`，将首页导航文案由 `About` 改为 `Home`，避免与 `About Me` 产生语义冲突。 |
| `Publications` (`/publications/`) | *（移除）* | 按需求移除学术发表页及首页对应章节。 |
| `Notes` (`/notes/`) | **`Notes`** (`#notes` / `/notes/` 或 `/archive/`) | 承接现有博客归档、实时搜索、分类与标签筛选。 |
| `Animation` (`/animation/`) | **`Animation`** (`#animation` / `/animation/`) | 保留月度海报墙栏目，后续可由 `_data/animation.yml` 驱动。 |
| `Photos` (`/photos/`) | *（移除）* | 按需求移除摄影相册页。 |
| `CV` (`/cv/`) | **`About Me`** (`#about` / `/about/`) | 保留原站 `CV` 页的高级章节排版，将内容转为个人简介、时间线（可选）、兴趣、链接与站点信息。 |

> 最终导航精简为 **4 项**：`Home` · `Notes` · `Animation` · `About Me`，右侧保留克制的双态深浅色切换按钮。

### 2. 页面与现有功能映射

| 页面 / 视图 | 原型路由 | 对应现有仓库内容 |
| :--- | :--- | :--- |
| **Home** | `#home` | `index.html` + `avatar.webp` + `SwimLibrary` + `MyWeb / Post Composer` + 最新 5 篇文章 + 当月动画预览 |
| **Notes** | `#notes` | `archive.md` 全部 7 篇已发布文章、实时搜索、分类/标签过滤（严格隐藏空 `excerpt`） |
| **Note Detail（公开演示）** | `#note/shanghai` | `_layouts/post.html` 排版体系、粘性目录、引用、代码块、表格、原生 `<dialog>` 灯箱、Giscus 占位 |
| **Note Detail（加密演示）** | `#note/bitter-lesson` | `post-crypto.js`（Web Crypto v2）加密文章门禁样式与解锁后动态渲染流程 |
| **Animation** | `#animation` | 新增栏目，按月份分组的 `480×678` 竖版海报网格（原型暂用 8 张本地 SVG 占位海报） |
| **About Me** | `#about` | `about.md` 个人信息与签名语 + 原 `CV` 页章节式时间线/兴趣/链接/Colophon（含三态外观设置） |

---

## 三、视觉设计系统规范（Design Tokens）

### 1. 色彩系统（支持 `color-scheme: light dark` 与 `light-dark()`）

| Token | 浅色模式 | 深色模式 | 用途 |
| :--- | :--- | :--- | :--- |
| `--bg` | `#faf9f6` | `#0f1012` | 页面主纸面背景 |
| `--surface` | `#ffffff` | `#16171a` | Notes 卡片、侧栏小组件、文章主体卡 |
| `--surface-2` | `#f3f2ee` | `#1b1c20` | 内联代码、代码块、输入框底、图框占位 |
| `--ink` | `#1c1c1e` | `#ebe9e4` | 主标题、正文强调、当前导航下划线 |
| `--ink-2` | `#46464b` | `#bdbbb5` | 正文段落、导航链接、卡片摘要 |
| `--muted` | `#6e6d69` | `#8e8c87` | 日期、等宽元信息、图注、标签符号 |
| `--line` | `#1c1c1e1a` | `#ebe9e417` | 细分割线、卡片边框、图框描边 |
| `--line-2` | `#1c1c1e33` | `#ebe9e430` | 链接下划线、子项目竖线、悬停边框 |
| `--accent` | `#3e5b74` | `#a7bdd1` | 链接悬停色、目录当前项、文本选中主色 |
| `--accent-soft` | `color-mix(accent 8%)` | `color-mix(accent 10%)` | 按钮悬停微底、提示条底色 |
| `--img-dim` | `none` | `brightness(.86) contrast(1.03)` | Hero 插画、Banner、海报暗色降亮 |
| `--fig-dim` | `none` | `brightness(.8) contrast(1.06) saturate(.95)` | 文章封面与插图暗色降亮（悬停恢复） |

### 2. 字体栈与排版层级

- **字体栈**：
  - `--font-serif`: `"Newsreader", "Noto Serif SC", "Source Han Serif SC", "Songti SC", "STSong", Georgia, serif`
  - `--font-sans`: `"Figtree", "PingFang SC", "Hiragino Sans GB", "Noto Sans SC", "Microsoft YaHei", system-ui, sans-serif`
  - `--font-mono`: `ui-monospace, "SF Mono", "JetBrains Mono", Menlo, Consolas, monospace`
- **托管方案对比**：
  - *原型阶段*：使用 Google Fonts `Newsreader` + `Figtree`（零体积、便于预览）。
  - *正式上线建议*：可参考原站将 `Newsreader Variable` 与 `Figtree Variable` 两个 `.woff2` 字体文件自托管至 `assets/fonts/`，彻底消除第三方网络波动并提升首屏稳定性。

| 角色 | 字体 | 字号 | 字重 | 行高 | 字距 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Home `h1` | `--font-serif` | `clamp(2.35rem, 1.8rem + 2.4vw, 3.5rem)` | `400` | `1.04` | `-0.022em` |
| 子页 `.page-title` | `--font-serif` | `clamp(2.1rem, 1.5rem + 2.2vw, 2.75rem)` | `400` | `1.08` | `-0.022em` |
| 文章详情 `h1` | `--font-serif` | `clamp(1.9rem, 1.35rem + 2vw, 2.5rem)` | `400`（中文 `500`） | `1.16`（中文 `1.30`） | `-0.02em`（中文 `0.01em`） |
| Notes 卡片标题 | `--font-serif` | `1.5rem`（中文 `1.375rem`） | `500` | `1.30` | `-0.012em`（中文 `0`） |
| 章节标签 `.chap-head h2` | `--font-sans` | `0.75rem`（大写） | `600` | `1.25` | `0.14em` |
| 正文 `body` / `.prose` | `--font-sans` | `1.0625rem` | `400` | `1.72`（中文 `1.82`） | `normal` |
| 导航链接 | `--font-sans` | `0.9375rem` | `400` | `1.40` | `0.005em` |
| 日期 / 标签 / 页脚 | `--font-mono` | `0.72rem–0.75rem` | `400` | `1.50` | `0.02em` |

**中英文混排细节（`:lang(zh)`）**：中文文章标题字重提升至 `500` 并略放宽行高至 `1.30`；正文行高由 `1.72` 增至 `1.82`；中文 `blockquote` 取消斜体并转为 `--muted` 色以保持宋体/黑体阅读舒适度。

### 3. 栅格与响应式断点

- 内容最大宽度 `--w: 1120px`，流体页边距 `--gutter: clamp(20px, 4vw, 40px)`，顶栏最小高度 `--header-h: 60px`。
- **`<= 900px`**：Notes 顶部横幅收缩至 `200px`，`.shell` 叠层负边距减至 `-60px` 并转为单栏（文章主列优先 `order: 1`，侧栏下沉 `order: 2`，个人卡片改为 `72px 1fr` 横排，TOC 隐藏）；Animation 网格由 4 列转为 2 列。
- **`<= 860px`**：`.chap` 由 `212px 1fr` 粘性左栏折叠为单栏，栏目链接右对齐。
- **`<= 720px`**：首页 Hero 由 `5fr / 7fr` 折叠为上下结构，右图横向贴边出血（bleed）；`Recent Notes` 标题独占第二行；Notes 带封面卡片转为封面置顶（`16/9`）。
- **`<= 640px` / `<= 600px`**：`About Me` 时间线徽章缩小为 `44px`，日期折行至正文下方；文章详情内边距收紧至 `24px 20px 32px`；翻页卡与键值对列表转为单栏。

---

## 四、核心页面与组件方案

1. **Home（首页）**
   - 首屏非对称双栏（`5fr / 7fr`）：左侧为 `60px` 圆形头像、`Craig Tateishi` 大号衬线标题、`クレゴ · ようこそ クレゴの世界へ`、引用与简介、单色图标行（Email / GitHub / Bilibili / RSS）+ 竖线分隔的 **`About Me`** 入口；右侧为 `16:10` 插画框（原型使用原创 SVG `hero-cover.svg`，标注可替换位）。
   - 下方依次展开 4 个左栏粘性章节：`NEWS`（站点动态）→ `PROJECTS`（`SwimLibrary 拾页书馆` 与 `MyWeb`，内嵌 `Local Post Composer`、`Web Crypto v2 Reader` 竖线子项目）→ `RECENT NOTES`（最新 5 篇，点击直达）→ `ANIMATION`（当月 4 部海报预览）。
2. **Notes（文章列表）**
   - `400px` 横幅插画（`notes-banner.svg`）渐隐过渡至 `--bg`，卡片流上浮 `-112px`。
   - 左侧栏包含 4 张轻边框卡片：头像资料卡（用柔和 `--surface-2` 方框承载现有预裁切圆形 `avatar.webp`，避免透明角在深浅背景上显得生硬）、实时搜索、Categories 分类计数、Tags 标签云。
   - 筛选激活时动态插入 `.w-card.head` 顶部结果卡（`← All notes` + 分类/标签名 + `N entries`）。
   - 同时展示**纯文本卡片**与**右侧 `16:10` 封面卡片**（`.has-cover`）两种形态。
3. **Note Detail（文章详情：公开与加密双场景）**
   - 复用 Notes 的顶部横幅与左栏，左栏替换为粘性 `On this page` 目录（`IntersectionObserver` 自动高亮当前章节，H3 缩进）。
   - 公开长文（`#note/shanghai`）展示标题、元信息、字数/阅读时长、正文排版、带语言角标的代码块、等宽数字表格、居中短分割线 `96px`、原生 `<dialog closedby="any">` 图片灯箱以及 Giscus 评论区占位。
   - 加密长文（`#note/bitter-lesson`）提供极简纸面风密码门禁（原型输入 `demo` 或点击一键预览解锁），解锁后平滑显现正文、动态挂载目录并展示延迟加载的评论区提示。
4. **Animation（追番记录）**
   - 页面大标题下按月分组（`2026.12 · 本月追番`、`2026.10 · 秋季完结`），每组使用「等宽月份 + 中文注释 + 拉伸细线 + 部数」的杂志式小标题，下方为 4 列（移动端 2 列）`480×678` 海报墙。
5. **About Me（关于我，原 CV 改造）**
   - 顶部标题行左置 `About Me` 与邮箱链接，右置 `GitHub ↗`、`SwimLibrary ↗`（替代原 `CV (PDF)` 下载按钮）。
   - 章节顺序：`PROFILE`（头像、签名语、基础信息键值表）→ `TIMELINE`（沿用原 CV 页徽章 + 机构 + 职务 + 右置日期排版，标注 `[Editable]` 方便替换为真实经历或整节删去）→ `INTERESTS` → `LINKS` → `COLOPHON`（技术栈 + 三态 `System / Light / Dark` 外观选择器，与右上角主题按钮双向同步）。

---

## 五、现有 Jekyll 站点兼容与迁移清单

### 1. 必须保留的规则与能力

- **严格遵守 `.agents/AGENTS.md`**：对于 `excerpt: ""` 的文章（当前已发布篇目中的《所有人都低估了哈基米》和《长长鳕鱼堡报吃》），列表卡片**严禁自动生成或补全摘要**，仅在手动写了非空 `excerpt`（或加密提示语）时渲染 `.note-card-desc`。
- **加密阅读链路**：保留 `assets/js/post-crypto.js`（Web Crypto v2）及解锁后自动调用 `enhanceCodeBlocks()`、`enhancePostTables()`、`enhancePostImages()`、`refreshEditorialToc()` 与延迟加载 Giscus 的逻辑。
- **Giscus 主题同步**：顶栏或 `About Me` 切换深浅色时，继续通过 `postMessage` 同步 Giscus iframe 的 `theme`。
- **本地发帖器入口**：保留 `http://127.0.0.1:4173/post-composer.html` 的本地环境检测显示逻辑（仅在 `localhost` / `127.0.0.1` 出现，不影响线上极简外观）。
- **站点基础能力**：保留 `feed.xml`、`sitemap.xml`、`robots.txt`、`404.html` 及 `_config.yml` 中的 `site_closed` 开关机制。

### 2. 后续正式落地的文件变更范围（确认方案后执行）

- **新增数据文件**：`_data/animation.yml`（追番记录）、`_data/projects.yml`（首页项目与子项目）。
- **新增 / 重构样式与脚本**：
  - `assets/css/shinokawa.css`（或替换现有 `editorial-site.css`）
  - `assets/js/site-theme.js`（精简为单一主题系统 + `color-scheme` 三态逻辑 + Giscus 同步）
- **模板调整**：
  - `_layouts/default.html`（精简 `<head>` 主题防闪烁脚本与统一单样式表）
  - `_includes/site-header.html` / `_includes/site-footer.html`（4 项导航 + 简洁等宽页脚）
  - `index.html`（Hero Spread + 4 个 `.chap` 章节）
  - `archive.md` 或新增 `notes.md`（Banner + 叠层双栏 + 实时搜索/分类/标签过滤）
  - `_layouts/post.html`（Banner + 粘性 TOC + 加密门禁 + 原生灯箱）
  - `animation.md`（月度海报墙）
  - `about.md`（`About Me` 章节式布局 + 三态外观设置）
- **资源准备**：替换 `hero-cover`、`notes-banner` 与动画海报封面；按需决定是否自托管 `Newsreader` / `Figtree` `.woff2`。

---

## 六、原型体验与待确认决策（Open Questions）

打开 [`docs/prototype/index.html`](./prototype/index.html) 即可直接体验以下交互：
- 顶栏 4 个主视图切换（`Home` / `Notes` / `Animation` / `About Me`）及底部文章详情视图；
- 右上角深浅色双态切换（遵循系统默认值，与 `About Me` 中的三态 `System / Light / Dark` 实时同步且跨刷新记住）；
- `Notes` 页面实时搜索、分类计数切换、标签筛选与动态结果头卡；
- `#note/shanghai` 目录滚动高亮与原生 `<dialog>` 图片灯箱；
- `#note/bitter-lesson` 输入 `demo` 或一键解锁查看英文长文及动态目录；
- `390×844` 移动端与 `1280×800` 桌面端完整自适应。

### 进入正式 Jekyll 改造前，请确认以下 5 项决策：

1. **是否下线旧双主题切换（Editorial / Classic）？** 建议彻底移除旧 Cayman/Classic 玻璃拟态分支，全站统一到这套新设计，样式体积与维护成本都能大幅下降。
2. **博客列表路由策略**：希望新 URL 改为 `/notes/`（并让原 `/archive/` 自动重定向或保留静态兼容页），还是保持 `/archive/` URL 不变、仅将导航显示文案改为 `Notes`？
3. **`Animation` 栏目去留**：是否确定保留为 `_data/animation.yml` 驱动的月度追番页？如果暂不打算维护追番海报，也可以改造成「书影音记录」或暂时隐藏导航入口。
4. **`Library（拾页书馆）` 曝光位置**：当前原型将其放在首页 `Projects` 与 `About Me` 链接区以维持 4 项极简导航；你是否希望仍把它作为一个外链直接放回顶部导航？
5. **视觉素材与上线时机**：首页 `16:10` 主图、Notes 顶部 Banner 图打算使用你自己的插画/摄影作品还是让我继续准备极简风格配图？字体偏好自托管 WOFF2 还是继续走 Google Fonts？以及改版落地时是否同时将 `_config.yml` 中的 `site_closed: true` 改为 `false` 恢复对外访问？
