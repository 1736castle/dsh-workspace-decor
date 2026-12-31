# 项目图标与颜色 · Workspace icon & colour

给 DeepSeek Harness 侧栏里的每个工作区配上图标和颜色，把同一项目的工作区行、会话区块、工作区选择器、输入框项目切换器和会话标签统一标色。0.12.0 起还支持**纯粹在浏览器端维护的工作区逻辑层级**：把已有工作区移动到另一个工作区下面，只改变侧栏展示的从属关系，不动真实文件夹。

**搜索关键词 · Search keywords**：工作区、子工作区、工作区层级、逻辑层级、移动工作区、项目、图标、颜色、侧栏、配色、会话、着色、选择器、输入框、标签 · workspace, sub-workspace, workspace hierarchy, logical hierarchy, move workspace, project, icon, colour, sidebar, tint, session, picker, composer chip

## 中文

### 这是什么

DSH 侧栏里每个工作区是一个项目块：项目行和它下面的会话。这个插件给每个项目自己的图标和颜色，并把这个颜色带到所有可能选错项目的位置，让侧栏读起来像分好颜色的章节。每个项目的设置保存在本机浏览器；插件不在工作区里留下任何文件。

### 0.12.0 更新要点

- **工作区从属改为独立关系表**：拖一个工作区行到另一个工作区中间，或在 **工作区设置 → 管理子工作区** 里管理直接子工作区；右键的 **新建子工作区** 带加号图标，会直接新建真实子文件夹并登记为子工作区。逻辑拖拽只更新浏览器端的 `dsh-workspace-decor.relations.v1`，然后按新关系在侧栏显示父子层级。
- **不移动文件夹**：不重命名、不复制、不删除、不搬动任何目录，也不修改 DSH 工作区记录里的路径、会话语录或配色。源工作区 ID、图标、颜色、标题文字色、继承设置和已有子工作区都保留。
- **只改展示从属**：拖拽只改逻辑从属；在「管理子工作区」里点 **移出子工作区** 可解除逻辑父子关系，文件夹和工作区都保留。
- **安全校验**：不能设为自身或自己的后代，拒绝形成环；父工作区必须仍然存在。写入关系表前先校验，并以单次 localStorage 写入保存，失败时保持原关系不变；删除或失效的工作区在显示时自动忽略，不出现悬空引用。
- **移除 0.11.0 的宿主端目录移动**：不再有移动文件夹、跨盘检查和宿主移动路由，因而不会出现“移动工作区时发生内部错误”这类由目录操作带来的失败。保留 0.10.1 的 DSH 0.3.0-rc.5 客户端服务注入修复，并修正内置默认工作区在预览中的本地化名称。
- **常驻加载**：本版是纯客户端实现，安装或更新后刷新 DSH 网页即可；无需重启 DSH 宿主。

### 本次新增：父工作区卡片、透明度、折叠联动与拖拽关系

