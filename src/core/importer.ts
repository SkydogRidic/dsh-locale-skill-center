import { copyFile, lstat, mkdir, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises'
import { basename, dirname, join, relative, resolve } from 'node:path'
import { unzipSync, type UnzipFileInfo } from 'fflate'
import type { SkillHostAdapter } from './adapter.ts'
import { exists, isPathInside, isRegularFile, movePath } from './disk.ts'
import { SkillCenterError } from './errors.ts'
import { randomId } from './hash.ts'
import { parseSkillDocument } from './frontmatter.ts'
import type { ImportResponse, ImportResultItem, TargetRoot, WorkspaceInfo } from './types.ts'

export const IMPORT_LIMITS = {
  maxZipBytes: 24 * 1024 * 1024,
  maxExpandedBytes: 128 * 1024 * 1024,
  maxFiles: 5000,
  maxSingleFileBytes: 32 * 1024 * 1024,
  maxSkillMarkdownBytes: 512 * 1024,
  maxSidecarBytes: 256 * 1024,
} as const

export interface ImportRunContext {
  adapter: SkillHostAdapter
  workspace: WorkspaceInfo
  target: TargetRoot
  reservedNames: Set<string>
}

interface CandidateMeta {
  name?: string
  description?: string
}

function record(
  results: ImportResultItem[],
  item: ImportResultItem,
): void {
  results.push(item)
}

function summarize(results: ImportResultItem[]): ImportResponse {
  return {
    imported: results.filter((item) => item.status === 'imported').length,
    skipped: results.filter((item) => item.status === 'skipped').length,
    failed: results.filter((item) => item.status === 'failed').length,
    results,
  }
}

function parseCandidate(raw: string): CandidateMeta & { error?: string } {
  try {
    const parsed = parseSkillDocument(raw)
    return {
      name: parsed.data.name as string,
      description: parsed.data.description as string,
    }
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) }
  }
}

async function readSkillMeta(path: string): Promise<CandidateMeta & { error?: string }> {
  let raw: string
  try {
    const info = await stat(path)
    if (info.size > IMPORT_LIMITS.maxSkillMarkdownBytes) {
      return { error: 'SKILL.md is too large to import (limit 512 KiB)' }
    }
    raw = await readFile(path, 'utf8')
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) }
  }
  return parseCandidate(raw)
}

interface CopyStats {
  files: number
  bytes: number
  linksSkipped: number
}

async function copyDirectoryBounded(source: string, destination: string, stats: CopyStats): Promise<void> {
  await mkdir(destination, { recursive: true })
  for (const entry of await readdir(source, { withFileTypes: true })) {
    const from = join(source, entry.name)
    const to = join(destination, entry.name)
    if (entry.isSymbolicLink()) {
      stats.linksSkipped += 1
      continue
    }
    if (entry.isDirectory()) {
      await copyDirectoryBounded(from, to, stats)
      continue
    }
    if (!entry.isFile()) continue
    const info = await lstat(from)
    if (info.size > IMPORT_LIMITS.maxSingleFileBytes) {
      throw new SkillCenterError('IMPORT_FILE_TOO_LARGE', `file ${entry.name} exceeds the 32 MiB import limit`, 413)
    }
    stats.files += 1
    stats.bytes += info.size
    if (stats.files > IMPORT_LIMITS.maxFiles) {
      throw new SkillCenterError('IMPORT_TOO_MANY_FILES', 'the skill contains more than 5000 files', 413)
    }
    if (stats.bytes > IMPORT_LIMITS.maxExpandedBytes) {
      throw new SkillCenterError('IMPORT_TOO_LARGE', 'the skill expands beyond 128 MiB', 413)
    }
    await copyFile(from, to)
  }
}

interface DirectoryCandidate {
  kind: 'directory' | 'file'
  sourcePath: string
  name: string
  error?: string
  displayName: string
}

