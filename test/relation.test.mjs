import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'

const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n')
const injected = source.replace(
  '    return {\n      inject: [',
  `    return {
      __test: {
        relationForestOf, relationDescendantIds, relationCandidateInfo, relationPlanFor, relationTrailText, relationWorkspaceTitle,
        relationErrorText, readRelationParents, effectiveEntry, parentWorkspaceIdOf, childNameKey,
        moveWorkspaceRelation, persistRelationParents, syncRelationLayout, RelationCard,
        getRelationParents: () => relationParents,
        setTestRuntime: value => { runtime = value },
        setTestTranslator: value => { translate = value },
        en, zh, extraStrings, RELATION_KEY, STORAGE_KEY,
      },
      inject: [`,
)
assert.notEqual(injected, source, 'test hooks must be inserted into the client factory return')

class MemoryStorage {
  constructor(initial = {}) {
    this.data = new Map(Object.entries(initial))
    this.failWrites = false
  }
  getItem(key) { return this.data.has(key) ? this.data.get(key) : null }
  setItem(key, value) {
    if (this.failWrites) throw new Error('quota exceeded')
    this.data.set(key, String(value))
  }
  removeItem(key) { this.data.delete(key) }
}

function load(storage = new MemoryStorage()) {
  let definition = null
  const sandbox = {
    window: {
      __ModuleLoader__: { load(value) { definition = value } },
      localStorage: storage,
      requestAnimationFrame() { return 1 },
      cancelAnimationFrame() {},
    },
  }
  // Execute in this realm so returned arrays/objects compare normally with assert/strict.
  new Function('window', injected)(sandbox.window)
  assert.ok(definition !== null && definition.id === 'dsh-workspace-decor')
  const react = { createElement() { return {} }, useState() { return [null, () => {}] }, useEffect() {} }
  const plugin = definition.factory(name => {
    assert.equal(name, 'react')
    return react
  })
  return { api: plugin.__test, storage }
}

const item = (id, title, path) => ({ workspaceId: id, workspaceTitle: title, title, path })
const ids = list => list.map(entry => entry.workspaceId)
const REL = 'dsh-workspace-decor.relations.v1'

function flatFixture() {
  return [
    item('work', 'Work', 'C:\\work'),
    item('src', 'Project', 'C:\\work\\proj'),
    item('child', 'Child', 'C:\\work\\proj\\sub'),
    item('grand', 'Grandchild', 'C:\\work\\proj\\sub\\deeper'),
    item('sibling', 'Other', 'C:\\work\\other'),
    item('deep', 'Deep', 'C:\\work\\other\\deep'),
    item('elsewhere', 'Elsewhere', 'D:\\elsewhere'),
  ]
}

test('native path nesting forms the default forest and explicit links override it', () => {
  const { api } = load()
  const items = flatFixture()
  const native = api.relationForestOf(items, {}, false)
  assert.equal(native.map.get('work').parent, null)
  assert.equal(native.map.get('src').parent, 'work')
  assert.equal(native.map.get('child').parent, 'src')
  assert.equal(native.map.get('sibling').parent, 'work')
  assert.deepEqual(Object.keys(native.customParents), [])

  const custom = api.relationForestOf(items, { elsewhere: 'sibling', child: null }, false)
  assert.equal(custom.map.get('elsewhere').parent, 'sibling')
  assert.equal(custom.map.get('child').parent, null)
  assert.equal(custom.map.get('grand').parent, 'child')
  assert.equal(custom.map.get('src').parent, 'work')
  assert.equal(custom.customParents.elsewhere, 'sibling')
  assert.equal(custom.customParents.child, null)
  assert.deepEqual(custom.roots.map(node => node.id).filter(id => id === 'child' || id === 'work').sort(), ['child', 'work'])
})

