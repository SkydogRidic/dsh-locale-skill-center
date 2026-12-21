import { Document, parseDocument, stringify } from 'yaml'
import { isSkillName, sha256 } from './hash.ts'
import { SkillCenterError } from './errors.ts'

export interface SplitDocument {
  yamlText: string
  body: string
}

export interface ParsedSkillDocument extends SplitDocument {
  raw: string
  doc: Document.Parsed
  data: Record<string, unknown>
}

export interface SkillFields {
  name: string
  description: string
  whenToUse?: string
  body: string
}

const FM_PATTERN = /^(?:\uFEFF)?---[ \t]*\r?\n([\s\S]*?)\r?\n(?:---|\.\.\.)[ \t]*(?:\r?\n|$)/

export function splitSkillDocument(raw: string): SplitDocument | undefined {
  const match = FM_PATTERN.exec(raw)
  if (match === null) return undefined
  return { yamlText: match[1] ?? '', body: raw.slice(match[0].length) }
}

export function stripFrontmatter(raw: string): string {
  return splitSkillDocument(raw)?.body ?? raw
}

function normalizeScalar(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  return trimmed === '' ? undefined : trimmed
}

function isDshBoolean(value: unknown): boolean {
  if (typeof value === 'boolean') return true
  return typeof value === 'string' && /^(?:true|false|yes|no|on|off|1|0)$/i.test(value.trim())
}

/**
 * Validate the subset of SKILL.md that DSH needs in order to accept a skill.
 * Unknown keys are deliberately left untouched: editing must not silently erase
 * metadata owned by the author or another host.
 */
export function validateSkillData(data: Record<string, unknown>): void {
  if (!isSkillName(data.name)) {
    throw new SkillCenterError('INVALID_SKILL_NAME', 'skill name must use lowercase ASCII letters, digits, and single hyphens', 400)
  }
  if (normalizeScalar(data.description) === undefined) {
    throw new SkillCenterError('MISSING_DESCRIPTION', 'skill description must be a non-empty string', 400)
  }
  if (data.whenToUse !== undefined && data.whenToUse !== null && typeof data.whenToUse !== 'string') {
    throw new SkillCenterError('INVALID_WHEN_TO_USE', 'whenToUse must be a string', 400)
  }
  for (const key of ['disable-model-invocation', 'user-invocable'] as const) {
    if (data[key] !== undefined && data[key] !== null && !isDshBoolean(data[key])) {
      throw new SkillCenterError('INVALID_INVOCATION_FIELD', `${key} must be a boolean`, 400)
    }
  }
  if (data.metadata !== undefined && data.metadata !== null) {
    if (typeof data.metadata !== 'object' || Array.isArray(data.metadata)) {
      throw new SkillCenterError('INVALID_METADATA', 'metadata must be a mapping when present', 400)
    }
  }
}

export function parseSkillDocument(raw: string): ParsedSkillDocument {
  const split = splitSkillDocument(raw)
  if (split === undefined) {
    throw new SkillCenterError('MISSING_FRONTMATTER', 'SKILL.md must begin with YAML frontmatter delimited by ---', 400)
  }
  let doc: Document.Parsed
  let data: unknown
  try {
    doc = parseDocument(split.yamlText, { strict: true, prettyErrors: false }) as Document.Parsed
    if (doc.errors.length > 0) {
      throw new Error(doc.errors[0]?.message ?? 'invalid YAML frontmatter')
    }
    data = doc.toJS({ maxAliasCount: 50 })
  } catch (error) {
    throw new SkillCenterError('INVALID_FRONTMATTER', error instanceof Error ? error.message : String(error), 400)
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    throw new SkillCenterError('INVALID_FRONTMATTER', 'frontmatter must be a YAML mapping', 400)
  }
  const record = data as Record<string, unknown>
  validateSkillData(record)
  return { raw, yamlText: split.yamlText, body: split.body, doc, data: record }
}

function yamlLine(value: string): string {
  return stringify({ value }).replace(/^value: /, '').trimEnd()
}

export function buildSkillDocument(fields: SkillFields): string {
  const name = fields.name.trim()
  const description = fields.description.trim().replace(/\s+/g, ' ')
  const whenToUse = fields.whenToUse?.trim().replace(/\s+/g, ' ')
  const data: Record<string, unknown> = { name, description }
  if (whenToUse !== undefined && whenToUse !== '') data.whenToUse = whenToUse
  validateSkillData(data)
  const yaml = stringify(data, { lineWidth: 0 }).trimEnd()
  const body = fields.body.replace(/^\s*\n/, '').replace(/\s+$/, '')
  return `---\n${yaml}\n---\n\n${body}\n`
}

export function serializeParsedSkill(parsed: ParsedSkillDocument): string {
  const yaml = parsed.doc.toString({ lineWidth: 0 }).trimEnd()
  return `---\n${yaml}\n---\n${parsed.body}`
}

export function setModelInvocation(raw: string, enabled: boolean): string {
  const parsed = parseSkillDocument(raw)
  if (enabled) parsed.doc.delete('disable-model-invocation')
  else parsed.doc.set('disable-model-invocation', true)
  const next = serializeParsedSkill(parsed)
  parseSkillDocument(next)
  return next
}

export function revisionOf(raw: string): string {
  return sha256(raw)
}

export function invocationFromData(data: Record<string, unknown>): {
  modelInvocable: boolean
  userInvocable: boolean
} {
  return {
    modelInvocable: data['disable-model-invocation'] === undefined
      ? true
      : !rawToEnabled(data['disable-model-invocation']),
    userInvocable: data['user-invocable'] === undefined
      ? true
      : rawToEnabled(data['user-invocable']),
  }
}

function rawToEnabled(value: unknown): boolean {
  if (typeof value === 'boolean') return value
  if (typeof value !== 'string') return true
  return ['true', 'yes', 'on', '1'].includes(value.trim().toLowerCase())
}

export { yamlLine }
