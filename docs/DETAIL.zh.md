# 项目图标与颜色 · 实现细节

## 这是什么

给每个 DSH 工作区配上图标、颜色和可选的标题文字色。装饰与本地偏好都只在浏览器端运行；插件宿主入口 `index.js` 是空的 `export function apply() {}`，不注册路由，不读写文件，也不调用 DSH 工作区登记表。

## 设置与外观

- 右键工作区行只有 **工作区设置** 和带独立加号图标的 **新建子工作区**，不再提供“移动到其他工作区”。点工作区头像不再直接打开设置页。整个设置页就是一张可编辑的实时预览卡片（`[data-dws-dialog="appearance"]`、`[data-dws-live-preview="1"]`）：头像按钮 `[data-dws-inline-icon]`、标题按钮 `[data-dws-inline-title]`、颜色胶囊 `[data-dws-inline-color]` 和自动配色胶囊 `[data-dws-inline-tools]` 各自控制一个在卡片内向下展开的小气泡 `[data-dws-inline-panel="icon|color|text|tools"]`（`[data-dws-inline-bubble="1"]`），父卡片与预览始终可见，不再打开 `mode: 'appearance-section'` 的外观子弹窗，也没有入口行、「更多外观」或 `data-dws-open-sub`/`data-dws-more` 节点。气泡内包含图标盘 `[data-dws-icon-grid="1"]`（24 项）、主色/文字色盘 `[data-dws-color-grid="main|text"]`（各 30 色）、继承父工作区的两个开关及 `[data-dws-auto-color="1"]`。选图标、颜色预设、默认文字色或自动配色后立即写入并保存，随后气泡自动收起；非法十六进制显示 `data-dws-color-error="1|2"` 并保留上次有效颜色，有效修改立即生效，回车收起。不透明度滑条 `data-dws-opacity-input`（0%～100%，步进 5）与 `data-dws-manage-children` 一直在气泡下方。底部「恢复默认外观…」`data-dws-reset="1"` 打开卡片内确认框 `data-dws-reset-confirm="1"`，确认后重置外观并把当前工作区恢复 100%。带逻辑子级的叶子工作区仍把 ▾/▸ 三角形并入头像，点击/悬浮由头像处理。
- 颜色预设有 30 种，并支持自定义取色器和十六进制输入。每个工作区的颜色由 ID 自动派生；增加、删除或移动工作区不会让其他项目换色。
- 项目行、该项目下的会话区块、新建会话的工作区选择器、输入框项目切换器和会话标签共用同一个颜色；带 `data-dws-*` 的标记与 CSS 自定义属性只作用于界面节点。
- 关注会话面板、分组配色、折叠状态和烟花效果属于同一客户端模块，数据仍保存在本机浏览器。

## DSH 0.3.0-rc.5 客户端注入

DSH 0.3 把 `uiSession.sessionStatus` 拆成单独的受追踪服务。`client.js` 的 `return { inject: [...] }` 必须同时声明 `uiSession` 与 `uiSession.sessionStatus`，否则启动会报 `cannot get property "uiSession.sessionStatus" without inject` 并撤销客户端。`scripts/check-dsh-compat.mjs` 在打包前检查该声明和全部 `serviceOf(...)` 依赖。

## 0.12.0：独立关系表与逻辑层级

### 数据与优先级

- 关系表键为 `dsh-workspace-decor.relations.v1`，值是 `{"version":1,"parents":{"<childId>":"<parentId>"}}`，只写入当前浏览器的 `localStorage`。
- DSH 自己按真实目录嵌套得到的基础父子关系仍然作为底座；自定义关系表覆盖它。因此把原生子工作区“移回顶层”时，会用显式 `null` 根标记覆盖原来的原生父级。
- 选择“移动到其他工作区”只添加一条 `子 ID → 父 ID` 映射。`relationForestOf` 负责把表与当前工作区列表合成为有序森林；只读取当前确实存在的节点，缺失或失效的工作区不会渲染成幽灵节点。排序遵循侧栏当前顺序，标题排序模式则按本地化标题排序。
- `relationCandidateInfo` 的候选项排除源自身、源的所有逻辑后代以及当前父工作区；标题使用 `relationWorkspaceTitle`，所以内部标题为 `default-workspace` 的内置工作区在预览、候选和层级路径中显示本地化名称（中文“默认工作区”，英文 “Default workspace”）。

### 校验与写入