test('malformed stored edges, self links, unknown ids and cycles are ignored without losing good links', () => {
  const { api } = load()
  const items = [
    item('a', 'A', 'C:\\a'), item('b', 'B', 'C:\\b'), item('c', 'C', 'C:\\c'), item('d', 'D', 'C:\\d'),
  ]
  const forest = api.relationForestOf(items, {
    a: 'b', b: 'a', c: 'c', d: 'missing', ghost: 'a', c2: 'a',
  }, false)
  // A corrupted two-way cycle cannot be represented as a tree: the first edge
  // is kept, the closing edge is dropped, and the remaining valid data survives.
  assert.deepEqual(forest.customParents, { a: 'b' })
  assert.equal(forest.map.get('a').parent, 'b')
  assert.equal(forest.map.get('b').parent, null)
  assert.deepEqual(ids(forest.order).sort(), ['a', 'b', 'c', 'd'])
  const good = api.relationForestOf(items, { a: 'b', b: 'a', d: 'c' }, false)
  assert.deepEqual(good.customParents, { a: 'b', d: 'c' })
  assert.equal(good.map.get('a').parent, 'b')
  assert.equal(good.map.get('b').parent, null)
  assert.equal(good.map.get('d').parent, 'c')
})

test('explicit null lifts a natively nested workspace to the top independent of its old parent', () => {
  const { api } = load()
  const items = flatFixture()
  const lifted = api.relationForestOf(items, { src: null }, false)
  assert.equal(lifted.map.get('src').parent, null)
  assert.equal(Object.prototype.hasOwnProperty.call(lifted.customParents, 'src'), true)
  assert.equal(lifted.customParents.src, null)
  assert.equal(lifted.map.get('child').parent, 'src', 'children stay under the lifted workspace')
  assert.equal(api.relationTrailText(items, { src: null }, 'src'), 'Project')
  assert.equal(api.relationTrailText(items, { src: null }, 'grand'), 'Project › Child › Grandchild')
  assert.deepEqual(api.relationPlanFor({}, items, 'src', null, true), { src: null })
})

test('candidates hide self, every descendant and the current parent, but allow the old parent after a custom move', () => {
  const { api } = load()
  const items = flatFixture()
  const initial = api.relationCandidateInfo(items, {}, 'src')
  assert.equal(initial.currentParentId, 'work')
  assert.equal(initial.descendantCount, 2)
  assert.deepEqual(ids(initial.candidates), ['deep', 'elsewhere', 'sibling'])
  for (const hidden of ['src', 'work', 'child', 'grand']) assert.equal(ids(initial.candidates).includes(hidden), false)
  assert.equal(ids(initial.candidates).includes('sibling'), true)

  const moved = api.relationCandidateInfo(items, { src: 'sibling' }, 'src')
  assert.equal(moved.currentParentId, 'sibling')
  assert.equal(ids(moved.candidates).includes('sibling'), false)
  assert.equal(ids(moved.candidates).includes('work'), true, 'a previous parent becomes a legal target again')
  assert.equal(ids(moved.candidates).includes('child'), false)
})

test('invalid moves throw stable error codes and never mutate the supplied relation table', () => {
  const { api } = load()
  const items = flatFixture()
  const raw = { elsewhere: 'sibling' }
  const before = JSON.stringify(raw)
  const expectCode = (fn, code) => assert.throws(fn, error => error && error.code === code)
  expectCode(() => api.relationPlanFor(raw, items, 'src', 'src', false), 'E_SELF')
  expectCode(() => api.relationPlanFor(raw, items, 'src', 'child', false), 'E_DESCENDANT')
  expectCode(() => api.relationPlanFor(raw, items, 'src', 'grand', false), 'E_DESCENDANT')
  expectCode(() => api.relationPlanFor(raw, items, 'src', 'work', false), 'E_SAME_PARENT')
  expectCode(() => api.relationPlanFor(raw, items, 'src', 'missing', false), 'E_TARGET_MISSING')
  expectCode(() => api.relationPlanFor(raw, items, 'missing', 'work', false), 'E_SOURCE_MISSING')
  expectCode(() => api.relationPlanFor(raw, items, 'work', null, true), 'E_NOT_CHILD')
  assert.equal(JSON.stringify(raw), before)
  assert.deepEqual(api.relationPlanFor(raw, items, 'src', 'sibling', false), { elsewhere: 'sibling', src: 'sibling' })
  assert.deepEqual(api.relationPlanFor(raw, items, 'elsewhere', null, true), {}, 'a custom child on the top level reverts to native')
  assert.deepEqual(api.relationPlanFor(raw, items, 'src', null, true), { elsewhere: 'sibling', src: null }, 'a native child becomes an explicit root')
})

