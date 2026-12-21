import { mkdir, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import { exists, movePath, readTextBounded } from './disk.ts'
import { SkillCenterError } from './errors.ts'
import { randomId } from './hash.ts'
import { sidecarPathFor } from './sidecar.ts'
import type { TrashItem } from './types.ts'

interface TrashMeta extends TrashItem {
  files?: string[]
}

const MAX_META_BYTES = 64 * 1024

export class SkillTrash {
  readonly root: string

  constructor(dataDir: string) {
    this.root = join(dataDir, 'trash')
  }

  private entryDir(id: string): string {
    if (!/^[a-z0-9-]+$/u.test(id)) {
      throw new SkillCenterError('INVALID_TRASH_ID', 'invalid trash identifier', 400)
    }
    return join(this.root, id)
  }

  async moveToTrash(skillPath: string, name: string): Promise<TrashItem> {
    const info = await stat(skillPath)
    const id = `${Date.now().toString(36)}-${randomId().slice(0, 8)}`
    const entryDir = this.entryDir(id)
    await mkdir(entryDir, { recursive: true })
    const content = join(entryDir, 'content')
    const kind: 'directory' | 'file' = info.isDirectory() ? 'directory' : 'file'
    const meta: TrashMeta = {
      id,
      name,
      kind,
      originalPath: skillPath,
      createdAt: new Date().toISOString(),
    }
    const moved: Array<[string, string]> = []
    try {
      if (kind === 'directory') {
        await movePath(skillPath, content)
        moved.push([content, skillPath])
      } else {
        await mkdir(content, { recursive: true })
        const files = [basename(skillPath)]
        const sidecar = sidecarPathFor(skillPath)
        if (await exists(sidecar)) files.push(basename(sidecar))
        meta.files = files
        for (const file of files) {
          const source = join(dirname(skillPath), file)
          const destination = join(content, file)
          await movePath(source, destination)
          moved.push([destination, source])
        }
      }
      await writeFile(join(entryDir, 'meta.json'), `${JSON.stringify(meta, null, 2)}\n`, 'utf8')
    } catch (error) {
      for (const [from, to] of moved.reverse()) {
        await movePath(from, to).catch(() => undefined)
      }
      await rm(entryDir, { recursive: true, force: true }).catch(() => undefined)
      throw error
    }
    return {
      id: meta.id,
      name: meta.name,
      kind: meta.kind,
      originalPath: meta.originalPath,
      createdAt: meta.createdAt,
    }
  }

  private async readMeta(id: string): Promise<TrashMeta | undefined> {
    try {
      const raw = await readTextBounded(join(this.entryDir(id), 'meta.json'), MAX_META_BYTES)
      const meta = JSON.parse(raw) as TrashMeta
      if (meta.id !== id || typeof meta.originalPath !== 'string' || (meta.kind !== 'directory' && meta.kind !== 'file')) {
        return undefined
      }
      return meta
    } catch {
      return undefined
    }
  }

  async list(): Promise<TrashItem[]> {
    let names: string[]
    try {
      names = await readdir(this.root)
    } catch {
      return []
    }
    const entries: TrashItem[] = []
    for (const name of names) {
      if (!/^[a-z0-9-]+$/u.test(name)) continue
      const meta = await this.readMeta(name)
      if (meta === undefined) continue
      entries.push({
        id: meta.id,
        name: meta.name,
        kind: meta.kind,
        originalPath: meta.originalPath,
        createdAt: meta.createdAt,
      })
    }
    return entries.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  }

  async restore(id: string): Promise<TrashItem> {
    const entryDir = this.entryDir(id)
    const meta = await this.readMeta(id)
    if (meta === undefined) throw new SkillCenterError('TRASH_ENTRY_NOT_FOUND', 'trash entry was not found', 404)
    const content = join(entryDir, 'content')
    if (!(await exists(content))) {
      throw new SkillCenterError('TRASH_ENTRY_DAMAGED', 'trash entry content is missing', 409)
    }
    if (await exists(meta.originalPath)) {
      throw new SkillCenterError('RESTORE_CONFLICT', 'the original skill path is occupied; move that path before restoring', 409)
    }
    await mkdir(dirname(meta.originalPath), { recursive: true })
    if (meta.kind === 'directory') {
      await movePath(content, meta.originalPath)
    } else {
      const files = meta.files ?? []
      for (const file of files) {
        const source = join(content, file)
        const destination = join(dirname(meta.originalPath), file)
        if (await exists(destination)) {
          throw new SkillCenterError('RESTORE_CONFLICT', `the destination file ${file} already exists`, 409)
        }
      }
      for (const file of files) {
        await movePath(join(content, file), join(dirname(meta.originalPath), file))
      }
    }
    await rm(entryDir, { recursive: true, force: true })
    return {
      id: meta.id,
      name: meta.name,
      kind: meta.kind,
      originalPath: meta.originalPath,
      createdAt: meta.createdAt,
    }
  }

  async purge(id: string): Promise<void> {
    const entryDir = this.entryDir(id)
    const meta = await this.readMeta(id)
    if (meta === undefined) throw new SkillCenterError('TRASH_ENTRY_NOT_FOUND', 'trash entry was not found', 404)
    await rm(entryDir, { recursive: true, force: true })
  }
}
