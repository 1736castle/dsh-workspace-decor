![Feature result](preview.svg)

[中文](DETAIL.zh.md) · **English**

# Workspace icon & color

Give every workspace (the project folder groups in the left sidebar) an emoji icon and a colour, and tint that project's own block — its row and all of its sessions — with the colour. Out of the box every project already gets its own colour, derived from its id, so it stays the same across restarts; the emoji is optional. The hue comes from the project id, so adding or removing projects never recolours the others.

## Set it

1. Click the icon at the start of a workspace row (or right-click it) — each row already shows its automatic colour as a dot and as a bar down the left edge.
2. Choose **Icon & color** (中文：图标与颜色) — it sits with Rename / Delete.
3. Click an emoji, click a colour. Both are applied immediately, so you can compare.
4. **Reset** drops your choice and returns the project to its automatic colour; **Done** (or `Esc`) closes the panel.

The same choice is also the row decoration: the emoji replaces the folder glyph, a ring in the chosen colour marks it, and a thin colour bar runs down the left edge of the row.

## The project block

The sidebar renders every project as one block: the project row, then the sessions that belong to it. The plugin tints that block with the project's own colour, so each project's session area reads as one coloured panel:

- every project block gets a light tint of its colour (14% in the light palette, 18% in the dark one),
- the block that contains the current session gets a stronger tint (20% / 24%) plus a 1 px outline of the same colour,
- a selected session keeps the project tint instead of the theme's neutral hover grey,
- nested sub-projects draw their own tint inside the parent's block, so a child project is never painted with the parent's colour.

The tint is mixed with `transparent` (`color-mix(in srgb, <project colour> 14%, transparent)`), so the sidebar's own background — including an image wallpaper — still shows through and text contrast is unaffected. Nothing outside the project blocks is repainted: the window background, the links, the message bubbles and the theme's accent colours are left exactly as the theme defines them.

## Outside the sidebar

The colour is not only a sidebar decoration — it is repeated anywhere the client makes you choose a project or reminds you which project you are in, so a wrong scope is visible at once.

- **Workspace picker (new chat)** — the “选择工作区” menu above the composer lists every project; each row shows a dot in that project's colour and a faint tint of it, and the closed trigger shows the dot and tint of the project currently selected. Titles alone are easy to misread when two projects have similar names; the colour is the same cue as the sidebar.
- **Sidebar jump** — choosing a project in the picker scrolls the sidebar workspace list so that project's coloured block sits near the middle of the visible list, instead of leaving the list at the position it happened to be at. The sidebar can be long and the picked project often sits below the fold, so this makes “which project did I just pick” answerable without dragging the list. The scroll is a short smooth animation on the list's own scroll container; if the target block is already visible it does very little, and a target that is already at the right place is left alone.
- **Composer chip** — the empty seat at the left of the composer toolbar, after the **标准** preset and before the model selector, carries a chip with the active project's colour dot and title. Clicking it opens a project switcher: every sidebar project is listed with its icon, and **each row is filled with that project's own colour plus a left colour strip** — the current project deeper, outlined and ticked, so the row can be recognised by colour alone without reading the title. Choosing a row enters that project’s most recent conversation (a new one when the project has none), because DeepSeek Harness cannot re-bind a conversation to another workspace; a **＋** button pinned to the right of each row instead starts a new conversation in that project through the host’s own new-chat button. Choosing the current project still re-runs the same sidebar jump, which is handy in a long or narrow sidebar, and entering another project follows the jump too — repeated once after the layout settles, because that project’s block grows with the new conversation and pushes every block below it down. The popover paints its own frosted surface instead of `--dsw-alias-bg-base`, which the wallpaper themes set to `transparent`. The chip is a toolbar item, so it inherits the toolbar's height and text size; when the composer is too narrow to keep one row (composer card under 470 px), the chip collapses to the colour dot alone so the toolbar never wraps onto a second line.
- **Chat badges** — a pill with the project's glyph and title sits in the session header (right side) and again at the end of the newest message, immediately after the token count and time. The header one is rendered through the client's own slot for session headers, so it follows the session; the turn-line one is attached to the last turn's meta row and moves down as the conversation grows.

Picking a different colour updates all of them live: the sidebar rows, the project block, the picker, the composer chip and the chat badges all read the same stored entry.

## Implementation notes

