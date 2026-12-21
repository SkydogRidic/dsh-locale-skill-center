// @vitest-environment jsdom
import * as React from 'react'
import { createPortal } from 'react-dom'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { App, type ClientLocale } from '../src/client/App.tsx'
import type { SkillCenterApi } from '../src/client/api.ts'
import { translate } from '../src/client/i18n.ts'
import type { ListResponse, SkillDetail, SkillListItem } from '../src/core/types.ts'

afterEach(() => {
  cleanup()
  window.localStorage.clear()
  vi.restoreAllMocks()
})

const RAW = `---
name: grilling
description: Ask hard questions about a plan.
whenToUse: When a plan needs stress-testing.
metadata:
  owner: test
---

# Grilling

Ask one focused question at a time.
`

function TestDocumentPortal({ children }: { children?: React.ReactNode }): React.ReactElement {
  return createPortal(React.createElement(React.Fragment, null, children), document.body)
}

function renderPanel(api: SkillCenterApi, locale: ClientLocale): ReturnType<typeof render> {
  return render(React.createElement(App, {
    api,
    locale,
    translate,
    useDocumentPortal: () => TestDocumentPortal,
  }))
}

function skill(overrides: Partial<SkillListItem> = {}): SkillListItem {
  return {
    id: 'grilling-id',
    name: 'grilling',
    description: 'Ask hard questions about a plan.',
    whenToUse: 'When a plan needs stress-testing.',
    source: 'user-dsh',
    provider: 'filesystem',
    path: 'C:\\Users\\test\\.dsh\\skills\\grilling\\SKILL.md',
    fileState: 'writable',
    linked: false,
    modelInvocable: true,
    userInvocable: true,
    revision: 'rev-1',
    descriptionHash: 'hash-grilling',
    translations: {
      zh: { name: '拷问', summary: '对计划进行严格盘问。', origin: 'author' },
      en: { name: 'Grilling', summary: 'Stress-test a plan with hard questions.', origin: 'author' },
    },
    ...overrides,
  }
}

function listResponse(skills: SkillListItem[]): ListResponse {
  return {
    workspaceId: 'workspace-1',
    workspace: { id: 'workspace-1', title: 'Test workspace', path: 'C:\\Users\\test\\project' },
    workspaces: [{ id: 'workspace-1', title: 'Test workspace', path: 'C:\\Users\\test\\project' }],
    skills,
    complete: true,
    translation: { available: true, provider: 'test-provider', model: 'test-model' },
  }
}

