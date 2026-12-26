## dsh-workspace-decor v0.12.0 — logical hierarchy without moving folders

This release replaces the host-side folder mover from 0.11.0 with a **browser-local relation table**.

### What changes

- **Move to another workspace…** now only writes `dsh-workspace-decor.relations.v1` in the browser's localStorage. It never moves, renames, copies or deletes any folder and never edits DSH workspace records, paths, sessions or colours.
- The sidebar renders the logical parent/child hierarchy from that table, with indentation and guide lines; **Move to top level** removes the logical link.
- Self-parent, descendant cycles and missing parents are rejected; saving is a single atomic localStorage write that leaves the previous relation untouched on failure.
- Fixes the built-in **Default workspace / 默认工作区** name in relation candidates, trails and previews (its internal title is `default-workspace`).
- Removes the 0.11.0 host route, real-folder move engine, rollback-by-moving-folder flow and old move tests. The error “内部错误…请检查插件日志以及原路径和新路径” is no longer produced by this feature.
- Keeps the DSH 0.3.0-rc.5 client service-injection fix. This is a client-only update: replace the bundle and refresh the DSH web UI; no host restart is needed for logical hierarchy.

### Compatibility notes

- Requires DSH `^0.3.0-rc.5`. Node.js 22+ only for source checks; runtime has no dependencies.
- Real folder moves already performed with 0.11.0 are not automatically reversed. Verify those directories yourself before upgrading.
- Sub-workspace create/rename/remove remains DSH's own real-folder workspace management, separate from this logical move.
- Packaged checks: `check:client-id`, `check:compat`, 18 relation and UI tests. The archive is checked against the live source file by file. See the release asset SHA-256 in the workflow validation.
