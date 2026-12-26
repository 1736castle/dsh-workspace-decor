# 项目图标与颜色 · Workspace icon & colour

给 DeepSeek Harness 侧栏里的每个项目配上图标和颜色：项目行、它自己的会话区块、新建会话时的项目列表、输入框工具栏、会话标题栏和最新一条消息末尾，都会用同一个颜色标出来，不用重绘整个窗口。也可以管理子工作区，并把一个已有工作区安全地移动到另一个工作区下面。
Give every project in the DeepSeek Harness sidebar an icon and a colour — on its row, on its own block of sessions, in the workspace picker, in the composer toolbar, in the session header and at the end of the newest message — without repainting the whole window. Sub-workspaces can be managed here too, and an existing workspace can be safely moved under another one.

**中文** · [English](#english)

![输入框里的项目切换器：点标签、按颜色挑项目、点 ＋ 新建会话 · The project switcher in the composer: open the chip, pick a project by colour, or start a new chat with ＋](assets/switcher.gif)

![侧栏里的项目颜色 · Sidebar project blocks tinted with the project colour](assets/screenshot-1.png)

![设置图标与颜色 · The icon & colour picker](assets/screenshot-2.png)

![新建会话时选项目 · Picking the project for a new chat](assets/screenshot-3.png)

![标签出现的三个位置 · The project label in three places around the chat](assets/screenshot-4.png)

![输入框里的项目切换器 · The switcher inside the composer toolbar](assets/screenshot-5.png)

> 动图取自仓库自带的 `test/switch.html`（把宿主侧栏和输入框做成可交互的假界面，跑的是真实的 `client.js`）；静态截图来自 `test/case.html` 和真实客户端界面。项目名均为示例数据。
> The animation is recorded in the bundled `test/switch.html` harness, which plays the real `client.js` against a fake host sidebar and composer; the stills come from `test/case.html` and the live client. The project names are demo data.

**搜索关键词 · Search keywords**：工作区、子工作区、移动工作区、项目、图标、颜色、侧栏、配色、会话、着色、选择器、输入框、标签 · workspace、sub-workspace、move workspace、project、icon、colour、sidebar、tint、session、picker、composer chip、chat badge

> 插件市场详情页的截图由本仓库根目录的 `screenshots.json` 声明（指向 `assets/` 下的图片），市场构建时自动抓取。
> The screenshots on the market detail page are declared by `screenshots.json` at the repository root (pointing at the images under `assets/`); the market build picks them up automatically.

---

## 中文

### 这是什么

DSH 侧栏里每个工作区是一个项目块：项目行 + 它下面的会话。这个插件让每个项目拥有自己的图标和颜色，并把这个颜色带到所有"你可能选错项目"的地方，让侧栏读起来像分好颜色的章节，而不是一长串同名条目。

### 0.11.0 更新要点

- **把已有工作区移到父工作区下面**：在已有工作区行上点「…」→ **移动到其他工作区…**，选一个父工作区，看过「原路径 → 新路径」预览后再点「确认移动」。插件会**真实移动整个工作区文件夹**到父工作区目录里，然后请 DSH 更新这个工作区的登记路径。工作区 **ID 不变**，图标、颜色、标题文字色、继承设置和它已有的子工作区都保留；DSH 原生工作区树、输入框切换器和层级显示随之生效。
- **安全优先**：不能移到自身或自己的后代下；目标里已有同名目录、目标路径已登记、跨磁盘、源或目标不是目录、没有写权限、源或目标在预览后发生变化、活跃会话或任务正在使用源目录时，都拒绝移动。已登记的同级工作区仍可作为父工作区，移动后成为子工作区。底层移动或 DSH 登记更新失败会回滚；回滚也失败时明确报告，并保留日志供检查。
- **适配 DSH 0.3.0-rc.5**：同时保留 0.10.1 的客户端服务注入修复。0.11.0 新增宿主侧路由 `/workspace-decor/move`；**更新后请完整退出并重开 DSH 桌面应用一次**，让新宿主模块生效。只刷新网页只会重载浏览器端，移动后端的接口在旧进程里并不存在。

### 0.10.1 更新要点

- **适配 DSH 0.3.0-rc.5**：补上 `uiSession.sessionStatus` 的显式注入。DSH 0.3 把它拆成独立服务后，旧版会在启动时抛出 `cannot get property "uiSession.sessionStatus" without inject` 并撤销客户端，导致侧栏图标、颜色、项目切换标签和关注会话面板全部不生效。现在这些功能在新版 DSH 上恢复；`npm test` 新增客户端服务依赖自检，打包前自动拦截回归。

### 0.10.0 更新要点

- **配色与标题文字颜色**：颜色预设 12 → 30，新增自定义颜色（系统取色器 + 十六进制输入）；项目标题可单独设置文字颜色（30 个预设色、自定义或默认），并把文字色带到项目行、切换器和会话标签；子工作区可继承父工作区的背景色与文字色。
- **子工作区管理**：在项目对话框里新建、重命名、移除子工作区（在实际工作区目录下创建真实子文件夹）；输入框工具栏的项目切换器可展开/折叠子工作区层级。
- **关注会话区（置顶）**：侧栏会话列表最上方新增吸附固定的「★ 关注会话」面板，按「等待我回复 / 正在执行 / 已完成未读」和「当前会话」分组，每组一张带图标、数量徽标和状态色的卡片；面板外层 2px 白色边框加深色描边，滚动时不透底。
- **未读烟花与分组配色**：「已完成未读」条目内持续循环多色烟花，点开读掉后停止；面板标题右侧的调色按钮可展开四组配色区，提供 12 个预设色、自定义取色器和「恢复默认」，选择保存到本地。
- **工具**：新增「工具」区，可一键为当前项目或所有项目重新自动配色，并按标题自动排序工作区。
- **新增交互演示页** `test/follow.html`：内置 56 项断言，覆盖自动收纳、置顶吸附、分组卡片、烟花、点击打开、折叠记忆、配色与刷新后恢复。

### 功能

- **图标选择器**：每个项目行可以挑一个内置表情图标，行首显示图标、彩色圆环和左侧细色条，项目一眼就能找到。
- **项目块着色**：项目行和它下面的所有会话铺一层该项目的淡色；当前所在的项目颜色略深并带一圈细描边，不用整窗换色也能看出当前在哪个项目。
- **项目列表带颜色**：新建会话时打开的"选择工作区"菜单里，每个项目都带同色圆点加整行淡色底，选中前就能认出是哪个项目，而不是只读标题。
- **选完自动跳转**：在列表里选中一个项目后，侧栏会自动滚动到该项目所在的彩色区块，即使它在列表下方看不见的位置，也能立刻确认"我刚选的是哪个"。
- **输入框工具栏项目切换器**：输入框左侧、**标准** 模式后面有一颗项目标签，带颜色圆点和项目名。点一下弹出项目组列表，**每一行都用该项目自己的颜色铺满整行底色并带左侧色条**，当前项目颜色更深并打勾——不用读名字，扫一眼颜色就知道要选哪个。点整行会进入那个项目最新的会话；每行右侧还有一个 ＋ 按钮，直接在那个项目下新建会话（项目还没有会话时，点整行也会新建）。所以在会话中途也能换项目，不必先退出；选的是当前项目时仍然只是跳转侧栏。切换或新建之后，侧栏都会滚到该项目的彩色区块——进入另一个项目会让下面的块整体位移，所以布局稳定后还会补一次跳转。输入框太窄时标签收成只剩圆点，工具栏不会换行。
- **会话窗口里的标签**：会话打开期间，顶部标题栏右侧和最新一条消息末尾（紧挨 token 数与时间）各有一枚项目色标签，颜色与侧栏一致，选错项目在开口之前就能发现。
- **关注会话区（置顶）**：侧栏会话列表最上方固定一块「★ 关注会话」面板，**滚动列表时它始终吸附在顶部**，不会被滚走。整个面板外圈有一圈醒目的白色边框（2px 白边 + 深色外描边），深浅主题与壁纸背景下都清晰可见，一眼就能认出这是关注窗口。它自动收纳需要留意的会话并按状态分组：**等待我回复**（细分为等待确认 / 等待回答 / 等待审查）、**正在执行**、**已完成未读**，以及当前选中的会话（**当前会话**）。四个分组各自渲染成一张独立的“状态卡片”：带该组颜色的极淡底色、同色细描边和左侧 3px 色条，组间留出间距；组头左侧是状态图标（等待 ⏳、执行 ◐ 带脉动、未读 ✦、当前 ▸），标题以各自状态的颜色（黄 / 蓝 / 绿）闪烁提示，右侧为数量徽标。「当前会话」放在三个注意力分组下方、用一条细分隔线隔开，做成中性灰的“正在查看”卡片：没有左侧色条、不闪烁、不抢注意力。**每个「已完成未读」条目自身范围内持续循环爆闪多色烟花**（画在条目底层的 canvas，文字和点击不受影响；不因系统减少动画或切换会话而停），只有点开该条目读掉未读时烟花才停止并销毁。每条左列是所属项目标题、右列是会话标题；两列文字统一为白色，整行底色由该项目的颜色混入深色底（仍可按颜色区分项目），浅色与深色主题下白字都清晰可读。点条目直接打开该会话；打开后切到别的会话时，如果它已不再处于上述任一状态，就会自动从关注区移除，本地存储同步清理；重新进入等待、执行或未读状态时会自动回到面板。面板标题可折叠，折叠状态会记住。面板底色由插件按当前主题实时合成成不透明纯色，深色主题、半透明侧栏和壁纸背景下滚动到面板后面的会话行也不会透出来。点标题栏右侧的调色按钮可在面板内展开配色区：等待我回复、正在执行、已完成未读、当前会话四组各一行，提供 12 个预设色块、自定义取色器和「恢复默认」；选色后该组的标题、图标、卡片底色与描边、条目小圆点、等待标签和闪烁动画（以及未读烟花中的主色）立即换色，选择存入 `dsh-workspace-decor.v1.follow.colors`，刷新后保持，不改项目颜色。项目块内部不再单独显示运行中列表。
- **自动配色**：新项目按工作区 id 自动得到一个颜色，重启不变；新增或删除项目不会让其他项目换色。
- **子项目独立**：嵌套的子项目用自己的颜色，不继承父项目。
- **移动已有工作区到父工作区下**：已有工作区右键菜单新增 **移动到其他工作区…**。选择父工作区后先显示旧路径和新路径，再确认才执行真实的文件夹移动；不删除、不重建工作区，ID、配色、继承设置和子工作区都随原记录保留。候选列表排除源工作区自身及其后代，仍保留已登记的同级工作区。移动成功后 DSH 的侧栏和工作区切换器按新的父子层级显示。
- **本地存储**：选择只存在本机浏览器（`dsh-workspace-decor.v1`），不会写进工作区文件。

### 安装

在 DSH 插件市场搜索 `dsh-workspace-decor` 安装，或把本仓库作为本地 bundle 安装。浏览器代码已预构建，无需构建步骤、无运行时依赖。

**从旧版更新提示**：0.11.0 首次加入宿主侧的移动接口。安装或更新后，请完整退出并重新打开 DSH 桌面应用，而不要只刷新页面；等 DSH 重启后移动后端、侧栏的右键入口才会配套生效。移动只在你确认之后发生，单纯打开对话框或选择目标只预览，不改文件夹与登记表。

### 客户端注册 id（打包自检）

**客户端 bundle 的注册 id 必须等于包名。** DSH Web 客户端模块表用包名作为引导行 id，`client.js` 必须用同一个字符串调用 `window.__ModuleLoader__.load({ id })`；`package.json` 的 `name`、`cordis.patch.yml` 里 `insert` 条目的 `name`、`client.js` 的 `id` 三者必须完全一致。三者不一致时，整段客户端代码不会执行（控制台出现 `could not load`），但插件列表仍显示 enabled / active，因为 `index.js` 的 `apply()` 是空实现。

打包前运行 `npm run check:client-id` 可断言三者相等，不相等会直接报错退出；`prepack` 已挂上这条检查，`npm pack` / 发布时会自动执行。

### 搜索关键词

插件市场的搜索按名称和描述匹配（中文按连续的词串匹配，词与词之间不会自动拆分），插件条目里的中英文描述已经写进下面这些词，搜其中任意一个都能命中：

- 中文：工作区、子工作区、移动工作区、项目、图标、颜色、侧栏、配色、会话、着色、选择器、输入框、标签
- English：workspace、sub-workspace、move workspace、project、icon、colour、sidebar、tint、session、picker、composer chip

### 使用

- 右键项目行 → **图标与颜色**，或点项目行行首的图标。
- 挑一个图标、12 种颜色之一；项目行、会话区块、项目列表、输入框标签和会话标签立即同步更新。
- **恢复默认** 让该项目回到按 id 自动生成的颜色。
- **移动已有工作区**：点已有工作区行右侧的 **…** → **移动到其他工作区…**，选父工作区，核对预览路径再点 **确认移动**。移动完成后原工作区成为所选父工作区的子工作区，原 ID 与配色保持。若提示目标同名、跨盘、目标无效或有活跃会话占用，按提示处理后再预览一次；不要手动搬文件夹来绕过检查。

### 存储与兼容

- 存储键：`dsh-workspace-decor.v1`（浏览器 localStorage）。
- 诊断：`dsh-workspace-decor.v1.diagnostics` 会记录当前着色了多少项目、标签挂载数等，用来判断插件是否真的在这个窗口里生效。
- 扁平（"在一个列表里"）分组模式下没有项目块，但行图标和颜色照常可用。

### 更多

- [docs/DETAIL.zh.md](docs/DETAIL.zh.md) — 中文细节：工作原理、选择器实现、诊断字段、卸载说明。
- [test/case.html](test/case.html) — 镜像宿主侧栏结构的独立测试页，前两张截图即用它和真实界面生成。
- [test/switch.html](test/switch.html) — 输入框切换器的独立测试页：项目行带「新会话」按钮、会话行可点、侧栏可滚动，切换项目、点＋新建、自动跳转都能在这页上验证。
- [test/follow.html](test/follow.html) — 关注会话区的独立测试页：内置 56 项断言（首轮 53 项 + 刷新后 3 项），覆盖自动收纳、按状态分组、置顶吸附、面板白色外框、状态卡片与图标、当前会话中性底部卡片、未读条目内烟花持续绘制及点击后停止、条目左右列与白字可读性（含深色主题）、分组标题字号与闪烁、点击打开、切换后移除、重新进入状态后回归、折叠记忆、半透明/深色主题下的不透明底色、分组配色即时生效、恢复默认，以及刷新后从本地存储读回配色。

### 许可

MIT

---

## English

### What it is

Every workspace in the DSH sidebar renders as one project block: the project row plus the sessions below it. This plugin gives each project its own icon and colour and carries that colour everywhere you might pick or mis-pick a project, so the sidebar reads as colour-coded sections instead of one long list of similar titles.

### What's new in 0.11.0

- **Move an existing workspace under a parent workspace** — on an existing workspace row choose **⋯ → Move to another workspace…**, pick a parent, review the old-path → new-path preview, then confirm. The plugin moves the **whole workspace folder** into the parent's folder for real and then asks DSH to update the registered path. The workspace **ID stays the same**, as do its icon, colours, title text colour, inherited settings and existing sub-workspaces; DSH's native workspace tree, composer switcher and nesting follow immediately.
- **Guards first** — a workspace cannot be moved into itself or its own descendant; a same-name folder at the destination, an already-registered destination path, a different drive, a source or target that is not a folder, a read-only target, a path changed after preview, or active sessions/tasks using the source all block the move. A registered peer workspace is still a valid parent and becomes the new parent after the move. A failed folder move or DSH registry update rolls back; if rollback is also incomplete the error says so explicitly and the plugin log keeps the evidence.
- **DSH 0.3.0-rc.5** — the 0.10.1 client service-injection fix is kept. Version 0.11.0 adds the host route `/workspace-decor/move`; **fully quit and reopen the DSH desktop app once after updating** so the new host module is loaded. A page refresh only reloads the browser half.

### What's new in 0.10.1

- **DSH 0.3.0-rc.5 compatibility** — declare `uiSession.sessionStatus` as an explicit client dependency. DSH 0.3 split it into a tracked service of its own; the old declaration failed at startup with `cannot get property "uiSession.sessionStatus" without inject` and rolled back the client, so sidebar icons and colours, project chips and the followed-conversations panel did not appear. They are restored on the new DSH, and `npm test` now guards the client's service declarations before packing.

### What's new in 0.10.0

- **Colours and title text colour** — the palette grows from 12 to 30 presets, with a custom colour (system picker + hex input); each project title can get its own text colour (30 presets, custom or default), carried into the project row, switcher and session badges; a sub-workspace can follow the parent workspace's background and text colours.
- **Sub-workspace management** — create, rename and remove sub-workspaces (real folders under the workspace); the composer project switcher can expand or collapse the sub-workspace tree.
- **Followed conversations (pinned)** — a sticky "★ Followed conversations" panel at the top of the session list, grouped into Waiting for your reply / Running / Completed · unread and Current conversation, each a state card with icon, count badge and state colour; the panel has a 2px white outer border with a dark edge and an opaque background while the list scrolls.
- **Fireworks and per-group colours** — every Completed · unread row loops multicolour fireworks that stop once the row is opened; a palette button in the panel header opens four colour rows with 12 presets, a custom picker and Reset to default, saved locally.
- **Utilities** — a Utilities section re-colours the current project or all projects automatically and sorts workspaces by title.
- **A new interactive harness** `test/follow.html` — 56 built-in assertions covering auto-inclusion, sticky pinning, state cards, fireworks, click-to-open, fold memory, colours and their restore after reload.

### What it does

- **Icon picker** — every workspace row gets an emoji icon chosen from a built-in set, plus a colour ring and a left colour bar, so the row is easy to find.
- **Per-project block tint** — the project row and every session under it sit on a panel of that project's own colour. Every project gets a light tint; the project you are currently in gets a slightly stronger tint and a thin outline, so the active section is obvious without any full-window recolouring.
- **Colour in the workspace picker** — the list you open when you start a new chat (the "选择工作区" menu) shows the same colour on every project: a dot in the project colour plus a faint row tint, so you can see which project you are about to pick instead of reading titles only.
- **Sidebar jump on pick** — picking a project scrolls the sidebar straight to that project's coloured block, even when it sits below the fold, so "which one did I just pick" is answerable at a glance.
- **A project switcher in the composer toolbar** — the empty seat at the left of the composer toolbar, after the **标准** preset, holds a chip with the active project's colour dot and title. Clicking it opens the list of projects, and **every row is filled with that project's own colour plus a left colour strip** — the current project deeper, outlined and ticked, so the right project can be recognised by colour without reading titles. Picking a row enters that project's latest conversation; a **＋** button at the right of each row starts a new conversation inside that project (a project with no conversations starts one when the row itself is picked). So a conversation can move to the right project without leaving it. Picking the current project still just jumps the sidebar. Either way the sidebar scrolls to that project's coloured block, and because entering another project shifts every block below it, the jump is repeated once the layout has settled. When the composer is too narrow to keep one row, the chip collapses to the colour dot alone so the toolbar never wraps.
- **Project badges inside the chat window** — while a conversation is open, the project it belongs to is labelled with a colour pill: one in the session header (top right) and one at the end of the latest message, right next to the token count and time. The colour matches the sidebar, so a mis-scoped session is obvious before you type.
- **Followed conversations (pinned)** — a sticky "★ Followed conversations" panel sits at the top of the session list and stays pinned there while the list scrolls. The whole panel is framed by a prominent 2px white outer border with a dark outer edge, so it is recognisable at a glance in light, dark and wallpaper themes. It collects the conversations that need your attention, grouped by state: **Waiting for your reply** (split into waiting approval / answer / plan review), **Running**, **Completed · unread**, and the conversation you currently have open (**Current conversation**). Each group is rendered as its own state card with a faint tint, a matching hairline border, a 3px colour bar on the left and spacing between cards; the card header shows a state icon (⏳ waiting, pulsing ◐ running, ✦ unread, ▸ current), a bold blinking title in the state colour and a count badge. **Current conversation** sits below the three attention groups behind a hairline divider as a neutral grey "viewing" card — no colour bar and no blinking. Every **Completed · unread** row keeps looping multicolour fireworks inside its own bounds (a canvas beneath the text, pointer-transparent; it does not stop for reduced-motion settings or when you switch conversations) and stops only when the row is clicked and read. Every row shows the project title on the left and the session title on the right; both labels are white and the row tint mixes the project's colour into a dark base, so the text stays readable in light and dark themes while rows are still distinguishable by project colour. Clicking an entry opens that conversation. After you open one and switch to another conversation, it is dropped from the panel (and from local storage) if none of those states still apply; whenever it enters waiting, running or unread again it comes back automatically. The panel header folds and remembers its state. The panel surface is composited at runtime into an opaque colour from the current theme, so session rows scrolling underneath never show through — not in the dark theme, with a translucent sidebar token, or over a wallpaper. A palette button at the right of the header opens an in-panel colour section: one row each for Waiting for your reply, Running, Completed · unread and Current conversation, with 12 preset swatches, a custom colour picker and Reset to default. Picking a colour immediately recolours that group's heading, icon, card tint and border, entry dots, waiting tag, blink animation (and the accent in the unread fireworks); the choice is stored in `dsh-workspace-decor.v1.follow.colors` and survives a reload without touching project colours. Project blocks no longer show a separate running list.
- **Automatic colours** — a new project starts with a colour derived from its workspace id, so nothing has to be configured, and adding a project never recolours existing ones. Nested sub-projects keep their own colour instead of inheriting the parent's.
- **Storage** — choices are saved in this machine's browser storage only (`dsh-workspace-decor.v1`); nothing is written into the workspace files.
- **Move an existing workspace under a parent** — the workspace context menu has **Move to another workspace…**. Pick a parent, inspect the old and new paths, and only then confirm; the folder is moved for real, while the workspace row is updated in place so its ID, colours, inherited settings and sub-workspaces survive. The parent picker excludes the source and its descendants but keeps registered peer workspaces as valid choices. After the move DSH's sidebar and workspace switcher show the new hierarchy.

### Install

Install it from the DSH plugin market (search for `dsh-workspace-decor`), or install this repository as a bundle. The package ships its browser code prebuilt: zero runtime dependencies and no build step.

**Updating from an older release:** 0.11.0 is the first release with a host-side move route. After installing or updating, fully quit and reopen the DSH desktop app rather than only refreshing the page. The move backend and the sidebar entry point are then live together. Nothing moves when you open the dialog or pick a target — only the explicit confirm action changes the folder and workspace registry.

### Client registration id (pre-pack check)

**The client bundle's registration id must equal the package name.** The DSH Web client module table uses the package name as the bootstrap row id, so `client.js` must call `window.__ModuleLoader__.load({ id })` with that exact string. Three values must match: `package.json`'s `name`, the `insert` entry's `name` in `cordis.patch.yml`, and the `id` in `client.js`. When they drift apart the whole client half silently never runs (the console shows `could not load`) while the plugin row still reads enabled / active, because `index.js`'s `apply()` is empty.

Run `npm run check:client-id` before packing to assert the three are equal; it exits non-zero on a mismatch. `prepack` runs it automatically for `npm pack` and publishing.

### Search keywords

The market searches a plugin's name and description. A Chinese query matches a contiguous run of characters, so use a single term rather than a phrase; both descriptions in the entry carry the words below and either one hits:

- Chinese: 工作区、子工作区、移动工作区、项目、图标、颜色、侧栏、配色、会话、着色、选择器、输入框、标签
- English: workspace, sub-workspace, move workspace, project, icon, colour, sidebar, tint, session, picker, composer chip

### Use

- Right-click a workspace row → **Icon & color**, or click the icon at the start of the row.
- Pick an icon and one of 12 colours; the row, that project's session block, the picker, the composer chip and the chat badges update immediately.
- **Restore defaults** puts the project back on its automatic colour.
- **Move an existing workspace** — choose **⋯ → Move to another workspace…** on the workspace row, select a parent, check the preview paths, then click **Confirm move**. The source becomes a sub-workspace of the chosen parent with its original ID and colours. If you see a same-name conflict, cross-drive warning, invalid target or active-session warning, resolve it and preview again; do not bypass the checks by moving folders by hand.

### Details

- [docs/DETAIL.md](docs/DETAIL.md) — behaviour, the `dsh-workspace-decor.v1` storage key, the diagnostics view and uninstall notes.
- [test/case.html](test/case.html) — a standalone harness that mirrors the host's sidebar structure; the screenshots above were taken from it and from the live client, so the names and projects in them are examples rather than a real workspace list.
- [test/switch.html](test/switch.html) — a harness for the composer switcher: project rows carry the "new conversation" button, session rows are clickable and the sidebar scrolls, so switching, ＋ and the automatic jump can all be replayed here.
- [test/follow.html](test/follow.html) — a harness for the followed-conversations panel: 56 built-in assertions (53 on the first run plus 3 after a reload), covering auto-inclusion, state grouping, sticky pinning, the white outer frame, state cards and icons, the neutral bottom card for the current conversation, continuous fireworks inside unread rows that stop once the row is clicked, row columns and white text readability (including the dark theme), heading size and blink, click-to-open, removal after switching away, re-entry on new activity, the fold state, the opaque surface under translucent or dark theme tokens, live per-group colours, reset to default, and reading the colours back from local storage after a reload.

### License

MIT