- **折叠联动**：在侧栏收起一个主工作区时，挂在它下面的逻辑子工作区会一起隐藏；重新展开后子工作区和更下一层都会回来。有原生子工作区的主工作区跟随 DSH 原生折叠状态；叶子工作区如果挂了逻辑子工作区，插件会把 ▾/▸ 三角形放到该工作区的头像上（默认展开，点头像收起全部后代，再点展开），并记住折叠状态。三角形和头像合并成一个点击区域，不再另外放独立箭头按钮。收起和展开带 180ms 的高度与透明度过渡，收起时保留原卡片外观到淡出结束；不支持 Web Animations 的环境直接切换。鼠标悬浮在带三角形的头像上时，头像内用该工作区的实色主色作完全不透明背景，只显示对比色的加粗阿拉伯数字（该分支全部子工作区数量，含更深层、不含父工作区自己）；悬浮期间原来的 logo 和右下角折叠箭头都会隐藏，只留下干净数字，数字通过 `data-dws-toggle-count`、`--dws-count-bg/--dws-count-fg` 与 `.dws-wsCount` 标记。
- **拖拽调整关系**：把工作区行拖到另一个工作区行上，按落点位置分三种：上 1/4 或下 1/4 = 成为同级、放在目标上方或下方；中间一半 = 成为目标的子工作区（追加到现有子工作区后面）。跨原生父级也可以拖，不能拖到自身或自己的后代上。拖拽只改逻辑关系与兄弟顺序，依旧不动真实文件夹。
- **父工作区卡片**：一个父工作区连同它下面所有可见的子工作区合成一张圆角卡片：同一片不透明底色、左侧色条和细边框，成员之间没有空隙。子工作区全部收起后，父工作区仍保留自己的卡片，不会突然变回普通行。
- **透明度可按工作区单独调整**：工作区默认完全不透明；100% 会把较足的项目色与不透明底色混成实色卡片，不再像一层暗色薄雾，也不会一层层叠半透明色。右键工作区 → **工作区设置**，滑条只作用于当前工作区（0%～100%，每格 5%，越低越透明），拖动即时生效，旁边的「恢复」只还原当前工作区的不透明度且同样即时生效。关注会话右上角 🎨 只管关注面板自己的配色，不再出现全局工作区透明度控件。
- **一体化的实时预览卡片与内联气泡**：右键工作区只有 **工作区设置** 和 **新建子工作区**（独立加号图标）两个入口，不再有“移动到其他工作区”。点工作区头像不再直接弹设置页；设置只从右键菜单的「工作区设置」进入。设置页就是一张可编辑的实时预览卡：点**头像**改图标，点**标题**改标题文字颜色，点**颜色胶囊**（显示当前色值）改主色，点旁边的**自动配色胶囊**一键为当前工作区配色。图标盘（24 项）、主色/文字色盘（各 30 色）、继承父工作区、十六进制自定义色和自动配色都在卡片内部向下展开的小气泡里，父卡片和预览始终可见，不打开任何外观子弹窗；选图标、预设色、默认文字色或自动配色后气泡立刻收起，结果直接显示在预览里并自动保存。十六进制输入不合法时在输入框下方当场提示并保留上次有效颜色；有效内容立即应用，回车后收起。气泡下方始终是不透明度滑条和「子工作区」入口（管理操作仍打开子工作区管理窗）。只有「恢复默认外观…」先在卡片内弹小确认框（点 ×、按 Esc 或点卡片外只取消确认）；「自动配色」点一下立即应用。批量自动排序和“一键设置全部配色”已移除。
- **当前工作区更醒目**：正在使用的工作区行使用更浓的同色底、更亮的左侧粗色条和光晕、2px 外圈、2px 图标环以及加粗标题；它所在的整个项目区块也加深底色和边框。颜色仍由项目自身配色派生，不遮住文字。
- **新增本地存储**：兄弟顺序单独存于 `dsh-workspace-decor.relation-order.v1`，折叠状态单独存于 `dsh-workspace-decor.relation-collapsed.v1`，各工作区的不透明度存于 `dsh-workspace-decor.v1.workspace-opacity`，格式为 `{"version":1,"values":{"<工作区id>":0～100}}`（某个工作区为默认 100% 时不写；旧版单个数值会自动迁移为所有工作区同值），原有关系表格式不变。

### 功能

- **图标与颜色**：每个项目行可挑表情图标、圆环色和左侧色条；项目行、会话区块、工作区选择器、输入框项目切换器和会话标签使用同一套配色。
- **关注会话（置顶）**：侧栏顶部的「★ 关注会话」面板按等待我回复、正在执行、已完成未读和当前会话分组；分组配色、折叠状态、已完成未读的烟花效果以及颜色自定义都保存在本地浏览器。
- **自动配色**：新项目按工作区 id 得到颜色，刷新后不变；增加或删除项目不会给其他项目换色。嵌套子项目保留自己的颜色。
- **子工作区管理**：在工作区设置首屏的「子工作区」入口进入，列出侧栏中**直接挂在这个工作区下面的子工作区**——按文件夹路径嵌套的和手动移动/拖进来的都会显示，不再出现「明明有子工作区却提示还没有」的情况。可以新建真实子文件夹、重命名、移出层级（只解除侧栏父子关系，保留文件夹和工作区）或移除工作区记录；返回键回到设置页。输入框项目切换器也可展开、折叠子工作区层级。
- **逻辑层级**：已有工作区可以只通过关系表移动到另一个工作区下面，侧栏按该关系显示缩进和同区域底色。这个逻辑层级只保存在当前浏览器，不写回 DSH 的目录结构。
- **中英文界面**：右键菜单、关系对话框、提示和预览同时提供中文和英文文案。

