import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { SkillTrash } from '../src/core/trash.ts'

const roots: string[] = []

async function tempRoot(): Promise<string> {
  const value = await mkdtemp(join(tmpdir(), 'lsc-trash-'))
  roots.push(value)
  return value
}

afterEach(async () => {
  await Promise.all(roots.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

describe('SkillTrash', () => {
  it('moves a complete skill folder to trash and restores it with its resources', async () => {
    const root = await tempRoot()
    const skill = join(root, '.agents', 'skills', 'research-slides')
    await mkdir(join(skill, 'scripts'), { recursive: true })
    await writeFile(join(skill, 'SKILL.md'), '---\nname: research-slides\ndescription: Slides\n---\n\nBody', 'utf8')
    await writeFile(join(skill, 'scripts', 'render.mjs'), 'console.log("render")', 'utf8')
    await writeFile(join(skill, 'SKILL.i18n.json'), '{"schemaVersion":1,"locales":{}}', 'utf8')

    const trash = new SkillTrash(join(root, 'plugin-data'))
    const item = await trash.moveToTrash(skill, 'research-slides')
    expect(item.kind).toBe('directory')
    expect(existsSync(skill)).toBe(false)
    expect(await trash.list()).toHaveLength(1)

    await trash.restore(item.id)
    expect(existsSync(join(skill, 'scripts', 'render.mjs'))).toBe(true)
    expect(await readFile(join(skill, 'SKILL.md'), 'utf8')).toContain('research-slides')
    expect(await trash.list()).toHaveLength(0)
  })

  it('moves a flat skill plus its i18n sidecar and restores both', async () => {
    const root = await tempRoot()
    const skills = join(root, 'skills')
    await mkdir(skills, { recursive: true })
    const file = join(skills, 'flat-skill.md')
    await writeFile(file, '---\nname: flat-skill\ndescription: Flat\n---\n\nBody', 'utf8')
    await writeFile(join(skills, 'flat-skill.i18n.json'), '{"schemaVersion":1,"locales":{}}', 'utf8')

    const trash = new SkillTrash(join(root, 'plugin-data'))
    const item = await trash.moveToTrash(file, 'flat-skill')
    expect(item.kind).toBe('file')
    expect(existsSync(file)).toBe(false)
    expect(existsSync(join(skills, 'flat-skill.i18n.json'))).toBe(false)

    await trash.restore(item.id)
    expect(existsSync(file)).toBe(true)
    expect(existsSync(join(skills, 'flat-skill.i18n.json'))).toBe(true)
  })

  it('refuses to restore over an occupied original path and can purge an entry', async () => {
    const root = await tempRoot()
    const skill = join(root, 'skills', 'conflict')
    await mkdir(skill, { recursive: true })
    await writeFile(join(skill, 'SKILL.md'), 'x', 'utf8')
    const trash = new SkillTrash(join(root, 'plugin-data'))
    const item = await trash.moveToTrash(skill, 'conflict')
    await mkdir(skill, { recursive: true })
    await expect(trash.restore(item.id)).rejects.toThrow(/occupied/)
    await trash.purge(item.id)
    expect(await trash.list()).toHaveLength(0)
  })
})
