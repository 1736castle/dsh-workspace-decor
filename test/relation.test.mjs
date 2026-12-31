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
        relationDragPlan, persistRelationDrag, persistRelationOrders, readRelationOrders,
        readRelationCollapsed, toggleRelationCollapsed,
        getRelationCollapsed: () => relationCollapsed, RELATION_COLLAPSE_KEY,
        getRelationOrders: () => relationOrders, RELATION_ORDER_KEY,
        getRelationParents: () => relationParents,
        normalizeWorkspaceOpacity, readWorkspaceOpacity, setWorkspaceOpacity, applyWorkspaceOpacityUI,
        DEFAULT_WORKSPACE_OPACITY, WORKSPACE_OPACITY_KEY, workspaceSurfaceColor, workspaceColorOn, familyBgOf, familyLineOf, familyBorderOf,
        tintOf, selectOf, activeBgOf,
        applyFollowColors,
        getWorkspaceOpacity: id => readWorkspaceOpacity(id),
        getWorkspaceOpacityMap: () => readWorkspaceOpacityMap(),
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
      getComputedStyle() { return { backgroundColor: 'rgba(0, 0, 0, 0)' } },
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

/* ------------------------------------------------ logical sub-workspaces: drag & order */

const ORDER_KEY = 'dsh-workspace-decor.relation-order.v1'

function forestIds(api, items, parents, orders) {
  return ids(api.relationForestOf(items, parents, false, orders).order)
}

test('dropping onto a workspace makes it a child and appends it after existing children', () => {
  const { api } = load()
  const items = flatFixture()
  const snapshot = JSON.stringify(items)
  const plan = api.relationDragPlan(items, {}, {}, 'elsewhere', 'src', 'into')
  assert.equal(plan.ok, true)
  assert.equal(plan.parentId, 'src')
  assert.deepEqual(plan.parents, { elsewhere: 'src' })
  assert.deepEqual(plan.orders, { src: ['child', 'elsewhere'] })
  assert.equal(JSON.stringify(items), snapshot, 'drag plans never mutate workspace records')
  // the moved workspace brings its descendants with it
  const next = api.relationForestOf(items, plan.parents, false, plan.orders)
  assert.deepEqual(next.map.get('src').children.map(node => node.id), ['child', 'elsewhere'])
  assert.equal(next.map.get('child').parent, 'src')
})

test('dropping below a target puts the source after it under the same logical parent', () => {
  const { api } = load()
  const items = flatFixture()
  const native = api.relationForestOf(items, {}, false)
  // "deep" is a native child of "sibling", which is itself under "work".
  assert.equal(native.map.get('deep').parent, 'sibling')
  const plan = api.relationDragPlan(items, {}, {}, 'elsewhere', 'deep', 'after')
  assert.equal(plan.ok, true)
  assert.equal(plan.parentId, 'sibling')
  assert.deepEqual(plan.parents, { elsewhere: 'sibling' })
  assert.deepEqual(plan.orders, { sibling: ['deep', 'elsewhere'] })
  assert.deepEqual(api.relationForestOf(items, plan.parents, false, plan.orders).map.get('sibling').children.map(n => n.id), ['deep', 'elsewhere'])
})

test('dropping above or below a root-level workspace keeps both at the root in the requested order', () => {
  const { api } = load()
  const items = flatFixture()
  const above = api.relationDragPlan(items, {}, {}, 'elsewhere', 'work', 'before')
  assert.equal(above.ok, true)
  assert.equal(above.parentId, null)
  assert.deepEqual(above.parents, {})
  assert.deepEqual(above.orders, { '': ['elsewhere', 'work'] })
  assert.deepEqual(forestIds(api, items, above.parents, above.orders), ['elsewhere', 'work', 'src', 'child', 'grand', 'sibling', 'deep'])
  const below = api.relationDragPlan(items, {}, {}, 'elsewhere', 'work', 'after')
  assert.equal(below.ok, true)
  assert.deepEqual(below.orders, { '': ['work', 'elsewhere'] })
  assert.deepEqual(forestIds(api, items, below.parents, below.orders), ['work', 'src', 'child', 'grand', 'sibling', 'deep', 'elsewhere'])
})

test('a natively nested workspace dropped at root level gets an explicit root override', () => {
  const { api } = load()
  const items = flatFixture()
  const plan = api.relationDragPlan(items, {}, {}, 'deep', 'elsewhere', 'before')
  assert.equal(plan.ok, true)
  assert.deepEqual(plan.parents, { deep: null })
  assert.deepEqual(plan.orders, { '': ['work', 'deep', 'elsewhere'] })
  const next = api.relationForestOf(items, plan.parents, false, plan.orders)
  assert.equal(next.map.get('deep').parent, null)
  assert.deepEqual(next.roots.map(node => node.id), ['work', 'deep', 'elsewhere'])
})

