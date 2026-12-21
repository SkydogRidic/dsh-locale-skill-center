import { readFile } from 'node:fs/promises'
import { basename, dirname, extname, join } from 'node:path'
import { atomicWriteText, exists } from './disk.ts'
import { isLocale, LOCALES } from './types.ts'
import type { LocalizedText, TranslationMap } from './types.ts'
import { SkillCenterError } from './errors.ts'

const MAX_SIDECAR_BYTES = 256 * 1024
const MAX_LOCALIZED_NAME = 240
const MAX_LOCALIZED_SUMMARY = 4000

/**
 * SKILL.i18n.json beside a directory bundle's SKILL.md, or <name>.i18n.json
 * beside a flat <name>.md skill. Other hosts ignore this file.
 */
export function sidecarPathFor(instructionPath: string): string {
  if (basename(instructionPath).toLowerCase() === 'skill.md') {
    return join(dirname(instructionPath), 'SKILL.i18n.json')
  }
  const base = basename(instructionPath, extname(instructionPath))
  return join(dirname(instructionPath), `${base}.i18n.json`)
}

export function sanitizeLocalizedText(input: unknown): LocalizedText | undefined {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) return undefined
  const record = input as Record<string, unknown>
  if (typeof record.name !== 'string' || typeof record.summary !== 'string') return undefined
  const name = record.name.replace(/\s+/g, ' ').trim()
  const summary = record.summary.replace(/\r\n?/g, '\n').trim()
  if (name === '' || summary === '') return undefined
  return {
    name: name.slice(0, MAX_LOCALIZED_NAME),
    summary: summary.slice(0, MAX_LOCALIZED_SUMMARY),
  }
}

export async function readAuthorLocalizations(instructionPath: string): Promise<TranslationMap> {
  const path = sidecarPathFor(instructionPath)
  let raw: string
  try {
    raw = await readFile(path, 'utf8')
  } catch {
    return {}
  }
  if (raw.length > MAX_SIDECAR_BYTES) return {}
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return {}
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return {}
  const locales = (parsed as Record<string, unknown>).locales
  if (typeof locales !== 'object' || locales === null || Array.isArray(locales)) return {}
  const result: TranslationMap = {}
  for (const locale of LOCALES) {
    const value = sanitizeLocalizedText((locales as Record<string, unknown>)[locale])
    if (value !== undefined) result[locale] = { ...value, origin: 'author' }
  }
  return result
}

export async function writeAuthorLocalizations(
  instructionPath: string,
  translations: TranslationMap,
): Promise<void> {
  const locales: Partial<Record<string, LocalizedText>> = {}
  for (const locale of LOCALES) {
    const value = translations[locale]
    if (value === undefined) continue
    const clean = sanitizeLocalizedText(value)
    if (clean !== undefined) locales[locale] = clean
  }
  const path = sidecarPathFor(instructionPath)
  if (Object.keys(locales).length === 0) {
    const { rm } = await import('node:fs/promises')
    await rm(path, { force: true })
    return
  }
  const data = `${JSON.stringify({ schemaVersion: 1, locales }, null, 2)}\n`
  if (data.length > MAX_SIDECAR_BYTES) {
    throw new SkillCenterError('SIDECAR_TOO_LARGE', 'translation sidecar would exceed 256 KiB', 400)
  }
  await atomicWriteText(path, data)
}

export async function hasSidecar(instructionPath: string): Promise<boolean> {
  return exists(sidecarPathFor(instructionPath))
}

export { MAX_LOCALIZED_NAME, MAX_LOCALIZED_SUMMARY }
