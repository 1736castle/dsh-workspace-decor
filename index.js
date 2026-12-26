/**
 * Host half of dsh-workspace-decor (version 0.11.0).
 *
 * The browser code owns colours, icons and dialogs. This half adds one
 * loopback-only JSON route used by the "Move to another workspace…" dialog:
 *
 *   GET  /workspace-decor/move  -> capability/health probe
 *   POST /workspace-decor/move  -> { action: 'preview' | 'move', sourceId, targetId }
 *
 * The route never accepts filesystem paths from the browser. Both workspace
 * ids are resolved against DSH's own registry; see lib/move-workspace.js for
 * the transaction and its rollback rules.
 */
import {
  MOVE_API_PATH,
  MOVE_HEADER,
  WorkspaceMoveError,
  moveWorkspace,
  planWorkspaceMove,
  publicError,
  publicPlan,
} from './lib/move-workspace.js'

const MAX_BODY_BYTES = 64 * 1024
const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]', '::1'])
const LOOPBACK_ADDRESSES = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1'])

function readService(context, key) {
  try {
    const value = typeof context?.get === 'function' ? context.get(key) : undefined
    if (value !== undefined) return value
  } catch {}
  return context?.[key]
}

function isLoopbackRequest(req) {
  const address = req?.socket?.remoteAddress
  if (typeof address !== 'string' || !LOOPBACK_ADDRESSES.has(address)) return false
  const rawHost = req?.headers?.host
  if (typeof rawHost !== 'string' || rawHost.length === 0) return false
  let hostUrl
  try {
    hostUrl = new URL(`http://${rawHost}`)
  } catch {
    return false
  }
  if (!LOOPBACK_HOSTS.has(hostUrl.hostname.toLowerCase()) || hostUrl.username || hostUrl.password) return false
  if (String(req.headers['sec-fetch-site'] ?? '').toLowerCase() === 'cross-site') return false
  const origin = req.headers.origin
  if (origin !== undefined) {
    try {
      const originUrl = new URL(origin)
      if (originUrl.protocol !== 'http:' && originUrl.protocol !== 'https:') return false
      if (originUrl.host.toLowerCase() !== hostUrl.host.toLowerCase()) return false
    } catch {
      return false
    }
  }
  return true
}

/**
 * Prefer the host's own request fence. The loopback rules are a deliberate
 * secondary check for runtimes that do not expose a `connection` service.
 */
async function requestRejection(context, req) {
  const connection = readService(context, 'connection')
  if (connection !== undefined && connection !== null && typeof connection.requestRejection === 'function') {
    try {
      let verdict = connection.requestRejection(req)
      if (verdict !== undefined && verdict !== null && typeof verdict.then === 'function') verdict = await verdict
      if (typeof verdict === 'number') return verdict >= 400 ? verdict : undefined
      if (verdict !== undefined && verdict !== null && verdict !== false) return 403
    } catch {
      return 403
    }
  }
  return isLoopbackRequest(req) ? undefined : 403
}

function sendJson(res, status, body) {
  const payload = JSON.stringify(body)
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.setHeader('referrer-policy', 'no-referrer')
  res.setHeader('x-content-type-options', 'nosniff')
  res.setHeader('content-length', Buffer.byteLength(payload))
  res.end(payload)
}

function failure(res, status, error) {
  sendJson(res, status, { ok: false, error: publicError(error) })
}

async function readJsonBody(req) {
  let size = 0
  const chunks = []
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    size += buffer.length
    if (size > MAX_BODY_BYTES) throw new WorkspaceMoveError('E_PAYLOAD_TOO_LARGE', 'request body exceeds the 64 KiB limit')
    chunks.push(buffer)
  }
  if (size === 0) throw new WorkspaceMoveError('E_BAD_REQUEST', 'request body must be JSON')
  let body
  try {
    body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    throw new WorkspaceMoveError('E_BAD_REQUEST', 'request body is not valid JSON')
  }
  if (body === null || typeof body !== 'object' || Array.isArray(body)) throw new WorkspaceMoveError('E_BAD_REQUEST', 'request body must be a JSON object')
  return body
}