async function scanImportDirectory(sourceDir: string): Promise<DirectoryCandidate[]> {
  const root = resolve(sourceDir)
  const info = await stat(root)
  if (!info.isDirectory()) {
    throw new SkillCenterError('IMPORT_SOURCE_NOT_DIRECTORY', 'the import source must be a directory', 400)
  }
  const directInstruction = join(root, 'SKILL.md')
  if (await isRegularFile(directInstruction)) {
    const meta = await readSkillMeta(directInstruction)
    return [{
      kind: 'directory',
      sourcePath: root,
      name: meta.name ?? '',
      displayName: basename(root),
      error: meta.error,
    }]
  }

  const candidates: DirectoryCandidate[] = []
  const entries = await readdir(root, { withFileTypes: true })
  entries.sort((a, b) => a.name.localeCompare(b.name))
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue
    const entryPath = join(root, entry.name)
    if (entry.isSymbolicLink()) continue
    if (entry.isDirectory()) {
      const instruction = join(entryPath, 'SKILL.md')
      const instructionInfo = await lstat(instruction).catch(() => undefined)
      if (instructionInfo === undefined || !instructionInfo.isFile() || instructionInfo.isSymbolicLink()) continue
      const meta = await readSkillMeta(instruction)
      candidates.push({
        kind: 'directory',
        sourcePath: entryPath,
        name: meta.name ?? '',
        displayName: entry.name,
        error: meta.error,
      })
    } else if (entry.isFile() && /\.md$/iu.test(entry.name) && entry.name.toLowerCase() !== 'skill.md') {
      const meta = await readSkillMeta(entryPath)
      if (meta.error !== undefined) continue
      candidates.push({
        kind: 'file',
        sourcePath: entryPath,
        name: meta.name!,
        displayName: basename(entry.name, '.md'),
      })
    }
  }
  return candidates
}

async function importDirectoryCandidate(
  candidate: DirectoryCandidate,
  context: ImportRunContext,
  results: ImportResultItem[],
): Promise<void> {
  const { adapter, workspace, target, reservedNames } = context
  if (candidate.error !== undefined) {
    record(results, { name: candidate.name || candidate.displayName, status: 'failed', reason: candidate.error })
    return
  }
  const name = candidate.name
  if (reservedNames.has(name)) {
    record(results, { name, status: 'skipped', reason: 'A skill with this name is already available.' })
    return
  }
  const root = adapter.targetRoot(workspace, target)
  const finalPath = candidate.kind === 'directory' ? join(root, name) : join(root, `${name}.md`)
  if (await exists(finalPath)) {
    record(results, { name, status: 'skipped', reason: 'The destination already exists.' })
    reservedNames.add(name)
    return
  }
  if (isPathInside(candidate.sourcePath, finalPath) || isPathInside(finalPath, candidate.sourcePath) && candidate.kind === 'directory') {
    record(results, { name, status: 'failed', reason: 'Source and destination overlap.' })
    return
  }
  try {
    await mkdir(root, { recursive: true })
    const stats: CopyStats = { files: 0, bytes: 0, linksSkipped: 0 }
    if (candidate.kind === 'directory') {
      try {
        await mkdir(finalPath)
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'EEXIST') {
          record(results, { name, status: 'skipped', reason: 'The destination already exists.' })
          reservedNames.add(name)
          return
        }
        throw error
      }
      try {
        await copyDirectoryBounded(candidate.sourcePath, finalPath, stats)
      } catch (error) {
        await rm(finalPath, { recursive: true, force: true }).catch(() => undefined)
        throw error
      }
    } else {
      const raw = await readFile(candidate.sourcePath, 'utf8')
      const sidecar = candidate.sourcePath.replace(/\.md$/iu, '.i18n.json')
      const sidecarInfo = await stat(sidecar).catch(() => undefined)
      let mainWritten = false
      try {
        await writeFile(finalPath, raw, { encoding: 'utf8', flag: 'wx' })
        mainWritten = true
        if (sidecarInfo?.isFile() === true && sidecarInfo.size <= IMPORT_LIMITS.maxSidecarBytes) {
          await writeFile(join(root, `${name}.i18n.json`), await readFile(sidecar), { encoding: 'utf8', flag: 'wx' })
        }
      } catch (error) {
        if (mainWritten) await rm(finalPath, { force: true }).catch(() => undefined)
        throw error
      }
    }
    reservedNames.add(name)
    record(results, {
      name,
      path: finalPath,
      status: 'imported',
      ...(stats.linksSkipped > 0 ? { reason: `${stats.linksSkipped} symbolic link(s) skipped` } : {}),
    })
  } catch (error) {
    record(results, {
      name,
      status: 'failed',
      reason: error instanceof Error ? error.message : String(error),
    })
  }
}

