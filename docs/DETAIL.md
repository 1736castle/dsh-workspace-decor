# Workspace icon & colour — implementation details

## What this is

The plugin gives every DSH workspace an emoji icon, a colour and an optional title text colour. Decorations and preferences run in the browser only. The host entry `index.js` is an empty `export function apply() {}`: it registers no route, reads or writes no files and never calls the DSH workspace registry.

## Settings and appearance

- The row context menu has **Workspace settings** and **New sub-workspace** with its own plus icon; move entries are gone. Clicking a workspace avatar no longer opens settings directly. Settings is one editable live preview card (`[data-dws-dialog="appearance"]`, `[data-dws-live-preview="1"]`): the avatar button (`[data-dws-inline-icon]`), title button (`[data-dws-inline-title]`), colour chip (`[data-dws-inline-color]`) and auto-colour chip (`[data-dws-inline-tools]`) each toggle an inline downward bubble (`[data-dws-inline-panel="icon|color|text|tools"]`, `[data-dws-inline-bubble="1"]`) inside the same card, so `getDialog()` never gains an `appearance-section` page and the parent preview stays visible. The bubbles hold `[data-dws-icon-grid="1"]` (24), `[data-dws-color-grid="main|text"]` (30 each), inheritance toggles and `[data-dws-auto-color="1"]`. Choosing an icon, colour preset, default text colour or auto-colour applies immediately via `updateEntry`, saves, and closes the bubble; invalid hex shows `data-dws-color-error="1|2"` and keeps the previous colour, valid change applies immediately and Enter closes. The opacity slider (`data-dws-opacity-input`, 0–100%, 5-point steps) and `[data-dws-manage-children]` stay permanently below. Root footer has Reset appearance… (`data-dws-reset="1"`) and Done; reset opens the in-card `[data-dws-reset-confirm="1"]` confirmation and also restores opacity to 100. The live preview computes sidebar colours with `workspaceSurfaceColor()`, `familyBgOf()` and `familyBorderOf()`. No `data-dws-open-sub`, `data-dws-more`, `data-dws-subpanel` or `appearance-section` render path remains. A leaf workspace with logical children moves the ▾/▸ triangle into its avatar and handles click/hover there as before.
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
- **Collapse animation and hover count** — `syncRelationLayout` toggles `data-dws-relation-hidden="1"` immediately for semantic hiding. When `section.animate`, `getComputedStyle` and `getBoundingClientRect` are available, a visibility change plays a 180ms `cubic-bezier(0.2, 0, 0, 1)` Web Animation (closing: measured height to 0 plus opacity/margins; opening: 0 to final measured height/opacity/margins). Rows carry `data-dws-relation-anim="closing|opening"` while running; the `display:none` rule excludes them until the animation finishes. Closing rows keep their prior card paint via a projection snapshot; opening rows are measured after final order and family styles are applied. Repeated syncs never restart a running transition, interruption cancels the old animation, and teardown clears all animation state. Leaf-parent toggle avatars also carry `data-dws-toggle-count` and contain `.dws-wsCount[data-dws-ws-count="1"]` (`aria-hidden`), a bold (800) Arabic count of all known sub-workspaces in the subtree, excluding the parent. On hover or keyboard focus the badge paints the workspace's solid accent colour via `--dws-count-bg` (fully opaque, no translucent wash) and picks a readable foreground `--dws-count-fg` (`#101418` or `#ffffff` by luminance), while the avatar's `::before` logo and `::after` bottom-right caret are set to opacity 0 so only the clean number remains; outside hover the caret is visible as usual.
- **Per-workspace opacity** — `workspaceSurfaceColor()` composes the opaque sidebar surface for the current theme (dark `rgb(28,30,35)`, light `rgb(249,250,251)`). `workspaceColorOn(color, weight, surface, opacity)` computes `solidWeight = Math.min(94, weight + 24)` and builds `color-mix(in srgb, color <solidWeight>%, base)`; at opacity 100 it returns that fully opaque, richer solid endpoint so cards read as coloured instead of a faint dark wash. Only below 100 is the endpoint blended with transparency (`opacity%`), and 0 returns `transparent`. Tints, selection, active backgrounds, accents and card colours read each workspace's own opacity. Values live in `dsh-workspace-decor.v1.workspace-opacity` as `{"version":1,"values":{"<workspace id>":0-100}}` (5-point steps; default 100 omitted, legacy single number migrated).
- **Settings controls and inline bubbles** — `DialogCard` keeps local `expanded` state for the inline bubble; `togglePanel(name)` opens or closes it, `applyChoice(patch)` writes the appearance and closes the bubble, and `applyAutoColor()` writes current-workspace colours plus `[data-dws-inline-status="1"]` then closes. `DialogCard` never calls `openDialog` for appearance sections. The overlay chain still supports `ManagerCard` (`mode: 'manage'`) via `originDialog`, returning to the settings root, and `dialogCancelPending` still makes Escape/×/backdrop cancel only the reset confirmation. Accessibility uses `aria-expanded`, `aria-pressed`, `aria-valuetext` and `role="region"` on the inline bubble.

## Diagnostics

`dsh-workspace-decor.v1.diagnostics` reports decorated workspaces, session groups, mounted badges, the number of custom relations and the relation edges. During a live DSH check, read it from the browser console; inspect `data-dws-relation-depth`, `data-dws-relation-parent`, `data-dws-relation-child`, `data-dws-relation-hidden`, `data-dws-rel-family` / `start` / `end` / `root` / `continued`, opacity controls and matching indentation/guide styles on the DOM, plus the avatar's `data-dws-ws-toggle`, `data-dws-toggle-glyph/expanded/aria-label/title/count`, `.dws-wsCount` and `data-dws-relation-anim` while a transition is running. A failed relation write reports the cause in the dialog and the previous table remains readable.

## Tests and packaging

- `npm run check:client-id` verifies the package name, `cordis.patch.yml` insert name and client registration ID agree.
- `npm run check:compat` verifies client dependencies, relation-table implementation, shipped file list, an empty host module and the absence of the retired move engine/tests.
- `npm run test:move` runs `test/relation.test.mjs` and `test/relation-ui.test.mjs`, covering forest parsing, drag/drop planning and persistence, native and leaf collapse state, collapse/expand height animation, the opaque hover count badge hiding the original avatar logo and caret, opaque default surfaces and the richer 100% endpoint, per-workspace opacity blending/slider/reset/migration/reload, the unified live preview card with inline bubbles (no appearance child dialog, auto-close after choosing, invalid hex inline error, reset confirmation), managing logical children and detaching without deleting, and bilingual strings.
- The plugin has no runtime dependencies and ships its browser code prebuilt; updating the hierarchy logic requires only replacing the bundle and refreshing the DSH web UI.

## Uninstall

Disable or remove `dsh-workspace-decor` in DSH plugin management. The local browser keys `dsh-workspace-decor.v1`, `dsh-workspace-decor.v1.follow.colors`, `dsh-workspace-decor.v1.workspace-opacity`, `dsh-workspace-decor.relations.v1`, `dsh-workspace-decor.relation-order.v1`, `dsh-workspace-decor.relation-collapsed.v1` and the diagnostics key can be kept or cleared as desired. Uninstalling never deletes, moves or renames workspace folders and never edits the DSH registry.

## License

MIT.
