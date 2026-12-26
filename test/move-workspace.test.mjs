import assert from 'node:assert/strict'
import { createServer, request as httpRequest } from 'node:http'
import { accessSync, constants, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'

import {
  WorkspaceMoveError,
  moveWorkspace,
  planWorkspaceMove,
} from '../lib/move-workspace.js'
import { __test as routeInternals, makeMoveRoute } from '../index.js'

function makeHarness() {
  const root = realpathSync.native(mkdtempSync(path.join(os.tmpdir(), 'dsh-wd-move-')))
  const records = new Map()
  const entities = new Map()
  const counts = new Map()
  const hooks = {
    active: new Set(),
    activityError: undefined,
    live: [],
    failUpdate: undefined,
    failRename: undefined,
  }
  const table = {
    get(id) { return records.get(id) },
    update(id, fn) {
      const count = (counts.get(id) ?? 0) + 1
      counts.set(id, count)
      if (hooks.failUpdate) hooks.failUpdate(id, count)
      const current = records.get(id)
      if (current === undefined) throw new Error(`no workspace record '${id}'`)
      const next = fn(structuredClone(current))
      if (next === undefined) throw new Error('update callback returned undefined')
      records.set(id, structuredClone(next))
      return structuredClone(next)
    },
  }
  const registry = {
    entities,
    table,
    sessionPaths: new Map(),
    missingSessionPaths: new Set(),
    invalidSessionPaths: new Map(),
    headers: new Map(),
    tail: Promise.resolve(),
    enqueueOperation(operation) {
      const result = this.tail.then(operation)
      this.tail = result.then(() => {}, () => {})
      return result
    },
  }
  const ctx = {
    logger: { generic: [], warn(message) { this.generic.push(message) } },
    get(name) {
      if (name === 'sessions') return { list: () => hooks.live }
      return undefined
    },
    async waterfall(name, args) {
      assert.equal(name, 'workspace/session-activity')
      if (hooks.activityError) throw hooks.activityError
      return hooks.active.has(args.sessionId) ? [{ kind: 'test-active' }] : []
    },
    hooks,
    root,
  }
  registry.ctx = ctx

  function add(id, absoluteOrRelative, options = {}) {
    const absolute = path.isAbsolute(absoluteOrRelative) ? absoluteOrRelative : path.join(root, absoluteOrRelative)
    if (options.mkdir !== false) mkdirSync(absolute, { recursive: true })
    const now = '2026-01-01T00:00:00.000Z'
    const record = {
      path: absolute,
      title: options.title ?? id,
      sessionIds: options.sessionIds ?? [],
      createdAt: now,
      updatedAt: now,
    }
    records.set(id, record)
    entities.set(id, { id, record: structuredClone(record) })
    for (const sessionId of record.sessionIds) {
      registry.sessionPaths.set(sessionId, absolute)
      registry.headers.set(sessionId, { id: sessionId, cwd: absolute })
    }
    return absolute
  }

  return {
    root,
    records,
    entities,
    counts,
    hooks,
    registry,
    ctx,
    add,
    newTempRoot() { return realpathSync.native(mkdtempSync(path.join(os.tmpdir(), 'dsh-wd-extra-'))) },
    cleanup() { rmSync(root, { recursive: true, force: true }) },
  }
}

async function rejectsWith(promise, code) {
  let caught
  try {
    await promise
  } catch (error) {
    caught = error
  }
  assert.ok(caught, `expected rejection ${code}`)
  assert.equal(caught.code, code, `expected ${code}, got ${caught.code}: ${caught.message}`)
  return caught
}

const io = {
  async realpath(value) { return realpathSync.native(value) },
  async stat(value) { return statSync(value, { bigint: true }) },
  async lstat(value) { return lstatSync(value, { bigint: true }) },
  rename: renameSync,
  async access(value) { accessSync(value, constants.W_OK) },
}

test('moves an existing workspace plus nested registered workspaces and keeps IDs, titles and sessions', async () => {
  const h = makeHarness()
  try {
    const target = h.add('target', 'archive', { title: 'Archive 📦' })
    const source = h.add('source', 'team/alpha', { title: 'Alpha 🚀', sessionIds: ['s-root'] })
    const child = h.add('child', 'team/alpha/packages/sub', { title: 'Sub 🌱', sessionIds: ['s-child'] })
    writeFileSync(path.join(source, 'readme.txt'), 'root payload')
    writeFileSync(path.join(child, 'note.txt'), 'child payload')
    h.registry.sessionPaths.set('s-old', source)
    h.registry.missingSessionPaths.add('s-missing')
    h.registry.invalidSessionPaths.set('s-root', 'old reason')
    h.records.get('target').extra = 'untouched'
    h.entities.get('target').record.extra = 'untouched'

    const plan = await planWorkspaceMove({ registry: h.registry, ctx: h.ctx, sourceId: 'source', targetId: 'target', io })
    assert.equal(plan.moves.length, 2)
    assert.equal(plan.destPath, path.join(target, 'alpha'))
    assert.equal(plan.moves[0].id, 'source')
    assert.equal(plan.moves[0].newPath, path.join(target, 'alpha'))
    assert.equal(plan.moves[1].newPath, path.join(target, 'alpha', 'packages', 'sub'))
    assert.equal(existsSync(source), true, 'preview must not move the folder')
    assert.equal(existsSync(plan.destPath), false, 'preview must not create the destination')
    assert.equal(h.registry.sessionPaths.get('s-root'), source)

    const result = await moveWorkspace({ registry: h.registry, ctx: h.ctx, sourceId: 'source', targetId: 'target', io })
    assert.equal(result.movedCount, 2)
    assert.equal(result.nestedCount, 1)
    assert.equal(result.sourceId, 'source')
    assert.equal(result.finalPath, path.join(target, 'alpha'))
    assert.equal(existsSync(source), false)
    assert.equal(existsSync(path.join(target, 'alpha', 'readme.txt')), true)
    assert.equal(readFileSync(path.join(target, 'alpha', 'readme.txt'), 'utf8'), 'root payload')
    assert.equal(readFileSync(path.join(target, 'alpha', 'packages', 'sub', 'note.txt'), 'utf8'), 'child payload')
    assert.deepEqual([...h.entities.keys()].sort(), ['child', 'source', 'target'])
    assert.deepEqual(h.records.get('source').title, 'Alpha 🚀')
    assert.deepEqual(h.records.get('child').title, 'Sub 🌱')
    assert.deepEqual(h.records.get('source').sessionIds, ['s-root'])
    assert.deepEqual(h.records.get('child').sessionIds, ['s-child'])
    assert.equal(h.records.get('source').path, path.join(target, 'alpha'))
    assert.equal(h.records.get('child').path, path.join(target, 'alpha', 'packages', 'sub'))
    assert.equal(h.entities.get('source').record.path, h.records.get('source').path)
    assert.equal(h.entities.get('child').record.path, h.records.get('child').path)
    assert.equal(h.records.get('target').path, target)
    assert.equal(h.records.get('target').extra, 'untouched')
    assert.equal(h.registry.sessionPaths.has('s-root'), false)
    assert.equal(h.registry.sessionPaths.has('s-child'), false)
    assert.equal(h.registry.missingSessionPaths.has('s-root'), true)
    assert.equal(h.registry.missingSessionPaths.has('s-child'), true)
    assert.equal(h.registry.missingSessionPaths.has('s-missing'), true)
    assert.equal(h.registry.invalidSessionPaths.has('s-root'), false)
    assert.ok(h.records.get('source').updatedAt !== '2026-01-01T00:00:00.000Z')

    await rejectsWith(planWorkspaceMove({ registry: h.registry, ctx: h.ctx, sourceId: 'source', targetId: 'target', io }), 'E_ALREADY_CHILD')
    assert.equal(existsSync(path.join(target, 'alpha')), true)
  } finally {
    h.cleanup()
  }
})

test('refuses invalid targets without touching disk', async () => {
  const h = makeHarness()
  try {
    const rootA = h.add('a', 'a', { title: 'A' })
    const child = h.add('a-child', 'a/child', { title: 'Child' })
    const grand = h.add('a-grand', 'a/child/grand', { title: 'Grand' })
    h.add('b', 'b', { title: 'B' })
    writeFileSync(path.join(rootA, 'keep.txt'), 'keep')

    await rejectsWith(planWorkspaceMove({ registry: h.registry, ctx: h.ctx, sourceId: 'a', targetId: 'a', io }), 'E_TARGET_SELF')
    await rejectsWith(planWorkspaceMove({ registry: h.registry, ctx: h.ctx, sourceId: 'a', targetId: 'a-child', io }), 'E_TARGET_INSIDE_SOURCE')
    await rejectsWith(planWorkspaceMove({ registry: h.registry, ctx: h.ctx, sourceId: 'a', targetId: 'a-grand', io }), 'E_TARGET_INSIDE_SOURCE')
    await rejectsWith(planWorkspaceMove({ registry: h.registry, ctx: h.ctx, sourceId: 'a-child', targetId: 'a', io }), 'E_ALREADY_CHILD')
    assert.equal(existsSync(path.join(rootA, 'keep.txt')), true)
    assert.equal(existsSync(child), true)
    assert.equal(existsSync(grand), true)
    for (const id of ['a', 'a-child', 'a-grand', 'b']) assert.equal(h.records.get(id).path, h.entities.get(id).record.path)
    await rejectsWith(planWorkspaceMove({ registry: h.registry, ctx: h.ctx, sourceId: 'missing', targetId: 'b', io }), 'E_WORKSPACE_NOT_FOUND')
    await rejectsWith(planWorkspaceMove({ registry: h.registry, ctx: h.ctx, sourceId: '', targetId: 'b', io }), 'E_BAD_REQUEST')
  } finally {
    h.cleanup()
  }
})

test('refuses same-name destination, non-directory target, missing source, and a stale resolved path', async () => {
  const h = makeHarness()
  try {
    const target = h.add('target', 'target')
    const source = h.add('source', 'zone/same')
    mkdirSync(path.join(target, 'same'))
    writeFileSync(path.join(target, 'same', 'other.txt'), 'do not overwrite')
    await rejectsWith(planWorkspaceMove({ registry: h.registry, ctx: h.ctx, sourceId: 'source', targetId: 'target', io }), 'E_DEST_CONFLICT')
    assert.equal(existsSync(source), true)
    assert.equal(readFileSync(path.join(target, 'same', 'other.txt'), 'utf8'), 'do not overwrite')
    assert.equal(h.records.get('source').path, source)

    rmSync(path.join(target, 'same'), { recursive: true })
    const targetFile = h.add('file-ws', 'target-file')
    rmSync(targetFile, { recursive: true })
    writeFileSync(targetFile, 'not a dir')
    await rejectsWith(planWorkspaceMove({ registry: h.registry, ctx: h.ctx, sourceId: 'source', targetId: 'file-ws', io }), 'E_TARGET_NOT_DIRECTORY')
    assert.equal(existsSync(source), true)

    const movedSource = h.add('gone', 'gone', { mkdir: true })
    rmSync(movedSource, { recursive: true })
    await rejectsWith(planWorkspaceMove({ registry: h.registry, ctx: h.ctx, sourceId: 'gone', targetId: 'target', io }), 'E_SOURCE_MISSING')
  } finally {
    h.cleanup()
  }
})

test('refuses a move while a tracked or live session under the tree is active; activity failure fails closed', async () => {
  const h = makeHarness()
  try {
    const target = h.add('target', 'target')
    const source = h.add('source', 'team/alpha', { sessionIds: ['s-root'] })
    h.add('child', 'team/alpha/sub', { sessionIds: ['s-child'] })
    h.hooks.active.add('s-child')
    await rejectsWith(planWorkspaceMove({ registry: h.registry, ctx: h.ctx, sourceId: 'source', targetId: 'target', io }), 'E_ACTIVE')
    assert.equal(existsSync(source), true)
    h.hooks.active.clear()
    h.hooks.live = [{ header: { id: 'live-in-sub', cwd: path.join(source, 'sub') } }]
    h.hooks.active.add('live-in-sub')
    await rejectsWith(moveWorkspace({ registry: h.registry, ctx: h.ctx, sourceId: 'source', targetId: 'target', io }), 'E_ACTIVE')
    assert.equal(existsSync(source), true)
    assert.equal(h.records.get('source').path, source)
    h.hooks.live = []
    h.hooks.active.clear()
    h.hooks.activityError = new Error('provider crashed')
    await rejectsWith(planWorkspaceMove({ registry: h.registry, ctx: h.ctx, sourceId: 'source', targetId: 'target', io }), 'E_ACTIVITY_UNAVAILABLE')
    assert.equal(existsSync(source), true)
    h.hooks.activityError = undefined
    const plan = await planWorkspaceMove({ registry: h.registry, ctx: h.ctx, sourceId: 'source', targetId: 'target', io })
    assert.equal(plan.moves.length, 2)
  } finally {
    h.cleanup()
  }
})

test('refuses cross-device and non-writable destinations during preview', async () => {
  const h = makeHarness()
  try {
    h.add('target', 'target')
    const source = h.add('source', 'source')
    const crossIo = {
      ...io,
      async stat(value) {
        const info = await io.stat(value)
        return { dev: info.dev + (String(value).endsWith('target') ? 1n : 0n), isDirectory: () => info.isDirectory() }
      },
    }
    await rejectsWith(planWorkspaceMove({ registry: h.registry, ctx: h.ctx, sourceId: 'source', targetId: 'target', io: crossIo }), 'E_CROSS_DEVICE')
    const deniedIo = { ...io, async access() { const error = new Error('denied'); error.code = 'EACCES'; throw error } }
    await rejectsWith(planWorkspaceMove({ registry: h.registry, ctx: h.ctx, sourceId: 'source', targetId: 'target', io: deniedIo }), 'E_TARGET_NOT_WRITABLE')
    assert.equal(existsSync(source), true)
  } finally {
    h.cleanup()
  }
})

test('rolls the folder and already-updated records back when a later registry update fails', async () => {
  const h = makeHarness()
  try {
    const target = h.add('target', 'target')
    const source = h.add('source', 'team/alpha', { title: 'Alpha', sessionIds: ['s-root'] })
    h.add('child', 'team/alpha/sub', { title: 'Child', sessionIds: ['s-child'] })
    writeFileSync(path.join(source, 'data.txt'), 'safe')
    h.hooks.failUpdate = (id, count) => {
      if (id === 'child' && count === 1) throw new Error('simulated disk failure on second record')
    }
    await rejectsWith(moveWorkspace({ registry: h.registry, ctx: h.ctx, sourceId: 'source', targetId: 'target', io }), 'E_REGISTRY_FAILED')
    assert.equal(existsSync(source), true)
    assert.equal(existsSync(path.join(target, 'alpha')), false)
    assert.equal(readFileSync(path.join(source, 'data.txt'), 'utf8'), 'safe')
    for (const id of ['source', 'child', 'target']) {
      assert.equal(h.records.get(id).path, h.entities.get(id).record.path)
    }
    assert.equal(h.records.get('source').path, source)
    assert.equal(h.records.get('child').path, path.join(source, 'sub'))
    assert.equal(h.records.get('source').updatedAt, '2026-01-01T00:00:00.000Z')
    assert.equal(h.records.get('source').title, 'Alpha')
    assert.equal(h.registry.sessionPaths.get('s-root'), source)
    assert.equal(h.registry.missingSessionPaths.has('s-root'), false)
  } finally {
    h.cleanup()
  }
})

test('reports rollback failure explicitly when the folder cannot return and when registry revert fails', async () => {
  const h = makeHarness()
  try {
    const target = h.add('target', 'target')
    const source = h.add('source', 'team/alpha')
    h.add('child', 'team/alpha/sub')
    h.hooks.failUpdate = (id, count) => {
      if (id === 'child' && count === 1) throw new Error('second record write failed')
    }
    const renameBackIo = {
      ...io,
      rename(from, to) {
        if (to === source) { const error = new Error('simulated rename-back denial'); error.code = 'EACCES'; throw error }
        return renameSync(from, to)
      },
    }
    const first = await rejectsWith(moveWorkspace({ registry: h.registry, ctx: h.ctx, sourceId: 'source', targetId: 'target', io: renameBackIo }), 'E_ROLLBACK_FAILED')
    assert.equal(first.details.failures[0].operation, 'restore-folder')
    assert.equal(existsSync(source), false)
    assert.equal(existsSync(path.join(target, 'alpha')), true)
    assert.equal(h.records.get('source').path, source, 'registry points at original after reverted records')
    assert.equal(h.records.get('child').path, path.join(source, 'sub'))

    // Second scenario: the registry itself refuses to restore the already
    // updated record. The folder must stay at the destination to match it.
    const h2 = makeHarness()
    try {
      const target2 = h2.add('target', 'target')
      const source2 = h2.add('source', 'team/alpha')
      h2.add('child', 'team/alpha/sub')
      h2.hooks.failUpdate = (id, count) => {
        if (id === 'source' && count === 2) throw new Error('rollback rejected')
        if (id === 'child' && count === 1) throw new Error('second record write failed')
      }
      const second = await rejectsWith(moveWorkspace({ registry: h2.registry, ctx: h2.ctx, sourceId: 'source', targetId: 'target', io }), 'E_ROLLBACK_FAILED')
      assert.equal(second.details.failures[0].operation, 'restore-workspace')
      assert.equal(second.details.failures[0].id, 'source')
      assert.equal(existsSync(source2), false)
      assert.equal(existsSync(path.join(target2, 'alpha')), true, 'folder left at destination to match unreverted record')
      assert.equal(h2.records.get('source').path, path.join(target2, 'alpha'))
      assert.equal(h2.records.get('child').path, path.join(source2, 'sub'))
    } finally {
      h2.cleanup()
    }
  } finally {
    h.cleanup()
  }
})

test('serializes concurrent moves: exactly one destination wins and the source is not duplicated', async () => {
  const h = makeHarness()
  try {
    h.add('a', 'parents/a')
    h.add('b', 'parents/b')
    const source = h.add('source', 'zone/alpha')
    writeFileSync(path.join(source, 'f.txt'), 'one')
    const first = moveWorkspace({ registry: h.registry, ctx: h.ctx, sourceId: 'source', targetId: 'a', expectedSourcePath: source, io })
    const second = moveWorkspace({ registry: h.registry, ctx: h.ctx, sourceId: 'source', targetId: 'b', expectedSourcePath: source, io })
    const settled = await Promise.allSettled([first, second])
    assert.equal(settled.filter((entry) => entry.status === 'fulfilled').length, 1)
    assert.equal(settled.filter((entry) => entry.status === 'rejected').length, 1)
    assert.equal(settled.find((entry) => entry.status === 'rejected').reason.code, 'E_STALE_PREVIEW')
    const finalPath = h.records.get('source').path
    assert.ok(finalPath === path.join(h.root, 'parents', 'a', 'alpha') || finalPath === path.join(h.root, 'parents', 'b', 'alpha'))
    assert.equal(existsSync(finalPath), true)
    assert.equal(existsSync(source), false)
    assert.equal(existsSync(path.join(h.root, 'parents', 'a', 'alpha')), finalPath === path.join(h.root, 'parents', 'a', 'alpha'))
    assert.equal(existsSync(path.join(h.root, 'parents', 'b', 'alpha')), finalPath === path.join(h.root, 'parents', 'b', 'alpha'))
  } finally {
    h.cleanup()
  }
})

test('fails before rename with clear codes for unsupported runtime or unavailable queue', async () => {
  const h = makeHarness()
  try {
    h.add('target', 'target')
    h.add('source', 'source')
    await rejectsWith(planWorkspaceMove({ registry: {}, ctx: h.ctx, sourceId: 'source', targetId: 'target', io }), 'E_UNSUPPORTED')
    await rejectsWith(moveWorkspace({ registry: { entities: h.registry.entities, table: h.registry.table }, ctx: h.ctx, sourceId: 'source', targetId: 'target', io }), 'E_UNSUPPORTED')
    assert.equal(existsSync(path.join(h.root, 'source')), true)
    await rejectsWith(planWorkspaceMove({ registry: h.registry, ctx: {}, sourceId: 'source', targetId: 'target', io }), 'E_UNSUPPORTED')
  } finally {
    h.cleanup()
  }
})

function jsonRequest(port, { method = 'GET', path: requestPath = routeInternals.MOVE_API_PATH, headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const req = httpRequest({ host: '127.0.0.1', port, path: requestPath, method, headers }, (res) => {
      const chunks = []
      res.on('data', (chunk) => chunks.push(chunk))
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8')
        let json
        try { json = JSON.parse(text) } catch { json = undefined }
        resolve({ status: res.statusCode, headers: res.headers, text, json })
      })
    })
    req.on('error', reject)
    if (body !== undefined) req.write(body)
    req.end()
  })
}