test('same folder basename or even duplicate paths are not conflicts in the logical hierarchy', () => {
  const { api } = load()
  const items = [
    item('work', 'Work', 'C:\\work'),
    item('src', 'Project', 'C:\\work\\proj'),
    item('sameBase', 'Other project', 'D:\\other\\proj'),
    item('dupPath', 'Duplicate path', 'C:\\work\\proj'),
  ]
  const next = api.relationPlanFor({}, items, 'src', 'sameBase', false)
  assert.deepEqual(next, { src: 'sameBase' })
  const forest = api.relationForestOf(items, next, false)
  assert.equal(forest.map.get('src').parent, 'sameBase')
  assert.equal(forest.map.get('src').path, 'C:/work/proj')
  assert.deepEqual(api.relationPlanFor({}, items, 'src', 'dupPath', false), { src: 'dupPath' })
})

test('storage is the only side effect: move changes relation table only, keeps IDs/paths/colour entries intact', () => {
  const colorEntries = { src: { color: '#123456', textColor: '#ABCDEF', icon: '🧩', inheritBg: false, inheritText: false } }
  const storage = new MemoryStorage({ 'dsh-workspace-decor.v1': JSON.stringify(colorEntries) })
  const { api } = load(storage)
  const items = flatFixture()
  const originalSnapshot = JSON.stringify(items)
  api.setTestRuntime({ ctx: { get(name) { return name === 'workspaces' ? { list: { getSnapshot: () => ({ items }) } } : undefined } } })
  assert.equal(api.effectiveEntry('src').color, '#123456')
  assert.equal(api.effectiveEntry('src').textColor, '#ABCDEF')
  assert.equal(api.effectiveEntry('src').icon, '🧩')
  assert.equal(api.parentWorkspaceIdOf('src'), 'work')

  const next = api.moveWorkspaceRelation('src', 'sibling', false)
  assert.deepEqual(next, { src: 'sibling' })
  assert.deepEqual(api.getRelationParents(), { src: 'sibling' })
  assert.equal(JSON.stringify(items), originalSnapshot, 'workspace records including id, title and path are untouched')
  assert.deepEqual(api.relationForestOf(items, next, false).map.get('src').item, items[1])
  assert.equal(storage.getItem('dsh-workspace-decor.v1'), JSON.stringify(colorEntries), 'colour entry storage is untouched')
  assert.deepEqual(JSON.parse(storage.getItem(REL)), { version: 1, parents: { src: 'sibling' } })
  assert.equal(api.parentWorkspaceIdOf('src'), 'sibling', 'parent cache is invalidated after a relation change')
  assert.equal(api.relationTrailText(items, next, 'grand'), 'Work › Other › Project › Child › Grandchild')
})

test('colour inheritance follows the logical parent and falls back correctly on detach to root', () => {
  const entries = {
    work: { color: '#111111' },
    sibling: { color: '#222222', textColor: '#F0E0D0' },
    src: { inheritBg: true, inheritText: true },
  }
  const storage = new MemoryStorage({ 'dsh-workspace-decor.v1': JSON.stringify(entries) })
  const { api } = load(storage)
  const items = flatFixture()
  api.setTestRuntime({ ctx: { get(name) { return name === 'workspaces' ? { list: { getSnapshot: () => ({ items }) } } : undefined } } })
  assert.equal(api.effectiveEntry('src').color, '#111111', 'before move it inherits from the native parent')
  api.moveWorkspaceRelation('src', 'sibling', false)
  assert.equal(api.effectiveEntry('src').color, '#222222', 'after move it inherits from the chosen parent')
  assert.equal(api.effectiveEntry('src').textColor, '#F0E0D0')
  assert.equal(api.effectiveEntry('src').parentId, 'sibling')
  api.moveWorkspaceRelation('src', null, true)
  assert.equal(api.effectiveEntry('src').parentId, null)
  assert.notEqual(api.effectiveEntry('src').color, '#222222', 'explicit root keeps no inherited parent colour')
  assert.deepEqual(api.getRelationParents(), { src: null })
})

