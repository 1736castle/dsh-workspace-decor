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
        getRelationOrders: () => relationOrders, RELATION_ORDER_KEY,
        getRelationParents: () => relationParents,
        setTestRuntime: value => { runtime = value },
        setTestTranslator: value => { translate = value },
        en, zh, extraStrings, RELATION_KEY, STORAGE_KEY,
      },
      inject: [`,
)
assert.notEqual(injected, source, 'test hooks must be inserted into the client factory return')

const REL = 'dsh-workspace-decor.relations.v1'
const COLORS = 'dsh-workspace-decor.v1'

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

const item = (id, title, path) => ({ workspaceId: id, workspaceTitle: title, title, path })
function fixture() {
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

function makeUi(storage = new MemoryStorage(), items = fixture()) {
  let definition = null
  const window = {
    __ModuleLoader__: { load(value) { definition = value } },
    localStorage: storage,
    requestAnimationFrame() { return 1 },
    cancelAnimationFrame() {},
  }
  new Function('window', injected)(window)
  assert.ok(definition !== null && definition.id === 'dsh-workspace-decor')

  // A minimal hook host: RelationCard's first render records the hook slots;
  // event handlers update those slots and the next render reads them back.
  let cursor = 0
  const hooks = []
  const react = {
    createElement(type, props, ...children) {
      const next = { ...(props || {}) }
      if (children.length === 1) next.children = children[0]
      else if (children.length > 1) next.children = children
      return { type, props: next }
    },
    useState(initial) {
      const index = cursor++
      if (!(index in hooks)) hooks[index] = typeof initial === 'function' ? initial() : initial
      return [hooks[index], value => { hooks[index] = typeof value === 'function' ? value(hooks[index]) : value }]
    },
    useEffect() {},
  }
  const plugin = definition.factory(name => {
    assert.equal(name, 'react')
    return react
  })
  const api = plugin.__test
  api.setTestTranslator(key => api.zh[key] ?? api.en[key] ?? key)
  api.setTestRuntime({
    ctx: {
      get(name) {
        return name === 'workspaces' ? { list: { getSnapshot: () => ({ items }) } } : undefined
      },
    },
  })
  return {
    api,
    storage,
    items,
    render(payload) {
      cursor = 0
      return api.RelationCard({ payload, workspaces: items })
    },
  }
}

function elements(node, predicate, out = []) {
  if (node === null || node === undefined || typeof node === 'boolean') return out
  if (Array.isArray(node)) {
    for (const child of node) elements(child, predicate, out)
    return out
  }
  if (typeof node !== 'object' || typeof node.type !== 'string') return out
  if (predicate(node)) out.push(node)
  elements(node.props.children, predicate, out)
  return out
}

function textOf(node) {
  if (node === null || node === undefined || typeof node === 'boolean') return ''
  if (Array.isArray(node)) return node.map(textOf).join('')
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (typeof node !== 'object' || typeof node.type !== 'string') return ''
  return textOf(node.props.children)
}

const byAttr = (root, name, value) => elements(root, node => node.props[name] === value)[0] ?? null
const buttonWithText = (root, label) => elements(root, node => node.type === 'button' && textOf(node).trim() === label)[0] ?? null
const click = node => {
  assert.ok(node !== null && typeof node.props.onClick === 'function', 'clickable element must exist')
  node.props.onClick({ stopPropagation() {}, preventDefault() {} })
}
const movePayload = (workspaceId = 'src', displayTitle = 'Project') => ({
  mode: 'relation', relationAction: 'move', workspaceId, displayTitle,
})
const detachPayload = (workspaceId = 'src', displayTitle = 'Project') => ({
  mode: 'relation', relationAction: 'detach', workspaceId, displayTitle,
})

test('choosing a parent only paints a preview; confirm is the first write and reports the new hierarchy', () => {
  const ui = makeUi()
  const beforeItems = JSON.stringify(ui.items)
  let tree = ui.render(movePayload())
  assert.equal(tree.props['data-dws-relation-dialog'], 'move')
  assert.equal(byAttr(tree, 'data-dws-relation-success', 'move'), null)
  assert.equal(textOf(byAttr(tree, 'data-dws-relation-new-trail', '1')), '', 'no new hierarchy is offered before a parent is chosen')
  const targets = elements(tree, node => node.props['data-dws-relation-target'] !== undefined)
  assert.deepEqual(targets.map(node => node.props['data-dws-relation-target']), ['deep', 'elsewhere', 'sibling'])
  const confirmBefore = byAttr(tree, 'data-dws-relation-confirm', 'move')
  assert.equal(confirmBefore.props.disabled, true, 'confirm is disabled until a parent is chosen')
  click(confirmBefore)
  assert.equal(ui.storage.getItem(REL), null)
  assert.deepEqual(ui.api.getRelationParents(), {})

  // Merely selecting the target updates the preview and nothing else.
  click(byAttr(tree, 'data-dws-relation-target', 'sibling'))
  tree = ui.render(movePayload())
  assert.equal(byAttr(tree, 'data-dws-relation-target', 'sibling').props['aria-checked'], 'true')
  assert.equal(textOf(byAttr(tree, 'data-dws-relation-new-trail', '1')), 'Work › Other › Project')
  assert.equal(ui.api.getRelationParents() && Object.keys(ui.api.getRelationParents()).length, 0)
  assert.equal(ui.storage.getItem(REL), null, 'selection alone must not persist a relation')
  assert.equal(JSON.stringify(ui.items), beforeItems)
  assert.equal(ui.storage.getItem(COLORS), null)

  click(byAttr(tree, 'data-dws-relation-confirm', 'move'))
  tree = ui.render(movePayload())
  const success = byAttr(tree, 'data-dws-relation-success', 'move')
  assert.ok(success !== null)
  assert.equal(textOf(byAttr(tree, 'data-dws-relation-result-trail', '1')), 'Work › Other › Project')
  assert.ok(textOf(success).includes(ui.api.zh['relation.success']))
  assert.match(textOf(success), /C:\/work\/proj/)
  assert.equal(byAttr(tree, 'data-dws-relation-target', 'sibling'), null, 'targets are replaced by the success state')
  assert.equal(byAttr(tree, 'data-dws-relation-confirm', 'move'), null)
  assert.ok(byAttr(tree, 'data-dws-relation-done', '1') !== null)
  assert.deepEqual(ui.api.getRelationParents(), { src: 'sibling' })
  assert.deepEqual(JSON.parse(ui.storage.getItem(REL)).parents, { src: 'sibling' })
  assert.equal(JSON.stringify(ui.items), beforeItems, 'moving only edits relation metadata, not DSH workspace records')
  assert.equal(ui.storage.getItem(COLORS), null, 'no colour entry is created or changed')
  assert.doesNotThrow(() => click(byAttr(tree, 'data-dws-relation-done', '1')))
})

test('cancel closes without persisting even after a target has been selected', () => {
  const ui = makeUi()
  let tree = ui.render(movePayload())
  click(byAttr(tree, 'data-dws-relation-target', 'sibling'))
  tree = ui.render(movePayload())
  assert.equal(textOf(byAttr(tree, 'data-dws-relation-new-trail', '1')), 'Work › Other › Project')
  const cancel = buttonWithText(tree, ui.api.zh['relation.cancel'])
  assert.ok(cancel !== null)
  click(cancel)
  assert.equal(ui.storage.getItem(REL), null)
  assert.deepEqual(ui.api.getRelationParents(), {})
  assert.equal(ui.storage.getItem(COLORS), null)
})

test('a rejected storage write keeps the old hierarchy, shows a localized error and clears it when retrying a choice', () => {
  const storage = new MemoryStorage({ [COLORS]: JSON.stringify({ src: { color: '#123456', textColor: '#ABCDEF' } }) })
  const ui = makeUi(storage)
  let tree = ui.render(movePayload())
  click(byAttr(tree, 'data-dws-relation-target', 'sibling'))
  tree = ui.render(movePayload())
  storage.failWrites = true
  const originalWarn = console.warn
  console.warn = () => {}
  try { click(byAttr(tree, 'data-dws-relation-confirm', 'move')) } finally { console.warn = originalWarn }

  tree = ui.render(movePayload())
  assert.equal(byAttr(tree, 'data-dws-relation-success', 'move'), null, 'failure must not show a success card')
  const message = byAttr(tree, 'data-dws-relation-message', 'error')
  assert.ok(message !== null)
  assert.equal(message.props.role, 'alert')
  assert.equal(textOf(message), ui.api.zh['relation.err.storage'])
  assert.deepEqual(ui.api.getRelationParents(), {})
  assert.equal(storage.getItem(REL), null)
  assert.equal(ui.api.effectiveEntry('src').color, '#123456')
  assert.equal(ui.api.effectiveEntry('src').textColor, '#ABCDEF')
  assert.ok(byAttr(tree, 'data-dws-relation-confirm', 'move') !== null)

  // Retrying a different target is allowed and clears the previous error message.
  storage.failWrites = false
  click(byAttr(tree, 'data-dws-relation-target', 'deep'))
  tree = ui.render(movePayload())
  assert.equal(byAttr(tree, 'data-dws-relation-message', 'error'), null)
  assert.equal(textOf(byAttr(tree, 'data-dws-relation-new-trail', '1')), 'Work › Other › Deep › Project')
  click(byAttr(tree, 'data-dws-relation-confirm', 'move'))
  tree = ui.render(movePayload())
  assert.ok(byAttr(tree, 'data-dws-relation-success', 'move') !== null)
  assert.deepEqual(ui.api.getRelationParents(), { src: 'deep' })
  assert.deepEqual(JSON.parse(storage.getItem(REL)).parents, { src: 'deep' })
  assert.equal(ui.api.effectiveEntry('src').color, '#123456', 'the original custom colour remains after a successful move')
})

test('detach previews lifting a native child to the top and keeps the explicit root after a simulated reload', () => {
  const storage = new MemoryStorage({ [REL]: JSON.stringify({ version: 1, parents: { src: 'sibling' } }) })
  const ui = makeUi(storage)
  let tree = ui.render(detachPayload())
  assert.equal(tree.props['data-dws-relation-dialog'], 'detach')
  assert.equal(elements(tree, node => node.props['data-dws-relation-target'] !== undefined).length, 0)
  assert.equal(textOf(byAttr(tree, 'data-dws-relation-new-trail', '1')), 'Project')
  let preview = byAttr(tree, 'data-dws-relation-preview', 'detach')
  assert.ok(textOf(preview).includes('Work › Other › Project'))
  const confirm = byAttr(tree, 'data-dws-relation-confirm', 'detach')
  assert.equal(confirm.props.disabled, false, 'detach is immediately available when a parent exists')

  click(confirm)
  tree = ui.render(detachPayload())
  const success = byAttr(tree, 'data-dws-relation-success', 'detach')
  assert.ok(success !== null)
  assert.equal(textOf(byAttr(tree, 'data-dws-relation-result-trail', '1')), 'Project')
  assert.deepEqual(ui.api.getRelationParents(), { src: null })
  assert.deepEqual(JSON.parse(storage.getItem(REL)).parents, { src: null })
  assert.equal(ui.api.relationForestOf(ui.items, ui.api.getRelationParents(), false).map.get('src').parent, null)

  const reloaded = makeUi(storage)
  assert.deepEqual(reloaded.api.getRelationParents(), { src: null })
  // After reload src is explicitly top-level, so the native path alone must not resurrect it.
  const forest = reloaded.api.relationForestOf(reloaded.items, reloaded.api.getRelationParents(), false)
  assert.equal(forest.map.get('src').parent, null)
  assert.equal(forest.map.get('child').parent, 'src')
  tree = reloaded.render(movePayload())
  assert.equal(byAttr(tree, 'data-dws-relation-target', 'sibling').props['aria-checked'], 'false')
  assert.equal(byAttr(tree, 'data-dws-relation-message', 'error'), null)
})

test('root-level detach entry is not offered after the workspace is already explicitly on top', () => {
  const ui = makeUi(new MemoryStorage({ [REL]: JSON.stringify({ version: 1, parents: { src: null } }) }))
  assert.deepEqual(ui.api.getRelationParents(), { src: null })
  assert.equal(ui.api.relationForestOf(ui.items, ui.api.getRelationParents(), false).map.get('src').parent, null)
  // The pure relation API rejects detach for a workspace that no longer has any parent.
  assert.throws(() => ui.api.moveWorkspaceRelation('src', null, true), error => error && error.code === 'E_NOT_CHILD')
  assert.equal(ui.api.parentWorkspaceIdOf('src'), null)
})