### 安装

在 DSH 插件市场搜索 `dsh-workspace-decor` 安装，或把包含本仓库的目录作为本地 bundle 安装。浏览器代码已预构建，无运行时依赖、无构建步骤。

**从 0.11.0 更新到 0.12.0：** 如已启用旧版，安装 0.12.0 后在 DSH 网页刷新一次即可。旧版的工作区目录移动能力已移除；之前已成功做的真实目录移动不会自动撤回，请按需要自行确认目录位置。升级前建议阅读 [安装说明](安装说明.md)。

### 开发与检查

- `npm run check:client-id`：检查 `package.json` 的 `name`、`cordis.patch.yml` 的 `insert.name` 与 `client.js` 注册 id 三者一致。
- `npm run check:compat`：检查打包清单、客户端服务注入声明、关系表实现和宿主端无文件/路径移动能力。
- `npm test`：运行注册 id 检查、兼容检查和完整自动测试；需要 Node.js 22 或更高版本。
- 测试覆盖：关系表解析、父子环与自指拒绝、失效父级和孤儿清理、原子写入失败与回滚、重启持久化、默认工作区本地化、关系对话框交互、拖拽成子级/同级与排序持久化、原生折叠隐藏子级、头像集成折叠三角/悬停与点击行为、折叠与展开高度过渡动画、悬浮头像实色背景加粗数字并遮住原 logo 与箭头、逻辑父折叠状态重载保留、嵌套分支单独收起、父工作区卡片保留、默认不透明与按工作区透明度混色（100% 为饱和实色）/滑条即时生效/重载读取、旧透明度值迁移、配置页单卡片实时预览与内联气泡（无外观子弹窗、选完自动收起、非法颜色当场提示、仅重置需卡片内确认）、新文案中英文齐全，以及配色/现有功能不回归。

### 存储与兼容

- 已配置项：`dsh-workspace-decor.v1`（本机浏览器 localStorage）。
- 关注会话配色：`dsh-workspace-decor.v1.follow.colors`。
- 逻辑工作区关系：`dsh-workspace-decor.relations.v1`，内容为带版本号的 `childId → parentId` 表；只存于本机浏览器。
- 兄弟顺序：`dsh-workspace-decor.relation-order.v1`，内容为 `{"version":1,"orders":{"<父工作区id或空串根级>":["子id", ...]}}`；只存于本机浏览器。
- 叶子父级折叠状态：`dsh-workspace-decor.relation-collapsed.v1`，内容为 `{"version":1,"collapsed":["<收起的工作区id>", ...]}`；只存于本机浏览器。
- 工作区不透明度：`dsh-workspace-decor.v1.workspace-opacity`，内容为 `{"version":1,"values":{"<工作区id>":0～100}}`；每格 5，某个工作区默认 100 时删除对应项，全部为默认时删除整个键；旧版单值会自动迁移；只存于本机浏览器。
- 诊断：`dsh-workspace-decor.v1.diagnostics` 记录着色项目数、标签挂载和当前关系数量等。关系表写入失败时，对话框显示具体错误，原关系保持不变。
- 卸载插件不会删除或移动任何工作区文件夹，也不会修改 DSH 的工作区路径记录。

### 更多

- [docs/DETAIL.zh.md](docs/DETAIL.zh.md)：实现方式、关系表结构、生命周期和诊断细节。
- [docs/DETAIL.md](docs/DETAIL.md)：英文实现细节。
- [安装说明.md](安装说明.md)：升级、使用逻辑移动、常见问题与卸载。

### 许可

MIT。

## English

### What it is