test('selection persists across a simulated reload and root override does not fall back to native nesting', () => {
  const storage = new MemoryStorage()
  const items = flatFixture()
  const first = load(storage)
  first.api.setTestRuntime({ ctx: { get(name) { return name === 'workspaces' ? { list: { getSnapshot: () => ({ items }) } } : undefined } } })
  first.api.moveWorkspaceRelation('src', 'sibling', false)
  assert.deepEqual(first.api.getRelationParents(), { src: 'sibling' })

  const restarted = load(storage)
  assert.deepEqual(restarted.api.getRelationParents(), { src: 'sibling' }, 'new client instance restores the same relation table')
  assert.equal(restarted.api.relationForestOf(items, restarted.api.getRelationParents(), false).map.get('src').parent, 'sibling')
  restarted.api.setTestRuntime({ ctx: { get(name) { return name === 'workspaces' ? { list: { getSnapshot: () => ({ items }) } } : undefined } } })
  restarted.api.moveWorkspaceRelation('src', null, true)
  assert.deepEqual(JSON.parse(storage.getItem(REL)).parents, { src: null })

  const third = load(storage)
  const forest = third.api.relationForestOf(items, third.api.getRelationParents(), false)
  assert.equal(forest.map.get('src').parent, null, 'native nesting must not resurrect a lifted workspace as a child')
  assert.equal(forest.map.get('grand').parent, 'child')
  assert.equal(third.api.relationTrailText(items, third.api.getRelationParents(), 'src'), 'Project')
})

test('a failed browser storage write reports E_STORAGE and leaves both memory and storage unchanged', () => {
  const storage = new MemoryStorage({ [REL]: JSON.stringify({ version: 1, parents: { elsewhere: 'sibling' } }) })
  const { api } = load(storage)
  const items = flatFixture()
  api.setTestRuntime({ ctx: { get(name) { return name === 'workspaces' ? { list: { getSnapshot: () => ({ items }) } } : undefined } } })
  const before = JSON.stringify(api.getRelationParents())
  storage.failWrites = true
  assert.throws(() => api.moveWorkspaceRelation('src', 'sibling', false), error => error.code === 'E_STORAGE' && error.cause instanceof Error)
  assert.equal(JSON.stringify(api.getRelationParents()), before)
  assert.equal(storage.getItem(REL), JSON.stringify({ version: 1, parents: { elsewhere: 'sibling' } }))
  assert.equal(api.relationForestOf(items, api.getRelationParents(), false).map.get('src').parent, 'work')
})

test('relation storage reads defensively and keeps explicit null roots', () => {
  const storage = new MemoryStorage({
    [REL]: JSON.stringify({ version: 1, parents: { empty: '', self: 'self', number: 7, object: {}, root: null, good: 'parent' } }),
  })
  const { api } = load(storage)
  assert.deepEqual(api.getRelationParents(), { root: null, good: 'parent' })
  storage.setItem(REL, '{broken')
  assert.deepEqual(api.readRelationParents(), {})
  storage.setItem(REL, JSON.stringify({ version: 1, parents: { a: 'b' } }))
  const fresh = load(storage)
  assert.deepEqual(fresh.api.getRelationParents(), { a: 'b' })
})

