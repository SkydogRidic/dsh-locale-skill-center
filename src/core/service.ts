import { existsSync } from 'node:fs'
import { lstat, readFile, stat } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import type { DiscoveredSkillRecord, SkillHostAdapter } from './adapter.ts'
import { TranslationCache } from './cache.ts'
import {
  atomicWriteText,
  isInsideAsar,
  isLinkedPath,
  isRegularFile,
  readTextBounded,
} from './disk.ts'
import { SkillCenterError } from './errors.ts'
import {
  buildSkillDocument,
  invocationFromData,
  parseSkillDocument,
  revisionOf,
  setModelInvocation,
  splitSkillDocument,
  stripFrontmatter,
} from './frontmatter.ts'
import { descriptionHashOf, isSkillName, randomId, sha256, skillIdOf } from './hash.ts'
import {
  importDirectorySkills,
  importZipSkills,
  type ImportRunContext,
} from './importer.ts'
import {
  readAuthorLocalizations,
  sanitizeLocalizedText,
  writeAuthorLocalizations,
} from './sidecar.ts'
import { SkillTrash } from './trash.ts'
import {
  isLocale,
  isTargetRoot,
  LOCALES,
  type CreateSkillInput,
  type ImportResponse,
  type ListResponse,
  type Locale,
  type LocalizationInput,
  type SkillDetail,
  type SkillListItem,
  type TargetRoot,
  type TranslationMap,
  type TrashItem,
  type WorkspaceInfo,
} from './types.ts'
import { TRANSLATION_CACHE_VERSION, type TranslationModel } from './translation.ts'

const MAX_SKILL_FILE_BYTES = 1024 * 1024
export interface ServiceDependencies {
  adapter: SkillHostAdapter
  cache: TranslationCache
  trash: SkillTrash
  translator: TranslationModel
}

interface LoadedRecord {
  workspace: WorkspaceInfo
  record: DiscoveredSkillRecord
  item: SkillListItem
}

function withoutUndefined<T extends Record<string, unknown>>(value: T): T {
  return Object.fromEntries(Object.entries(value).filter(([, item]) => item !== undefined)) as T
}

export class SkillCenterService {
  private readonly inflightLocalizations = new Map<string, Promise<SkillListItem['translations'][Locale]>>()
  private readonly adapter: SkillHostAdapter
  private readonly cache: TranslationCache
  private readonly trash: SkillTrash
  private readonly translator: TranslationModel

  constructor(private readonly deps: ServiceDependencies) {
    this.adapter = deps.adapter
    this.cache = deps.cache
    this.trash = deps.trash
    this.translator = deps.translator
  }

  private async workspaces(): Promise<WorkspaceInfo[]> {
    return this.adapter.listWorkspaces()
  }

  async resolveWorkspace(workspaceId?: string): Promise<{ selected: WorkspaceInfo; all: WorkspaceInfo[] }> {
    const all = await this.workspaces()
    if (all.length === 0) {
      throw new SkillCenterError('NO_WORKSPACE', 'No DSH workspace or working directory is available.', 404)
    }
    if (workspaceId === undefined || workspaceId === '') return { selected: all[0]!, all }
    const match = all.find((workspace) => workspace.id === workspaceId)
    if (match === undefined) {
      throw new SkillCenterError('WORKSPACE_NOT_FOUND', 'The selected workspace no longer exists.', 404)
    }
    return { selected: match, all }
  }

  async workspaceForDirectory(directory: string): Promise<string | undefined> {
    const all = await this.workspaces()
    const normalized = directory.replace(/\\/gu, '/').toLowerCase()
    let best: WorkspaceInfo | undefined
    for (const workspace of all) {
      const root = workspace.path.replace(/\\/gu, '/').replace(/\/$/u, '').toLowerCase()
      if (normalized === root || normalized.startsWith(`${root}/`)) {
        if (best === undefined || root.length > best.path.length) best = workspace
      }
    }
    return best?.id
  }

