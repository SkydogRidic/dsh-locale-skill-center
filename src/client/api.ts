import type {
  CreateSkillInput,
  ImportResponse,
  ListResponse,
  Locale,
  SkillDetail,
  TargetRoot,
  TrashItem,
} from '../core/types.ts'

const PREFIX = 'api/dsh-locale-skill-center'

export class ApiError extends Error {
  readonly code: string
  readonly status: number
  readonly details?: unknown

  constructor(code: string, message: string, status: number, details?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.status = status
    this.details = details
  }
}

function queryString(input: Record<string, string | undefined>): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(input)) {
    if (value !== undefined && value !== '') params.set(key, value)
  }
  const text = params.toString()
  return text === '' ? '' : `?${text}`
}

export class SkillCenterApi {
  private async request<T>(path: string, options: { method?: 'GET' | 'POST'; body?: unknown } = {}): Promise<T> {
    let response: Response
    try {
      response = await fetch(`${PREFIX}/${path}`, {
        method: options.method ?? 'GET',
        headers: options.body === undefined ? undefined : { 'content-type': 'application/json' },
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
      })
    } catch (error) {
      throw new ApiError('NETWORK_ERROR', error instanceof Error ? error.message : String(error), 0)
    }
    let body: unknown
    try {
      body = await response.json()
    } catch {
      body = undefined
    }
    if (!response.ok) {
      const error = body !== null && typeof body === 'object' ? (body as Record<string, unknown>).error : undefined
      const detail = error !== null && typeof error === 'object' ? error as Record<string, unknown> : undefined
      throw new ApiError(
        typeof detail?.code === 'string' ? detail.code : 'REQUEST_FAILED',
        typeof detail?.message === 'string' ? detail.message : `Request failed with status ${response.status}`,
        response.status,
        detail?.details,
      )
    }
    return body as T
  }

  list(workspaceId?: string): Promise<ListResponse> {
    return this.request(`list${queryString({ workspace: workspaceId })}`)
  }

  read(workspaceId: string | undefined, id: string): Promise<SkillDetail> {
    return this.request(`read${queryString({ workspace: workspaceId, id })}`)
  }

  create(workspaceId: string | undefined, input: CreateSkillInput): Promise<{ name: string; path: string; workspaceId: string }> {
    return this.request('create', { method: 'POST', body: { workspaceId, ...input } })
  }

  update(workspaceId: string | undefined, input: { id: string; expectedRevision: string; raw: string }): Promise<{ revision: string }> {
    return this.request('update', { method: 'POST', body: { workspaceId, ...input } })
  }

  setEnabled(workspaceId: string | undefined, id: string, enabled: boolean): Promise<{ revision: string; modelInvocable: boolean }> {
    return this.request('enable', { method: 'POST', body: { workspaceId, id, enabled } })
  }

  deleteSkill(workspaceId: string | undefined, id: string): Promise<TrashItem> {
    return this.request('delete', { method: 'POST', body: { workspaceId, id } })
  }

  localize(workspaceId: string | undefined, id: string, locale: Locale): Promise<{ name: string; summary: string; origin: 'automatic' | 'author' }> {
    return this.request('localize', { method: 'POST', body: { workspaceId, id, locale } })
  }

  saveLocalization(workspaceId: string | undefined, id: string, locale: Locale, name: string, summary: string): Promise<{ ok: true }> {
    return this.request('localization/save', { method: 'POST', body: { workspaceId, id, locale, name, summary } })
  }

  translateFull(workspaceId: string | undefined, id: string, locale: Locale): Promise<{ text: string; locale: Locale; cached: boolean; revision?: string }> {
    return this.request('translation/full', { method: 'POST', body: { workspaceId, id, locale } })
  }

  importDirectory(workspaceId: string | undefined, target: TargetRoot, sourceDir: string): Promise<ImportResponse> {
    return this.request('import/directory', { method: 'POST', body: { workspaceId, target, sourceDir } })
  }

  importZip(workspaceId: string | undefined, target: TargetRoot, fileName: string, base64: string): Promise<ImportResponse> {
    return this.request('import/zip', { method: 'POST', body: { workspaceId, target, fileName, base64 } })
  }

  trashList(): Promise<{ items: TrashItem[] }> {
    return this.request('trash/list')
  }

  restoreTrash(id: string): Promise<TrashItem> {
    return this.request('trash/restore', { method: 'POST', body: { id } })
  }

  purgeTrash(id: string): Promise<{ ok: true }> {
    return this.request('trash/purge', { method: 'POST', body: { id } })
  }
}