export async function importDirectorySkills(
  sourceDir: string,
  context: ImportRunContext,
): Promise<ImportResponse> {
  const candidates = await scanImportDirectory(sourceDir)
  const results: ImportResultItem[] = []
  if (candidates.length === 0) {
    throw new SkillCenterError('NO_SKILL_FOUND', 'No SKILL.md directory or flat <name>.md skill was found.', 400)
  }
  for (const candidate of candidates) {
    await importDirectoryCandidate(candidate, context, results)
  }
  await context.adapter.invalidate()
  return summarize(results)
}

function validateArchivePath(rawName: string): string {
  const name = rawName.replace(/\\/gu, '/')
  if (name.startsWith('/') || /^[A-Za-z]:/u.test(name) || name.includes('\0')) {
    throw new SkillCenterError('INVALID_ARCHIVE_PATH', `archive path is absolute or invalid: ${rawName}`, 400)
  }
  const parts = name.split('/')
  if (parts.some((part) => part === '' || part === '.' || part === '..')) {
    throw new SkillCenterError('INVALID_ARCHIVE_PATH', `archive path escapes its root: ${rawName}`, 400)
  }
  return name
}

function isSymlinkMode(attrs: number): boolean {
  const mode = (attrs >>> 16) & 0o170000
  return mode === 0o120000
}

function candidateRoots(paths: string[]): string[] {
  const roots = new Set<string>()
  for (const path of paths) {
    if (path === 'SKILL.md' || path.endsWith('/SKILL.md')) {
      roots.add(path.slice(0, path.length - 'SKILL.md'.length))
    }
  }
  const topLevel: string[] = []
  for (const root of roots) {
    let nested = false
    const noSlash = root.endsWith('/') ? root.slice(0, -1) : root
    let at = noSlash.indexOf('/')
    while (at >= 0) {
      if (roots.has(`${noSlash.slice(0, at)}/`)) {
        nested = true
        break
      }
      at = noSlash.indexOf('/', at + 1)
    }
    if (!nested) topLevel.push(root)
  }
  return topLevel.sort((a, b) => a.localeCompare(b))
}

function countZipEntries(zip: Uint8Array): { files: Map<string, Uint8Array> } {
  let expanded = 0
  let count = 0
  const filter = (file: UnzipFileInfo): boolean => {
    if (file.name.endsWith('/')) return false
    validateArchivePath(file.name)
    if (isSymlinkMode(file.attrs)) {
      throw new SkillCenterError('ARCHIVE_SYMLINK', `archive contains a symbolic link: ${file.name}`, 400)
    }
    if (file.originalSize > IMPORT_LIMITS.maxSingleFileBytes) {
      throw new SkillCenterError('IMPORT_FILE_TOO_LARGE', `archive entry ${file.name} exceeds 32 MiB`, 413)
    }
    count += 1
    expanded += file.originalSize
    if (count > IMPORT_LIMITS.maxFiles) {
      throw new SkillCenterError('IMPORT_TOO_MANY_FILES', 'archive contains more than 5000 files', 413)
    }
    if (expanded > IMPORT_LIMITS.maxExpandedBytes) {
      throw new SkillCenterError('IMPORT_TOO_LARGE', 'archive expands beyond 128 MiB', 413)
    }
    return true
  }
  let result: Record<string, Uint8Array>
  try {
    result = unzipSync(zip, { filter })
  } catch (error) {
    if (error instanceof SkillCenterError) throw error
    throw new SkillCenterError('INVALID_ARCHIVE', error instanceof Error ? error.message : String(error), 400)
  }
  const map = new Map<string, Uint8Array>()
  for (const [name, data] of Object.entries(result)) map.set(name, data)
  return { files: map }
}