test('existing client behaviours stay available: sub-workspace names, relative-path native nesting and title sorting', () => {
  const { api } = load()
  assert.equal(api.childNameKey(''), 'sub.nameRequired')
  assert.equal(api.childNameKey('.'), 'sub.nameInvalid')
  assert.equal(api.childNameKey('a/b'), 'sub.nameChars')
  assert.equal(api.childNameKey('ok'), null)
  const posix = [
    item('home', 'Home', '/home/a'),
    item('proj', 'Project', '/home/a/proj'),
    item('nested', 'Nested', '/home/a/proj/sub'),
    item('other', 'Other', '/home/b'),
  ]
  const native = api.relationForestOf(posix, {}, false)
  assert.equal(native.map.get('proj').parent, 'home')
  assert.equal(native.map.get('nested').parent, 'proj')
  const custom = api.relationForestOf(posix, { nested: 'other' }, false)
  assert.equal(custom.map.get('nested').parent, 'other')
  assert.equal(custom.map.get('proj').parent, 'home')
  const sorted = api.relationForestOf([item('z', 'Zeta', 'C:\\z'), item('a', 'Alpha', 'C:\\a')], {}, true)
  assert.deepEqual(ids(sorted.order), ['a', 'z'])
  for (const catalog of [api.en, api.zh]) {
    for (const key of ['relation.menu', 'relation.title', 'relation.hint', 'relation.targetLabel', 'relation.previewTitle', 'relation.confirm', 'relation.success', 'relation.rootMenu', 'relation.rootHint', 'relation.defaultWorkspace', 'relation.err.self', 'relation.err.descendant', 'relation.err.storage']) {
      assert.equal(typeof catalog[key], 'string')
      assert.ok(catalog[key].length > 0)
    }
  }
  assert.equal(api.extraStrings['relation.menu'], api.en['relation.menu'])
})

test('built-in default workspace uses the localized name in relation trails and candidates', () => {
  const { api } = load()
  const localized = key => api.zh[key] ?? api.en[key] ?? key
  const english = key => api.en[key] ?? key
  const items = [
    // Current DSH builds store the built-in workspace with a UUID id and the
    // reserved internal title "default-workspace".
    item('b7fd2d1c-ee08-46ab-9d15-82d1a8d1a15f', 'default-workspace', 'D:\\\\Documents\\\\deepseek-harness\\\\default-workspace'),
    item('01', '01-DSH插件', 'E:\\\\DSH插件'),
  ]
  api.setTestTranslator(localized)
  const moved = api.relationForestOf(items, { 'b7fd2d1c-ee08-46ab-9d15-82d1a8d1a15f': '01' }, false)
  assert.equal(moved.map.get('b7fd2d1c-ee08-46ab-9d15-82d1a8d1a15f').title, '默认工作区')
  assert.equal(api.relationTrailText(items, { 'b7fd2d1c-ee08-46ab-9d15-82d1a8d1a15f': '01' }, 'b7fd2d1c-ee08-46ab-9d15-82d1a8d1a15f'), '01-DSH插件 › 默认工作区')
  assert.equal(api.relationTrailText(items, { 'b7fd2d1c-ee08-46ab-9d15-82d1a8d1a15f': '01' }, 'b7fd2d1c-ee08-46ab-9d15-82d1a8d1a15f').includes('default-workspace'), false)
  // When the default workspace is a candidate parent, its choice label is
  // localized too, not just the source heading supplied by the host menu.
  assert.deepEqual(api.relationCandidateInfo(items, {}, '01').candidates.map(entry => entry.workspaceId), ['b7fd2d1c-ee08-46ab-9d15-82d1a8d1a15f'])
  assert.equal(api.relationWorkspaceTitle(api.relationCandidateInfo(items, {}, '01').candidates[0]), '默认工作区')
  api.setTestTranslator(english)
  assert.equal(api.relationWorkspaceTitle(api.relationCandidateInfo(items, {}, '01').candidates[0]), 'Default workspace')
  assert.equal(api.relationTrailText(items, { 'b7fd2d1c-ee08-46ab-9d15-82d1a8d1a15f': '01' }, 'b7fd2d1c-ee08-46ab-9d15-82d1a8d1a15f'), '01-DSH插件 › Default workspace')
})