test('dragging into itself, a descendant, or a self-descendant sibling is rejected', () => {
  const { api } = load()
  const items = flatFixture()
  assert.equal(api.relationDragPlan(items, {}, {}, 'src', 'src', 'into').code, 'E_SELF')
  assert.equal(api.relationDragPlan(items, {}, {}, 'src', 'child', 'into').code, 'E_DESCENDANT')
  assert.equal(api.relationDragPlan(items, {}, {}, 'src', 'grand', 'after').code, 'E_DESCENDANT')
  // "deep" sits under "sibling" under "work": dropping "work" below "deep"
  // would make work a child of its own descendant.
  assert.equal(api.relationDragPlan(items, {}, {}, 'work', 'deep', 'after').code, 'E_DESCENDANT')
  assert.equal(api.relationDragPlan(items, {}, {}, 'src', 'grand', 'below').code, 'E_ZONE')
  assert.equal(api.relationDragPlan(items, {}, {}, 'missing', 'src', 'into').code, 'E_SOURCE_MISSING')
})

test('consecutive drags keep exactly one position per workspace and preserve unrelated order lists', () => {
  const { api } = load()
  const items = flatFixture()
  const first = api.relationDragPlan(items, {}, {}, 'elsewhere', 'src', 'into')
  const second = api.relationDragPlan(items, first.parents, first.orders, 'elsewhere', 'child', 'after')
  assert.equal(second.ok, true)
  assert.equal(second.parentId, 'src')
  assert.deepEqual(second.orders, { src: ['child', 'elsewhere'] })
  assert.deepEqual(second.parents, { elsewhere: 'src' })
  // Dropping a root workspace after "work" must leave the stored "src" list alone.
  const third = api.relationDragPlan(items, first.parents, first.orders, 'sibling', 'work', 'after')
  assert.equal(third.ok, true)
  assert.equal(third.parentId, null)
  assert.deepEqual(third.parents, { elsewhere: 'src', sibling: null })
  assert.deepEqual(third.orders, { '': ['work', 'sibling'], src: ['child', 'elsewhere'] })
})

test('sibling order is stored separately from the parent table and survives a reload', () => {
  const items = flatFixture()
  const { api, storage } = load()
  const plan = api.relationDragPlan(items, { src: 'sibling' }, {}, 'elsewhere', 'deep', 'after')
  const parentSnapshot = storage.getItem(REL)
  assert.deepEqual(plan.orders, { sibling: ['src', 'deep', 'elsewhere'] })
  api.persistRelationDrag(plan.parents, plan.orders)
  assert.deepEqual(api.getRelationParents(), { src: 'sibling', elsewhere: 'sibling' })
  assert.deepEqual(JSON.parse(storage.getItem(REL)).parents, { src: 'sibling', elsewhere: 'sibling' })
  assert.notEqual(storage.getItem(REL), parentSnapshot)
  assert.deepEqual(JSON.parse(storage.getItem(ORDER_KEY)), { version: 1, orders: plan.orders })
  assert.deepEqual(api.getRelationOrders(), plan.orders)
  api.setTestRuntime({ ctx: { get(name) { return name === 'workspaces' ? { list: { getSnapshot: () => ({ items }) } } : undefined } } })
  assert.equal(api.parentWorkspaceIdOf('elsewhere'), 'sibling')
  const expectedOrder = ['work', 'sibling', 'src', 'child', 'grand', 'deep', 'elsewhere']
  assert.deepEqual(forestIds(api, items, api.getRelationParents(), api.getRelationOrders()), expectedOrder)
  const reloaded = load(storage)
  assert.deepEqual(reloaded.api.getRelationOrders(), plan.orders)
  assert.deepEqual(reloaded.api.getRelationParents(), plan.parents)
  assert.deepEqual(forestIds(reloaded.api, items, reloaded.api.getRelationParents(), reloaded.api.getRelationOrders()), expectedOrder)
})

test('the dialog flow still writes only the parent table; drag orders are left for drag actions', () => {
  const items = flatFixture()
  const { api, storage } = load()
  api.setTestRuntime({ ctx: { get(name) { return name === 'workspaces' ? { list: { getSnapshot: () => ({ items }) } } : undefined } } })
  api.moveWorkspaceRelation('elsewhere', 'work', false)
  assert.equal(storage.getItem(ORDER_KEY), null)
  assert.deepEqual(JSON.parse(storage.getItem(REL)), { version: 1, parents: { elsewhere: 'work' } })
})

test('relation order storage reads defensively and ignores malformed entries', () => {
  const { api } = load(new MemoryStorage({
    [ORDER_KEY]: JSON.stringify({ version: 1, orders: { '': ['a', 'a', 7, ''], work: 'bad', src: ['b'] } }),
  }))
  assert.deepEqual(api.getRelationOrders(), { '': ['a'], src: ['b'] })
  const broken = load(new MemoryStorage({ [ORDER_KEY]: '{not json' }))
  assert.deepEqual(broken.api.getRelationOrders(), {})
  const wrongShape = load(new MemoryStorage({ [ORDER_KEY]: JSON.stringify({ version: 1, orders: [] }) }))
  assert.deepEqual(wrongShape.api.getRelationOrders(), {})
})