- `relationPlanFor` 基于**当前有效父子图**校验：源/父必须存在；不能自指；目标不能是源的后代；不能设置成当前已经在用的同一个父级。
- 保存通过单次 `localStorage.setItem` 完成；只有写入成功后才替换内存中的 `relationParents`、通知界面并重新安排布局。配额不足或存储不可用会捕获为 `E_STORAGE`，原关系保持不变，并显示具体错误，不出现半写入。
- 已验证错误码：`E_SELF`、`E_DESCENDANT`、`E_SAME_PARENT`、`E_SOURCE_MISSING`、`E_TARGET_MISSING`、`E_NOT_CHILD`、`E_STORAGE`。所有提示均有中英文文案。

### 界面流程

- 工作区右键菜单新增 **移动到其他工作区…**；已有自定义父级的行另有 **移回顶层**。
- 对话框列出合法父工作区。选中后预览显示旧层级 → 新层级，并明确真实目录路径不会改变；取消不写入任何内容。
- 确认后只更新关系表。侧栏按关系表重排为嵌套的彩色项目块，子级带缩进和引导线，沿用同一配色与 ID。输入框项目切换器的树也读取同一个有效关系森林，可展开/折叠。
- 首次刷新和重启后从 `localStorage` 重新解析关系表，所以层级持久生效。这个表不跨浏览器、不跨设备，也不由 DSH 会话或插件市场同步。

## 子工作区管理

在项目对话框里新建、重命名、移除子工作区是 DSH 自带的工作区管理能力，会在真实工作区目录下操作真实子文件夹。它与“移动到其他工作区”不同：后者是 0.12.0 新增的**逻辑关系表**，不调用任何目录操作，也不改写注册表。界面文案分别标明这两种操作。

工作区设置页的 `button[data-dws-manage-children="1"]` 以子弹窗形式打开 `ManagerCard`（`openDialog({ mode: 'manage', ..., originDialog: <设置页 payload> })`）。`ManagerCard` 的列表直接取 `relationForestOf(items, relationParents, false, relationOrders).map.get(parentId).children`，所以显示的是**生效的侧栏直接子工作区**：按路径嵌套的、拖拽成子级的、移动到父级下的都在内；只列直接子级，孙子级不重复列出。每行带 `[data-dws-child-id]`，可新建真实子文件夹、重命名、移出层级（`moveWorkspaceRelation(child.id, null, true)`：只改关系表，保留文件夹与工作区记录，提示 `sub.detached`）或打开移除确认。顶部 `button[data-dws-create-child="1"]` 为当前父级新建子目录；`originDialog` 让「返回」按钮回到上一层管理或设置页。右键菜单只保留 `decor`（工作区设置）和 `workspace-add-child`（新建子工作区，图标键 `workspace.decorAdd`）；`workspace-move`、`workspace-move-root` 已移除。

## 折叠联动、拖拽关系、父工作区卡片与透明度