async function withRoute(h, callback, connection) {
  const context = {
    get(name) {
      if (name === 'workspaceRegistry') return h?.registry
      if (name === 'connection' && connection) return connection
      return undefined
    },
    logger: h?.ctx?.logger,
    waterfall: h?.ctx?.waterfall,
  }
  const route = makeMoveRoute(context)
  const server = createServer((req, res) => { route.handler(req, res).catch((error) => { res.statusCode = 500; res.end(String(error)) }) })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const port = server.address().port
  try {
    await callback(port)
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
}

test('HTTP route: loopback health, custom header, same-origin checks, validation and real preview/move', async () => {
  const h = makeHarness()
  try {
    h.add('target', 'target', { title: 'Target' })
    const source = h.add('source', 'zone/alpha', { title: 'Alpha', sessionIds: ['s1'] })
    writeFileSync(path.join(source, 'x.txt'), 'api')
    await withRoute(h, async (port) => {
      const health = await jsonRequest(port)
      assert.equal(health.status, 200)
      assert.equal(health.json.data.service, 'dsh-workspace-decor-move')
      assert.equal(health.headers['cache-control'], 'no-store')
      assert.equal(health.headers['x-content-type-options'], 'nosniff')
      assert.equal(health.headers['content-type'], 'application/json; charset=utf-8')

      const noHeader = await jsonRequest(port, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'preview', sourceId: 'source', targetId: 'target' }) })
      assert.equal(noHeader.status, 400)
      assert.equal(noHeader.json.error.code, 'E_HEADER_REQUIRED')
      const crossSite = await jsonRequest(port, { headers: { 'sec-fetch-site': 'cross-site' } })
      assert.equal(crossSite.status, 403)
      assert.equal(crossSite.json.error.code, 'E_UNTRUSTED')
      const badOrigin = await jsonRequest(port, { headers: { origin: 'http://evil.example' } })
      assert.equal(badOrigin.status, 403)
      const badHost = await jsonRequest(port, { headers: { host: `evil.example:${port}` } })
      assert.equal(badHost.status, 403)

      const post = (payload, extra = {}) => jsonRequest(port, {
        method: 'POST',
        headers: { 'content-type': 'application/json', [routeInternals.MOVE_HEADER]: '1', ...extra },
        body: typeof payload === 'string' ? payload : JSON.stringify(payload),
      })
      const badJson = await post('{')
      assert.equal(badJson.status, 400)
      assert.equal(badJson.json.error.code, 'E_BAD_REQUEST')
      const badAction = await post({ action: 'delete', sourceId: 'source', targetId: 'target' })
      assert.equal(badAction.status, 400)
      const badContent = await post({ action: 'preview', sourceId: 'source', targetId: 'target' }, { 'content-type': 'text/plain' })
      assert.equal(badContent.status, 415)
      const tooLarge = await post(JSON.stringify({ action: 'preview', padding: 'x'.repeat(70 * 1024) }))
      assert.equal(tooLarge.status, 413)

      const preview = await post({ action: 'preview', sourceId: 'source', targetId: 'target' })
      assert.equal(preview.status, 200, JSON.stringify(preview.json))
      assert.equal(preview.json.ok, true)
      assert.equal(preview.json.data.moves.length, 1)
      assert.equal(preview.json.data.targetTitle, 'Target')
      assert.equal(existsSync(source), true)
      assert.equal(existsSync(path.join(h.root, 'target', 'alpha')), false)

      const missingExpected = await post({ action: 'move', sourceId: 'source', targetId: 'target' })
      assert.equal(missingExpected.status, 400)
      assert.equal(missingExpected.json.error.code, 'E_BAD_REQUEST')

      const blocked = await post({ action: 'move', sourceId: 'source', targetId: 'source', expectedSourcePath: source })
      assert.equal(blocked.status, 409)
      assert.equal(blocked.json.error.code, 'E_TARGET_SELF')

      const moved = await post({ action: 'move', sourceId: 'source', targetId: 'target', expectedSourcePath: preview.json.data.sourcePath })
      assert.equal(moved.status, 200)
      assert.equal(moved.json.ok, true)
      assert.equal(moved.json.data.finalPath, path.join(h.root, 'target', 'alpha'))
      assert.equal(readFileSync(path.join(h.root, 'target', 'alpha', 'x.txt'), 'utf8'), 'api')
      assert.equal(h.records.get('source').path, path.join(h.root, 'target', 'alpha'))
    })
  } finally {
    h.cleanup()
  }
})