test('a failed storage write during drag reports E_STORAGE and leaves memory unchanged', () => {
  const items = flatFixture()
  const { api, storage } = load()
  const plan = api.relationDragPlan(items, {}, {}, 'elsewhere', 'src', 'into')
  storage.failWrites = true
  assert.throws(() => api.persistRelationDrag(plan.parents, plan.orders), error => error.code === 'E_STORAGE' && error.cause instanceof Error)
  assert.deepEqual(api.getRelationParents(), {})
  assert.deepEqual(api.getRelationOrders(), {})
  storage.failWrites = false
  api.persistRelationDrag(plan.parents, plan.orders)
  assert.deepEqual(api.getRelationParents(), { elsewhere: 'src' })
  assert.deepEqual(api.getRelationOrders(), { src: ['child', 'elsewhere'] })
})

test('forest traversal follows stored sibling order before native DOM order', () => {
  const { api } = load()
  const items = flatFixture()
  const ordered = api.relationForestOf(items, {}, false, { '': ['elsewhere', 'work'], work: ['sibling', 'src'], sibling: ['deep'] })
  assert.deepEqual(ids(ordered.order), ['elsewhere', 'work', 'sibling', 'deep', 'src', 'child', 'grand'])
  assert.deepEqual(ordered.roots.map(node => node.id), ['elsewhere', 'work'])
  // Items absent from an order list keep their original order after listed ones.
  const partial = api.relationForestOf(items, {}, false, { work: ['sibling'] })
  assert.deepEqual(partial.map.get('work').children.map(node => node.id), ['sibling', 'src'])
  // Title sorting ignores stored order.
  const titled = api.relationForestOf([item('z', 'Zeta', 'C:\\z'), item('a', 'Alpha', 'C:\\a')], {}, true, { '': ['z', 'a'] })
  assert.deepEqual(ids(titled.order), ['a', 'z'])
})

/* ------------------------------------------------ layout projection: collapse + family region */

class FakeStyle {
  constructor() { this.map = new Map(); this.order = '' }
  setProperty(name, value) { this.map.set(name, String(value)) }
  getPropertyValue(name) { return this.map.get(name) ?? '' }
  removeProperty(name) { this.map.delete(name) }
}
class FakeNode {
  constructor(className = '', tag = 'div') {
    this.className = className
    this.tag = tag
    this.attrs = new Map()
    this.style = new FakeStyle()
    this.children = []
    this.parentElement = null
    this.kids = new Set()
    this.textContent = ''
  }
  getAttribute(name) { return this.attrs.has(name) ? this.attrs.get(name) : null }
  setAttribute(name, value) { this.attrs.set(name, String(value)) }
  hasAttribute(name) { return this.attrs.has(name) }
  removeAttribute(name) { this.attrs.delete(name) }
  matches(selector) {
    if (selector === '[data-row-key]') return this.attrs.has('data-row-key')
    const tag = /^([a-z]+)$/.exec(selector)
    if (tag !== null) return this.tag === tag[1]
    const match = /^([a-z]+)?\[class\*="([^"]+)"\]$/.exec(selector)
    if (match !== null) return (match[1] === undefined || match[1] === this.tag) && this.className.includes(match[2])
    const attr = /^\[([a-zA-Z0-9-]+)\]$/.exec(selector)
    if (attr !== null) return this.attrs.has(attr[1])
    return false
  }
  querySelector(selector) {
    if (this.matches(selector)) return this
    for (const kid of this.children) {
      const found = kid.querySelector(selector)
      if (found !== null && found !== undefined) return found
    }
    return null
  }
  contains(node) { return node === this || this.kids.has(node) }
  appendChild(child) { child.parentElement = this; this.children.push(child); this.kids.add(child); return child }
  querySelectorAll(selector) {
    const found = []
    const walk = node => {
      for (const kid of node.children) {
        if (kid.matches(selector)) found.push(kid)
        walk(kid)
      }
    }
    walk(this)
    return found
  }
  remove() {
    if (this.parentElement === null) return
    this.parentElement.children = this.parentElement.children.filter(kid => kid !== this)
    this.parentElement.kids.delete(this)
    this.parentElement = null
  }
}

function uuid(n) {
  const tail = ('000000000000' + n.toString(16)).slice(-12)
  return '10000000-0000-4000-8000-' + tail
}

function makeLayout() {
  const document = {
    body: new FakeNode('body'),
    documentElement: new FakeNode('html'),
    querySelectorAll(selector) { return this.body.querySelectorAll(selector) },
    createElement() { return new FakeNode('') },
  }
  const wrapper = new FakeNode('listWrapper')
  document.body.appendChild(wrapper)
  const idsByKey = { A: uuid(1), B: uuid(2), C: uuid(3), D: uuid(4), E: uuid(5), F: uuid(6), G: uuid(7), H: uuid(8) }
  const rows = new Map()
  const sections = new Map()
  const setExpanded = (key, value) => { rows.get(key).setAttribute('aria-expanded', value ? 'true' : 'false') }
  const add = (key, expanded = true) => {
    const section = new FakeNode('groupSection_abc')
    const row = new FakeNode('row_abc')
    row.setAttribute('data-row-key', 'workspace:' + idsByKey[key])
    row.setAttribute('aria-expanded', expanded ? 'true' : 'false')
    row.setAttribute('data-row-key', 'workspace:' + idsByKey[key])
    const folder = new FakeNode('folder_abc_folder', 'span')
    row.appendChild(folder)
    section.appendChild(row)
    wrapper.appendChild(section)
    rows.set(key, row)
    sections.set(key, section)
    return section
  }
  return { document, wrapper, idsByKey, rows, sections, setExpanded, add }
}