Every workspace in the DSH sidebar is a project block: a project row plus its sessions. This plugin gives each project its own icon and colour and carries that colour to every place where you might pick or mis-pick a project. Starting with 0.12.0 it also provides a **browser-local logical hierarchy**: an existing workspace can be moved under another workspace without touching real folders.

### What's new in 0.12.0

- **Hierarchy is a separate relation table** — on a workspace row choose **Move to another workspace…**, select a parent and confirm. The plugin only updates the browser-local logical relation table `dsh-workspace-decor.relations.v1` and renders the sidebar hierarchy from it.
- **Folders stay where they are** — no folder is renamed, copied, deleted or moved, and DSH workspace records, paths, sessions and colours are not changed. The source workspace keeps its ID, icon, colours, title text colour, inherited settings and existing sub-workspaces.
- **Display-only parentage** — the preview shows the current and new hierarchy while the real path stays unchanged. **Move to top level** removes the logical relation again.
- **Guards** — a workspace cannot become its own parent or a descendant's child; invalid parents are rejected; the relation write is validated, backed up and atomic. Missing workspaces are ignored when the hierarchy is resolved, so stale references never render.
- **Removed the 0.11.0 host-side folder mover** — there is no directory rename, cross-drive check or host move route, and therefore no “internal error while moving workspace” caused by folder operations. The 0.10.1 DSH 0.3.0-rc.5 client service-injection fix is kept, and the built-in default workspace now shows its localized name in relation previews.
- **Reload only** — 0.12.0 is a client-only update. Refresh the DSH web UI after installing or updating; restarting the host is not required for the hierarchy feature.

### Added: parent-workspace cards, opacity, collapse sync and drag relations

- **Collapse follows the logical tree** — collapsing a main workspace in the sidebar hides its logical sub-workspaces too; expanding it brings them (and deeper levels) back. Native parents follow DSH's own expand/collapse state; a leaf workspace with logical children shows a plugin-owned ▾/▸ triangle inside its workspace avatar (expanded by default, clicking the avatar collapses every descendant, clicking again expands), and the state is persisted locally. The triangle and avatar form one click target; no separate caret button is added. Collapse and expand animate height and opacity over 180ms, keeping the old card paint until a closing row fades out (environments without Web Animations switch immediately). Hovering a toggle avatar fills it with the workspace's solid accent colour (fully opaque) and shows only a contrasting bold Arabic number for the whole sub-workspace subtree (deeper levels included, parent excluded), marked by `data-dws-toggle-count`, `--dws-count-bg/--dws-count-fg` and `.dws-wsCount`; the original logo and the bottom-right caret are hidden while hovering so only the clean number remains.
- **Drag to change the relation** — drag a workspace row onto another workspace row. The top or bottom quarter = sibling directly above or below the target; the middle half = become a child of the target (appended after its existing children). Drops cross native parents, and self/descendant drops are rejected. Only the logical relation and sibling order change; folders stay untouched.
- **Parent-workspace cards** — a parent workspace and all of its visible sub-workspaces form one rounded card: one opaque background, a left accent stripe and a thin outline, with no gaps between members. When every child is collapsed the parent keeps its own card instead of falling back to a plain row.
- **Per-workspace opacity** — workspace surfaces are fully opaque by default; at 100% the colour share is raised enough to read as a solid coloured card instead of a faint dark wash. In **Workspace settings**, the opacity slider changes only the current workspace (0%–100%, 5% steps, lower is more transparent), and Reset restores that workspace to 100%. The 🎨 palette on Followed conversations only controls that panel's own colours.
- **One editable preview card with inline bubbles** — the workspace context menu only has **Workspace settings** and **New sub-workspace** (with its own plus icon); move entries are gone, and clicking an avatar never opens settings directly. Settings is one live preview card: click the **icon** to change it, the **title** to change its text colour, the **colour chip** to change the main colour, or the **auto-colour chip** to colour this workspace once. Icon palettes (24), main/text palettes (30 each), parent inheritance, hex colour input and auto-colour open as small downward bubbles inside the same card while the preview stays visible; no appearance sub-dialog is opened. Picking an icon, a preset, the default text colour or auto-colour applies and saves immediately, then folds the bubble away so the result is visible. Invalid hex shows inline help and keeps the last valid colour; valid input applies immediately and folds on Enter. The opacity slider and **Manage sub-workspaces** entry are always below. Only **Reset appearance…** opens an in-card confirmation; auto-colour and opacity apply immediately. Bulk auto-sort and colour-all remain removed.
- **Stronger active workspace highlight** — the active workspace row gets a richer matching tint, a brighter thicker left accent with a glow, a 2px outline, a 2px icon ring and a bold title; its whole project section also deepens its wash and border.
- **New local storage** — sibling order lives in `dsh-workspace-decor.relation-order.v1`, leaf-parent collapse state lives in `dsh-workspace-decor.relation-collapsed.v1`, and per-workspace opacity lives in `dsh-workspace-decor.v1.workspace-opacity` as `{"version":1,"values":{"<workspace id>":0-100}}` (a workspace at the 100% default is omitted; a legacy single number migrates to every workspace); the original relation format is unchanged.

