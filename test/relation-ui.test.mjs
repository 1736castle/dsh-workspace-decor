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
        moveWorkspaceRelation, persistRelationParents, syncRelationLayout, RelationCard, DialogCard, ManagerCard,
        relationDragPlan, persistRelationDrag, persistRelationOrders, readRelationOrders, Overlay,
        getRelationOrders: () => relationOrders, RELATION_ORDER_KEY,
        getRelationParents: () => relationParents,
        getDialog: () => dialog, readWorkspaceOpacity, WORKSPACE_OPACITY_KEY,
        setTestRuntime: value => { runtime = value },
        setTestTranslator: value => { translate = value },
        en, zh, extraStrings, RELATION_KEY, STORAGE_KEY, CSS,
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
    setTimeout(callback) { callback(); return 1 },
    clearTimeout() {},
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
    renderDialog(payload) {
      cursor = 0
      return api.DialogCard({ payload, workspaces: items })
    },
    renderManager(payload) {
      cursor = 0
      return api.ManagerCard({ payload, workspaces: items })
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

test('workspace settings are one live preview card with inline bubbles and no child dialogs', () => {
  const storage = new MemoryStorage({
    [COLORS]: JSON.stringify({ src: { icon: '🚀', color: '#123456', textColor: '#ABCDEF' } }),
  })
  const ui = makeUi(storage)
  const payload = { workspaceId: 'src', displayTitle: 'Project', path: 'C:\\\\work\\\\proj' }
  const originalDocument = globalThis.document
  globalThis.document = { activeElement: null, body: { hasAttribute() { return false } }, documentElement: { hasAttribute() { return false } }, querySelector() { return null }, querySelectorAll() { return [] } }
  try {
    let tree = ui.renderDialog(payload)
    assert.equal(tree.props['data-dws-dialog'], 'appearance')
    const preview = byAttr(tree, 'data-dws-live-preview', '1')
    assert.ok(preview !== null, 'the live preview is the card itself')
    assert.ok(textOf(preview).includes('Project'), 'the title lives in the preview')
    assert.ok(textOf(preview).includes('#123456'), 'the current colour lives in the preview')
    assert.ok(textOf(preview).includes('#ABCDEF'), 'the current title text colour lives in the preview')
    assert.ok(byAttr(tree, 'data-dws-inline-trigger', 'icon') !== null)
    assert.ok(byAttr(tree, 'data-dws-inline-color', '1') !== null)
    assert.ok(byAttr(tree, 'data-dws-inline-title', '1') !== null)
    assert.ok(byAttr(tree, 'data-dws-inline-tools', '1') !== null)
    assert.equal(byAttr(tree, 'data-dws-inline-bubble', '1'), null, 'all palettes start folded away')
    assert.equal(byAttr(tree, 'data-dws-icon-grid', '1'), null)
    assert.equal(byAttr(tree, 'data-dws-color-grid', 'main'), null)
    assert.equal(byAttr(tree, 'data-dws-color-grid', 'text'), null)
    assert.equal(byAttr(tree, 'data-dws-open-sub', 'icon-color'), null, 'the old sub-dialog entries are gone')
    assert.equal(byAttr(tree, 'data-dws-more', '1'), null, 'no native details block or extra disclosure layer')
    assert.equal(textOf(byAttr(tree, 'data-dws-opacity-value', '1')), '100%')
    assert.ok(byAttr(tree, 'data-dws-manage-children', '1') !== null, 'sub-workspace management stays one click away')
    assert.ok(textOf(byAttr(tree, 'data-dws-manage-children', '1')).includes(ui.api.zh['sub.title']))
    const cssText = String(ui.api.CSS)
    assert.ok(cssText.includes('.dws-inlineBubble{'))
    assert.ok(cssText.includes('@keyframes dwsBubbleReveal{'))
    assert.ok(cssText.includes('.dws-cardHero{'))
    assert.ok(cssText.includes('.dws-card[data-dws-dialog="appearance"]{width:min(392px,calc(100vw - 32px));min-height:0;}'))
    assert.ok(cssText.includes('@media (prefers-reduced-motion:reduce){.dws-dialogCard *{animation:none!important;transition:none!important;}}'))

    // Icon button opens a downward bubble in the same card; choosing closes it immediately.
    click(byAttr(tree, 'data-dws-inline-icon', '1'))
    tree = ui.renderDialog(payload)
    assert.equal(byAttr(tree, 'data-dws-inline-panel', 'icon').props['data-dws-inline-bubble'], '1')
    assert.equal(byAttr(tree, 'data-dws-icon-grid', '1').props.children.length, 24)
    assert.equal(byAttr(tree, 'data-dws-color-grid', 'main'), null)
    assert.ok(byAttr(tree, 'data-dws-live-preview', '1') !== null, 'parent preview remains visible while bubble is open')
    assert.equal((ui.api.getDialog() || {}).mode, undefined, 'opening a bubble never pushes another dialog')
    const nextIcon = byAttr(tree, 'data-dws-icon-grid', '1').props.children.find(cell => cell.props['aria-pressed'] === 'false')
    const nextIconValue = textOf(nextIcon)
    click(nextIcon)
    tree = ui.renderDialog(payload)
    assert.equal(ui.api.effectiveEntry('src').icon, nextIconValue)
    assert.equal(ui.api.effectiveEntry('src').color, '#123456', 'icon choice leaves other fields untouched')
    assert.equal(byAttr(tree, 'data-dws-inline-bubble', '1'), null, 'choosing an icon folds the bubble away')
    assert.equal((ui.api.getDialog() || {}).mode, undefined)

    // Colour chip opens the main-colour palette; invalid hex is rejected inline, valid hex applies.
    click(byAttr(tree, 'data-dws-inline-color', '1'))
    tree = ui.renderDialog(payload)
    assert.equal(byAttr(tree, 'data-dws-inline-panel', 'color') !== null, true)
    assert.equal(byAttr(tree, 'data-dws-color-grid', 'main').props.children.length, 30)
    assert.equal(byAttr(tree, 'data-dws-icon-grid', '1'), null)
    let hexInput = elements(tree, node => node.props.className === 'dws-customInput' && typeof node.props.onChange === 'function')[0]
    hexInput.props.onChange({ target: { value: '#12' } })
    tree = ui.renderDialog(payload)
    assert.ok(byAttr(tree, 'data-dws-color-error', '1') !== null)
    assert.equal(textOf(byAttr(tree, 'data-dws-color-error', '1')), ui.api.zh.colorInvalid)
    assert.equal(ui.api.effectiveEntry('src').color, '#123456')
    assert.equal(byAttr(tree, 'data-dws-inline-bubble', '1') !== null, true, 'invalid text keeps the bubble open for correction')
    hexInput = elements(tree, node => node.props.className === 'dws-customInput' && typeof node.props.onChange === 'function')[0]
    hexInput.props.onChange({ target: { value: '#112233' } })
    tree = ui.renderDialog(payload)
    assert.equal(byAttr(tree, 'data-dws-color-error', '1'), null)
    assert.equal(ui.api.effectiveEntry('src').color, '#112233')
    const nextColor = byAttr(tree, 'data-dws-color-grid', 'main').props.children.find(cell => cell.props['aria-pressed'] === 'false')
    const nextColorValue = nextColor.props.style.background
    click(nextColor)
    tree = ui.renderDialog(payload)
    assert.equal(ui.api.effectiveEntry('src').color, nextColorValue)
    assert.equal(byAttr(tree, 'data-dws-inline-bubble', '1'), null, 'choosing a colour preset folds the bubble away')
    assert.ok(textOf(byAttr(tree, 'data-dws-live-preview', '1')).includes(nextColorValue))

    // Clicking the title edits its text colour in place; the default preset closes the bubble.
    click(byAttr(tree, 'data-dws-inline-title', '1'))
    tree = ui.renderDialog(payload)
    assert.equal(byAttr(tree, 'data-dws-inline-panel', 'text') !== null, true)
    assert.equal(byAttr(tree, 'data-dws-color-grid', 'text').props.children.length, 30)
    assert.equal(byAttr(tree, 'data-dws-color-grid', 'main'), null)
    assert.equal(elements(byAttr(tree, 'data-dws-inline-bubble', '1'), node => node.props.className === 'dws-toggle').length, 2, 'text colour still offers parent inheritance')
    click(byAttr(tree, 'data-dws-text-default', '1'))
    tree = ui.renderDialog(payload)
    assert.equal(ui.api.effectiveEntry('src').textColor, null)
    assert.equal(byAttr(tree, 'data-dws-inline-bubble', '1'), null)
    click(byAttr(tree, 'data-dws-inline-title', '1'))
    tree = ui.renderDialog(payload)
    const nextTextColor = byAttr(tree, 'data-dws-color-grid', 'text').props.children.find(cell => cell.props['aria-pressed'] === 'false')
    const nextTextValue = nextTextColor.props.style.background
    click(nextTextColor)
    tree = ui.renderDialog(payload)
    assert.equal(ui.api.effectiveEntry('src').textColor, nextTextValue)
    assert.equal(byAttr(tree, 'data-dws-inline-bubble', '1'), null)

    // Auto colour lives in the same card's tools bubble and closes after applying to this workspace only.
    click(byAttr(tree, 'data-dws-inline-tools', '1'))
    tree = ui.renderDialog(payload)
    assert.equal(byAttr(tree, 'data-dws-inline-panel', 'tools') !== null, true)
    assert.equal(buttonWithText(tree, ui.api.zh.autoSort), null, 'auto sort was removed')
    assert.equal(buttonWithText(tree, ui.api.zh.autoColorAll), null, 'global auto colour was removed')
    const autoColorButton = buttonWithText(tree, ui.api.zh.autoColor)
    assert.ok(autoColorButton !== null)
    const colorsBefore = storage.getItem(COLORS)
    click(autoColorButton)
    tree = ui.renderDialog(payload)
    assert.notEqual(storage.getItem(COLORS), colorsBefore, 'auto colour applies immediately without a second confirmation')
    assert.equal(byAttr(tree, 'data-dws-inline-bubble', '1'), null)
    assert.equal(byAttr(tree, 'data-dws-confirm-bar', 'auto-color'), null)
    assert.ok(byAttr(tree, 'data-dws-inline-status', '1') !== null)
    assert.equal(textOf(byAttr(tree, 'data-dws-inline-status', '1')), ui.api.zh.autoColorDone)
    const onlyEntry = JSON.parse(storage.getItem(COLORS))
    assert.deepEqual(Object.keys(onlyEntry), ['src'])

    // The opacity slider writes only this workspace's opacity immediately; reset is immediate too.
    const slider = byAttr(tree, 'data-dws-opacity-input', '1')
    slider.props.onChange({ target: { value: '35' } })
    assert.deepEqual(JSON.parse(storage.getItem(ui.api.WORKSPACE_OPACITY_KEY)), { version: 1, values: { src: 35 } })
    assert.equal(ui.api.readWorkspaceOpacity('work'), 100, 'another workspace stays fully opaque')
    tree = ui.renderDialog(payload)
    assert.equal(byAttr(tree, 'data-dws-opacity-input', '1').props.value, 35)
    assert.equal(textOf(byAttr(tree, 'data-dws-opacity-value', '1')), '35%')
    assert.equal(byAttr(tree, 'data-dws-opacity-reset', '1').props.disabled, false)
    click(byAttr(tree, 'data-dws-opacity-reset', '1'))
    assert.equal(storage.getItem(ui.api.WORKSPACE_OPACITY_KEY), null, 'opacity reset writes immediately')
    tree = ui.renderDialog(payload)
    assert.equal(byAttr(tree, 'data-dws-opacity-input', '1').props.value, 100)
    assert.equal(byAttr(tree, 'data-dws-opacity-reset', '1').props.disabled, true)

    // Reset restores appearance too, including an explicitly saved opacity, behind a small in-card dialog.
    byAttr(tree, 'data-dws-opacity-input', '1').props.onChange({ target: { value: '40' } })
    tree = ui.renderDialog(payload)
    click(byAttr(tree, 'data-dws-reset', '1'))
    tree = ui.renderDialog(payload)
    assert.ok(byAttr(tree, 'data-dws-reset-confirm', '1') !== null, 'reset opens an in-card confirmation dialog')
    assert.equal(byAttr(tree, 'data-dws-confirm-bar', 'reset'), null)
    assert.equal(buttonWithText(tree, ui.api.zh.cancel), null, 'the root footer no longer has a Cancel button')
    assert.notEqual(storage.getItem(COLORS), null, 'opening the confirmation does not wipe appearance')
    assert.equal(ui.api.readWorkspaceOpacity('src'), 40)
    click(byAttr(tree, 'data-dws-confirm-cancel', 'reset'))
    tree = ui.renderDialog(payload)
    assert.equal(byAttr(tree, 'data-dws-reset-confirm', '1'), null, 'cancel closes the confirmation dialog')
    assert.notEqual(storage.getItem(COLORS), null)
    assert.equal(ui.api.readWorkspaceOpacity('src'), 40)
    click(byAttr(tree, 'data-dws-reset', '1'))
    tree = ui.renderDialog(payload)
    click(byAttr(tree, 'data-dws-confirm-ok', 'reset'))
    tree = ui.renderDialog(payload)
    assert.deepEqual(JSON.parse(storage.getItem(COLORS) || '{}'), {}, 'confirmed reset clears only the stored appearance entry')
    assert.equal(storage.getItem(ui.api.WORKSPACE_OPACITY_KEY), null, 'confirmed reset also restores full opacity')
    assert.equal(ui.api.readWorkspaceOpacity('src'), 100)
    assert.equal(ui.api.readWorkspaceOpacity('work'), 100)
  } finally {
    globalThis.document = originalDocument
  }
})

test('the settings entry opens sub-workspace management and returns to settings', () => {
  const storage = new MemoryStorage({ [REL]: JSON.stringify({ version: 1, parents: { src: 'sibling' } }) })
  const ui = makeUi(storage)
  const payload = { workspaceId: 'sibling', displayTitle: 'Other', path: 'C:\\\\work\\\\other' }
  const originalDocument = globalThis.document
  globalThis.document = { activeElement: null, querySelector() { return null }, querySelectorAll() { return [] } }
  try {
    let tree = ui.renderDialog(payload)
    const manage = byAttr(tree, 'data-dws-manage-children', '1')
    assert.ok(textOf(manage).includes(ui.api.zh['sub.title']))
    assert.ok(textOf(manage).includes('2 ' + ui.api.zh['sub.count']))
    click(manage)
    const opened = ui.api.getDialog()
    assert.equal(opened.mode, 'manage')
    assert.equal(opened.parentId, 'sibling')
    assert.equal(opened.originDialog.workspaceId, 'sibling')

    // The manager opened from settings lists the logical child and can go back.
    tree = ui.renderManager(opened)
    assert.equal(byAttr(tree, 'data-dws-child-id', 'src').props['data-dws-child-id'], 'src')
    assert.ok(byAttr(tree, 'data-dws-create-child', '1') !== null, 'new child action is reachable inside the manager')
    click(buttonWithText(tree, ui.api.zh['sub.back']))
    assert.equal(ui.api.getDialog().mode, undefined, 'back returns to the appearance dialog')
    assert.equal(ui.api.getDialog().workspaceId, 'sibling')
  } finally {
    globalThis.document = originalDocument
  }
})

test('sub-workspace manager lists direct logical children rather than only folder descendants, and detaches without deleting', () => {
  const items = [
    item('parent', '港港彭记', 'C:\\work\\hk'),
    item('native', 'Native folder child', 'C:\\work\\hk\\native'),
    item('logicalA', '门店罗盘开发', 'D:\\other\\a'),
    item('logicalB', '门店分析任务专区', 'D:\\other\\b'),
    item('grand', 'Grandchild', 'E:\\x'),
  ]
  const storage = new MemoryStorage({
    [REL]: JSON.stringify({ version: 1, parents: { logicalA: 'parent', logicalB: 'parent', grand: 'logicalA' } }),
  })
  const ui = makeUi(storage, items)
  const payload = { mode: 'manage', workspaceId: 'parent', parentId: 'parent', path: 'C:\\work\\hk', displayTitle: '港港彭记' }
  let tree = ui.renderManager(payload)
  const list = byAttr(tree, 'data-dws-children', '1')
  const rows = elements(list, node => node.props['data-dws-child-id'] !== undefined)
  assert.deepEqual(rows.map(row => row.props['data-dws-child-id']), ['native', 'logicalA', 'logicalB'])
  assert.equal(byAttr(tree, 'data-dws-child-id', 'grand'), null, 'grandchildren are not shown as direct children')
  assert.equal(buttonWithText(tree, ui.api.zh['sub.empty']), null)
  assert.equal(textOf(byAttr(tree, 'data-dws-child-id', 'logicalA')).includes('门店罗盘开发'), true)

  const logicalRow = byAttr(tree, 'data-dws-child-id', 'logicalA')
  click(buttonWithText(logicalRow, ui.api.zh['sub.removeFromParent']))
  tree = ui.renderManager(payload)
  assert.ok(textOf(tree).includes(ui.api.zh['sub.detached']))
  const afterRows = elements(byAttr(tree, 'data-dws-children', '1'), node => node.props['data-dws-child-id'] !== undefined)
  assert.deepEqual(afterRows.map(row => row.props['data-dws-child-id']), ['native', 'logicalB'])
  assert.equal(Object.prototype.hasOwnProperty.call(ui.api.getRelationParents(), 'logicalA'), false, 'detaching a non-folder child removes only its custom edge')
  assert.ok(items.some(entry => entry.workspaceId === 'logicalA'), 'the workspace itself is kept')
  assert.equal(JSON.parse(storage.getItem(COLORS) || '{}') && Object.keys(JSON.parse(storage.getItem(COLORS) || '{}')).length, 0)
})

test('the workspace context menu exposes merged settings and add-child with its own icon, without move entries', () => {
  assert.equal(source.includes("id: 'sub-workspace-manage'"), false)
  assert.equal(source.includes("id: 'sub-workspace-create'"), false)
  assert.equal(source.includes("id: 'workspace-move'"), false)
  assert.equal(source.includes("id: 'workspace-move-root'"), false)
  assert.equal(source.includes("label: t('relation.menu')"), false)
  assert.ok(source.includes("id: 'decor'"))
  assert.ok(source.includes("id: 'workspace-add-child'"))
  assert.ok(source.includes("label: t('sub.create')"))
  assert.ok(source.includes("key: 'workspace.decorAdd'"))
  assert.equal(source.includes("icon: { key: 'workspace.decorAdd' }"), true)
})