test('a collapsed main workspace hides its logical sub-workspaces and restores them when expanded', () => {
  const layout = makeLayout()
  globalThis.document = layout.document
  try {
    const { api } = load()
    const items = [
      item(layout.idsByKey.A, 'Main', 'C:\\main'),
      item(layout.idsByKey.D, 'Other main', 'D:\\other'),
      item(layout.idsByKey.E, 'Other child', 'D:\\other\\child'),
      item(layout.idsByKey.B, 'Sub', 'C:\\main\\sub'),
      item(layout.idsByKey.C, 'Sub sub', 'C:\\main\\sub\\deep'),
    ]
    api.setTestRuntime({ ctx: { get(name) { return name === 'workspaces' ? { list: { getSnapshot: () => ({ items }) } } : undefined } } })
    // Logical drag: Sub (and its native child Sub sub) moves under Other main, after Other child.
    const parents = { [layout.idsByKey.B]: layout.idsByKey.D }
    const orders = { [layout.idsByKey.D]: [layout.idsByKey.E, layout.idsByKey.B, layout.idsByKey.C] }
    api.persistRelationDrag(parents, orders)
    for (const key of ['A', 'B', 'C', 'D', 'E']) layout.add(key)
    const list = ['A', 'B', 'C', 'D', 'E'].map(key => layout.sections.get(key))
    const attr = (key, name) => layout.sections.get(key).getAttribute(name)

    api.syncRelationLayout(list)
    assert.equal(layout.wrapper.getAttribute('data-dws-rel-list'), '1')
    assert.equal(attr('A', 'data-dws-rel-family'), null, 'a lone main workspace stays plain')
    assert.equal(attr('A', 'data-dws-relation-depth'), '0')
    for (const key of ['D', 'E', 'B', 'C']) assert.equal(attr(key, 'data-dws-rel-family'), '1', key + ' belongs to the family region')
    assert.equal(attr('D', 'data-dws-rel-family-start'), '1')
    assert.equal(attr('C', 'data-dws-rel-family-end'), '1')
    assert.equal(attr('E', 'data-dws-rel-family-continued'), '1')
    assert.equal(attr('B', 'data-dws-rel-family-continued'), '1')
    assert.equal(attr('C', 'data-dws-rel-family-continued'), '1')
    assert.notEqual(layout.sections.get('D').style.getPropertyValue('--dws-family-bg'), '')
    assert.notEqual(layout.sections.get('D').style.getPropertyValue('--dws-family-line'), '')
    // Depth follows the logical tree even though the DOM order is native.
    assert.equal(attr('C', 'data-dws-relation-child'), '1')
    assert.equal(attr('C', 'data-dws-relation-parent'), layout.idsByKey.B)
    assert.equal(attr('B', 'data-dws-relation-parent'), layout.idsByKey.D)

    layout.setExpanded('D', false)
    api.syncRelationLayout(list)
    for (const key of ['E', 'B', 'C']) assert.equal(attr(key, 'data-dws-relation-hidden'), '1', key + ' is hidden under collapsed parent')
    assert.equal(attr('D', 'data-dws-relation-hidden'), null)
    assert.equal(attr('D', 'data-dws-rel-family'), '1', 'the parent keeps its own card after its children collapse')
    assert.equal(attr('D', 'data-dws-rel-family-start'), '1')
    assert.equal(attr('D', 'data-dws-rel-family-root'), '1')
    assert.equal(attr('D', 'data-dws-rel-family-end'), '1')
    assert.notEqual(layout.sections.get('D').style.getPropertyValue('--dws-family-bg'), '')
    assert.notEqual(layout.sections.get('D').style.getPropertyValue('--dws-family-border'), '')
    for (const key of ['E', 'B', 'C']) assert.equal(attr(key, 'data-dws-rel-family'), null, key + ' leaves the visible card')
    assert.equal(attr('A', 'data-dws-relation-hidden'), null)

    layout.setExpanded('D', true)
    api.syncRelationLayout(list)
    for (const key of ['E', 'B', 'C']) assert.equal(attr(key, 'data-dws-relation-hidden'), null)
    assert.equal(attr('D', 'data-dws-rel-family'), '1')

    layout.setExpanded('B', false)
    api.syncRelationLayout(list)
    assert.equal(attr('C', 'data-dws-relation-hidden'), '1', 'nested collapse hides its own descendants too')
    assert.equal(attr('B', 'data-dws-relation-hidden'), null)
    assert.equal(attr('E', 'data-dws-relation-hidden'), null)
  } finally {
    delete globalThis.document
  }
})

