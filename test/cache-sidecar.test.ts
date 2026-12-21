import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { TranslationCache } from '../src/core/cache.ts'
import { readAuthorLocalizations, writeAuthorLocalizations } from '../src/core/sidecar.ts'

const dirs: string[] = []

async function tempDir(): Promise<string> {
  const value = await mkdtemp(join(tmpdir(), 'lsc-test-'))
  dirs.push(value)
  return value
}

afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

describe('translation cache', () => {
  it('persists automatic metadata and full-text results outside the skill directory', async () => {
    const dir = await tempDir()
    const cache = new TranslationCache(dir)
    await cache.putSummary('zh', 'abc', { name: '示例', summary: '简介', model: 'p/m', createdAt: 1 })
    await cache.putFullText('ja', 'def', { text: '本文', model: 'p/m', createdAt: 2 })
    const reopened = new TranslationCache(dir)
    expect(await reopened.getSummary('zh', 'abc')).toMatchObject({ name: '示例', summary: '简介' })
    expect(await reopened.getFullText('ja', 'def')).toMatchObject({ text: '本文' })
    expect(JSON.parse(await readFile(join(dir, 'cache', 'translations.json'), 'utf8')).version).toBe(1)
  })

  it('starts empty when its file is corrupt', async () => {
    const dir = await tempDir()
    await mkdir(join(dir, 'cache'), { recursive: true })
    await writeFile(join(dir, 'cache', 'translations.json'), '{broken', 'utf8')
    const cache = new TranslationCache(dir)
    expect(await cache.getSummary('en', 'none')).toBeUndefined()
  })
})

describe('author localization sidecar', () => {
  it('round-trips author-provided name and summary next to SKILL.md', async () => {
    const dir = await tempDir()
    const instruction = join(dir, 'SKILL.md')
    await writeFile(instruction, 'placeholder', 'utf8')
    await writeAuthorLocalizations(instruction, {
      zh: { name: '科研 PPT', summary: '用于科研演示。', origin: 'author' },
      en: { name: 'Research slides', summary: 'For research presentations.', origin: 'author' },
    })
    expect(await readFile(join(dir, 'SKILL.i18n.json'), 'utf8')).toContain('schemaVersion')
    const back = await readAuthorLocalizations(instruction)
    expect(back.zh).toMatchObject({ name: '科研 PPT', summary: '用于科研演示。', origin: 'author' })
    expect(back.en?.name).toBe('Research slides')
  })

  it('ignores corrupt sidecars and removes an empty sidecar', async () => {
    const dir = await tempDir()
    const instruction = join(dir, 'flat.md')
    await writeFile(instruction, 'placeholder', 'utf8')
    await writeFile(join(dir, 'flat.i18n.json'), '{not json', 'utf8')
    expect(await readAuthorLocalizations(instruction)).toEqual({})
    await writeAuthorLocalizations(instruction, {})
    await expect(readFile(join(dir, 'flat.i18n.json'), 'utf8')).rejects.toThrow()
  })
})
