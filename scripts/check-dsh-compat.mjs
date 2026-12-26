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
import { readFileSync } from 'fs'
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

console.log('client service declaration check OK')
console.log('  address : ' + client.length + ' js bytes / ' + client.split('\n').length + ' lines')
console.log('  inject  : ' + services.join(', '))
console.log('  guard   : uiSession.sessionStatus' + (services.includes('uiSession.sessionStatus') ? ' declared with uiSession' : ' not read by this build'))
