import type { IncomingMessage, ServerResponse } from 'node:http'
import { SkillCenterError, toPublicError } from '../core/errors.ts'
import type { SkillCenterService } from '../core/service.ts'

export const ROUTE_PREFIX = '/api/dsh-locale-skill-center'

const BODY_LIMIT = 2 * 1024 * 1024
const IMPORT_BODY_LIMIT = 40 * 1024 * 1024

export interface NamedHttpRoute {
  kind: 'exact'
  path: string
  handler: (req: IncomingMessage, res: ServerResponse) => void | Promise<void>
}

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  if (res.headersSent) return
  const body = JSON.stringify(payload)
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.setHeader('content-length', Buffer.byteLength(body).toString())
  res.end(body)
}

function methodNotAllowed(res: ServerResponse, allowed: string): void {
  res.setHeader('allow', allowed)
  sendJson(res, 405, { error: { code: 'METHOD_NOT_ALLOWED', message: `method not allowed; use ${allowed}` } })
}

async function readJson(req: IncomingMessage, maxBytes: number): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = []
  let total = 0
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    total += buffer.byteLength
    if (total > maxBytes) {
      throw new SkillCenterError('BODY_TOO_LARGE', `request body exceeds ${Math.round(maxBytes / 1024 / 1024)} MiB`, 413)
    }
    chunks.push(buffer)
  }
  if (chunks.length === 0) return {}
  let parsed: unknown
  try {
    parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    throw new SkillCenterError('INVALID_JSON', 'request body is not valid JSON', 400)
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new SkillCenterError('INVALID_JSON', 'request body must be a JSON object', 400)
  }
  return parsed as Record<string, unknown>
}

function query(url: URL, name: string): string | undefined {
  const value = url.searchParams.get(name)
  return value === null || value === '' ? undefined : value
}

function stringField(body: Record<string, unknown>, name: string, optional = false): string | undefined {
  const value = body[name]
  if (value === undefined && optional) return undefined
  if (typeof value !== 'string' || value === '') {
    throw new SkillCenterError('INVALID_ARGUMENT', `${name} must be a non-empty string`, 400)
  }
  return value
}

function wrap(
  method: 'GET' | 'POST',
  run: (req: IncomingMessage, res: ServerResponse, url: URL) => Promise<void> | void,
  logger?: { warn?: (error: unknown) => void },
): (req: IncomingMessage, res: ServerResponse) => Promise<void> {
  return async (req, res) => {
    if (req.method !== method) {
      methodNotAllowed(res, method)
      return
    }
    const url = new URL(req.url ?? '/', 'http://localhost')
    try {
      await run(req, res, url)
    } catch (error) {
      if (!(error instanceof SkillCenterError)) logger?.warn?.(error)
      const detail = toPublicError(error)
      if (!(error instanceof SkillCenterError)) {
        sendJson(res, 500, { error: { code: 'INTERNAL_ERROR', message: 'The skill center could not complete that operation.' } })
        return
      }
      sendJson(res, detail.status, detail.body)
    }
  }
}

