# 项目图标与颜色 · 实现细节

## 这是什么

给每个 DSH 工作区配上图标、颜色和可选的标题文字色。装饰与本地偏好都只在浏览器端运行；插件宿主入口 `index.js` 是空的 `export function apply() {}`，不注册路由，不读写文件，也不调用 DSH 工作区登记表。

## 设置与外观

- 右键工作区行选 **图标与颜色**，或点行首图标打开设置。可选项包括表情图标、颜色、标题文字色，以及恢复默认。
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

## 诊断

`dsh-workspace-decor.v1.diagnostics` 记录着色工作区数、会话组数、徽标挂载、当前自定义关系数量与关系边。真实 DSH 验证时可在浏览器控制台读取它；还可以在 DOM 上核对 `data-dws-relation-depth`、`data-dws-relation-parent`、`data-dws-relation-child` 和对应缩进/引导线。关系写入失败会在对话框中显示原因，原表仍可读。

## 测试与打包

- `npm run check:client-id`：包名、`cordis.patch.yml` 插入名和 `client.js` 注册 id 一致。
- `npm run check:compat`：客户端依赖、关系表实现、打包文件清单、宿主端无文件操作、旧移动引擎和测试已移除。
- `npm run test:move`：运行 `test/relation.test.mjs` 与 `test/relation-ui.test.mjs`。覆盖森林解析、自指/后代/同父拒绝、原生嵌套与显式根覆盖、持久化、坏存储和写入异常回滚、默认工作区本地化及对话框交互。
- 插件没有运行时依赖，浏览器代码已预构建；升级关系逻辑只需替换 bundle 并刷新 DSH 网页。

## 卸载

在 DSH 插件管理中停用或卸载 `dsh-workspace-decor`。本机浏览器键 `dsh-workspace-decor.v1`、`dsh-workspace-decor.v1.follow.colors`、`dsh-workspace-decor.relations.v1` 和诊断键可按需保留或清除。卸载不会删除、移动或重命名任何工作区文件夹，也不会修改 DSH 登记表。

## 许可

MIT。