- **折叠联动**：原生父级（由 `workspaceTreeOf(items, false)` 的 `parent` 关系求出集合）仍读取标题行的 `aria-expanded`，为 `false` 时把逻辑森林里的所有后代加上 `data-dws-relation-hidden="1"`；通常 `display:none`，若刚发生收起则在 `data-dws-relation-hidden="1"` 的同时带 `data-dws-relation-anim="closing"` 播放过渡，结束后才真正隐藏。叶子工作区没有原生子行，宿主的 `aria-expanded="false"` 只表示文件夹图标收着，不能当作折叠内容；因此只要它在逻辑森林里 `node.children.length > 0`，`syncRelationLayout` 就把 ▾/▸ 三角形集成到该工作区的头像 glyph span 上：头像带 `data-dws-ws-toggle="<工作区id>"`，三角形子树带 `data-dws-toggle-glyph`、`data-dws-toggle-expanded`、`data-dws-toggle-aria-label` 与 `data-dws-toggle-title`，不再创建独立按钮，也不在标题前另放箭头。初始（未记录）为展开显示 ▾；点击头像把该 id 写入折叠集合、所有后代隐藏，三角形变 ▸，再点恢复。鼠标悬浮头像时显示折叠/展开提示与加粗的工作区数量：头像内 `.dws-wsCount[data-dws-ws-count="1"]`（`aria-hidden="true"`）以 `font-weight:800` 的阿拉伯数字显示该分支全部子工作区数量（含更深层、不含自己），同时头像带 `data-dws-toggle-count`；`.dws-wsCount` 的实底数字使用头像上的 `--dws-count-bg`（当前工作区实色主色，背景完全不透明）与 `--dws-count-fg`（按主色亮度选 `#101418` 或 `#ffffff` 保证对比度），并随头像属性一起在清理时移除。数字仅 hover / focus-visible 时显示，此时头像 `::before` 的原 logo 与 `::after` 的右下角折叠箭头同时置为 `opacity:0`，只留下纯净数字；非悬浮状态下折叠箭头仍在，点击头像只做折叠/展开，不再打开设置页。展开与收起使用 Web Animations（180ms，`cubic-bezier(0.2,0,0,1)`）从旧高度过渡到 0 或从 0 恢复到最终高度，同时过渡 opacity/margin；收起开始时立即设 `hidden="1"` 和 `anim="closing"`，保持原卡片样式到淡出结束再清理；展开先清除隐藏、应用最终卡片与顺序后再测量高度、设 `anim="opening"`，完成后去掉 anim 标记；不支持 `section.animate` / `getComputedStyle` / `getBoundingClientRect` 时立即切换。重复同步不会重启动画，中断会取消旧动画并清理 `data-dws-relation-anim`，卸载时全部取消。折叠集合存在 `dsh-workspace-decor.relation-collapsed.v1`（`{"version":1,"collapsed":[...]}`），重载后保持。点击在 document 捕获阶段最先被拦截并 `stopPropagation`，不会触发宿主行点击；在头像上 `dragstart` 被取消；三角形跟随项目 accent。MutationObserver 仍观察 `aria-expanded` 属性，原生父级切换无需刷新；DOM 重绘后同步函数复用头像上的标记并移除孤儿标记，卸载时全部清除。
- **拖拽**：在 document 的捕获阶段接管 `dragstart` / `dragover` / `drop` / `dragend`（宿主 React 事件在根节点冒泡阶段触发，捕获阶段 `stopPropagation` 就能阻止原生同父重排同时生效）。只有侧栏工作区的标题行可作为源或目标。按指针在目标标题行高度里的位置分区：上 25% 为 `before`，下 25% 为 `after`，中间 50% 为 `into`。目标区块加 `data-dws-drop="before|after|into"` 作为落点提示。源是目标自身或其后代时无落点。
- **纯逻辑计划**：`relationDragPlan(workspaces, rawParents, orders, sourceId, targetId, zone)` 返回 `{ok, parents, orders, parentId}`，不改任何工作区记录。`into` 把源挂到目标下并追加到目标子列表末尾；`before/after` 把源挂到目标的同一父级并插到目标前/后。目标在根层时，源若原本是原生子工作区会写显式 `null` 根覆盖，原本就是根则删除自定义项。成环、自指、后代及非法区域分别返回 `E_DESCENDANT` / `E_SELF` / `E_ZONE` 等。
- **兄弟顺序表**：键 `dsh-workspace-decor.relation-order.v1`，值 `{"version":1,"orders":{"<父id或空串根级>":["<子id>", ...]}}`。`relationForestOf` 增加第 4 个可选参数 `orders`：不按标题排序时，兄弟先按表内下标排，表外成员保持原生列表顺序排在后面。`syncRelationLayout` 的排序是“表内下标 → DOM 顺序 → 原生顺序”，所以跨原生父级的 `after` 也能落到正确的可见位置。`autoSortWorkspaces`（按标题排序）会清空顺序表，避免旧的手动顺序盖过显式排序。对话框的“移动到其他工作区”仍只写关系表，不碰顺序表。
- **父工作区卡片**：侧栏最外层公共容器标记 `data-dws-rel-list="1"` 后作为 flex 列。`syncRelationLayout` 计算每个可见节点的逻辑根，把同一个根下的可见成员分组；根在逻辑森林里有子节点时，即使子节点全部收起、可见组只剩根自己，也加 `data-dws-rel-family="1"`、`start`、`root`、`end` 并写入 `--dws-family-bg` / `--dws-family-line` / `--dws-family-border`，让父工作区保持卡片；没有可见子级的普通同级工作区不加这些属性。有子成员时：第一个加 `start` + `root`，最后一个加 `end`，其余加 `continued`。卡片底色/左色条/细边框用根工作区颜色按不透明度混色，`margin-top/bottom:0` 去掉成员间隙，首尾 12px 圆角、1.5px 内描边。
- **不透明度（按工作区）**：`workspaceSurfaceColor()` 从侧栏祖先背景合成当前主题的基准色（暗 `rgb(28,30,35)`、亮 `rgb(249,250,251)`）；`workspaceColorOn(color, weight, surface, opacity)` 先算 `solidWeight = Math.min(94, weight + 24)`，用 `color-mix(in srgb, 项目色 solidWeight%, 基准色)` 得到更饱和的实色端点。opacity 为 100 时直接返回该完全不透明端点，让卡片看起来是实色而不是淡淡的暗色薄雾；只有低于 100 才把实色端点与 `transparent` 按 opacity 混合，0 返回 `transparent`。正常分组与卡片颜色都读取各工作区自己的不透明度。值存 `dsh-workspace-decor.v1.workspace-opacity`，格式 `{"version":1,"values":{"<工作区id>":0～100}}`（步进 5，默认 100 不写，旧单值自动迁移）。
- **设置页控件与内联气泡**：`DialogCard` 用本地 `expanded` 状态记录当前展开的气泡，`togglePanel(name)` 开/关对应气泡，`applyChoice(patch)` 写外观并自动收起，`applyAutoColor()` 写当前工作区配色、显示 `[data-dws-inline-status="1"]` 后收起。`DialogCard` 不再为外观调用 `openDialog`。`Overlay` 仍支持由 `originDialog` 返回设置根卡片的 `ManagerCard`（子工作区管理），`dialogCancelPending` 仍让 Esc、× 或点背景只取消恢复确认。无障碍状态通过 `aria-expanded`、`aria-pressed`、`aria-valuetext` 与气泡 `role="region"` 暴露。
- **当前工作区高亮**：`tintOf` 暗色 active 由 24% 提到 30%、亮色 20%→24%，`lineOf` active 55%→78%，`selectOf` 暗36%/亮26%；新增 `activeBgOf`（暗 46%、亮 34%）写入区块变量 `--dws-group-active-bg`。当前区块边框加粗为 2px；`[data-dws-row][data-dws-active="1"]` 使用该变量作整行同色圆角底（`!important`）、1px 同色内圈，左侧条加宽到 4px 并带光晕，图标环 1.5px→2px，标题 `font-weight:700`。高亮仍由项目色 `color-mix` 派生，暗色/亮色分别取值，文字用原继承色或自定义标题色。
- **写入顺序**：`persistRelationDrag` 先写顺序键再写关系键，两者都成功后才替换内存里的 `relationOrders` / `relationParents` 并通知重排；任何一次写入异常都报 `E_STORAGE`。对话框的 `persistRelationParents` 保持原样（单次写关系键）。