test('a leaf workspace with logical children gets an explicit caret and remembers collapsed state', () => {
  const layout = makeLayout()
  globalThis.document = layout.document
  try {
    const { api, storage } = load()
    api.setTestTranslator(key => api.zh[key] ?? api.en[key] ?? key)
    const items = [
      item(layout.idsByKey.F, 'Leaf main', 'C:\\\\leafmain'),
      item(layout.idsByKey.G, 'Leaf sub', 'C:\\\\leafsub'),
    ]
    api.setTestRuntime({ ctx: { get(name) { return name === 'workspaces' ? { list: { getSnapshot: () => ({ items }) } } : undefined } } })
    // Leaf main has no native sub-workspace; only a logical child.
    api.persistRelationDrag({ [layout.idsByKey.G]: layout.idsByKey.F }, { [layout.idsByKey.F]: [layout.idsByKey.G] })
    for (const key of ['F', 'G']) layout.add(key, false)
    const list = ['F', 'G'].map(key => layout.sections.get(key))
    const attr = (key, name) => layout.sections.get(key).getAttribute(name)

    api.syncRelationLayout(list)
    assert.equal(layout.rows.get('F').getAttribute('aria-expanded'), 'false', 'the host leaf folder icon stays as DSH paints it')
    assert.equal(attr('G', 'data-dws-relation-hidden'), null, 'logical child stays visible under its leaf parent')
    assert.equal(attr('F', 'data-dws-rel-family'), '1', 'leaf main and its sub-workspace still share one region')
    assert.equal(attr('G', 'data-dws-rel-family'), '1')
    const toggleF = layout.rows.get('F').querySelector('[data-dws-ws-toggle]')
    assert.ok(toggleF !== null, 'the leaf parent avatar gets the caret')
    assert.equal(layout.rows.get('F').children.length, 1, 'no separate caret button is appended to the row')
    const badgeF = toggleF.querySelector('[data-dws-ws-count]')
    assert.ok(badgeF !== null, 'the hover count badge is attached inside the avatar')
    assert.equal(badgeF.textContent, '1')
    assert.equal(badgeF.getAttribute('aria-hidden'), 'true')
    assert.equal(toggleF.children.length, 1)
    assert.equal(toggleF.getAttribute('data-dws-toggle-count'), '1')
    const countBg = toggleF.style.getPropertyValue('--dws-count-bg')
    assert.match(countBg, /^#[0-9a-fA-F]{6}$/, 'the number background is a solid opaque accent colour')
    const rgb = [1, 3, 5].map(start => parseInt(countBg.slice(start, start + 2), 16))
    const lum = (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255
    assert.equal(toggleF.style.getPropertyValue('--dws-count-fg'), lum > 0.55 ? '#101418' : '#ffffff', 'the number gets a readable solid foreground')
    assert.ok(source.includes("background:var(--dws-count-bg,#4C8DFF);color:var(--dws-count-fg,#fff);"), 'the count badge paints a solid background, not a translucent wash')
    assert.ok(source.includes('[data-dws-ws-toggle]:hover::before,[data-dws-ws-toggle]:focus-visible::before{opacity:0!important;}'), 'the original logo is hidden while the number is shown')
    assert.ok(source.includes('[data-dws-ws-toggle]:hover::after,[data-dws-ws-toggle]:focus-visible::after{opacity:0;transform:none;}'), 'the corner caret yields to the clean number on hover')
    assert.equal(layout.rows.get('F').querySelector('span').getAttribute('data-dws-ws-toggle'), layout.idsByKey.F)
    assert.equal(toggleF.getAttribute('data-dws-toggle-expanded'), 'true')
    assert.equal(toggleF.getAttribute('data-dws-toggle-glyph'), '▾')
    assert.equal(toggleF.getAttribute('aria-label'), '收起子工作区')
    assert.equal(toggleF.getAttribute('title'), '收起子工作区')
    assert.equal(layout.rows.get('G').querySelector('[data-dws-ws-toggle]'), null, 'a workspace without children has no caret')

    api.toggleRelationCollapsed(layout.idsByKey.F)
    api.syncRelationLayout(list)
    assert.equal(attr('G', 'data-dws-relation-hidden'), '1', 'collapsing the leaf parent hides its logical child')
    assert.equal(attr('F', 'data-dws-relation-hidden'), null)
    assert.equal(attr('F', 'data-dws-rel-family'), '1', 'the collapsed parent still shows its own card')
    assert.equal(attr('F', 'data-dws-rel-family-root'), '1')
    assert.notEqual(layout.sections.get('F').style.getPropertyValue('--dws-family-bg'), '')
    assert.equal(attr('G', 'data-dws-rel-family'), null)
    assert.equal(toggleF.getAttribute('data-dws-toggle-expanded'), 'false')
    assert.equal(toggleF.getAttribute('data-dws-toggle-glyph'), '▸')
    assert.equal(toggleF.getAttribute('aria-label'), '展开子工作区')
    assert.deepEqual(JSON.parse(storage.getItem('dsh-workspace-decor.relation-collapsed.v1')), { version: 1, collapsed: [layout.idsByKey.F] })

    // A fresh plugin instance on the same browser storage restores the collapsed caret state.
    const reloaded = load(storage)
    reloaded.api.setTestTranslator(key => reloaded.api.zh[key] ?? reloaded.api.en[key] ?? key)
    reloaded.api.setTestRuntime({ ctx: { get(name) { return name === 'workspaces' ? { list: { getSnapshot: () => ({ items }) } } : undefined } } })
    reloaded.api.syncRelationLayout(list)
    assert.equal(reloaded.api.getRelationCollapsed().has(layout.idsByKey.F), true)
    assert.equal(attr('G', 'data-dws-relation-hidden'), '1')
    assert.equal(attr('F', 'data-dws-rel-family'), '1')
    assert.equal(toggleF.getAttribute('data-dws-toggle-expanded'), 'false')

    reloaded.api.toggleRelationCollapsed(layout.idsByKey.F)
    reloaded.api.syncRelationLayout(list)
    assert.equal(attr('G', 'data-dws-relation-hidden'), null)
    assert.equal(attr('F', 'data-dws-rel-family'), '1')
    assert.equal(attr('G', 'data-dws-rel-family'), '1')
    assert.equal(toggleF.getAttribute('data-dws-toggle-expanded'), 'true')
    assert.equal(toggleF.getAttribute('data-dws-toggle-glyph'), '▾')
    assert.equal(toggleF.getAttribute('aria-label'), '收起子工作区')
    assert.deepEqual(JSON.parse(storage.getItem('dsh-workspace-decor.relation-collapsed.v1')), { version: 1, collapsed: [] })

    // The host leaf folder icon still does not control the plugin's logical children.
    layout.setExpanded('F', true)
    reloaded.api.syncRelationLayout(list)
    assert.equal(attr('G', 'data-dws-relation-hidden'), null)
    layout.setExpanded('F', false)
    reloaded.api.syncRelationLayout(list)
    assert.equal(attr('G', 'data-dws-relation-hidden'), null)
  } finally {
    delete globalThis.document
  }
})

test('nested leaf carets collapse only their own branch', () => {
  const layout = makeLayout()
  globalThis.document = layout.document
  try {
    const { api } = load()
    const items = [
      item(layout.idsByKey.F, 'Leaf root', 'C:\\\\leafroot'),
      item(layout.idsByKey.G, 'Leaf middle', 'C:\\\\leafmiddle'),
      item(layout.idsByKey.H, 'Leaf bottom', 'C:\\\\leafbottom'),
    ]
    api.setTestRuntime({ ctx: { get(name) { return name === 'workspaces' ? { list: { getSnapshot: () => ({ items }) } } : undefined } } })
    api.persistRelationDrag(
      { [layout.idsByKey.G]: layout.idsByKey.F, [layout.idsByKey.H]: layout.idsByKey.G },
      { [layout.idsByKey.F]: [layout.idsByKey.G], [layout.idsByKey.G]: [layout.idsByKey.H] },
    )
    for (const key of ['F', 'G', 'H']) layout.add(key, false)
    const list = ['F', 'G', 'H'].map(key => layout.sections.get(key))
    const attr = (key, name) => layout.sections.get(key).getAttribute(name)

    api.syncRelationLayout(list)
    for (const key of ['F', 'G']) assert.ok(layout.rows.get(key).querySelector('[data-dws-ws-toggle]') !== null)
    assert.equal(layout.rows.get('H').querySelector('[data-dws-ws-toggle]'), null)
    const toggleF = layout.rows.get('F').querySelector('[data-dws-ws-toggle]')
    const toggleG = layout.rows.get('G').querySelector('[data-dws-ws-toggle]')
    assert.equal(toggleF.getAttribute('data-dws-toggle-count'), '2', 'hover count includes the whole visible subtree')
    assert.equal(toggleF.querySelector('[data-dws-ws-count]').textContent, '2')
    assert.equal(toggleG.getAttribute('data-dws-toggle-count'), '1', 'nested parent counts its own descendants')
    assert.equal(toggleG.querySelector('[data-dws-ws-count]').textContent, '1')

    api.toggleRelationCollapsed(layout.idsByKey.G)
    api.syncRelationLayout(list)
    assert.equal(attr('G', 'data-dws-relation-hidden'), null)
    assert.equal(attr('H', 'data-dws-relation-hidden'), '1')
    assert.equal(attr('F', 'data-dws-relation-hidden'), null)
    assert.equal(attr('F', 'data-dws-rel-family-continued'), null)
    assert.equal(attr('F', 'data-dws-rel-family-root'), '1')
    assert.equal(attr('G', 'data-dws-rel-family-end'), '1')

    api.toggleRelationCollapsed(layout.idsByKey.F)
    api.syncRelationLayout(list)
    assert.equal(attr('G', 'data-dws-relation-hidden'), '1')
    assert.equal(attr('H', 'data-dws-relation-hidden'), '1')
    assert.equal(attr('F', 'data-dws-relation-hidden'), null)
    assert.equal(attr('F', 'data-dws-rel-family'), '1')
    assert.equal(attr('F', 'data-dws-rel-family-end'), '1')
  } finally {
    delete globalThis.document
  }
})

test('collapsing and expanding a branch runs a height transition when animations are available', () => {
  const layout = makeLayout()
  globalThis.document = layout.document
  try {
    const { api } = load()
    const items = [
      item(layout.idsByKey.F, 'Leaf main', 'C:\\\\leafmain'),
      item(layout.idsByKey.G, 'Leaf sub', 'C:\\\\leafsub'),
    ]
    api.setTestRuntime({ ctx: { get(name) { return name === 'workspaces' ? { list: { getSnapshot: () => ({ items }) } } : undefined } } })
    api.persistRelationDrag({ [layout.idsByKey.G]: layout.idsByKey.F }, { [layout.idsByKey.F]: [layout.idsByKey.G] })
    for (const key of ['F', 'G']) layout.add(key, false)
    const list = ['F', 'G'].map(key => layout.sections.get(key))
    api.syncRelationLayout(list)
    const target = layout.sections.get('G')
    const calls = []
    target.getBoundingClientRect = () => ({ height: 44 })
    target.animate = (keyframes, options) => {
      const record = { keyframes, options, cancelled: false, listener: null }
      record.animation = {
        cancel() { record.cancelled = true },
        addEventListener(name, callback) { if (name === 'finish') record.listener = callback },
      }
      calls.push(record)
      return record.animation
    }

    api.toggleRelationCollapsed(layout.idsByKey.F)
    api.syncRelationLayout(list)
    assert.equal(calls.length, 1)
    assert.equal(target.getAttribute('data-dws-relation-hidden'), '1', 'hidden flag is set immediately while the close animation runs')
    assert.equal(target.getAttribute('data-dws-relation-anim'), 'closing')
    assert.equal(calls[0].keyframes[0].height, '44px')
    assert.equal(calls[0].keyframes[1].height, '0px')
    assert.equal(calls[0].options.duration, 180)
    assert.equal(calls[0].options.easing, 'cubic-bezier(0.2, 0, 0, 1)')
    assert.equal(typeof calls[0].listener, 'function')
    calls[0].listener()
    assert.equal(target.getAttribute('data-dws-relation-anim'), null)
    assert.equal(target.getAttribute('data-dws-relation-hidden'), '1')
    assert.equal(calls[0].cancelled, true)

    api.toggleRelationCollapsed(layout.idsByKey.F)
    api.syncRelationLayout(list)
    assert.equal(calls.length, 2)
    assert.equal(target.getAttribute('data-dws-relation-hidden'), null, 'the hidden flag is cleared immediately while opening')
    assert.equal(target.getAttribute('data-dws-relation-anim'), 'opening')
    assert.equal(calls[1].keyframes[0].height, '0px')
    assert.equal(calls[1].keyframes[1].height, '44px')
    calls[1].listener()
    assert.equal(target.getAttribute('data-dws-relation-anim'), null)
    assert.equal(target.getAttribute('data-dws-relation-hidden'), null)
  } finally {
    delete globalThis.document
  }
})

test('workspace surfaces are opaque by default and the opacity control blends them on demand', () => {
  const layout = makeLayout()
  layout.document.body.setAttribute('data-ds-dark-theme', '1')
  globalThis.document = layout.document
  try {
    const { api, storage } = load()
    assert.equal(api.WORKSPACE_OPACITY_KEY, 'dsh-workspace-decor.v1.workspace-opacity')
    assert.equal(api.DEFAULT_WORKSPACE_OPACITY, 100)
    assert.equal(api.normalizeWorkspaceOpacity(null), 100)
    assert.equal(api.normalizeWorkspaceOpacity('   '), 100)
    assert.equal(api.normalizeWorkspaceOpacity('abc'), 100)
    assert.equal(api.normalizeWorkspaceOpacity(-5), 0)
    assert.equal(api.normalizeWorkspaceOpacity(150), 100)
    assert.equal(api.normalizeWorkspaceOpacity('33'), 35)
    assert.equal(api.normalizeWorkspaceOpacity('38'), 40)
    assert.equal(api.readWorkspaceOpacity(), 100)
    const seeded = load(storageWithOpacity32())
    assert.equal(seeded.api.readWorkspaceOpacity(), 30, 'a stored 32 rounds to the nearest 5 step')
    assert.equal(seeded.api.getWorkspaceOpacity(), 30, 'legacy shared opacity stays readable')
    assert.equal(seeded.api.getWorkspaceOpacity('any-workspace'), 30)

    const items = [
      item(layout.idsByKey.F, 'Leaf main', 'C:\\\\leafmain'),
      item(layout.idsByKey.G, 'Leaf sub', 'C:\\\\leafsub'),
    ]
    api.setTestRuntime({ ctx: { get(name) { return name === 'workspaces' ? { list: { getSnapshot: () => ({ items }) } } : undefined } } })
    api.persistRelationDrag({ [layout.idsByKey.G]: layout.idsByKey.F }, { [layout.idsByKey.F]: [layout.idsByKey.G] })
    for (const key of ['F', 'G']) layout.add(key, false)
    const list = ['F', 'G'].map(key => layout.sections.get(key))
    const familyBg = () => layout.sections.get('F').style.getPropertyValue('--dws-family-bg')
    const familyBorder = () => layout.sections.get('F').style.getPropertyValue('--dws-family-border')
    const childBg = () => layout.sections.get('G').style.getPropertyValue('--dws-family-bg')
    const color = api.effectiveEntry(layout.idsByKey.F).color

    api.syncRelationLayout(list)
    assert.equal(api.workspaceSurfaceColor(), 'rgb(28, 30, 35)')
    const solidBg = api.familyBgOf(color, 'rgb(28, 30, 35)', 100)
    assert.equal(familyBg(), solidBg)
    assert.equal(familyBg().includes('transparent'), false, 'default card cards are fully opaque')
    assert.equal(familyBorder().includes('transparent'), false)
    assert.equal(familyBg().startsWith('color-mix(in srgb, ' + color + ' 44%, rgb(28, 30, 35))'), true, 'the solid end carries a richer colour share so 100% reads as opaque')

    // Changing one workspace's opacity never changes its logical child or sibling.
    api.setWorkspaceOpacity(layout.idsByKey.F, 45)
    assert.deepEqual(JSON.parse(storage.getItem(api.WORKSPACE_OPACITY_KEY)), { version: 1, values: { [layout.idsByKey.F]: 45 } })
    assert.equal(api.readWorkspaceOpacity(layout.idsByKey.G), 100)
    api.syncRelationLayout(list)
    assert.equal(familyBg(), api.familyBgOf(color, 'rgb(28, 30, 35)', 45))
    assert.equal(familyBg().endsWith('45%, transparent)'), true)
    assert.equal(familyBorder().includes('transparent'), true)
    assert.equal(childBg(), api.familyBgOf(color, 'rgb(28, 30, 35)', 100), 'the child card keeps its own opacity')
    assert.equal(api.familyBgOf(color, 'rgb(28, 30, 35)', 100), 'color-mix(in srgb, ' + color + ' 44%, rgb(28, 30, 35))')
    assert.equal(api.workspaceColorOn(color, 30, 'rgb(28, 30, 35)', 45).endsWith('45%, transparent)'), true)
    assert.equal(api.workspaceColorOn(color, 30, 'rgb(28, 30, 35)', 0), 'transparent')

    // Legacy value migrates to each workspace before that workspace is edited.
    const legacy = load(storageWithOpacity32())
    legacy.api.setTestRuntime({ ctx: { get(name) { return name === 'workspaces' ? { list: { getSnapshot: () => ({ items }) } } : undefined } } })
    legacy.api.setWorkspaceOpacity(layout.idsByKey.G, 60)
    assert.deepEqual(JSON.parse(legacy.storage.getItem(api.WORKSPACE_OPACITY_KEY)), { version: 1, values: { [layout.idsByKey.F]: 30, [layout.idsByKey.G]: 60 } })

    api.setWorkspaceOpacity(layout.idsByKey.F, 0)
    api.syncRelationLayout(list)
    assert.equal(familyBg(), 'transparent')
    assert.equal(childBg(), solidBg)

    api.setWorkspaceOpacity(layout.idsByKey.F, 100)
    assert.equal(storage.getItem(api.WORKSPACE_OPACITY_KEY), null, 'reset deletes the stored override')
    api.syncRelationLayout(list)
    assert.equal(familyBg(), solidBg)
  } finally {
    delete globalThis.document
  }
})

test('the appearance opacity slider stays in sync with the stored value and reset button', () => {
  const { api } = load()
  const panel = new FakeNode('')
  const row = new FakeNode('')
  row.setAttribute('data-dws-opacity-row', '1')
  const input = new FakeNode('')
  input.setAttribute('data-dws-opacity-input', '1')
  const value = new FakeNode('')
  value.setAttribute('data-dws-opacity-value', '1')
  const reset = new FakeNode('')
  reset.setAttribute('data-dws-opacity-reset', '1')
  row.appendChild(input)
  row.appendChild(value)
  row.appendChild(reset)
  panel.appendChild(row)

  const target = '10000000-0000-4000-8000-000000000006'
  const other = '10000000-0000-4000-8000-000000000007'
  api.applyWorkspaceOpacityUI(panel, target)
  assert.equal(input.value, '100')
  assert.equal(value.textContent, '100%')
  assert.equal(reset.disabled, true)
  assert.equal(input.getAttribute('aria-valuetext'), '100%')

  api.setWorkspaceOpacity(target, 35)
  assert.equal(api.readWorkspaceOpacity(other), 100)
  api.applyWorkspaceOpacityUI(panel, target)
  assert.equal(input.value, '35')
  assert.equal(value.textContent, '35%')
  assert.equal(input.getAttribute('aria-valuetext'), '35%')
  assert.equal(input.style.getPropertyValue('--dws-opacity-fill'), '35%')
  assert.equal(reset.disabled, false)

  api.setWorkspaceOpacity(target, 100)
  api.applyWorkspaceOpacityUI(panel, target)
  assert.equal(reset.disabled, true)
  assert.equal(value.textContent, '100%')
})

test('new appearance strings exist in both Chinese and English catalogues', () => {
  const { api } = load()
  for (const key of [
    'appearance.title', 'opacity.label', 'opacity.hint', 'opacity.reset',
    'dialog.subtitle', 'dialog.close', 'icon.auto', 'tools.summary', 'tools.hint',
    'appearance.editIcon', 'appearance.editColor', 'appearance.editText',
    'sub.count', 'sub.removeFromParent', 'sub.detached', 'sub.back', 'sub.viewHint',
  ]) {
    assert.equal(typeof api.en[key], 'string', key + ' en')
    assert.equal(typeof api.zh[key], 'string', key + ' zh')
    assert.equal(typeof api.extraStrings[key], 'string', key + ' extra')
    assert.notEqual(api.zh[key], key)
  }
})

function storageWithOpacity32() {
  const storage = new MemoryStorage()
  storage.setItem('dsh-workspace-decor.v1.workspace-opacity', '32')
  return storage
}