export function createHttpRoutes(
  service: SkillCenterService,
  logger?: { warn?: (error: unknown) => void },
): NamedHttpRoute[] {
  const route = (name: string): string => `${ROUTE_PREFIX}/${name}`
  const routes: NamedHttpRoute[] = [
    {
      kind: 'exact',
      path: route('health'),
      handler: wrap('GET', async (_req, res) => {
        sendJson(res, 200, await service.health())
      }, logger),
    },
    {
      kind: 'exact',
      path: route('list'),
      handler: wrap('GET', async (_req, res, url) => {
        sendJson(res, 200, await service.list(query(url, 'workspace')))
      }, logger),
    },
    {
      kind: 'exact',
      path: route('read'),
      handler: wrap('GET', async (_req, res, url) => {
        const id = query(url, 'id')
        if (id === undefined) throw new SkillCenterError('SKILL_ID_REQUIRED', 'id is required', 400)
        sendJson(res, 200, await service.read(query(url, 'workspace'), id))
      }, logger),
    },
    {
      kind: 'exact',
      path: route('create'),
      handler: wrap('POST', async (req, res) => {
        const body = await readJson(req, BODY_LIMIT)
        const result = await service.create(typeof body.workspaceId === 'string' ? body.workspaceId : undefined, {
          target: stringField(body, 'target') as any,
          name: stringField(body, 'name')!,
          description: stringField(body, 'description')!,
          ...(typeof body.whenToUse === 'string' ? { whenToUse: body.whenToUse } : {}),
          body: typeof body.body === 'string' ? body.body : '',
        })
        sendJson(res, 201, result)
      }, logger),
    },
    {
      kind: 'exact',
      path: route('update'),
      handler: wrap('POST', async (req, res) => {
        const body = await readJson(req, BODY_LIMIT)
        sendJson(res, 200, await service.update(
          typeof body.workspaceId === 'string' ? body.workspaceId : undefined,
          {
            id: stringField(body, 'id')!,
            expectedRevision: stringField(body, 'expectedRevision')!,
            raw: stringField(body, 'raw')!,
          },
        ))
      }, logger),
    },
    {
      kind: 'exact',
      path: route('enable'),
      handler: wrap('POST', async (req, res) => {
        const body = await readJson(req, BODY_LIMIT)
        if (typeof body.enabled !== 'boolean') {
          throw new SkillCenterError('INVALID_ARGUMENT', 'enabled must be true or false', 400)
        }
        sendJson(res, 200, await service.setEnabled(
          typeof body.workspaceId === 'string' ? body.workspaceId : undefined,
          stringField(body, 'id')!,
          body.enabled,
        ))
      }, logger),
    },
    {
      kind: 'exact',
      path: route('delete'),
      handler: wrap('POST', async (req, res) => {
        const body = await readJson(req, BODY_LIMIT)
        sendJson(res, 200, await service.deleteSkill(
          typeof body.workspaceId === 'string' ? body.workspaceId : undefined,
          stringField(body, 'id')!,
        ))
      }, logger),
    },
    {
      kind: 'exact',
      path: route('localize'),
      handler: wrap('POST', async (req, res) => {
        const body = await readJson(req, BODY_LIMIT)
        sendJson(res, 200, await service.localize(
          typeof body.workspaceId === 'string' ? body.workspaceId : undefined,
          stringField(body, 'id')!,
          stringField(body, 'locale') as any,
        ))
      }, logger),
    },
    {
      kind: 'exact',
      path: route('localization/save'),
      handler: wrap('POST', async (req, res) => {
        const body = await readJson(req, BODY_LIMIT)
        await service.saveLocalization(
          typeof body.workspaceId === 'string' ? body.workspaceId : undefined,
          stringField(body, 'id')!,
          {
            locale: stringField(body, 'locale') as any,
            name: typeof body.name === 'string' ? body.name : '',
            summary: typeof body.summary === 'string' ? body.summary : '',
          },
        )
        sendJson(res, 200, { ok: true })
      }, logger),
    },
    {
      kind: 'exact',
      path: route('translation/full'),
      handler: wrap('POST', async (req, res) => {
        const body = await readJson(req, BODY_LIMIT)
        sendJson(res, 200, await service.translateFull(
          typeof body.workspaceId === 'string' ? body.workspaceId : undefined,
          stringField(body, 'id')!,
          stringField(body, 'locale') as any,
        ))
      }, logger),
    },
    {
      kind: 'exact',
      path: route('import/directory'),
      handler: wrap('POST', async (req, res) => {
        const body = await readJson(req, BODY_LIMIT)
        sendJson(res, 200, await service.importDirectory(
          typeof body.workspaceId === 'string' ? body.workspaceId : undefined,
          stringField(body, 'target') as any,
          stringField(body, 'sourceDir')!,
        ))
      }, logger),
    },
    {
      kind: 'exact',
      path: route('import/zip'),
      handler: wrap('POST', async (req, res) => {
        const body = await readJson(req, IMPORT_BODY_LIMIT)
        sendJson(res, 200, await service.importZip(
          typeof body.workspaceId === 'string' ? body.workspaceId : undefined,
          stringField(body, 'target') as any,
          typeof body.fileName === 'string' ? body.fileName : 'archive.zip',
          stringField(body, 'base64')!,
        ))
      }, logger),
    },
    {
      kind: 'exact',
      path: route('trash/list'),
      handler: wrap('GET', async (_req, res) => {
        sendJson(res, 200, { items: await service.listTrash() })
      }, logger),
    },
    {
      kind: 'exact',
      path: route('trash/restore'),
      handler: wrap('POST', async (req, res) => {
        const body = await readJson(req, BODY_LIMIT)
        sendJson(res, 200, await service.restoreTrash(stringField(body, 'id')!))
      }, logger),
    },
    {
      kind: 'exact',
      path: route('trash/purge'),
      handler: wrap('POST', async (req, res) => {
        const body = await readJson(req, BODY_LIMIT)
        await service.purgeTrash(stringField(body, 'id')!)
        sendJson(res, 200, { ok: true })
      }, logger),
    },
  ]
  return routes
}
