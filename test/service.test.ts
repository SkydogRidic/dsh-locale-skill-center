import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { DiscoveredSkillSnapshot, SkillHostAdapter } from '../src/core/adapter.ts'
import { TranslationCache } from '../src/core/cache.ts'
import { parseSkillDocument } from '../src/core/frontmatter.ts'
import { SkillTrash } from '../src/core/trash.ts'
import type { TargetRoot, WorkspaceInfo } from '../src/core/types.ts'
import { SkillCenterService } from '../src/core/service.ts'
import type { TranslationModel } from '../src/core/translation.ts'

const roots: string[] = []

async function tempRoot(): Promise<string> {
  const value = await mkdtemp(join(tmpdir(), 'lsc-service-'))
  roots.push(value)
  return value
}

afterEach(async () => {
  await Promise.all(roots.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

const ALPHA = `---
name: alpha
description: Alpha does useful work.
whenToUse: When alpha is needed.
metadata:
  owner: test
license: MIT
---

# Alpha

Original body.
`

class FileSystemAdapter implements SkillHostAdapter {
  readonly id = 'test-filesystem'
  readonly virtual = new Map([['virtual-skill', '# Virtual\n\nA virtual body.']])
  invalidations = 0

  constructor(readonly dirs: { user: string; shared: string; project: string; workspace: string }) {}

  async listWorkspaces(): Promise<WorkspaceInfo[]> {
    return [{ id: 'ws', title: 'Test workspace', path: this.dirs.workspace }]
  }

  targetRoot(_workspace: WorkspaceInfo, target: TargetRoot): string {
    return target === 'user' ? this.dirs.user : target === 'shared' ? this.dirs.shared : this.dirs.project
  }

  async discoverSkills(): Promise<DiscoveredSkillSnapshot> {
    const skills: DiscoveredSkillSnapshot['skills'] = []
    for (const [source, root] of [['user-dsh', this.dirs.user]] as const) {
      let entries
      try {
        entries = await readdir(root, { withFileTypes: true })
      } catch {
        continue
      }
      for (const entry of entries) {
        const path = join(root, entry.name, 'SKILL.md')
        if (!entry.isDirectory()) continue
        try {
          const parsed = parseSkillDocument(await readFile(path, 'utf8'))
          const disabled = parsed.data['disable-model-invocation']
          const modelInvocable = disabled === undefined ? true : !(disabled === true || /^(?:true|yes|on|1)$/i.test(String(disabled)))
          skills.push({
            name: parsed.data.name as string,
            description: parsed.data.description as string,
            ...(typeof parsed.data.whenToUse === 'string' ? { whenToUse: parsed.data.whenToUse } : {}),
            source,
            provider: 'filesystem',
            path,
            modelInvocable,
            userInvocable: parsed.data['user-invocable'] !== false,
            editable: true,
          })
        } catch {
          // invalid test files are simply absent from the catalog
        }
      }
    }
    for (const [name, body] of this.virtual) {
      skills.push({
        name,
        description: 'A virtual skill.',
        source: 'bundled',
        provider: 'virtual-provider',
        modelInvocable: true,
        userInvocable: true,
        path: undefined,
      })
    }
    return { skills, complete: true }
  }

  async loadVirtualSkill(_workspace: WorkspaceInfo, name: string): Promise<string | undefined> {
    return this.virtual.get(name)
  }

  invalidate(): void {
    this.invalidations += 1
  }
}

async function makeService() {
  const root = await tempRoot()
  const dirs = {
    user: join(root, 'user-skills'),
    shared: join(root, 'shared-skills'),
    project: join(root, 'project', '.dsh', 'skills'),
    workspace: join(root, 'project'),
  }
  await mkdir(join(dirs.user, 'alpha'), { recursive: true })
  await writeFile(join(dirs.user, 'alpha', 'SKILL.md'), ALPHA, 'utf8')
  await writeFile(join(dirs.user, 'alpha', 'resource.txt'), 'keep me', 'utf8')
  const adapter = new FileSystemAdapter(dirs)
  const dataDir = join(root, 'plugin-data')
  const cache = new TranslationCache(dataDir)
  const trash = new SkillTrash(dataDir)
  const translator = {
    describe: () => ({ available: true, provider: 'test-provider', model: 'test-model' }),
    localizeMetadata: vi.fn(async (_name: string, _description: string, locale: string) => ({
      name: locale === 'zh' ? '阿尔法' : 'Alpha',
      summary: locale === 'zh' ? '一个测试技能。' : 'A test skill.',
      model: 'test-provider/test-model',
    })),
    translateFullBody: vi.fn(async (body: string, locale: string) => ({
      text: locale === 'zh' ? `# 翻译\n\n${body.includes('Updated') ? '更新正文' : '原始正文'}` : body,
      model: 'test-provider/test-model',
    })),
  } as unknown as TranslationModel
  const service = new SkillCenterService({ adapter, cache, trash, translator })
  return { service, adapter, dirs, dataDir, cache, translator }
}

describe('SkillCenterService', () => {
  it('lists file and virtual skills, auto-localizes, and caches without touching the skill file', async () => {
    const { service, dirs, translator } = await makeService()
    const before = await readFile(join(dirs.user, 'alpha', 'SKILL.md'), 'utf8')
    const list = await service.list('ws')
    expect(list.skills.map((skill) => skill.name)).toEqual(['alpha', 'virtual-skill'])
    const alpha = list.skills.find((skill) => skill.name === 'alpha')!
    expect(alpha.fileState).toBe('writable')
    expect(alpha.path).toContain('alpha')
    expect(list.skills.find((skill) => skill.name === 'virtual-skill')!.fileState).toBe('virtual')

    const localized = await service.localize('ws', alpha.id, 'zh')
    expect(localized).toMatchObject({ name: '阿尔法', summary: '一个测试技能。', origin: 'automatic' })
    expect(await readFile(join(dirs.user, 'alpha', 'SKILL.md'), 'utf8')).toBe(before)
    expect(translator.localizeMetadata).toHaveBeenCalledTimes(1)
    await service.localize('ws', alpha.id, 'zh')
    expect(translator.localizeMetadata).toHaveBeenCalledTimes(1)
    expect((await service.list('ws')).skills.find((skill) => skill.name === 'alpha')!.translations.zh).toMatchObject({ origin: 'automatic' })

    const virtual = await service.read('ws', list.skills.find((skill) => skill.name === 'virtual-skill')!.id)
    expect(virtual.body).toContain('A virtual body')
  })

  it('updates raw SKILL.md safely, toggles invocation, and preserves unknown metadata', async () => {
    const { service, dirs } = await makeService()
    const listed = await service.list('ws')
    const id = listed.skills.find((skill) => skill.name === 'alpha')!.id
    const detail = await service.read('ws', id)
    expect(detail.skill.revision).toBeTruthy()
    const nextRaw = `${detail.raw}\nAn update.\n`
    await expect(service.update('ws', { id, expectedRevision: 'stale', raw: nextRaw })).rejects.toMatchObject({ code: 'REVISION_CONFLICT' })
    expect((await service.update('ws', { id, expectedRevision: detail.skill.revision!, raw: nextRaw })).revision).toBeTruthy()

    const afterUpdate = await service.read('ws', id)
    expect(afterUpdate.raw).toContain('An update.')
    expect(afterUpdate.raw).toContain('owner: test')
    expect(afterUpdate.raw).toContain('license: MIT')
    expect(afterUpdate.raw).toContain('name: alpha')
    await expect(service.update('ws', { id, expectedRevision: afterUpdate.skill.revision!, raw: afterUpdate.raw!.replace('name: alpha', 'name: other') })).rejects.toMatchObject({ code: 'SKILL_NAME_IMMUTABLE' })

    const disabled = await service.setEnabled('ws', id, false)
    expect(disabled.modelInvocable).toBe(false)
    expect((await readFile(join(dirs.user, 'alpha', 'SKILL.md'), 'utf8'))).toContain('disable-model-invocation: true')
    const enabled = await service.setEnabled('ws', id, true)
    expect(enabled.modelInvocable).toBe(true)
    expect((await readFile(join(dirs.user, 'alpha', 'SKILL.md'), 'utf8'))).not.toContain('disable-model-invocation')
  })

  it('lets author localizations override the cache and clears back to automatic text', async () => {
    const { service } = await makeService()
    const id = (await service.list('ws')).skills.find((skill) => skill.name === 'alpha')!.id
    await service.localize('ws', id, 'zh')
    await service.saveLocalization('ws', id, { locale: 'zh', name: '人工阿尔法', summary: '由作者撰写的简介。' })
    let alpha = (await service.list('ws')).skills.find((skill) => skill.name === 'alpha')!
    expect(alpha.translations.zh).toMatchObject({ name: '人工阿尔法', origin: 'author' })
    await service.saveLocalization('ws', id, { locale: 'zh', name: '', summary: '' })
    alpha = (await service.list('ws')).skills.find((skill) => skill.name === 'alpha')!
    expect(alpha.translations.zh).toMatchObject({ name: '阿尔法', origin: 'automatic' })
  })

  it('caches full-text translations, invalidates them when the saved body changes, and never writes them back', async () => {
    const { service, dirs, translator } = await makeService()
    const id = (await service.list('ws')).skills.find((skill) => skill.name === 'alpha')!.id
    const detail = await service.read('ws', id)
    const before = await readFile(join(dirs.user, 'alpha', 'SKILL.md'), 'utf8')
    const first = await service.translateFull('ws', id, 'zh')
    expect(first.cached).toBe(false)
    const second = await service.translateFull('ws', id, 'zh')
    expect(second).toMatchObject({ cached: true, text: first.text })
    expect(translator.translateFullBody).toHaveBeenCalledTimes(1)
    expect(await readFile(join(dirs.user, 'alpha', 'SKILL.md'), 'utf8')).toBe(before)

    const updated = `${detail.raw}\nChanged body.\n`
    await service.update('ws', { id, expectedRevision: detail.skill.revision!, raw: updated })
    const third = await service.translateFull('ws', id, 'zh')
    expect(third.cached).toBe(false)
    expect(translator.translateFullBody).toHaveBeenCalledTimes(2)
  })

  it('creates, deletes, restores, and permanently purges a whole skill folder', async () => {
    const { service, dirs } = await makeService()
    const created = await service.create('ws', {
      target: 'user',
      name: 'created-skill',
      description: 'Created for tests',
      body: '# Created\n\nTest body.',
    })
    expect(existsSync(join(dirs.user, 'created-skill', 'SKILL.md'))).toBe(true)
    await expect(service.create('ws', {
      target: 'user',
      name: 'created-skill',
      description: 'Duplicate',
      body: 'No',
    })).rejects.toMatchObject({ code: 'SKILL_EXISTS' })
    const createdItem = (await service.list('ws')).skills.find((skill) => skill.name === 'created-skill')!
    expect(createdItem.fileState).toBe('writable')

    const item = await service.deleteSkill('ws', createdItem.id)
    expect(existsSync(join(dirs.user, 'created-skill'))).toBe(false)
    expect((await service.list('ws')).skills.some((skill) => skill.name === 'created-skill')).toBe(false)
    expect((await service.listTrash()).some((entry) => entry.id === item.id)).toBe(true)
    await service.restoreTrash(item.id)
    expect((await service.read('ws', (await service.list('ws')).skills.find((skill) => skill.name === 'created-skill')!.id)).raw).toContain('Test body')
    const again = await service.deleteSkill('ws', createdItem.id)
    await service.purgeTrash(again.id)
    expect(await service.listTrash()).toHaveLength(0)
    expect(created.path).toContain('created-skill')
  })
})
