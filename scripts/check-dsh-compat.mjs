#!/usr/bin/env node
/* Pre-pack guard for tracked client-service declarations.
 *
 * DSH 0.3.0-rc.5 exposes uiSession.sessionStatus as its own tracked Cordis
 * service. Reading it through uiSession without declaring the property makes
 * the proxy throw:
 *
 *   cannot get property "uiSession.sessionStatus" without inject
 *
 * Because the read happens inside the client effect, the failure rolls the
 * whole client back while the host plugin row still looks active. Keep the
 * declaration beside every other service used by the browser half. See the
 * DSH 0.3.0-rc.5 upgrade notes and src/client's ui-session service.
 */
import { existsSync, readFileSync } from 'fs'
import { dirname, join } from 'path'
import { fileURLToPath } from 'url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const client = readFileSync(join(root, 'client.js'), 'utf8')

function fail(message) {
  console.error('client service declaration check FAILED: ' + message)
  process.exit(1)
}

const declared = client.match(/return\s*\{\s*inject:\s*\[([^\]]+)\]\s*,\s*apply\s*,?\s*\}\s*\}\s*,\s*\}\)\s*$/)
if (declared === null) fail('client.js has no final apply() return with an inject array')

const services = [...declared[1].matchAll(/'([^']+)'|"([^"]+)"/g)].map(match => match[1] !== undefined ? match[1] : match[2])
if (services.length === 0) fail('client.js inject array is empty')

const duplicates = services.filter((name, index) => services.indexOf(name) !== index)
if (duplicates.length > 0) fail('duplicate inject names: ' + [...new Set(duplicates)].join(', '))

/* uiSession.sessionStatus is a property-level cordis service. When the client
 * reads sessionStatus, both the parent and the property must be declared. */
if (/serviceOf\(['"]uiSession['"]\)[\s\S]{0,160}?\.sessionStatus|uiService\??\.sessionStatus/.test(client)) {
  for (const name of ['uiSession', 'uiSession.sessionStatus']) {
    if (!services.includes(name)) fail('client reads uiSession.sessionStatus but inject is missing ' + name)
  }
}

/* Every service fetched dynamically through serviceOf() must be declared.
 * contextMenus, slots and locale are accessed directly on ctx and are listed
 * explicitly below as well. */
const required = new Set(['slots', 'contextMenus', 'locale'])
for (const match of client.matchAll(/serviceOf\(['"]([^'"]+)['"]\)/g)) required.add(match[1])
for (const name of required) {
  if (!services.includes(name)) fail('client uses service ' + name + ' but inject is missing it')
}

/* The move operation spans a browser half and a host module. Keep the shared
 * constants together, and make sure the host module and its tests ship in the
 * archive instead of silently leaving the route unimplemented after packing. */
const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const packedFiles = Array.isArray(manifest.files) ? manifest.files : []
for (const file of ['lib/move-workspace.js', 'index.js', 'test/move-workspace.test.mjs', 'test/move-ui.test.mjs', '安装说明.md']) {
  if (!packedFiles.includes(file)) fail('package.json files is missing ' + file)
  if (!existsSync(join(root, file))) fail('required distribution file is missing: ' + file)
}
const host = readFileSync(join(root, 'index.js'), 'utf8')
if (!/from\s+['"]\.\/lib\/move-workspace\.js['"]/.test(host)) fail('index.js does not import the move engine from ./lib/move-workspace.js')
if (!/ctx\.effect\s*\(/.test(host)) fail('index.js does not mount the move route through a Cordis effect')
const engine = readFileSync(join(root, 'lib/move-workspace.js'), 'utf8')
const clientEndpoint = client.match(/const MOVE_ENDPOINT = ['"]([^'"]+)['"]/)
const engineEndpoint = engine.match(/export const MOVE_API_PATH = ['"]([^'"]+)['"]/)
const clientHeader = client.match(/const MOVE_HEADER = ['"]([^'"]+)['"]/)
const engineHeader = engine.match(/export const MOVE_HEADER = ['"]([^'"]+)['"]/)
if (clientEndpoint === null || engineEndpoint === null || clientEndpoint[1] !== engineEndpoint[1]) fail('browser and host move API paths disagree')
if (clientHeader === null || engineHeader === null || clientHeader[1] !== engineHeader[1]) fail('browser and host move request headers disagree')
const testScript = manifest.scripts && typeof manifest.scripts.test === 'string' ? manifest.scripts.test : ''
if (!testScript.includes('test/move-workspace.test.mjs') || !testScript.includes('test/move-ui.test.mjs')) fail('package.json test script does not run both move suites')
if (engineEndpoint === null || clientHeader === null) fail('move protocol constants are missing')

console.log('client service declaration check OK')
console.log('  address : ' + client.length + ' js bytes / ' + client.split('\n').length + ' lines')
console.log('  inject  : ' + services.join(', '))
console.log('  guard   : uiSession.sessionStatus' + (services.includes('uiSession.sessionStatus') ? ' declared with uiSession' : ' not read by this build'))
console.log('  move API: ' + clientEndpoint[1] + ' (' + clientHeader[1] + ': 1)')
console.log('  package : lib/move-workspace.js, host entry, both move test files and 安装说明.md are shipped')
console.log('  tests   : package.json test runs both move suites')