- Project blocks are found by the sidebar's own structure: a container whose class carries `groupSection`, holding a `[data-row-key="workspace:<id>"]` row. The block's own project row is the first child that is not itself a nested project block, so a sub-project further down the tree never lends its colour to its parent.
- The colour is applied as inline custom properties on the block (`--dws-group-tint`, `--dws-group-line`, `--dws-group-select`) plus a `data-dws-group` marker; removing the plugin removes all of them again.
- Workspace rows have no decoration slot in the DSH client API, so row decoration is applied to the row element itself (`data-row-key="workspace:…"`). It is re-applied whenever the sidebar re-renders; unknown attributes on the row are harmless to the host.
- The active project is found from the same rows (the folder glyph the client marks as active), not from a private store, so the stronger tint follows whatever the sidebar currently shows as the open workspace.
- In the flat ("In one list") grouping mode there are no project blocks to tint; row icons and colours still work there.
- The picker menu is a portal rendered by the client, so it has no decoration slot either: items are matched by their exact title text against the titles the sidebar shows (ties are not an issue because the host refuses duplicate workspace titles), then marked with `data-dws-menu-item`, `data-dws-menu-id` (the workspace id) and the accent custom properties; the trigger button (has a folder glyph and an `aria-haspopup="menu"`) gets `data-dws-pick` and `data-dws-pick-title`. Items that match no project (“添加工作区…”) are left untouched. The same click is observed (not intercepted) to run the sidebar jump, so the host still performs the actual selection; a title change on the trigger (keyboard selection) triggers the jump as well.
- The row colour is carried by a wrapper (`.dws-switcherRow`) that holds the project button plus a "＋" button (`.dws-switcherNew`); the wrapper is transparent so the two keep the row's own tint, and the "＋" reuses the same `--dws-item-bg`/`--dws-accent` pair in a 28 px pill. Matching a session row to a project (`latestSessionRowOf`) only accepts direct children of that project's block, so a nested sub-project's conversation is never mistaken for the parent's.
- The composer chip is appended into the host's own seat `[data-slot="conversation.input.left"]` inside the toolbar row, rather than registered as a slot occupant: that seat is rendered only when a session id exists, while the chip also has to follow the draft session on the empty state, and DOM markup keeps it inside the toolbar at the host's own spacing. Its label/colour are rebuilt only when the project or its icon/colour changes.
- The sidebar jump finds the project row by `data-row-key="workspace:<id>"`, walks up to its `groupSection` block and then to the nearest ancestor whose computed `overflow-y` is `auto`/`scroll` and which actually scrolls (`scrollHeight > clientHeight`); it scrolls that container so the block lands near the vertical centre (half of the visible height above it, clamped to the container's scroll range), jumping once and retrying at 90 ms while the block settles. The switcher re-runs the same jump on pick and on new conversation — entering another project inserts a session row into that project's block and pushes everything below it down — then dry-runs the distance from 260 ms onwards every 160 ms and stops after two consecutive "already aligned" verdicts (or eight passes), instead of re-jumping at the fixed 320/700/1200 ms marks.
- One sidebar scan per pass: a snapshot of workspace ids, titles and rows is built once and shared by row decoration, groups, the picker menu, both chips and diagnostics; opening the switcher reuses the same snapshot to build its list, so title lookups no longer re-scan the sidebar per item. The composer chip's compact state is driven by a `ResizeObserver` on the composer card, so reading its width no longer forces a synchronous layout (on a 120-label sidebar that was the most expensive step of every pass). The `MutationObserver` filters out the style attribute the host rewrites every frame, the plugin's own markers and unrelated streaming changes, so an idle window no longer wakes sync repeatedly.
- The header badge is a real slot occupant on `conversation.session.header.utilities`; because that seat passes no session id, the plugin injects one (`inject: (sessionId) => ({ decorSessionId: sessionId })`) and resolves the project through the client's `useWorkspaces` hook (`items[].sessionIds`). The turn-line badge is a DOM node appended after the last `[data-chat-flow-kind="turn-tail"]` row's meta group.
- DSH 0.3.0-rc.5 exposes `uiSession.sessionStatus` as a separate tracked Cordis service. The client's returned `inject` list therefore declares both `uiSession` and `uiSession.sessionStatus`. Without them, the first read while synchronising the followed-conversations panel throws `cannot get property "uiSession.sessionStatus" without inject` and DSH rolls back the whole client effect. `npm test` (and `prepack`) run `scripts/check-dsh-compat.mjs` to assert that every dynamically fetched service and this property-level dependency stay declared.

## Install

This folder is a local DSH bundle, so installing it needs nothing but a path:

```
plugin_manager  action: install_bundle  target: <this folder>
plugin_manager  action: remove_bundle   target: dsh-workspace-decor   (before a new version)
```

The browser-side styles and UI reload on a page refresh, but the workspace-move route added in 0.11.0 lives in the host half. After installing or updating, fully quit and reopen the DSH desktop app so the new host process mounts the route. A page refresh alone leaves the old host without `/workspace-decor/move`, and the dialog receives an unavailable error on preview or submit.

## Moving an existing workspace

- The feature has a browser half and a host half. `client.js` adds **Move to another workspace…** to its own context menu, lists valid parent workspaces from the currently available ones (excluding the source and its descendants), and uses a preview request when a target is selected. The dialog shows the old path → new path and warnings; only the explicit confirm action submits a write. Cancelling sends no write request. Errors are translated by `code`; unknown errors retain their original text rather than exposing a technical stack to the user.
- The host half is `lib/move-workspace.js`; `index.js` registers `POST /workspace-decor/move` through a Cordis effect. Requests must carry the custom header `x-dsh-workspace-decor-move`, and the route also checks same-origin/local access and JSON body size. It is not a general-purpose file operation API.
- At commit the engine rechecks source and target paths, registry version, that the parent is neither the workspace itself nor one of its descendants, that both paths are folders on the same volume, that the target is writable, and that no same-name entry already exists there. It reads DSH's workspaces and active session/task state and refuses while an active session uses the source or one of its sub-workspaces. DSH does not allow duplicate workspace titles, so a same-name directory conflict is refused first; a registered peer workspace is still a valid target and becomes a child after the move.
- There are only two write steps: move the complete source folder into the parent workspace's folder on the same volume, then update the existing workspace record to the new path. **No workspace record is created or replaced**, so the ID, icon, colours, title text colour, inherited settings and existing sub-workspaces survive. Files inside travel with the folder; DSH's registry is updated next, and after a restart the hierarchy is restored from the same parent/child paths.
- If the folder move fails, the registry is unchanged. If the folder moved but DSH rejected the path update, the engine moves the folder back and verifies the registry state. Only a failed reverse move returns `E_ROLLBACK_FAILED`; the plugin never reports a successful automatic recovery when it did not happen. The response carries a bounded error code and details, which the dialog translates.
- Only registered workspaces are accepted as sources by default. A root, non-local path, non-directory source or target, cross-device target, registry change during the operation, or expired preview token is refused with a request to preview again. The feature neither moves unregistered folders nor merges directories, and it does not offer cross-device moves.

## Contrast and readability

- Emoji icons and colour dots are sized for the host row (13px), so they align with the text baseline.
- Text drawn on top of the project colour (dialog primary button, preview row) switches between near-white and near-black based on the colour luminance, so light colours such as amber stay legible.
- The block tint is translucent and under 26% opacity in both palettes, so the theme's text colours keep their contrast.

## Diagnostics

On every sync the client writes a small record to browser storage under `dsh-workspace-decor.v1.diagnostics`:

```json
{ "at": "…", "rows": 4, "groups": 4, "decorated": 4, "active": "<workspace id>", "picker": 0, "chips": 2, "inputChips": 1, "colors": { "<id prefix>": { "color": "#4C8DFF", "auto": true } } }
```

`rows` is how many workspace rows the sidebar exposes, `groups` how many project blocks were tinted, `decorated` how many rows carry the plugin's marks, `active` the workspace it resolved as the current project, `picker` how many open-picker items carry a colour dot at that moment, `chips` how many chat badges are on screen, `inputChips` how many composer-toolbar chips are mounted, and `colors` the colour each row ended up with (`auto: false` marks a colour you picked). It answers "is this plugin actually running here" without a DevTools console.

Moving a workspace does not write to browser storage. Error codes and details are returned to the move dialog; the host only logs when refreshing the session index fails. On `E_ROLLBACK_FAILED`, stop retrying and do not move folders by hand: check the plugin log and verify whether both the original and new paths exist before deciding how to recover.

## Uninstall

Removing the bundle switches the plugin off immediately. Your stored icons and colours (`dsh-workspace-decor.v1`) can be cleared or kept for the next install.