test('HTTP route: connection.requestRejection wins and an async rejection is awaited', async () => {
  const h = makeHarness()
  try {
    let calls = 0
    await withRoute(h, async (port) => {
      const denied = await jsonRequest(port)
      assert.equal(denied.status, 418)
      assert.equal(denied.json.error.code, 'E_UNTRUSTED')
      assert.equal(calls, 1)
    }, { async requestRejection(req) { calls += 1; return 418 } })
  } finally {
    h.cleanup()
  }
  const h2 = makeHarness()
  try {
    await withRoute(h2, async (port) => {
      const ok = await jsonRequest(port)
      assert.equal(ok.status, 200)
    }, { requestRejection() { return undefined } })
  } finally {
    h2.cleanup()
  }
})

test('request fence unit: loopback variants, origin equality and malformed host', async () => {
  const base = { socket: { remoteAddress: '127.0.0.1' }, headers: { host: '127.0.0.1:13700' } }
  assert.equal(routeInternals.isLoopbackRequest(base), true)
  assert.equal(routeInternals.isLoopbackRequest({ ...base, socket: { remoteAddress: '::ffff:127.0.0.1' } }), true)
  assert.equal(routeInternals.isLoopbackRequest({ ...base, socket: { remoteAddress: '192.168.1.5' } }), false)
  assert.equal(routeInternals.isLoopbackRequest({ ...base, headers: { host: 'localhost:13700' } }), true)
  assert.equal(routeInternals.isLoopbackRequest({ ...base, headers: { host: '[::1]:13700' } }), true)
  assert.equal(routeInternals.isLoopbackRequest({ ...base, headers: { host: 'evil.example' } }), false)
  assert.equal(routeInternals.isLoopbackRequest({ ...base, headers: { host: '127.0.0.1:13700', origin: 'http://127.0.0.1:13700' } }), true)
  assert.equal(routeInternals.isLoopbackRequest({ ...base, headers: { host: '127.0.0.1:13700', origin: 'http://127.0.0.1:13701' } }), false)
  assert.equal(routeInternals.isLoopbackRequest({ ...base, headers: { host: '127.0.0.1:13700', origin: 'javascript:alert(1)' } }), false)
  assert.equal(await routeInternals.requestRejection({ get() { return undefined } }, { ...base, socket: { remoteAddress: '192.168.1.5' } }), 403)
  assert.equal(await routeInternals.requestRejection({ get() { return undefined } }, base), undefined)
  assert.equal(await routeInternals.requestRejection({ get(name) { return name === 'connection' ? { async requestRejection() { return 403 } } : undefined } }, base), 403)
  assert.equal(await routeInternals.requestRejection({ get(name) { return name === 'connection' ? { requestRejection() { return undefined } } : undefined } }, base), undefined)
})
