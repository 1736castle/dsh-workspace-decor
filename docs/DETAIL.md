![Feature result](preview.svg)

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

## Implementation notes

- Project blocks are found by the sidebar's own structure: a container whose class carries `groupSection`, holding a `[data-row-key="workspace:<id>"]` row. The block's own project row is the first child that is not itself a nested project block, so a sub-project further down the tree never lends its colour to its parent.
- The colour is applied as inline custom properties on the block (`--dws-group-tint`, `--dws-group-line`, `--dws-group-select`) plus a `data-dws-group` marker; removing the plugin removes all of them again.
- Workspace rows have no decoration slot in the DSH client API, so row decoration is applied to the row element itself (`data-row-key="workspace:…"`). It is re-applied whenever the sidebar re-renders; unknown attributes on the row are harmless to the host.
- The active project is found from the same rows (the folder glyph the client marks as active), not from a private store, so the stronger tint follows whatever the sidebar currently shows as the open workspace.
- In the flat ("In one list") grouping mode there are no project blocks to tint; row icons and colours still work there.

## Install

This folder is a local DSH bundle, so installing it needs nothing but a path:

```
plugin_manager  action: install_bundle  target: <this folder>
plugin_manager  action: remove_bundle   target: @local/dsh-workspace-decor   (before a new version)
```

An already running window picks the enabled bundle up without a restart: the host pushes the changed module graph and the page re-fetches the bundle on its own.

## Contrast and readability

- Emoji icons and colour dots are sized for the host row (13px), so they align with the text baseline.
- Text drawn on top of the project colour (dialog primary button, preview row) switches between near-white and near-black based on the colour luminance, so light colours such as amber stay legible.
- The block tint is translucent and under 26% opacity in both palettes, so the theme's text colours keep their contrast.

## Diagnostics

On every sync the client writes a small record to browser storage under `dsh-workspace-decor.v1.diagnostics`:

```json
{ "at": "…", "rows": 4, "groups": 4, "decorated": 4, "active": "<workspace id>", "colors": { "<id prefix>": { "color": "#4C8DFF", "auto": true } } }
```

`rows` is how many workspace rows the sidebar exposes, `groups` how many project blocks were tinted, `decorated` how many rows carry the plugin's marks, `active` the workspace it resolved as the current project, and `colors` the colour each row ended up with (`auto: false` marks a colour you picked). It answers "is this plugin actually running here" without a DevTools console.
