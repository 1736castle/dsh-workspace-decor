/**
 * Move an existing workspace (and every registered workspace below it) into
 * another workspace's directory, then repoint the host registry.
 *
 * This module is deliberately framework-free. The HTTP adapter lives in
 * index.js; all safety decisions live here so they can be tested without a
 * browser or a running DSH host.
 */
import { constants as fsConstants } from 'node:fs'
import { access, lstat, realpath, rename, stat } from 'node:fs/promises'
import path from 'node:path'

export const MOVE_API_PATH = '/workspace-decor/move'
export const MOVE_HEADER = 'x-dsh-workspace-decor-move'

const WIN = process.platform === 'win32'

/** Errors safe to return to the browser: message is diagnostic, code drives localisation. */
export class WorkspaceMoveError extends Error {
  constructor(code, message, details = {}, cause) {
    super(message, cause === undefined ? undefined : { cause })
    this.name = 'WorkspaceMoveError'
    this.code = code
    this.details = details
  }
}

function comparable(value) {
  return WIN ? value.toLowerCase() : value
}

/** Same filesystem object, tolerating only the case differences Windows allows. */
export function samePath(a, b) {
  return comparable(path.resolve(a)) === comparable(path.resolve(b))
}

/** True for the directory itself and every path below it. */
export function insidePath(root, candidate) {
  if (!path.isAbsolute(root) || !path.isAbsolute(candidate)) return false
  const rel = path.relative(root, candidate)
  if (rel === '') return true
  return rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel)
}

function strictlyInside(root, candidate) {
  return insidePath(root, candidate) && !samePath(root, candidate)
}

const defaultIo = {
  realpath,
  stat: (value) => stat(value, { bigint: true }),
  lstat,
  rename,
  access: (value, mode) => access(value, mode),
}

function isDirectory(value) {
  return value !== undefined && value !== null && typeof value.isDirectory === 'function' && value.isDirectory()
}

function requireId(value, field) {
  if (typeof value !== 'string' || value.length === 0 || value.length > 256 || /[\0\r\n]/.test(value)) {
    throw new WorkspaceMoveError('E_BAD_REQUEST', `${field} must be a non-empty workspace id`)
  }
  return value
}

function supportedRegistry(registry) {
  return registry !== undefined && registry !== null &&
    registry.entities instanceof Map && registry.table !== undefined && registry.table !== null &&
    typeof registry.table.get === 'function' && typeof registry.table.update === 'function'
}

function currentRecord(registry, id, role) {
  const entity = registry.entities.get(id)
  if (entity === undefined) throw new WorkspaceMoveError('E_WORKSPACE_NOT_FOUND', `${role} workspace '${id}' is not registered`, { role, id })
  const record = registry.table.get(id)
  if (record === undefined || record === null || typeof record.path !== 'string' || !path.isAbsolute(record.path)) {
    throw new WorkspaceMoveError('E_REGISTRY_INCONSISTENT', `${role} workspace '${id}' has no usable registry record`, { role, id })
  }
  if (entity.record !== undefined && (typeof entity.record?.path !== 'string' || !samePath(entity.record.path, record.path))) {
    throw new WorkspaceMoveError('E_REGISTRY_INCONSISTENT', `${role} workspace '${id}' entity and table disagree`, { role, id })
  }
  return { entity, record }
}

