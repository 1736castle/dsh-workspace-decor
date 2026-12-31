# Workspace icon & colour — implementation details

## What this is

The plugin gives every DSH workspace an emoji icon, a colour and an optional title text colour. Decorations and preferences run in the browser only. The host entry `index.js` is an empty `export function apply() {}`: it registers no route, reads or writes no files and never calls the DSH workspace registry.

## Settings and appearance

- The row context menu has **Workspace settings** and **New sub-workspace** with its own plus icon; the move entries are gone. Clicking a workspace avatar no longer opens settings directly; settings are entered from the context menu. The settings root shows only the **current workspace's opacity slider** (`data-dws-opacity-input`, 0–100%, 5-point steps) with a separate reset-to-100% control (`data-dws-opacity-reset`, confirmation first) and four entries: `[data-dws-open-sub="icon-color"]`, `[data-dws-open-sub="text"]`, `[data-dws-open-sub="tools"]`, `[data-dws-manage-children]`. Each entry shows a small text action tag (`data-dws-entry-action`: Edit / Open / Manage) instead of a right chevron. Clicking an entry opens a child dialog (`mode: 'appearance-section'`) instead of an inline dropdown. `Overlay` walks the `originDialog` chain to stack origin cards behind the top card (`.dws-layerTop`). The root card (`[data-dws-dialog="appearance"]`) is 420 wide with a 500 minimum height; a top child card is 360 wide with a 440 maximum height, so both dimensions stay smaller than the parent. Child panels are `[data-dws-subpanel="icon-color|text|tools"]`; the header Back button, the footer Back button and the footer Save button (`[data-dws-save]`) all return to the previous settings page rather than closing the whole settings dialog. The bottom Reset asks for confirmation, then clears icon, colour, text colour, inheritance and the current workspace's opacity (back to 100% and removed from storage). Auto-colour is current-workspace-only and asks for confirmation; bulk auto-sort and colour-all were removed. A leaf workspace with logical children moves the ▾/▸ triangle into its avatar glyph span (`data-dws-ws-toggle`, `data-dws-toggle-glyph/expanded/aria-label/title`): clicking or hovering the avatar performs the collapse/expand action, with no separate toggle button. Every label exists in both `en` and `zh`.
- A workspace's automatic colour is derived from its ID, so adding, removing or moving a workspace never recolours another project.
- Project rows, session blocks, the new-session workspace picker, the composer switcher and session badges share the same colour. `data-dws-*` markers and CSS custom properties are applied only to UI elements.
- Followed conversations, per-group palettes, fold state and fireworks belong to the same client module and are stored in local browser storage.

## DSH 0.3.0-rc.5 client injection

DSH 0.3 exposes `uiSession.sessionStatus` as a separate tracked service. The `return { inject: [...] }` list in `client.js` must declare both `uiSession` and `uiSession.sessionStatus`; otherwise startup fails with `cannot get property "uiSession.sessionStatus" without inject` and the client is rolled back. `scripts/check-dsh-compat.mjs` checks that declaration and all `serviceOf(...)` dependencies before packing.

## 0.12.0 — a separate relation table for logical hierarchy

### Data and precedence

- The relation table lives at `dsh-workspace-decor.relations.v1` and has the shape `{"version":1,"parents":{"<childId>":"<parentId>"}}`. It is written only to this browser's `localStorage`.
- DSH's native hierarchy derived from real folder nesting remains the base layer. The custom relation table overrides it. Moving a native child back to the top level therefore stores an explicit `null` root marker to override its native parent.
- **Move to another workspace…** adds one child-ID → parent-ID mapping. `relationForestOf` merges the table with the current workspace list into an ordered forest and only uses workspaces that currently exist, so stale entries never render as ghost nodes. Sidebar order is preserved, or localized titles are used in title-sort mode.
- `relationCandidateInfo` excludes the source, all of its logical descendants and its current parent. Titles go through `relationWorkspaceTitle`, so the built-in workspace whose internal title is `default-workspace` appears as the localized **Default workspace** / **默认工作区** in candidates, trails and hierarchy.

### Validation and persistence