  async list(workspaceId?: string): Promise<ListResponse> {
    const { selected, all } = await this.resolveWorkspace(workspaceId)
    const snapshot = await this.adapter.discoverSkills(selected)
    const items = await Promise.all(snapshot.skills.map((record) => this.buildItem(record)))
    items.sort((a, b) => a.name.localeCompare(b.name))
    return {
      workspaceId: selected.id,
      workspace: selected,
      workspaces: all,
      skills: items,
      complete: snapshot.complete,
      translation: this.translator.describe(),
    }
  }

  private async buildItem(record: DiscoveredSkillRecord): Promise<SkillListItem> {
    const descriptionHash = descriptionHashOf(record.name, record.description)
    const id = skillIdOf(record)
    let linked = false
    let existsOnDisk = false
    let writable = false
    let revision: string | undefined
    if (record.path !== undefined) {
      existsOnDisk = await isRegularFile(record.path)
      linked = existsOnDisk ? await isLinkedPath(record.path) : false
      if (existsOnDisk) {
        try {
          revision = revisionOf(await readTextBounded(record.path, MAX_SKILL_FILE_BYTES))
        } catch {
          revision = undefined
        }
      }
      writable = existsOnDisk
        && !linked
        && !isInsideAsar(record.path)
        && record.editable === true
    }
    const translations: TranslationMap = {}
    if (record.path !== undefined) {
      Object.assign(translations, await readAuthorLocalizations(record.path))
    }
    const automatic = await Promise.all(LOCALES.map(async (locale): Promise<readonly [Locale, SkillListItem['translations'][Locale]]> => {
      if (translations[locale]?.origin === 'author') return [locale, undefined] as const
      const found = await this.cache.getSummary(locale, descriptionHash)
      if (found === undefined) return [locale, undefined] as const
      return [locale, { name: found.name, summary: found.summary, origin: 'automatic' as const }] as const
    }))
    for (const [locale, value] of automatic) {
      if (value !== undefined) translations[locale] = value
    }
    return withoutUndefined({
      id,
      name: record.name,
      description: record.description,
      whenToUse: record.whenToUse,
      source: record.source,
      provider: record.provider,
      path: record.path,
      fileState: writable ? 'writable' : record.path !== undefined ? 'readonly' : 'virtual',
      linked,
      modelInvocable: record.modelInvocable,
      userInvocable: record.userInvocable,
      revision,
      descriptionHash,
      translations,
    }) as SkillListItem
  }

  private async loadRecord(workspace: WorkspaceInfo, id: string): Promise<LoadedRecord> {
    const snapshot = await this.adapter.discoverSkills(workspace)
    const record = snapshot.skills.find((candidate) => skillIdOf(candidate) === id)
    if (record === undefined) {
      throw new SkillCenterError('SKILL_NOT_FOUND', 'The skill is no longer in the current catalog; refresh and try again.', 404)
    }
    return { workspace, record, item: await this.buildItem(record) }
  }

  private async requireWritable(loaded: LoadedRecord): Promise<void> {
    if (loaded.item.fileState !== 'writable') {
      const reason = loaded.item.linked
        ? 'symbolic-link skills are read-only in this plugin'
        : 'this skill is provided by its source and cannot be edited safely'
      throw new SkillCenterError('SKILL_READ_ONLY', reason, 409)
    }
    if (loaded.record.path === undefined) {
      throw new SkillCenterError('SKILL_READ_ONLY', 'this skill has no writable instruction file', 409)
    }
    const exists = await isRegularFile(loaded.record.path)
    if (!exists) throw new SkillCenterError('SKILL_FILE_MISSING', 'the skill instruction file no longer exists', 404)
  }

