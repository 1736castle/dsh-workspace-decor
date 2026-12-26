import assert from 'node:assert/strict'
import test from 'node:test'
import vm from 'node:vm'
import { readFileSync } from 'node:fs'

const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n')
const injected = source.replace(
  '    return {\n      inject: [',
  '    return {\n      __test: { moveCandidateInfo, moveErrorText, requestWorkspaceMove, MOVE_ERROR_KEYS, en, zh, extraStrings },\n      inject: [',
)
assert.notEqual(injected, source, 'test hook must be inserted into the client factory return')

let definition = null
const sandbox = {
  window: {
    __ModuleLoader__: {
      load(value) { definition = value },
    },
  },
}
vm.runInNewContext(injected, sandbox, { filename: 'client.js' })
assert.ok(definition !== null && definition.id === 'dsh-workspace-decor')
const plugin = definition.factory((name) => {
  assert.equal(name, 'react')
  return { createElement() { return {} } }
})
const api = plugin.__test

const item = (id, title, path) => ({ workspaceId: id, workspaceTitle: title, title, path })

test('candidate list keeps only real potential parents and hides self, descendants, current parent and clashes', () => {
  const items = [
    item('parent', 'Work', 'C:\\work'),
    item('src', 'Project', 'C:\\work\\proj'),
    item('child', 'Child', 'C:\\work\\proj\\sub'),
    item('grand', 'Grandchild', 'C:\\work\\proj\\sub\\deeper'),
    item('casechild', 'Case duplicate', 'c:/WORK/PROJ/Sub'),
    item('sibling', 'Other', 'C:\\work\\other'),
    item('deep', 'Deep', 'C:\\work\\other\\deep'),
    item('elsewhere', 'Elsewhere', 'D:\\elsewhere'),
    item('dup', 'Dup parent', 'C:\\work\\Dup'),
    item('dupchild', 'Existing same name', 'c:\\work\\dup\\PROJ'),
    item('nopath', 'Virtual', ''),
    item('relative', 'Relative', 'relative\\folder'),
    item('drive', 'Drive root', 'C:\\'),
  ]
  const info = api.moveCandidateInfo(items, 'src')
  assert.equal(info.reason, '')
  assert.equal(info.path, 'C:/work/proj')
  // dupchild is itself an existing workspace, so it is a valid parent target.
  // dup, on the other hand, is excluded because dup/proj already exists as a child.
  assert.deepEqual(info.candidates.map(entry => entry.workspaceId), ['deep', 'elsewhere', 'dupchild', 'sibling'])
})

test('a root-level workspace can move under a sibling parent but not its own child', () => {
  const items = [
    item('src', 'A project', 'C:\\work\\proj'),
    item('sibling', 'B project', 'C:\\work\\other'),
    item('child', 'Inside A', 'C:\\work\\proj\\nested'),
  ]
  assert.deepEqual(api.moveCandidateInfo(items, 'src').candidates.map(entry => entry.workspaceId), ['sibling'])
})

test('already-nested source excludes its current parent; no candidate is reported explicitly', () => {
  const items = [
    item('parent', 'Work', 'C:\\work'),
    item('src', 'Project', 'C:\\work\\proj'),
  ]
  const info = api.moveCandidateInfo(items, 'src')
  assert.deepEqual(info.candidates, [])
  assert.equal(info.reason, 'noTargets')
})

test('no path, relative path and filesystem roots are rejected as sources', () => {
  assert.equal(api.moveCandidateInfo([item('src', 'Virtual', '')], 'src').reason, 'noPath')
  assert.equal(api.moveCandidateInfo([item('src', 'Relative', 'foo/bar')], 'src').reason, 'invalidSource')
  assert.equal(api.moveCandidateInfo([item('src', 'Drive', 'C:\\')], 'src').reason, 'invalidSource')
  assert.equal(api.moveCandidateInfo([item('src', 'Root', '/')], 'src').reason, 'invalidSource')
  assert.equal(api.moveCandidateInfo([item('src', 'Share', '\\\\server\\share')], 'src').reason, 'invalidSource')
  assert.equal(api.moveCandidateInfo([], 'missing').reason, 'noPath')
})

