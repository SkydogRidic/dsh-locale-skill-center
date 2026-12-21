import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { strToU8, zipSync } from 'fflate'
import { afterEach, describe, expect, it } from 'vitest'
import type { DiscoveredSkillSnapshot, SkillHostAdapter } from '../src/core/adapter.ts'
import {
  importDirectorySkills,
  importZipSkills,
  type ImportRunContext,
} from '../src/core/importer.ts'
import type { TargetRoot, WorkspaceInfo } from '../src/core/types.ts'

const roots: string[] = []

async function tempRoot(): Promise<string> {
  const value = await mkdtemp(join(tmpdir(), 'lsc-import-'))
  roots.push(value)
  return value
}

afterEach(async () => {
  await Promise.all(roots.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

class FakeAdapter implements SkillHostAdapter {
  readonly id = 'fake'
  invalidations = 0

  constructor(readonly destination: string) {}

  async listWorkspaces(): Promise<WorkspaceInfo[]> {
    return []
  }

  async discoverSkills(): Promise<DiscoveredSkillSnapshot> {
    return { skills: [], complete: true }
  }

  async loadVirtualSkill(_workspace: WorkspaceInfo, _name: string, _scope?: unknown): Promise<undefined> {
    return undefined
  }

  targetRoot(_workspace: WorkspaceInfo, _target: TargetRoot): string {
    return this.destination
  }

  invalidate(): void {
    this.invalidations += 1
  }
}

function context(destination: string, reserved: Set<string> = new Set()): ImportRunContext {
  return {
    adapter: new FakeAdapter(destination),
    workspace: { id: 'w', title: 'Workspace', path: destination },
    target: 'user',
    reservedNames: reserved,
  }
}

describe('complete-folder imports', () => {
  it('imports a directory bundle with assets and a flat skill without overwriting', async () => {
    const root = await tempRoot()
    const source = join(root, 'source')
    const destination = join(root, 'destination')
    const dirSkill = join(source, 'slides')
    await mkdir(join(dirSkill, 'scripts'), { recursive: true })
    await writeFile(join(dirSkill, 'SKILL.md'), '---\nname: slides\ndescription: Make slides\n---\n\nBody', 'utf8')
    await writeFile(join(dirSkill, 'scripts', 'render.js'), 'render()', 'utf8')
    await writeFile(join(source, 'plain-skill.md'), '---\nname: plain-skill\ndescription: Flat skill\n---\n\nFlat body', 'utf8')
    await writeFile(join(source, 'plain-skill.i18n.json'), '{"schemaVersion":1,"locales":{}}', 'utf8')

    const ctx = context(destination)
    const result = await importDirectorySkills(source, ctx)
    expect(result).toMatchObject({ imported: 2, skipped: 0, failed: 0 })
    expect(await readFile(join(destination, 'slides', 'scripts', 'render.js'), 'utf8')).toBe('render()')
    expect(await readFile(join(destination, 'plain-skill.i18n.json'), 'utf8')).toContain('locales')
    expect((ctx.adapter as FakeAdapter).invalidations).toBeGreaterThan(0)

    const second = await importDirectorySkills(source, context(destination, ctx.reservedNames))
    expect(second.skipped).toBe(2)
    expect(second.imported).toBe(0)
  })

  it('imports every folder with SKILL.md from nested ZIP paths and keeps assets', async () => {
    const root = await tempRoot()
    const destination = join(root, 'destination')
    const zip = zipSync({
      'pack/my-skill/SKILL.md': strToU8('---\nname: my-skill\ndescription: Zip skill\n---\n\nZip body'),
      'pack/my-skill/references/guide.md': strToU8('# Guide'),
      'pack/my-skill/assets/logo.bin': new Uint8Array([1, 2, 3, 4]),
      'pack/other/SKILL.md': strToU8('---\nname: other-skill\ndescription: Other\n---\n\nOther body'),
    })
    const result = await importZipSkills(Buffer.from(zip).toString('base64'), 'skills.zip', context(destination))
    expect(result).toMatchObject({ imported: 2, skipped: 0, failed: 0 })
    expect(await readFile(join(destination, 'my-skill', 'references', 'guide.md'), 'utf8')).toBe('# Guide')
    expect(await readFile(join(destination, 'my-skill', 'assets', 'logo.bin'))).toEqual(Buffer.from([1, 2, 3, 4]))
    expect(existsSync(join(destination, 'other-skill', 'SKILL.md'))).toBe(true)
  })

  it('rejects path traversal and absolute paths in a ZIP', async () => {
    const root = await tempRoot()
    const destination = join(root, 'destination')
    const escaping = zipSync({ '../outside/SKILL.md': strToU8('---\nname: outside\ndescription: Bad\n---\n') })
    await expect(importZipSkills(Buffer.from(escaping).toString('base64'), 'bad.zip', context(destination))).rejects.toThrow(/escapes its root/)
    const absolute = zipSync({ '/outside/SKILL.md': strToU8('---\nname: outside\ndescription: Bad\n---\n') })
    await expect(importZipSkills(Buffer.from(absolute).toString('base64'), 'bad.zip', context(destination))).rejects.toThrow(/absolute/)
    expect(existsSync(join(root, 'outside'))).toBe(false)
  })
})