### What it does

- **Icons and colours** — choose an emoji icon, ring colour and left colour bar for every project row. The same palette is carried into project rows, session blocks, the workspace picker, the composer project switcher and session badges.
- **Followed conversations (pinned)** — the sticky **★ Followed conversations** panel groups waiting, running, completed-unread and current conversations. Per-group colours, fold state, fireworks for completed-unread rows and custom palettes are stored locally.
- **Automatic colours** — new projects get a colour derived from their workspace ID; it survives reloads and adding or removing projects never recolours others. Nested sub-projects keep their own colour.
- **Sub-workspace management** — open it from the bottom of workspace settings. It lists the workspaces shown **directly under this workspace in the sidebar** — both folders nested by path and workspaces attached by drag or move — so a workspace with logical children is no longer reported as empty. Create a real child folder, rename, remove from the hierarchy (only the sidebar parent link is removed; the folder and workspace remain) or remove the workspace record, then go back to settings. The composer project switcher can also expand or collapse the hierarchy.
- **Logical hierarchy** — an existing workspace can be moved under another workspace by changing only the relation table. The sidebar renders the indentation and the shared family region; this logical hierarchy is browser-local and never written to the DSH directory layout.
- **Chinese and English UI** — context menus, relation dialogs, messages and previews are localized in both languages.

### Install

Install from the DSH plugin market (search `dsh-workspace-decor`) or install this directory as a local bundle. The browser code ships prebuilt with no runtime dependencies and no build step.

**Updating from 0.11.0 to 0.12.0:** after installing 0.12.0, refresh the DSH web UI. The real-folder move capability is removed. Any real folder moves already completed with 0.11.0 are not reverted automatically; check those folders yourself if needed. See [安装说明.md](安装说明.md) for the upgrade notes.

### Development and checks

- `npm run check:client-id` — verify that `package.json` `name`, `cordis.patch.yml` `insert.name` and the registration id in `client.js` are identical.
- `npm run check:compat` — verify the packed file list, client service declarations, relation-table implementation and that the host has no file or registry-path move capability.
- `npm test` — run registration, compatibility and all automated tests; requires Node.js 22 or newer.
- Coverage includes relation parsing, cycle/self-parent rejection, invalid-parent and orphan handling, atomic write failure and rollback, persistence across reloads, default-workspace localization, relation-dialog interaction, drag planning and ordering, collapse sync including the avatar triangle, parent cards, per-workspace opacity with defaults/mixing/slider/confirmation/migration/reload, progressive settings and confirmation flows, direct-child management, and regressions for existing colour and workspace features.

### Storage and compatibility

- Preferences: `dsh-workspace-decor.v1` (this machine's browser localStorage).
- Followed-conversation colours: `dsh-workspace-decor.v1.follow.colors`.
- Logical workspace relations: `dsh-workspace-decor.relations.v1`, a versioned `childId → parentId` table kept only in this browser.
- Diagnostics: `dsh-workspace-decor.v1.diagnostics` records decorated rows, mounted badges and the current relation count. A failed relation write reports the specific error in the dialog and keeps the previous relation.
- Uninstalling the plugin never deletes or moves workspace folders and never edits DSH path records.

### License

MIT.