  async read(workspaceId: string | undefined, id: string): Promise<SkillDetail> {
    if (typeof id !== 'string' || id === '') throw new SkillCenterError('SKILL_ID_REQUIRED', 'a skill id is required', 400)
    const { selected } = await this.resolveWorkspace(workspaceId)
    const loaded = await this.loadRecord(selected, id)
    if (loaded.record.path !== undefined && await isRegularFile(loaded.record.path)) {
      const raw = await readTextBounded(loaded.record.path, MAX_SKILL_FILE_BYTES)
      const split = splitSkillDocument(raw)
      let frontmatter: Record<string, unknown> | undefined
      try {
        frontmatter = parseSkillDocument(raw).data
      } catch {
        frontmatter = undefined
      }
      return {
        skill: loaded.item,
        raw,
        body: split?.body ?? raw,
        ...(frontmatter === undefined ? {} : { frontmatter }),
      }
    }
    const body = await this.adapter.loadVirtualSkill(selected, loaded.record.name, loaded.record.scope)
    return {
      skill: loaded.item,
      ...(body === undefined ? {} : { body }),
    }
  }

  async create(workspaceId: string | undefined, input: CreateSkillInput): Promise<{ name: string; path: string; workspaceId: string }> {
    const { selected } = await this.resolveWorkspace(workspaceId)
    if (!isTargetRoot(input?.target)) throw new SkillCenterError('INVALID_TARGET', 'target must be user, shared, or project', 400)
    if (!isSkillName(input.name)) throw new SkillCenterError('INVALID_SKILL_NAME', 'skill name must use lowercase ASCII letters, digits, and single hyphens', 400)
    if (typeof input.description !== 'string' || input.description.trim() === '') {
      throw new SkillCenterError('MISSING_DESCRIPTION', 'description is required', 400)
    }
    if (typeof input.body !== 'string') throw new SkillCenterError('MISSING_BODY', 'body must be a string', 400)
    if (input.body.length > MAX_SKILL_FILE_BYTES) throw new SkillCenterError('SKILL_TOO_LARGE', 'skill body exceeds 1 MiB', 413)
    const raw = buildSkillDocument({
      name: input.name,
      description: input.description,
      ...(typeof input.whenToUse === 'string' && input.whenToUse.trim() !== '' ? { whenToUse: input.whenToUse } : {}),
      body: input.body,
    })
    const snapshot = await this.adapter.discoverSkills(selected)
    if (snapshot.skills.some((skill) => skill.name === input.name)) {
      throw new SkillCenterError('SKILL_EXISTS', 'A skill with this name is already available in this workspace.', 409)
    }
    const root = this.adapter.targetRoot(selected, input.target)
    const finalDir = join(root, input.name)
    if (existsSync(finalDir)) {
      throw new SkillCenterError('SKILL_EXISTS', 'A directory with this skill name already exists at the destination.', 409)
    }
    const { mkdir, rm } = await import('node:fs/promises')
    await mkdir(root, { recursive: true })
    try {
      await mkdir(finalDir)
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'EEXIST') {
        throw new SkillCenterError('SKILL_EXISTS', 'A skill with this name already exists at the destination.', 409)
      }
      throw error
    }
    try {
      const { writeFile } = await import('node:fs/promises')
      await writeFile(join(finalDir, 'SKILL.md'), raw, 'utf8')
    } catch (error) {
      await rm(finalDir, { recursive: true, force: true }).catch(() => undefined)
      throw error
    }
    await this.adapter.invalidate()
    return { name: input.name, path: join(finalDir, 'SKILL.md'), workspaceId: selected.id }
  }

  async update(workspaceId: string | undefined, input: { id: string; expectedRevision: string; raw: string }): Promise<{ revision: string }> {
    const { selected } = await this.resolveWorkspace(workspaceId)
    if (typeof input?.raw !== 'string') throw new SkillCenterError('MISSING_RAW', 'raw SKILL.md content is required', 400)
    if (input.raw.length > MAX_SKILL_FILE_BYTES) throw new SkillCenterError('SKILL_TOO_LARGE', 'SKILL.md exceeds 1 MiB', 413)
    const loaded = await this.loadRecord(selected, input.id)
    await this.requireWritable(loaded)
    const path = loaded.record.path!
    const currentRaw = await readFile(path, 'utf8')
    const currentRevision = revisionOf(currentRaw)
    if (currentRevision !== input.expectedRevision) {
      throw new SkillCenterError('REVISION_CONFLICT', 'SKILL.md changed since it was opened; reload before saving.', 409, { currentRevision })
    }
    const parsed = parseSkillDocument(input.raw)
    if (parsed.data.name !== loaded.record.name) {
      throw new SkillCenterError('SKILL_NAME_IMMUTABLE', 'the skill name cannot be changed in the editor', 400)
    }
    await atomicWriteText(path, input.raw)
    await this.adapter.invalidate()
    return { revision: revisionOf(input.raw) }
  }

  async setEnabled(workspaceId: string | undefined, id: string, enabled: boolean): Promise<{ revision: string; modelInvocable: boolean }> {
    const { selected } = await this.resolveWorkspace(workspaceId)
    const loaded = await this.loadRecord(selected, id)
    await this.requireWritable(loaded)
    const raw = await readFile(loaded.record.path!, 'utf8')
    const next = setModelInvocation(raw, enabled)
    await atomicWriteText(loaded.record.path!, next)
    await this.adapter.invalidate()
    const parsed = parseSkillDocument(next)
    return { revision: revisionOf(next), modelInvocable: invocationFromData(parsed.data).modelInvocable }
  }

  async deleteSkill(workspaceId: string | undefined, id: string): Promise<TrashItem> {
    const { selected } = await this.resolveWorkspace(workspaceId)
    const loaded = await this.loadRecord(selected, id)
    await this.requireWritable(loaded)
    const path = loaded.record.path!
    let trashTarget = path
    if (basename(path).toLowerCase() === 'skill.md') trashTarget = dirname(path)
    const item = await this.trash.moveToTrash(trashTarget, loaded.record.name)
    await this.adapter.invalidate()
    return item
  }

  async localize(workspaceId: string | undefined, id: string, locale: Locale, signal?: AbortSignal): Promise<NonNullable<SkillListItem['translations'][Locale]>> {
    if (!isLocale(locale)) throw new SkillCenterError('INVALID_LOCALE', 'unsupported target language', 400)
    const { selected } = await this.resolveWorkspace(workspaceId)
    const loaded = await this.loadRecord(selected, id)
    const existing = loaded.item.translations[locale]
    if (existing !== undefined) return existing
    const key = `${loaded.record.name}\u0000${locale}\u0000${loaded.item.descriptionHash}`
    const running = this.inflightLocalizations.get(key)
    if (running !== undefined) return (await running)!
    const task = (async () => {
      const generated = await this.translator.localizeMetadata(loaded.record.name, loaded.record.description, locale, signal)
      await this.cache.putSummary(locale, loaded.item.descriptionHash, {
        name: generated.name,
        summary: generated.summary,
        model: generated.model,
        createdAt: Date.now(),
      })
      return { name: generated.name, summary: generated.summary, origin: 'automatic' as const }
    })()
    this.inflightLocalizations.set(key, task)
    try {
      return (await task)!
    } finally {
      this.inflightLocalizations.delete(key)
    }
  }

  async saveLocalization(workspaceId: string | undefined, id: string, input: LocalizationInput): Promise<void> {
    if (!isLocale(input?.locale)) throw new SkillCenterError('INVALID_LOCALE', 'unsupported language', 400)
    const { selected } = await this.resolveWorkspace(workspaceId)
    const loaded = await this.loadRecord(selected, id)
    await this.requireWritable(loaded)
    const existing = await readAuthorLocalizations(loaded.record.path!)
    const clean = sanitizeLocalizedText(input)
    const bothEmpty = input.name.trim() === '' && input.summary.trim() === ''
    if (clean === undefined && !bothEmpty) {
      throw new SkillCenterError('INVALID_LOCALIZATION', 'both a display name and a summary are required, or clear both to fall back', 400)
    }
    if (clean === undefined) delete existing[input.locale]
    else existing[input.locale] = { ...clean, origin: 'author' }
    await writeAuthorLocalizations(loaded.record.path!, existing)
  }

  async translateFull(workspaceId: string | undefined, id: string, locale: Locale, signal?: AbortSignal): Promise<{ text: string; locale: Locale; cached: boolean; revision?: string }> {
    if (!isLocale(locale)) throw new SkillCenterError('INVALID_LOCALE', 'unsupported target language', 400)
    const { selected } = await this.resolveWorkspace(workspaceId)
    const loaded = await this.loadRecord(selected, id)
    let raw: string | undefined
    if (loaded.record.path !== undefined && await isRegularFile(loaded.record.path)) {
      raw = await readTextBounded(loaded.record.path, MAX_SKILL_FILE_BYTES)
    } else {
      raw = await this.adapter.loadVirtualSkill(selected, loaded.record.name, loaded.record.scope)
    }
    if (raw === undefined) throw new SkillCenterError('SKILL_CONTENT_MISSING', 'the skill has no readable content', 404)
    const body = stripFrontmatter(raw)
    const hash = sha256(`${TRANSLATION_CACHE_VERSION}\u0000${body}`)
    const cached = await this.cache.getFullText(locale, hash)
    if (cached !== undefined) {
      return { text: cached.text, locale, cached: true, ...(loaded.item.revision === undefined ? {} : { revision: loaded.item.revision }) }
    }
    const result = await this.translator.translateFullBody(body, locale, signal)
    await this.cache.putFullText(locale, hash, {
      text: result.text,
      model: result.model,
      createdAt: Date.now(),
    })
    return { text: result.text, locale, cached: false, ...(loaded.item.revision === undefined ? {} : { revision: loaded.item.revision }) }
  }

  private async importContext(workspaceId: string | undefined, target: TargetRoot): Promise<ImportRunContext> {
    const { selected } = await this.resolveWorkspace(workspaceId)
    if (!isTargetRoot(target)) throw new SkillCenterError('INVALID_TARGET', 'target must be user, shared, or project', 400)
    const snapshot = await this.adapter.discoverSkills(selected)
    return {
      adapter: this.adapter,
      workspace: selected,
      target,
      reservedNames: new Set(snapshot.skills.map((skill) => skill.name)),
    }
  }

  async importDirectory(workspaceId: string | undefined, target: TargetRoot, sourceDir: string): Promise<ImportResponse> {
    if (typeof sourceDir !== 'string' || sourceDir.trim() === '') {
      throw new SkillCenterError('MISSING_SOURCE_DIR', 'sourceDir is required', 400)
    }
    const context = await this.importContext(workspaceId, target)
    return importDirectorySkills(sourceDir, context)
  }

  async importZip(workspaceId: string | undefined, target: TargetRoot, fileName: string, base64: string): Promise<ImportResponse> {
    const context = await this.importContext(workspaceId, target)
    return importZipSkills(base64, fileName, context)
  }

  async listTrash(): Promise<TrashItem[]> {
    return this.trash.list()
  }

  async restoreTrash(id: string): Promise<TrashItem> {
    const restored = await this.trash.restore(id)
    await this.adapter.invalidate()
    return restored
  }

  async purgeTrash(id: string): Promise<void> {
    await this.trash.purge(id)
  }

  async health(): Promise<{ ok: boolean; plugin: string; translation: ReturnType<TranslationModel['describe']> }> {
    return { ok: true, plugin: 'dsh-locale-skill-center', translation: this.translator.describe() }
  }
}
