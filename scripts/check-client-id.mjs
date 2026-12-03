#!/usr/bin/env node
/* Pre-pack guard for the Web client bundle.
 *
 * DSH's Web client module table is keyed by the package name. The browser half
 * must call window.__ModuleLoader__.load({ id }) with exactly that same string,
 * and the bundle patch must insert a row with the same name. When the three
 * drift apart, the client half is never registered (the console reports
 * "could not load ..."), while the plugin row still looks enabled/active
 * because index.js apply() is empty. Keep the three names identical.
 */
import { readFileSync } from 'fs'
import { dirname, join } from 'path'
import { fileURLToPath } from 'url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (file) => readFileSync(join(root, file), 'utf8')

function fail(message) {
  console.error('client registration id check FAILED: ' + message)
  process.exit(1)
}

function stripQuotes(value) {
  return value.replace(/^(['"])(.*)\1$/, '$2')
}

const manifest = JSON.parse(read('package.json'))
const packageName = manifest.name
if (typeof packageName !== 'string' || packageName === '') {
  fail('package.json has no package name')
}

/* Collect the `name:` of every `- insert:` entry in the bundle patch. The
 * indented list after `- insert:` is the only place these names may appear. */
const patch = read('cordis.patch.yml')
const insertNames = []
let inInsert = false
for (const line of patch.split(/\r?\n/)) {
  if (/^-\s+insert:\s*$/.test(line)) {
    inInsert = true
    continue
  }
  if (/^-\s+\S/.test(line)) inInsert = false
  if (!inInsert) continue
  const match = line.match(/^\s+name:\s*(.+?)\s*$/)
  if (match !== null) insertNames.push(stripQuotes(match[1]))
}
if (insertNames.length === 0) {
  fail('cordis.patch.yml has no insert entry with a name')
}
for (const name of insertNames) {
  if (name !== packageName) {
    fail('cordis.patch.yml insert name "' + name + '" != package.json name "' + packageName + '"')
  }
}

/* The client is a prebuilt bundle, so the id is a plain string literal. */
const client = read('client.js')
const idMatch = client.match(/__ModuleLoader__\.load\(\{\s*id:\s*(['"])([^'"]+)\1/)
if (idMatch === null) {
  fail('client.js has no window.__ModuleLoader__.load({ id })')
}
const clientId = idMatch[2]
if (clientId !== packageName) {
  fail('client.js module id "' + clientId + '" != package.json name "' + packageName + '"')
}

console.log('client registration id check OK')
console.log('  package.json name       : ' + packageName)
console.log('  cordis.patch.yml insert : ' + insertNames.join(', '))
console.log('  client.js module id     : ' + clientId)