function statusFor(code) {
  switch (code) {
    case 'E_BAD_REQUEST': return 400
    case 'E_HEADER_REQUIRED': return 400
    case 'E_PAYLOAD_TOO_LARGE': return 413
    case 'E_TARGET_NOT_WRITABLE': return 403
    case 'E_WORKSPACE_NOT_FOUND':
    case 'E_SOURCE_MISSING':
    case 'E_TARGET_MISSING': return 404
    case 'E_UNSUPPORTED': return 501
    case 'E_MOVE_FAILED':
    case 'E_REGISTRY_CHANGED':
    case 'E_REGISTRY_INCONSISTENT':
    case 'E_REGISTRY_FAILED':
    case 'E_REGISTRY_BAD_RESULT': return 409
    case 'E_ROLLBACK_FAILED':
    case 'E_INTERNAL':
    case 'E_ACTIVITY_UNAVAILABLE':
    case 'E_DEST_UNAVAILABLE': return 500
    default: return 409
  }
}

/**
 * The route object is exported for focused tests; production always mounts
 * it through webServer.register inside apply().
 */
export function makeMoveRoute(context) {
  return {
    kind: 'exact',
    path: MOVE_API_PATH,
    handler: async (req, res) => {
      const rejection = await requestRejection(context, req)
      if (rejection !== undefined) {
        sendJson(res, rejection, { ok: false, error: { code: 'E_UNTRUSTED', message: 'request rejected by the host trust fence', details: {} } })
        return
      }
      if (req.method === 'GET') {
        sendJson(res, 200, { ok: true, data: { service: 'dsh-workspace-decor-move', apiVersion: 1, pluginVersion: '0.11.0' } })
        return
      }
      if (req.method !== 'POST') {
        res.setHeader('allow', 'GET, POST')
        failure(res, 405, new WorkspaceMoveError('E_BAD_REQUEST', 'method not allowed'))
        return
      }
      if (req.headers[MOVE_HEADER] !== '1') {
        failure(res, 400, new WorkspaceMoveError('E_HEADER_REQUIRED', `POST requires the ${MOVE_HEADER}: 1 header`))
        return
      }
      const contentType = String(req.headers['content-type'] ?? '').toLowerCase()
      if (!contentType.startsWith('application/json')) {
        failure(res, 415, new WorkspaceMoveError('E_BAD_REQUEST', 'content-type must be application/json'))
        return
      }
      try {
        const body = await readJsonBody(req)
        if (body.action !== 'preview' && body.action !== 'move') {
          throw new WorkspaceMoveError('E_BAD_REQUEST', "action must be 'preview' or 'move'")
        }
        if (typeof body.sourceId !== 'string' || typeof body.targetId !== 'string') {
          throw new WorkspaceMoveError('E_BAD_REQUEST', 'sourceId and targetId must be strings')
        }
        const registry = readService(context, 'workspaceRegistry')
        if (body.action === 'preview') {
          const plan = await planWorkspaceMove({ registry, ctx: context, sourceId: body.sourceId, targetId: body.targetId })
          sendJson(res, 200, { ok: true, data: publicPlan(plan) })
          return
        }
        if (typeof body.expectedSourcePath !== 'string') {
          throw new WorkspaceMoveError('E_BAD_REQUEST', 'move requires expectedSourcePath from the preview')
        }
        const result = await moveWorkspace({
          registry,
          ctx: context,
          sourceId: body.sourceId,
          targetId: body.targetId,
          expectedSourcePath: body.expectedSourcePath,
        })
        sendJson(res, 200, { ok: true, data: result })
      } catch (error) {
        failure(res, statusFor(error?.code), error)
      }
    },
  }
}

export function apply(ctx) {
  ctx.effect(() => {
    const mount = (scoped) => {
      const webServer = readService(scoped, 'webServer') ?? readService(ctx, 'webServer')
      if (webServer === undefined || webServer === null || typeof webServer.register !== 'function') return undefined
      try {
        return webServer.register(makeMoveRoute(scoped))
      } catch (error) {
        try { ctx.logger?.warn?.(`workspace-decor: could not register the move route: ${String(error)}`) } catch {}
        return undefined
      }
    }
    if (typeof ctx.inject === 'function') {
      try {
        return ctx.inject(['webServer'], (scoped) => mount(scoped))
      } catch {
        return undefined
      }
    }
    try {
      return mount(ctx)
    } catch {
      return undefined
    }
  }, 'dsh-workspace-decor: workspace move route')
}

export const __test = {
  isLoopbackRequest,
  requestRejection,
  readJsonBody,
  statusFor,
  MOVE_API_PATH,
  MOVE_HEADER,
}
