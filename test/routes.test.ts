import { createServer, type Server } from 'node:http'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createHttpRoutes, ROUTE_PREFIX } from '../src/host/routes.ts'
import type { SkillCenterService } from '../src/core/service.ts'

let server: Server | undefined

afterEach(async () => {
  if (server !== undefined) await new Promise<void>((resolve) => server!.close(() => resolve()))
  server = undefined
})

async function start(routes: ReturnType<typeof createHttpRoutes>): Promise<string> {
  server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://test')
    const found = routes.find((route) => route.path === url.pathname)
    if (found === undefined) {
      res.statusCode = 404
      res.end('not found')
      return
    }
    void found.handler(req, res)
  })
  await new Promise<void>((resolve) => server!.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  if (address === null || typeof address === 'string') throw new Error('no test port')
  return `http://127.0.0.1:${address.port}`
}

describe('host routes', () => {
  it('routes real JSON requests to the shared service and maps failures', async () => {
    const service = {
      health: vi.fn(async () => ({ ok: true })),
      list: vi.fn(async (workspace?: string) => ({ workspaceId: workspace ?? 'default', skills: [] })),
      create: vi.fn(async (workspace: string | undefined, input: any) => ({ name: input.name, workspaceId: workspace })),
      update: vi.fn(async () => ({ revision: 'r2' })),
      read: vi.fn(async () => ({ skill: { name: 'alpha' } })),
    }
    const base = await start(createHttpRoutes(service as unknown as SkillCenterService))

    const health = await fetch(`${base}${ROUTE_PREFIX}/health`)
    expect(health.status).toBe(200)
    expect(await health.json()).toEqual({ ok: true })

    const list = await fetch(`${base}${ROUTE_PREFIX}/list?workspace=ws-2`)
    expect(list.status).toBe(200)
    expect(await list.json()).toEqual({ workspaceId: 'ws-2', skills: [] })

    const created = await fetch(`${base}${ROUTE_PREFIX}/create`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ workspaceId: 'ws-2', target: 'user', name: 'new-skill', description: 'New skill', body: '# Body' }),
    })
    expect(created.status).toBe(201)
    expect(await created.json()).toEqual({ name: 'new-skill', workspaceId: 'ws-2' })
    expect(service.create).toHaveBeenCalledWith('ws-2', {
      target: 'user', name: 'new-skill', description: 'New skill', body: '# Body',
    })

    const wrongMethod = await fetch(`${base}${ROUTE_PREFIX}/create`)
    expect(wrongMethod.status).toBe(405)

    const badJson = await fetch(`${base}${ROUTE_PREFIX}/update`, { method: 'POST', body: '{bad' })
    expect(badJson.status).toBe(400)
    expect(await badJson.json()).toMatchObject({ error: { code: 'INVALID_JSON' } })
  })
})
