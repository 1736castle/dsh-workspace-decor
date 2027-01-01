#!/usr/bin/env node
/* Pre-pack guard for DSH client declarations and the client-only relation design.
 *
 * DSH 0.3.0-rc.5 exposes uiSession.sessionStatus as its own tracked Cordis
 * service. Reading it through uiSession without declaring the property makes
 * the proxy throw:
 *
 *   cannot get property "uiSession.sessionStatus" without inject
 *
 * Keep that declaration beside every other service used by the browser half.
 * The workspace hierarchy in 0.12.0 must remain browser-local: no host route,
 * no filesystem move, no DSH registry write.
 */
import { existsSync, readFileSync } from 'fs'
import { dirname, join } from 'path'
import { fileURLToPath } from 'url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const client = readFileSync(join(root, 'client.js'), 'utf8')

function fail(message) {
  console.error('client compatibility check FAILED: ' + message)
  process.exit(1)
}

const declared = client.match(/return\s*\{\s*inject:\s*\[([^\]]+)\]\s*,\s*apply\s*,?\s*\}\s*\}\s*,\s*\}\)\s*$/)
if (declared === null) fail('client.js has no final apply() return with an inject array')

const services = [...declared[1].matchAll(/'([^']+)'|"([^"]+)"/g)].map(match => match[1] !== undefined ? match[1] : match[2])
if (services.length === 0) fail('client.js inject array is empty')

const duplicates = services.filter((name, index) => services.indexOf(name) !== index)
if (duplicates.length > 0) fail('duplicate inject names: ' + [...new Set(duplicates)].join(', '))

if (/serviceOf\(['"]uiSession['"]\)[\s\S]{0,160}?\.sessionStatus|uiService\??\.sessionStatus/.test(client)) {
  for (const name of ['uiSession', 'uiSession.sessionStatus']) {
    if (!services.includes(name)) fail('client reads uiSession.sessionStatus but inject is missing ' + name)
  }
}

const required = new Set(['slots', 'contextMenus', 'locale'])
for (const match of client.matchAll(/serviceOf\(['"]([^'"]+)['"]\)/g)) required.add(match[1])
for (const name of required) {
  if (!services.includes(name)) fail('client uses service ' + name + ' but inject is missing it')
}

/* The hierarchy is metadata only. Keep the old host-backed move completely out
 * of the browser bundle so a regression cannot move folders behind the UI. */
for (const forbidden of ['MOVE_ENDPOINT', 'requestWorkspaceMove', 'workspace-decor/move', 'MOVE_HEADER']) {
  if (client.includes(forbidden)) fail('client still contains physical move protocol: ' + forbidden)
}
for (const needed of [
  "const RELATION_KEY = 'dsh-workspace-decor.relations.v1'",
  'function relationForestOf(',
  'function relationCandidateInfo(',
  'function relationPlanFor(',
  'function moveWorkspaceRelation(',
  'function syncRelationLayout(',
  'window.localStorage.setItem(RELATION_KEY, JSON.stringify({ version: 1, parents: next }))',
  "data-dws-relation-dialog",
]) {
  if (!client.includes(needed)) fail('client is missing relation implementation: ' + needed)
}
for (const stale of ["t('move.", "'move.menu'", "'move.title'", 'function MoveCard(', 'mode: \'move\'']) {
  if (client.includes(stale)) fail('client still references the retired move dialog: ' + stale)
}

const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const packedFiles = Array.isArray(manifest.files) ? manifest.files : []
for (const file of ['index.js', 'client.js', 'test/relation.test.mjs', 'test/relation-ui.test.mjs', '安装说明.md', 'README.md', 'docs/DETAIL.zh.md']) {
  if (!packedFiles.includes(file)) fail('package.json files is missing ' + file)
  if (!existsSync(join(root, file))) fail('required distribution file is missing: ' + file)
}
if (packedFiles.some(file => file.includes('move-workspace') || file.includes('move-ui'))) fail('package.json files still ships the retired physical move files')
if (existsSync(join(root, 'lib/move-workspace.js'))) fail('retired lib/move-workspace.js must not exist')
for (const file of ['test/move-workspace.test.mjs', 'test/move-ui.test.mjs']) {
  if (existsSync(join(root, file))) fail('retired move test must not exist: ' + file)
}

const host = readFileSync(join(root, 'index.js'), 'utf8')
for (const forbidden of ['webServer', 'moveWorkspace', 'node:fs', 'fs/promises', 'workspaceRegistry', 'renameSync', 'rename(']) {
  if (host.includes(forbidden)) fail('index.js is no longer a client-only empty host plugin: ' + forbidden)
}
if (host.includes('move-workspace')) fail('index.js still imports the retired move engine')
if (!/export function apply\(\) \{\}/.test(host)) fail('index.js should export the empty apply() host plugin')

const testScript = manifest.scripts && typeof manifest.scripts.test === 'string' ? manifest.scripts.test : ''
if (!testScript.includes('test/relation.test.mjs') || !testScript.includes('test/relation-ui.test.mjs')) fail('package.json test script does not run both relation suites')
const dshRange = manifest.engines && typeof manifest.engines.dsh === 'string' ? manifest.engines.dsh : ''
// 0.4 is a semver prerelease line: '^0.4.0' does NOT match 0.4.0-rc.2, so the
// floor has to carry the prerelease suffix. Both lines must stay declared or the
// browser half silently stops loading on one of them.
if (!dshRange.split('||').some(part => part.trim() === '^0.3.0-rc.5')) fail('package.json engines.dsh dropped the DSH 0.3.0-rc.5 line')
if (!dshRange.split('||').some(part => part.trim() === '^0.4.0-0')) fail('package.json engines.dsh is missing the DSH 0.4 prerelease line (^0.4.0-0)')

console.log('client service and relation-only check OK')
console.log('  address : ' + client.length + ' js bytes / ' + client.split('\n').length + ' lines')
console.log('  inject  : ' + services.join(', '))
console.log('  guard   : uiSession.sessionStatus' + (services.includes('uiSession.sessionStatus') ? ' declared with uiSession' : ' not read by this build'))
console.log('  storage : localStorage ' + 'dsh-workspace-decor.relations.v1' + ' (browser-local hierarchy; no host route or folder move)')
console.log('  host    : index.js exports empty apply(); retired move engine and old move tests absent')
console.log('  package : relation tests and 安装说明.md are shipped')
