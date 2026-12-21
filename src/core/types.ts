export const LOCALES = ['zh', 'en', 'ja', 'es', 'fr', 'de', 'ru', 'pt'] as const

export type Locale = (typeof LOCALES)[number]

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (LOCALES as readonly string[]).includes(value)
}

export type TargetRoot = 'user' | 'shared' | 'project'

export const TARGET_ROOTS: readonly TargetRoot[] = ['user', 'shared', 'project']

export function isTargetRoot(value: unknown): value is TargetRoot {
  return typeof value === 'string' && (TARGET_ROOTS as readonly string[]).includes(value)
}

export interface WorkspaceInfo {
  id: string
  title: string
  path: string
}

export interface LocalizedText {
  name: string
  summary: string
}

export type TranslationOrigin = 'author' | 'automatic'

export interface TranslationRecord extends LocalizedText {
  origin: TranslationOrigin
}

export type TranslationMap = Partial<Record<Locale, TranslationRecord>>

export type SkillFileState = 'writable' | 'readonly' | 'virtual'

export interface SkillListItem {
  id: string
  name: string
  description: string
  whenToUse?: string
  source: string
  provider: string
  path?: string
  fileState: SkillFileState
  linked: boolean
  modelInvocable: boolean
  userInvocable: boolean
  revision?: string
  descriptionHash: string
  translations: TranslationMap
}

export interface SkillDetail {
  skill: SkillListItem
  raw?: string
  body?: string
  frontmatter?: Record<string, unknown>
}

export interface TranslationAvailability {
  available: boolean
  provider?: string
  model?: string
  reason?: string
}

export interface ListResponse {
  workspaceId: string
  workspace: WorkspaceInfo
  workspaces: WorkspaceInfo[]
  skills: SkillListItem[]
  complete: boolean
  translation: TranslationAvailability
}

export type ImportStatus = 'imported' | 'skipped' | 'failed'

export interface ImportResultItem {
  name?: string
  path?: string
  status: ImportStatus
  reason?: string
}

export interface ImportResponse {
  imported: number
  skipped: number
  failed: number
  results: ImportResultItem[]
}

export interface TrashItem {
  id: string
  name: string
  kind: 'directory' | 'file'
  originalPath: string
  createdAt: string
}

export interface CreateSkillInput {
  target: TargetRoot
  name: string
  description: string
  whenToUse?: string
  body: string
}

export interface UpdateSkillInput {
  id: string
  expectedRevision: string
  raw: string
}

export interface LocalizationInput {
  locale: Locale
  name: string
  summary: string
}

export interface ImportDirectoryInput {
  target: TargetRoot
  sourceDir: string
}

export interface ImportZipInput {
  target: TargetRoot
  fileName: string
  base64: string
}