function makeLocale(initial: 'zh' | 'en' = 'zh') {
  let snapshot: { active: string } = { active: initial }
  const listeners = new Set<() => void>()
  const locale: ClientLocale = {
    getSnapshot: () => snapshot,
    subscribe: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
  return {
    locale,
    set(next: 'zh' | 'en') {
      snapshot = { active: next }
      for (const listener of [...listeners]) listener()
    },
  }
}

function makeApi(options: { skills: SkillListItem[]; detail?: Partial<SkillDetail>[] }) {
  const api = {
    list: vi.fn(async () => listResponse(options.skills)),
    read: vi.fn(async (_workspaceId: string | undefined, id: string) => {
      const matched = options.skills.find((item) => item.id === id) ?? options.skills[0]!
      const extra = options.detail?.find((item) => item.skill?.id === id) ?? {}
      const detail: SkillDetail = {
        skill: matched,
        raw: RAW,
        body: RAW.slice(RAW.indexOf('---', 4) + 3).trim(),
        frontmatter: { name: matched.name, description: matched.description },
        ...extra,
      }
      return detail
    }),
    create: vi.fn(async () => ({ name: 'created-skill', path: 'C:\\test\\created', workspaceId: 'workspace-1' })),
    update: vi.fn(async () => ({ revision: 'rev-2' })),
    setEnabled: vi.fn(async (_workspaceId: string | undefined, _id: string, enabled: boolean) => ({ revision: 'rev-2', modelInvocable: enabled })),
    deleteSkill: vi.fn(async () => ({ id: 'trash-1', name: 'grilling', kind: 'directory' as const, originalPath: 'C:\\test', createdAt: new Date().toISOString() })),
    localize: vi.fn(async (_workspaceId: string | undefined, id: string, locale: 'zh' | 'en') => {
      if (id === 'office-id') {
        return locale === 'zh'
          ? { name: '办公', summary: '处理办公文档和任务。', origin: 'automatic' as const }
          : { name: 'Office', summary: 'Work with office documents and tasks.', origin: 'automatic' as const }
      }
      return { name: id, summary: 'translated', origin: 'automatic' as const }
    }),
    saveLocalization: vi.fn(async () => ({ ok: true as const })),
    translateFull: vi.fn(async () => ({ text: '# 拷问\n\n每次只问一个关键问题。', locale: 'zh' as const, cached: false, revision: 'rev-2' })),
    importDirectory: vi.fn(async () => ({ imported: 0, skipped: 0, failed: 0, results: [] })),
    importZip: vi.fn(async () => ({ imported: 0, skipped: 0, failed: 0, results: [] })),
    trashList: vi.fn(async () => ({ items: [] })),
    restoreTrash: vi.fn(async () => ({ id: 'trash-1', name: 'grilling', kind: 'directory' as const, originalPath: 'C:\\test', createdAt: new Date().toISOString() })),
    purgeTrash: vi.fn(async () => ({ ok: true as const })),
  }
  return api as unknown as SkillCenterApi & Record<string, ReturnType<typeof vi.fn>>
}

describe('Skill center panel', () => {
  it('renders localized names, full names and summaries and follows a locale change', async () => {
    const office = skill({
      id: 'office-id',
      name: 'office',
      description: 'Work with office documents and tasks.',
      source: 'bundled',
      provider: 'dsh-office',
      path: undefined,
      fileState: 'virtual',
      revision: undefined,
      descriptionHash: 'hash-office',
      translations: {},
    })
    const api = makeApi({ skills: [skill(), office] })
    const locale = makeLocale('zh')
    renderPanel(api, locale.locale)

    expect(await screen.findAllByText('拷问')).not.toHaveLength(0)
    expect(screen.getAllByText('grilling').length).toBeGreaterThan(0)
    expect(screen.getAllByText('对计划进行严格盘问。').length).toBeGreaterThan(0)

    await waitFor(() => expect(api.localize).toHaveBeenCalledWith('workspace-1', 'office-id', 'zh'))
    expect(await screen.findByText('办公')).toBeTruthy()
    expect(screen.getByText('处理办公文档和任务。')).toBeTruthy()

    act(() => locale.set('en'))
    expect(screen.getByRole('heading', { name: 'Skill center' })).toBeTruthy()
    expect(screen.getAllByText('Grilling').length).toBeGreaterThan(0)
    await waitFor(() => expect(api.localize).toHaveBeenCalledWith('workspace-1', 'office-id', 'en'))
    expect(await screen.findByText('Office')).toBeTruthy()
  })

  it('opens skill details and exposes only real controls', async () => {
    const office = skill({
      id: 'office-id',
      name: 'office',
      description: 'Work with office documents and tasks.',
      source: 'bundled',
      provider: 'dsh-office',
      path: undefined,
      fileState: 'virtual',
      revision: undefined,
      descriptionHash: 'hash-office',
      translations: {},
    })
    const api = makeApi({ skills: [skill(), office] })
    const locale = makeLocale('zh')
    renderPanel(api, locale.locale)

    const row = (await screen.findByText('拷问')).closest('button')
    expect(row).not.toBeNull()
    fireEvent.click(row!)
    const drawer = await screen.findByRole('dialog', { name: '技能详情' })
    expect(within(drawer).getByText('Ask hard questions about a plan.')).toBeTruthy()
    expect(within(drawer).getByRole('button', { name: '编辑 SKILL.md' })).toBeTruthy()
    expect(within(drawer).getByRole('button', { name: '移到回收站' })).toBeTruthy()
    expect(within(drawer).getByRole('button', { name: '编辑作者译文' })).toBeTruthy()

    fireEvent.click(within(drawer).getByRole('button', { name: '关闭' }))
    const officeRow = (await screen.findByText('办公')).closest('button')
    fireEvent.click(officeRow!)
    const officeDrawer = await screen.findByRole('dialog', { name: '技能详情' })
    expect(within(officeDrawer).getAllByText('只读').length).toBeGreaterThan(0)
    expect(within(officeDrawer).queryByRole('button', { name: '移到回收站' })).toBeNull()
    expect(within(officeDrawer).queryByRole('button', { name: '编辑作者译文' })).toBeNull()
    expect(within(officeDrawer).getByRole('button', { name: '查看 SKILL.md' })).toBeTruthy()
  })

  it('edits a saved raw SKILL.md and shows a read-only full-text translation preview', async () => {
    const api = makeApi({ skills: [skill()] })
    const locale = makeLocale('zh')
    renderPanel(api, locale.locale)

    fireEvent.click((await screen.findByText('拷问')).closest('button')!)
    const drawer = await screen.findByRole('dialog', { name: '技能详情' })
    fireEvent.click(within(drawer).getByRole('button', { name: '编辑 SKILL.md' }))
    const editor = await screen.findByRole('dialog', { name: '编辑 SKILL.md' })
    expect(document.querySelector('.lsc-page')!.contains(editor)).toBe(false)
    const textarea = within(editor).getByRole('textbox', { name: '源码' }) as HTMLTextAreaElement
    expect(textarea.value).toContain('metadata:')

    fireEvent.change(textarea, { target: { value: `${RAW}\nOne more line.\n` } })
    expect(within(editor).getByText('有未保存的更改')).toBeTruthy()
    fireEvent.click(within(editor).getByRole('button', { name: '保存' }))
    await waitFor(() => expect(api.update).toHaveBeenCalledTimes(1))
    expect(api.update).toHaveBeenCalledWith('workspace-1', {
      id: 'grilling-id',
      expectedRevision: 'rev-1',
      raw: `${RAW}\nOne more line.\n`,
    })

    await waitFor(() => expect((within(editor).getByRole('button', { name: '翻译全文' }) as HTMLButtonElement).disabled).toBe(false))
    fireEvent.click(within(editor).getByRole('button', { name: '翻译全文' }))
    await waitFor(() => expect(api.translateFull).toHaveBeenCalledWith('workspace-1', 'grilling-id', 'zh'))
    expect((await within(editor).findAllByText('只读译文预览')).length).toBeGreaterThan(0)
    expect(await within(editor).findByText('拷问')).toBeTruthy()
    expect(within(editor).queryByRole('textbox', { name: '源码' })).toBeNull()
    expect(within(editor).getByText('每次只问一个关键问题。')).toBeTruthy()
  })
})