## 诊断

`dsh-workspace-decor.v1.diagnostics` 记录着色工作区数、会话组数、徽标挂载、当前自定义关系数量与关系边。真实 DSH 验证时可在浏览器控制台读取它；还可以在 DOM 上核对 `data-dws-relation-depth`、`data-dws-relation-parent`、`data-dws-relation-child`、`data-dws-relation-hidden`、`data-dws-rel-family` / `start` / `end` / `root` / `continued`、`data-dws-drop`，以及头像上的 `data-dws-ws-toggle` 与 `data-dws-toggle-glyph/expanded/aria-label/title/count`（三角形表示当前是否展开，count 与 `.dws-wsCount` 表示悬浮计数）、`data-dws-relation-anim`（closing/opening 过渡中）。关系写入失败会在对话框中显示原因，原表仍可读。

## 测试与打包

- `npm run check:client-id`：包名、`cordis.patch.yml` 插入名和 `client.js` 注册 id 一致。
- `npm run check:compat`：客户端依赖、关系表实现、打包文件清单、宿主端无文件操作、旧移动引擎和测试已移除。
- `npm run test:move`：运行 `test/relation.test.mjs` 与 `test/relation-ui.test.mjs`。覆盖森林解析、拖拽计划与持久化、原生父级与叶子工作区折叠、折叠展开高度过渡、悬浮头像不透明实色背景加粗计数并隐藏原 logo 与箭头、默认不透明表面与更足的 100% 实色端点、按工作区透明度混色/滑条/重置/迁移/重载、单卡片实时预览与内联气泡（不打开外观子弹窗、选完自动收起、非法颜色内联提示、重置确认）、子工作区管理与移出、双语新文案。
- 插件没有运行时依赖，浏览器代码已预构建；升级关系逻辑只需替换 bundle 并刷新 DSH 网页。

## 卸载

在 DSH 插件管理中停用或卸载 `dsh-workspace-decor`。本机浏览器键 `dsh-workspace-decor.v1`、`dsh-workspace-decor.v1.follow.colors`、`dsh-workspace-decor.v1.workspace-opacity`、`dsh-workspace-decor.relations.v1`、`dsh-workspace-decor.relation-order.v1`、`dsh-workspace-decor.relation-collapsed.v1` 和诊断键可按需保留或清除。卸载不会删除、移动或重命名任何工作区文件夹，也不会修改 DSH 登记表。

## 许可

MIT。