async function checkedDirectory(io, raw, role) {
  if (typeof raw !== 'string' || raw.length === 0 || raw.includes('\0') || !path.isAbsolute(raw)) {
    throw new WorkspaceMoveError(`E_${role}_PATH_UNSUPPORTED`, `${role.toLowerCase()} workspace has no local absolute directory path`)
  }
  if (samePath(path.dirname(raw), raw)) {
    throw new WorkspaceMoveError('E_ROOT_UNSUPPORTED', `${role.toLowerCase()} workspace is a filesystem root`)
  }
  let real
  try {
    real = await io.realpath(raw)
  } catch (error) {
    throw new WorkspaceMoveError(
      role === 'SOURCE' ? 'E_SOURCE_MISSING' : 'E_TARGET_MISSING',
      `${role.toLowerCase()} workspace directory is missing or cannot be resolved`,
      { osCode: error?.code },
      error,
    )
  }
  let info
  try {
    info = await io.stat(real)
  } catch (error) {
    throw new WorkspaceMoveError(`E_${role}_MISSING`, `${role.toLowerCase()} workspace directory cannot be read`, { osCode: error?.code }, error)
  }
  if (!isDirectory(info)) {
    throw new WorkspaceMoveError(`E_${role}_NOT_DIRECTORY`, `${role.toLowerCase()} workspace path is not a directory`)
  }
  if (!samePath(real, raw)) {
    // A symlink, junction, subst drive or a folder swapped after registration:
    // renaming the recorded spelling would not necessarily move the same tree.
    throw new WorkspaceMoveError(
      role === 'SOURCE' ? 'E_SOURCE_PATH_CHANGED' : 'E_TARGET_PATH_CHANGED',
      `${role.toLowerCase()} workspace directory no longer resolves to its registered path`,
      { registered: raw, resolved: real },
    )
  }
  return { real, info }
}

function activityIsNonEmpty(value) {
  if (Array.isArray(value)) return value.length > 0
  return value !== undefined && value !== null && value !== false
}

/**
 * Ask DSH's own session providers whether any session under any workspace
 * being moved is still active. The archive implementation uses the same
 * waterfall; failures fail closed rather than moving an in-use directory.
 */
async function assertNoActiveSessions(ctx, plan) {
  if (ctx === undefined || ctx === null || typeof ctx.waterfall !== 'function') {
    throw new WorkspaceMoveError('E_UNSUPPORTED', 'the running DSH does not expose workspace session activity checks')
  }
  const ids = new Set()
  for (const move of plan.moves) for (const id of move.record.sessionIds ?? []) ids.add(id)

  let sessions
  try {
    sessions = typeof ctx.get === 'function' ? ctx.get('sessions') : undefined
  } catch (error) {
    throw new WorkspaceMoveError('E_ACTIVITY_UNAVAILABLE', 'cannot read DSH sessions for the activity check', {}, error)
  }
  if (sessions !== undefined && sessions !== null) {
    if (typeof sessions.list !== 'function') {
      throw new WorkspaceMoveError('E_ACTIVITY_UNAVAILABLE', 'the DSH sessions service cannot be listed')
    }
    let list
    try {
      list = sessions.list()
    } catch (error) {
      throw new WorkspaceMoveError('E_ACTIVITY_UNAVAILABLE', 'cannot list DSH sessions for the activity check', {}, error)
    }
    if (!Array.isArray(list)) throw new WorkspaceMoveError('E_ACTIVITY_UNAVAILABLE', 'the DSH sessions service returned an unexpected listing')
    for (const session of list) {
      const header = session?.header
      if (header === undefined || header === null || typeof header.id !== 'string') continue
      if (typeof header.cwd !== 'string' || header.cwd.length === 0) continue
      if (plan.moves.some((move) => insidePath(move.oldPath, header.cwd))) ids.add(header.id)
    }
  }

  for (const sessionId of ids) {
    let active
    try {
      active = await ctx.waterfall('workspace/session-activity', { sessionId }, () => [])
    } catch (error) {
      throw new WorkspaceMoveError('E_ACTIVITY_UNAVAILABLE', `cannot confirm whether session '${sessionId}' is still running`, {}, error)
    }
    if (activityIsNonEmpty(active)) {
      throw new WorkspaceMoveError('E_ACTIVE', 'a session inside the workspace to move is still running or awaiting your reply', { sessionId })
    }
  }
}

/**
 * Side-effect-free validation. Returns the complete move plan including each
 * descendant's old and new registered path.
 */