function metaForArchiveName(path: string, files: Map<string, Uint8Array>): { name?: string; error?: string } {
  const data = files.get(path)
  if (data === undefined) return { error: 'SKILL.md is missing from the candidate' }
  if (data.byteLength > IMPORT_LIMITS.maxSkillMarkdownBytes) return { error: 'SKILL.md is too large' }
  let raw: string
  try {
    raw = new TextDecoder('utf-8', { fatal: true }).decode(data)
  } catch {
    return { error: 'SKILL.md is not valid UTF-8' }
  }
  return parseCandidate(raw)
}

export async function importZipSkills(
  base64: string,
  fileName: string,
  context: ImportRunContext,
): Promise<ImportResponse> {
  if (typeof base64 !== 'string' || base64.trim() === '') {
    throw new SkillCenterError('EMPTY_ARCHIVE', 'no ZIP data was supplied', 400)
  }
  const zip = Buffer.from(base64, 'base64')
  if (zip.byteLength === 0) throw new SkillCenterError('EMPTY_ARCHIVE', 'no ZIP data was supplied', 400)
  if (zip.byteLength > IMPORT_LIMITS.maxZipBytes) {
    throw new SkillCenterError('ARCHIVE_TOO_LARGE', 'ZIP archive exceeds 24 MiB', 413)
  }
  void fileName

  const { files } = countZipEntries(zip)
  const paths = [...files.keys()]
  const roots = candidateRoots(paths)
  const results: ImportResultItem[] = []
  if (roots.length === 0) {
    throw new SkillCenterError('NO_SKILL_FOUND', 'No SKILL.md was found in the ZIP archive.', 400)
  }
  const rootTarget = context.adapter.targetRoot(context.workspace, context.target)
  await mkdir(rootTarget, { recursive: true })
  for (const root of roots) {
    const prefix = root
    const instructionPath = `${prefix}SKILL.md`
    const meta = metaForArchiveName(instructionPath, files)
    if (meta.error !== undefined) {
      record(results, { name: root.replace(/\/$/u, '').split('/').pop() ?? root, status: 'failed', reason: meta.error })
      continue
    }
    const name = meta.name!
    if (context.reservedNames.has(name)) {
      record(results, { name, status: 'skipped', reason: 'A skill with this name is already available.' })
      continue
    }
    const finalPath = join(rootTarget, name)
    if (await exists(finalPath)) {
      record(results, { name, status: 'skipped', reason: 'The destination already exists.' })
      context.reservedNames.add(name)
      continue
    }
    try {
      try {
        await mkdir(finalPath)
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'EEXIST') {
          record(results, { name, status: 'skipped', reason: 'The destination already exists.' })
          context.reservedNames.add(name)
          continue
        }
        throw error
      }
      let fileCount = 0
      let bytes = 0
      for (const [path, data] of files) {
        if (prefix !== '' && !path.startsWith(prefix)) continue
        const relativePath = path.slice(prefix.length)
        if (relativePath === '') continue
        const target = join(finalPath, relativePath)
        if (!isPathInside(finalPath, target)) {
          throw new SkillCenterError('INVALID_ARCHIVE_PATH', `archive path escapes its root: ${path}`, 400)
        }
        await mkdir(dirname(target), { recursive: true })
        await writeFile(target, data)
        fileCount += 1
        bytes += data.byteLength
        if (fileCount > IMPORT_LIMITS.maxFiles || bytes > IMPORT_LIMITS.maxExpandedBytes) {
          throw new SkillCenterError('IMPORT_TOO_LARGE', 'the skill exceeds import size limits', 413)
        }
      }
      context.reservedNames.add(name)
      record(results, { name, path: finalPath, status: 'imported' })
    } catch (error) {
      await rm(finalPath, { recursive: true, force: true }).catch(() => undefined)
      record(results, { name, status: 'failed', reason: error instanceof Error ? error.message : String(error) })
    }
  }
  await context.adapter.invalidate()
  return summarize(results)
}
