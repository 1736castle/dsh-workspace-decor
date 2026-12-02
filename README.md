# dsh-workspace-decor

Workspace icon + colour labels for the DeepSeek Harness sidebar — and a per-project tint on each project's own session block, so the sidebar reads as colour-coded sections without repainting the whole window.

![Projects tinted in the sidebar](assets/screenshot-1.png)

![Icon and colour picker](assets/screenshot-2.png)

## What it does

- **Icon picker** — every workspace row gets an emoji icon chosen from a built-in set, and a colour ring plus a left colour bar so the row is easy to find.
- **Per-project block tint** — the project row and every session under it sit on a panel of that project's own colour. Every project gets a light tint; the project you are currently in gets a slightly stronger tint and a thin outline, so the active section is obvious without any full-window recolouring.
- **Colour in the workspace picker** — the list you open when you start a new chat (the “选择工作区” menu) shows the same colour on every project: a dot in the project colour plus a faint row tint, so you can see which project you are about to pick instead of reading titles only, and picking one scrolls the sidebar straight to that project's coloured block, even when it sits below the fold.
- **A project chip in the composer toolbar** — the empty seat at the left of the composer toolbar, after the **标准** preset, holds a chip with the active project's colour dot and title. Clicking it jumps the sidebar to that project; when the composer is too narrow to keep one row, the chip collapses to the colour dot alone so the toolbar never wraps.
- **A project badge inside the chat window** — while a conversation is open, the project it belongs to is labelled with a colour pill: one in the session header (top right) and one at the end of the latest message, right next to the token count and time. It follows the same colour as the sidebar, so a mis-scoped session is obvious before you type.
- **Automatic colours** — a new project starts with a colour derived from its workspace id, so nothing has to be configured, and adding a project never recolours existing ones.
- **Nested sub-projects** keep their own colour instead of inheriting the parent's.
- **Storage** — choices are saved in this machine's browser storage only (`dsh-workspace-decor.v1`); nothing is written into the workspace files.

## Install

Install it from the DSH plugin market (search for `dsh-workspace-decor`), or install this repository as a bundle. The package ships its browser code prebuilt: zero runtime dependencies and no build step.

## Use

- Right-click a workspace row → **Icon & color**, or click the icon at the start of the row.
- Pick an icon and one of 12 colours; the change applies to the row, that project's session block, the workspace picker, the composer chip and the chat badges immediately.
- **Restore defaults** puts the project back on its automatic colour.

## Details

- [docs/DETAIL.md](docs/DETAIL.md) — behaviour, the `dsh-workspace-decor.v1` storage key, the diagnostics view and uninstall notes.
- [test/case.html](test/case.html) — a standalone harness that mirrors the host's sidebar structure; the two screenshots above were taken from it with demo data, so the names and projects in them are examples rather than a real workspace list.

## License

MIT