export async function planWorkspaceMove({ registry, ctx, sourceId, targetId, expectedSourcePath, io = defaultIo } = {}) {
  requireId(sourceId, 'sourceId')
  requireId(targetId, 'targetId')
  if (!supportedRegistry(registry)) throw new WorkspaceMoveError('E_UNSUPPORTED', 'the running DSH workspace registry does not expose the update capability this plugin needs')
  if (sourceId === targetId) throw new WorkspaceMoveError('E_TARGET_SELF', 'a workspace cannot be moved into itself')

  const source = currentRecord(registry, sourceId, 'SOURCE')
  const target = currentRecord(registry, targetId, 'TARGET')
  if (samePath(source.record.path, target.record.path)) throw new WorkspaceMoveError('E_TARGET_SELF', 'a workspace cannot be moved into itself')
  if (expectedSourcePath !== undefined) {
    if (typeof expectedSourcePath !== 'string' || expectedSourcePath.length === 0 || expectedSourcePath.includes('\0') || !path.isAbsolute(expectedSourcePath)) {
      throw new WorkspaceMoveError('E_BAD_REQUEST', 'expectedSourcePath must be the absolute path returned by the preview')
    }
    if (!samePath(source.record.path, expectedSourcePath)) {
      throw new WorkspaceMoveError('E_STALE_PREVIEW', 'the workspace moved or changed after you reviewed the destination; nothing was changed')
    }
  }

  const sourceDir = await checkedDirectory(io, source.record.path, 'SOURCE')
  const targetDir = await checkedDirectory(io, target.record.path, 'TARGET')
  const oldSource = source.record.path
  const oldTarget = target.record.path
  if (insidePath(oldSource, oldTarget)) {
    throw new WorkspaceMoveError('E_TARGET_INSIDE_SOURCE', 'the destination workspace is the source itself or one of its descendants', { path: oldTarget })
  }
  if (samePath(path.dirname(oldSource), oldTarget)) {
    throw new WorkspaceMoveError('E_ALREADY_CHILD', 'the workspace is already directly inside the selected parent', { parentPath: oldTarget })
  }

  const baseName = path.basename(oldSource)
  if (!baseName || baseName === '.' || baseName === '..') throw new WorkspaceMoveError('E_SOURCE_PATH_UNSUPPORTED', 'cannot derive a destination name from the source directory')
  const destPath = path.join(oldTarget, baseName)
  if (!samePath(path.dirname(destPath), oldTarget) || !strictlyInside(oldTarget, destPath)) {
    throw new WorkspaceMoveError('E_SOURCE_PATH_UNSUPPORTED', 'the destination is not directly below the selected parent')
  }
  if (samePath(destPath, oldSource)) throw new WorkspaceMoveError('E_ALREADY_CHILD', 'the workspace is already directly inside the selected parent', { parentPath: oldTarget })

  let destExists = false
  try {
    await io.lstat(destPath)
    destExists = true
  } catch (error) {
    if (error?.code !== 'ENOENT') {
      throw new WorkspaceMoveError('E_DEST_UNAVAILABLE', 'cannot check whether the destination name is free', { osCode: error?.code }, error)
    }
  }
  if (destExists) throw new WorkspaceMoveError('E_DEST_CONFLICT', 'a file or folder with the same name already exists in the destination workspace', { name: baseName })

  if (sourceDir.info.dev !== undefined && targetDir.info.dev !== undefined && sourceDir.info.dev !== targetDir.info.dev) {
    throw new WorkspaceMoveError('E_CROSS_DEVICE', 'the source and destination are on different volumes; this move is refused rather than silently copying data', { name: baseName })
  }
  // A read-only target makes the rename fail on Windows; detecting it in the
  // preview gives the user a specific reason before any change is attempted.
  if (typeof io.access === 'function') {
    try {
      await io.access(targetDir.real, fsConstants.W_OK)
    } catch (error) {
      throw new WorkspaceMoveError('E_TARGET_NOT_WRITABLE', 'the destination workspace directory is not writable', { osCode: error?.code }, error)
    }
  }

  const moves = [{
    id: sourceId,
    isRoot: true,
    entity: source.entity,
    record: source.record,
    title: typeof source.record.title === 'string' ? source.record.title : baseName,
    oldPath: oldSource,
    newPath: destPath,
  }]
  for (const [id, entity] of registry.entities) {
    if (id === sourceId) continue
    if (!strictlyInside(oldSource, entity?.record?.path ?? '')) continue
    const checked = currentRecord(registry, id, 'DESCENDANT')
    const relative = path.relative(oldSource, checked.record.path)
    const newPath = path.resolve(destPath, relative)
    if (!insidePath(destPath, newPath) || !isSafeRelative(relative)) {
      throw new WorkspaceMoveError('E_REGISTRY_INCONSISTENT', `cannot derive a destination for nested workspace '${id}'`, { id })
    }
    moves.push({
      id,
      isRoot: false,
      entity: checked.entity,
      record: checked.record,
      title: typeof checked.record.title === 'string' ? checked.record.title : path.basename(checked.record.path),
      oldPath: checked.record.path,
      newPath,
    })
  }
  moves.sort((left, right) => {
    if (left.isRoot !== right.isRoot) return left.isRoot ? -1 : 1
    return left.oldPath.length - right.oldPath.length
  })
  const ids = new Set(moves.map((move) => move.id))
  const newPaths = moves.map((move) => move.newPath)
  for (const [id, entity] of registry.entities) {
    if (ids.has(id)) continue
    const candidate = entity?.record?.path
    if (typeof candidate !== 'string') continue
    if (newPaths.some((newPath) => samePath(newPath, candidate))) {
      throw new WorkspaceMoveError('E_DEST_REGISTERED', 'another workspace is already registered at the destination path', { id })
    }
  }

  const plan = {
    registry,
    ctx,
    sourceId,
    targetId,
    sourcePath: oldSource,
    destPath,
    sourceTitle: moves[0].title,
    targetTitle: typeof target.record.title === 'string' ? target.record.title : path.basename(oldTarget),
    targetPath: oldTarget,
    moves,
  }
  await assertNoActiveSessions(ctx, plan)
  return plan
}

