/**
 * Host half of dsh-workspace-decor (version 0.12.0).
 *
 * The plugin is client-only: colours, icons, followed conversations and the
 * logical workspace hierarchy all live in the browser-side module. There is no
 * host route, no filesystem mutation and no workspace registry write.
 *
 * The empty Cordis plugin keeps the package entry and its bundle patch valid.
 */
export function apply() {}