- `relationPlanFor` validates against the current effective parent graph: source and parent must exist; self-parenting is refused; a target cannot be a descendant of the source; setting the parent it already has is refused.
- Saving is a single `localStorage.setItem`. Only after it succeeds does the in-memory `relationParents` change, notify subscribers and reschedule layout. Quota or storage failures become `E_STORAGE`; the previous relation remains in place, the dialog shows a specific error and no partial write is visible.
- Error codes covered by the messages: `E_SELF`, `E_DESCENDANT`, `E_SAME_PARENT`, `E_SOURCE_MISSING`, `E_TARGET_MISSING`, `E_NOT_CHILD`, `E_STORAGE`. Both Chinese and English strings are included.

### UI flow

- The workspace context menu adds **Move to another workspace…**; a row with a custom parent also gets **Move to top level**.
- The dialog lists valid parents. Selecting one previews the old → new hierarchy and states that the real folder path stays unchanged. Cancellation writes nothing.
- Confirming changes only the relation table. The sidebar reorders its coloured project blocks into the new nested layout with indentation and guide lines, retaining the same colours and IDs. The composer switcher builds its tree from the same effective forest and can expand/collapse it.
- After a refresh or restart the table is reread from `localStorage`, so the hierarchy persists. It is local to this browser, not shared across browsers/devices, and is not synchronized by DSH sessions or the plugin market.

## Sub-workspace management

Creating, renaming and removing sub-workspaces from a project dialog is DSH's own workspace management and operates on real folders. It is distinct from **Move to another workspace…**, which is the 0.12.0 logical relation table and makes no directory or registry modification. The UI labels each operation separately.

The **Manage sub-workspaces** entry on the settings page (`button[data-dws-manage-children="1"]`) opens `ManagerCard` as a child dialog through `openDialog({ mode: 'manage', ..., originDialog: <settings payload> })`. Its rows come directly from `relationForestOf(items, relationParents, false, relationOrders).map.get(parentId).children`, so they list the **effective direct sub-workspaces shown in the sidebar**: path-nested workspaces, drag-created children and logical moves all appear, and grandchildren are not duplicated here. Each row carries `[data-dws-child-id]` and offers create, rename, detach (`moveWorkspaceRelation(child.id, null, true)`, which edits only the relation table, keeps the folder and workspace record, and reports `sub.detached`) and delete with confirmation. The top `button[data-dws-create-child="1"]` creates a real subfolder for the current parent; `originDialog` makes Back return to the previous manager or settings page. The context menu now keeps only `decor` (Workspace settings) and `workspace-add-child` (New sub-workspace, icon key `workspace.decorAdd`); `workspace-move` and `workspace-move-root` are gone.

## Parent-workspace cards and opacity