function isSafeRelative(relative) {
  return relative === '' || (relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative))
}

/** Browser-safe plan view: no entity objects or filesystem internals. */
export function publicPlan(plan) {
  return {
    sourceId: plan.sourceId,
    targetId: plan.targetId,
    sourceTitle: plan.sourceTitle,
    targetTitle: plan.targetTitle,
    sourcePath: plan.sourcePath,
    destPath: plan.destPath,
    nestedCount: plan.moves.length - 1,
    moves: plan.moves.map((move) => ({ id: move.id, title: move.title, oldPath: move.oldPath, newPath: move.newPath })),
  }
}

function rememberMovedSessionPaths(registry, moves) {
  if (!(registry.sessionPaths instanceof Map)) return
  for (const move of moves) {
    for (const sessionId of move.record.sessionIds ?? []) {
      const indexed = registry.sessionPaths.get(sessionId)
      if (typeof indexed !== 'string') continue
      if (!moves.some((old) => insidePath(old.oldPath, indexed))) continue
      registry.sessionPaths.delete(sessionId)
      if (registry.missingSessionPaths instanceof Set) registry.missingSessionPaths.add(sessionId)
      if (registry.invalidSessionPaths instanceof Map) registry.invalidSessionPaths.delete(sessionId)
    }
  }
}

/**
 * Execute one confirmed move inside DSH's own registry operation queue.
 * The folder is renamed first; registry repointing failures roll the folder
 * back. A rollback that itself fails is reported explicitly and never hidden.
 */