test('posix paths use the same descendant rule', () => {
  const items = [
    item('parent', 'Home', '/home/a'),
    item('src', 'Project', '/home/a/proj'),
    item('child', 'Child', '/home/a/proj/sub'),
    item('other', 'Other', '/home/b'),
  ]
  assert.deepEqual(api.moveCandidateInfo(items, 'src').candidates.map(entry => entry.workspaceId), ['other'])
})

test('every move error code has translations in English and Chinese and English fallback for other locales', () => {
  const strings = [
    'move.menu', 'move.title', 'move.hint', 'move.targetLabel', 'move.selectHint', 'move.noTargets',
    'move.invalidSource', 'move.previewTitle', 'move.currentPath', 'move.newPath', 'move.nestedCount',
    'move.confirm', 'move.checking', 'move.moving', 'move.cancel', 'move.success',
  ]
  const errorKeys = Object.values(api.MOVE_ERROR_KEYS)
  for (const key of [...strings, ...errorKeys]) {
    assert.equal(typeof api.en[key], 'string', 'en ' + key)
    assert.ok(api.en[key].length > 0, 'en ' + key)
    assert.equal(typeof api.zh[key], 'string', 'zh ' + key)
    assert.ok(api.zh[key].length > 0, 'zh ' + key)
    assert.equal(api.extraStrings[key], api.en[key], 'fallback ' + key)
  }
  assert.equal(api.en['move.menu'], 'Move to another workspace…')
  assert.equal(api.zh['move.menu'], '移动到其他工作区…')
  assert.equal(api.moveErrorText({ code: 'E_ACTIVE', message: 'x' }), 'move.err.active')
  for (const code of ['E_SOURCE_NOT_DIRECTORY', 'E_TARGET_NOT_DIRECTORY']) {
    assert.equal(api.MOVE_ERROR_KEYS[code], 'move.err.notDirectory', code + ' is mapped')
    assert.equal(api.moveErrorText({ code, message: 'x' }), 'move.err.notDirectory')
  }
  assert.match(api.moveErrorText({ code: 'E_SOMETHING_NEW', message: 'boom' }), /^move\.err\.unknown boom$/)
})

test('requestWorkspaceMove sends the guarded same-origin POST and returns response data', async () => {
  const calls = []
  sandbox.window.fetch = async (url, init) => {
    calls.push({ url, init })
    return { ok: true, status: 200, json: async () => ({ ok: true, data: { destPath: 'C:/work/other/proj', nestedCount: 2 } }) }
  }
  const data = await api.requestWorkspaceMove('preview', { sourceId: 's1', targetId: 't1' })
  assert.deepEqual(data, { destPath: 'C:/work/other/proj', nestedCount: 2 })
  assert.equal(calls.length, 1)
  assert.equal(calls[0].url, '/workspace-decor/move')
  assert.equal(calls[0].init.method, 'POST')
  assert.equal(calls[0].init.credentials, 'same-origin')
  assert.equal(calls[0].init.headers['content-type'], 'application/json')
  assert.equal(calls[0].init.headers['x-dsh-workspace-decor-move'], '1')
  assert.deepEqual(JSON.parse(calls[0].init.body), { action: 'preview', sourceId: 's1', targetId: 't1' })
})

test('requestWorkspaceMove preserves structured host errors', async () => {
  sandbox.window.fetch = async () => ({
    ok: false,
    status: 409,
    json: async () => ({ ok: false, error: { code: 'E_STALE_PREVIEW', message: 'the workspace changed' } }),
  })
  await assert.rejects(
    api.requestWorkspaceMove('move', { sourceId: 's', targetId: 't', expectedSourcePath: 'C:/old' }),
    error => error.code === 'E_STALE_PREVIEW' && error.message === 'the workspace changed',
  )
})

test('requestWorkspaceMove handles a non-JSON HTTP error and a network failure', async () => {
  sandbox.window.fetch = async () => ({ ok: false, status: 502, json: async () => { throw new Error('not json') } })
  await assert.rejects(api.requestWorkspaceMove('preview', {}), error => error.code === 'E_HTTP' && error.message === 'HTTP 502')
  sandbox.window.fetch = async () => { throw new Error('connect ECONNREFUSED') }
  await assert.rejects(api.requestWorkspaceMove('preview', {}), error => error.code === 'E_NETWORK' && error.message === 'connect ECONNREFUSED')
})