- **Cards** — `syncRelationLayout` groups visible logical descendants under their root. When the root has children in the logical forest (even if every child is collapsed), it receives `data-dws-rel-family`, `-start`, `-root`, `-end` and the `--dws-family-bg` / `--dws-family-line` / `--dws-family-border` custom properties, so the parent keeps its rounded card, left accent and thin outline. A plain workspace without children stays in the normal `data-dws-group` style. Members are glued together with zero vertical margin and the first/last member carry the rounded corners.
- **Collapse animation and hover count** — `syncRelationLayout` toggles `data-dws-relation-hidden="1"` immediately for semantic hiding. When `section.animate`, `getComputedStyle` and `getBoundingClientRect` are available, a visibility change plays a 180ms `cubic-bezier(0.2, 0, 0, 1)` Web Animation (closing: measured height to 0 plus opacity/margins; opening: 0 to final measured height/opacity/margins). Rows carry `data-dws-relation-anim="closing|opening"` while running; the `display:none` rule excludes them until the animation finishes. Closing rows keep their prior card paint via a projection snapshot; opening rows are measured after final order and family styles are applied. Repeated syncs never restart a running transition, interruption cancels the old animation, and teardown clears all animation state. Leaf-parent toggle avatars also carry `data-dws-toggle-count` and contain `.dws-wsCount[data-dws-ws-count="1"]` (`aria-hidden`), a bold (800) Arabic count of all known sub-workspaces in the subtree, excluding the parent; it is visible only on hover or keyboard focus while the bottom-right caret stays visible.
- **Per-workspace opacity** — `workspaceSurfaceColor()` composes the opaque sidebar surface for the current theme (dark `rgb(28,30,35)`, light `rgb(249,250,251)`). `workspaceColorOn(color, weight, surface, opacity)` first mixes the project colour onto that surface, then blends that solid result with `transparent` only when opacity is below 100%; 0 returns `transparent`. Tints, selection, active backgrounds, accents and card colours read each workspace's own opacity, so the default 100% never stacks translucent layers. Values are stored in `dsh-workspace-decor.v1.workspace-opacity` as `{"version":1,"values":{"<workspace id>":0-100}}` (5-point steps; an id at the default 100 is removed from `values`, an empty map removes the key; a legacy single number migrates to every workspace). `setWorkspaceOpacity(id, value)` updates only that workspace in memory and storage and schedules a layout sync. The followed-conversations 🎨 palette no longer shows global workspace-opacity controls.
- **Settings controls and child dialogs** — `DialogCard` renders a child panel when `payload.mode === 'appearance-section'` with a `section` field. Settings entries call `openSection(section)`, writing `mode: 'appearance-section'`, `section` and `originDialog: rootPayload`. `Overlay` builds the card stack from the `originDialog` chain; origin cards are dimmed, scaled and `aria-hidden`, while the top card handles backdrop clicks and the Tab focus loop. The root opacity range calls `setWorkspaceOpacity(id, Number(value))` for the current workspace from `onChange`; sliders and colour picks apply immediately. Reset defaults, Reset to 100% and Auto-colour ask for confirmation first; confirming Reset defaults clears appearance fields and restores the current workspace to 100% opacity (removing its stored value), while Auto-colour only affects the current workspace. Bulk auto-sort and colour-all are gone. The settings page exposes accessible state through React props (`aria-valuetext`, `disabled`, `value`).

## Diagnostics

`dsh-workspace-decor.v1.diagnostics` reports decorated workspaces, session groups, mounted badges, the number of custom relations and the relation edges. During a live DSH check, read it from the browser console; inspect `data-dws-relation-depth`, `data-dws-relation-parent`, `data-dws-relation-child`, `data-dws-relation-hidden`, `data-dws-rel-family` / `start` / `end` / `root` / `continued`, opacity controls and matching indentation/guide styles on the DOM, plus the avatar's `data-dws-ws-toggle`, `data-dws-toggle-glyph/expanded/aria-label/title/count`, `.dws-wsCount` and `data-dws-relation-anim` while a transition is running. A failed relation write reports the cause in the dialog and the previous table remains readable.

## Tests and packaging

- `npm run check:client-id` verifies the package name, `cordis.patch.yml` insert name and client registration ID agree.
- `npm run check:compat` verifies client dependencies, relation-table implementation, shipped file list, an empty host module and the absence of the retired move engine/tests.
- `npm run test:move` runs `test/relation.test.mjs` and `test/relation-ui.test.mjs`, covering forest parsing, self/descendant/same-parent rejection, native nesting and explicit root override, persistence, corrupted storage and write-failure behaviour, built-in workspace localization, dialog interaction, collapse sync including the avatar triangle, hover/click behaviour, collapse/expand height transitions and the bold hover sub-workspace count, per-workspace opacity defaults/blending/slider/confirmations/migration/reload, progressive settings and confirmation flows, managing direct logical children and detaching without deleting, and the new bilingual strings.
- The plugin has no runtime dependencies and ships its browser code prebuilt; updating the hierarchy logic requires only replacing the bundle and refreshing the DSH web UI.

## Uninstall

Disable or remove `dsh-workspace-decor` in DSH plugin management. The local browser keys `dsh-workspace-decor.v1`, `dsh-workspace-decor.v1.follow.colors`, `dsh-workspace-decor.v1.workspace-opacity`, `dsh-workspace-decor.relations.v1`, `dsh-workspace-decor.relation-order.v1`, `dsh-workspace-decor.relation-collapsed.v1` and the diagnostics key can be kept or cleared as desired. Uninstalling never deletes, moves or renames workspace folders and never edits the DSH registry.

## License

MIT.