export async function moveWorkspace({ registry, ctx, sourceId, targetId, expectedSourcePath, io = defaultIo } = {}) {
  if (typeof registry?.enqueueOperation !== 'function') {
    throw new WorkspaceMoveError('E_UNSUPPORTED', 'the running DSH workspace registry has no serialized operations queue')
  }
  return await registry.enqueueOperation(async () => {
    const plan = await planWorkspaceMove({ registry, ctx, sourceId, targetId, expectedSourcePath, io })
    try {
      await io.rename(plan.sourcePath, plan.destPath)
    } catch (error) {
      throw new WorkspaceMoveError('E_MOVE_FAILED', `could not move the workspace folder inside '${plan.targetTitle}'`, { osCode: error?.code }, error)
    }

    const committed = []
    try {
      for (const move of plan.moves) {
        const updated = await registry.table.update(move.id, (current) => {
          if (current === undefined || current === null || typeof current.path !== 'string') {
            throw new WorkspaceMoveError('E_REGISTRY_CHANGED', `workspace '${move.id}' disappeared while it was being moved`)
          }
          if (!samePath(current.path, move.oldPath)) {
            throw new WorkspaceMoveError('E_REGISTRY_CHANGED', `workspace '${move.id}' changed while it was being moved`)
          }
          const next = { ...current, path: move.newPath, updatedAt: new Date().toISOString() }
          move.updatedRecord = next
          return next
        })
        const accepted = updated ?? move.updatedRecord
        if (accepted === undefined || accepted === null || typeof accepted.path !== 'string' || !samePath(accepted.path, move.newPath)) {
          throw new WorkspaceMoveError('E_REGISTRY_CHANGED', `DSH did not confirm the new path for workspace '${move.id}'`)
        }
        move.entity.record = accepted
        committed.push(move)
      }
    } catch (error) {
      return await rollbackAfterFailure({ registry, io, plan, committed, error })
    }

    try {
      rememberMovedSessionPaths(registry, plan.moves)
    } catch (error) {
      // The old cwd in session headers is intentionally kept (it lets DSH
      // recover membership on restart), so a failure here is non-fatal.
      ctx?.logger?.warn?.(`workspace-decor: session path index refresh after move failed: ${String(error)}`)
    }
    const result = publicPlan(plan)
    return { ...result, movedCount: plan.moves.length, nestedCount: plan.moves.length - 1, finalPath: plan.destPath }
  })
}

async function rollbackAfterFailure({ registry, io, plan, committed, error }) {
  const failures = []
  for (const move of [...committed].reverse()) {
    try {
      const original = move.record
      const restored = await registry.table.update(move.id, (current) => {
        if (current === undefined || current === null) throw new Error(`workspace '${move.id}' disappeared during rollback`)
        return { ...original }
      })
      const accepted = restored ?? original
      if (!accepted || typeof accepted.path !== 'string' || !samePath(accepted.path, original.path)) {
        throw new Error(`DSH did not confirm restoring workspace '${move.id}'`)
      }
      move.entity.record = accepted
    } catch (rollbackError) {
      failures.push({ operation: 'restore-workspace', id: move.id, message: String(rollbackError?.message ?? rollbackError) })
    }
  }
  if (failures.length > 0) {
    // Do not move the folder out from under registry records that still point
    // at its new location. The caller gets both failures for a manual repair.
    throw new WorkspaceMoveError('E_ROLLBACK_FAILED', 'the move failed and DSH workspace records could not all be restored; files were left at the destination to match the remaining records', {
      stage: error instanceof WorkspaceMoveError ? error.code : 'E_REGISTRY_UPDATE_FAILED',
      failures,
      destinationPath: plan.destPath,
    }, error)
  }
  try {
    await io.rename(plan.destPath, plan.sourcePath)
  } catch (rollbackError) {
    throw new WorkspaceMoveError('E_ROLLBACK_FAILED', 'the move failed; workspace records were restored but the folder could not be moved back to its original path', {
      stage: error instanceof WorkspaceMoveError ? error.code : 'E_REGISTRY_UPDATE_FAILED',
      failures: [{ operation: 'restore-folder', from: plan.destPath, to: plan.sourcePath, message: String(rollbackError?.message ?? rollbackError) }],
      destinationPath: plan.destPath,
      originalPath: plan.sourcePath,
    }, error)
  }
  if (error instanceof WorkspaceMoveError) throw error
  throw new WorkspaceMoveError('E_REGISTRY_FAILED', 'DSH rejected the workspace path update; the folder was moved back', {}, error)
}

/** Translate an exception into a bounded public error body. */
export function publicError(error) {
  if (error instanceof WorkspaceMoveError) {
    return { code: error.code, message: error.message, details: error.details ?? {} }
  }
  return { code: 'E_INTERNAL', message: error?.message ? String(error.message) : 'unexpected move error', details: {} }
}
