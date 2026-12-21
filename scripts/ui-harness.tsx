import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { createPortal } from 'react-dom'
import { App } from '../src/client/App.tsx'
import { translate } from '../src/client/i18n.ts'
import { STYLE_TEXT } from '../src/client/styles.ts'
import type { SkillCenterApi } from '../src/client/api.ts'
import type { SkillDetail, SkillListItem, TrashItem } from '../src/core/types.ts'

const rawBySkill: Record<string, string> = {
  grilling: [
    '---',
    'name: grilling',
    'description: Grill the user relentlessly about a plan, decision, or idea using the ask_user_question choice card.',
    'whenToUse: Use when the user wants to stress-test their thinking or uses a grill trigger phrase.',
    'metadata:',
    '  owner: local',
    '  tags:',
    '    - planning',
    '    - interview',
    'disable-model-invocation: false',
    '---',
    '',
    '# Grilling',
    '',
    'Interview the user relentlessly until you reach a shared understanding.',
    '',
    '## Working the tree in rounds',
    '',
    'The frontier is every decision whose prerequisites are already settled.',
    '',
    '```text',
    'root',
    '├── decision-a',
    '└── decision-b',
    '```',
    '',
    '[Read the guide](https://example.com/guide) for more.',
  ].join('\n'),
  reframe: '---\nname: reframe\ndescription: Sharpen what is being built.\n---\n\n# Reframe\n\nName the problem precisely.',
  'dsh-doc': '---\nname: dsh-doc\ndescription: Facts about DeepSeek Harness.\n---\n\n# DSH documentation\n\nRead the installed documentation.',
}

function item(overrides: Partial<SkillListItem> & { id: string; name: string }): SkillListItem {
  return {
    description: 'A useful local skill.',
    source: 'user-dsh',
    provider: 'filesystem',
    path: `C:\\Users\\demo\\.dsh\\skills\\${overrides.name}\\SKILL.md`,
    fileState: 'writable',
    linked: false,
    modelInvocable: true,
    userInvocable: true,
    revision: `rev-${overrides.name}`,
    descriptionHash: `hash-${overrides.name}`,
    translations: {},
    ...overrides,
  }
}

const skills: SkillListItem[] = [
  item({
    id: 'grilling-id',
    name: 'grilling',
    description: 'Grill the user relentlessly about a plan, decision, or idea using the ask_user_question choice card.',
    whenToUse: 'When a plan needs stress-testing.',
    translations: {
      zh: { name: '拷问式思路压测', summary: '使用选择卡片，就计划、决策或想法进行连续追问，帮助思路做压力测试。', origin: 'automatic' },
      en: { name: 'Grilling', summary: 'Use choice cards to stress-test a plan, decision, or idea with relentless follow-up questions.', origin: 'automatic' },
    },
  }),
  item({
    id: 'reframe-id',
    name: 'reframe',
    description: 'Sharpen what is actually being built by naming it in the right words.',
    translations: {
      zh: { name: '重新框定问题', summary: '用更准确的词命名真正要解决的问题，让计划更清晰。', origin: 'automatic' },
      en: { name: 'Reframe', summary: 'Name the problem precisely so the plan describes the right thing.', origin: 'automatic' },
    },
  }),
  item({
    id: 'handoff-id',
    name: 'handoff',
    description: 'Compact the current conversation into a handoff document for another agent.',
    translations: {
      zh: { name: '会话交接', summary: '把当前上下文压缩成交接文档，让另一个 agent 能接着工作。', origin: 'author' },
      en: { name: 'Handoff', summary: 'Compact the current conversation into a handoff document for another agent.', origin: 'author' },
    },
  }),
  item({
    id: 'ppt-id',
    name: 'scientific-research-ppt',
    description: 'Create and review evidence-dense scientific presentations.',
    translations: {
      zh: { name: '科研 PPT', summary: '制作和检查有证据支撑的科研演示文稿，强调排版和逐页校对。', origin: 'automatic' },
      en: { name: 'Scientific research PPT', summary: 'Create and review evidence-dense scientific presentations with careful layout and page checks.', origin: 'automatic' },
    },
  }),
  item({
    id: 'doc-id',
    name: 'dsh-doc',
    source: 'custom',
    provider: 'filesystem',
    path: 'C:\\Users\\demo\\AppData\\Local\\Programs\\DeepSeek Harness\\resources\\app.asar\\dsh\\node_modules\\@deepseek-ai\\dsh-agent-preset\\skills\\dsh-doc\\SKILL.md',
    fileState: 'readonly',
    description: 'Facts about DeepSeek Harness, its settings, plugins, tools and installed APIs.',
    translations: {
      zh: { name: 'DSH 文档', summary: '查询 DeepSeek Harness 的已安装文档、设置、插件、工具和运行时 API。', origin: 'author' },
      en: { name: 'DSH documentation', summary: 'Look up installed DeepSeek Harness docs, settings, plugins, tools, and runtime APIs.', origin: 'author' },
    },
  }),
  item({
    id: 'upgrade-id',
    name: 'dsh-upgrade-plugin',
    source: 'custom',
    provider: 'filesystem',
    path: 'C:\\Users\\demo\\AppData\\Local\\Programs\\DeepSeek Harness\\resources\\app.asar\\dsh\\node_modules\\@deepseek-ai\\dsh-agent-preset\\skills\\dsh-upgrade-plugin\\SKILL.md',
    fileState: 'readonly',
    description: 'Diagnose and fix an installed DSH plugin that stopped loading after an upgrade.',
    translations: {
      zh: { name: '升级插件修复', summary: '当已安装的 DSH 插件升级后无法加载时，诊断并修复兼容性问题。', origin: 'automatic' },
      en: { name: 'Upgrade plugin repair', summary: 'Diagnose and fix a DSH plugin that stopped loading after an upgrade.', origin: 'automatic' },
    },
  }),
  item({
    id: 'office-id',
    name: 'office',
    source: 'bundled',
    provider: 'dsh-office',
    path: undefined,
    fileState: 'virtual',
    revision: undefined,
    description: 'Create, read, edit, and validate Word, PowerPoint, and Excel files.',
    translations: {
      zh: { name: 'Office 文档', summary: '创建、读取、编辑和验证 Word、PowerPoint 与 Excel 文件。', origin: 'automatic' },
      en: { name: 'Office documents', summary: 'Create, read, edit, and validate Word, PowerPoint, and Excel files.', origin: 'automatic' },
    },
  }),
  item({
    id: 'comp-id',
    name: 'computer-use',
    source: 'runtime',
    provider: 'dsh-cua',
    path: undefined,
    fileState: 'virtual',
    revision: undefined,
    modelInvocable: true,
    description: 'Observe and operate native desktop applications through Computer Use.',
    translations: {},
  }),
]

let activeLocale: 'zh' | 'en' = 'zh'
let snapshot: { active: string } = { active: activeLocale }
const listeners = new Set<() => void>()
const locale = {
  getSnapshot: () => snapshot,
  subscribe: (listener: () => void) => {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
}

const copiedDetail = (skill: SkillListItem): SkillDetail => {
  const raw = rawBySkill[skill.name] ?? `---\nname: ${skill.name}\ndescription: ${skill.description}\n---\n\n# ${skill.name}\n\nA sample body for layout review.`
  return { skill, raw, body: raw.slice(raw.indexOf('---', 4) + 3).trim(), frontmatter: { name: skill.name, description: skill.description } }
}

const api = {
  list: async () => ({
    workspaceId: 'workspace-1',
    workspace: { id: 'workspace-1', title: 'dsh-locale-skill-center', path: 'C:\\Users\\demo\\Projects\\dsh-locale-skill-center' },
    workspaces: [
      { id: 'workspace-1', title: 'dsh-locale-skill-center', path: 'C:\\Users\\demo\\Projects\\dsh-locale-skill-center' },
      { id: 'workspace-2', title: 'another-project', path: 'C:\\Users\\demo\\Projects\\another-project' },
    ],
    skills,
    complete: true,
    translation: { available: true, provider: 'qwen-token-plan-individual-cn', model: 'deepseek-v4.1-flash-1214' },
  }),
  read: async (_workspace: string | undefined, id: string) => copiedDetail(skills.find((skill) => skill.id === id) ?? skills[0]!),
  create: async () => ({ name: 'created', path: 'C:\\test', workspaceId: 'workspace-1' }),
  update: async () => ({ revision: 'rev-updated' }),
  setEnabled: async (_workspace: string | undefined, _id: string, enabled: boolean) => ({ revision: 'rev-updated', modelInvocable: enabled }),
  deleteSkill: async (): Promise<TrashItem> => ({ id: 'trash-1', name: 'grilling', kind: 'directory', originalPath: 'C:\\test', createdAt: new Date().toISOString() }),
  localize: async (_workspace: string | undefined, id: string, target: 'zh' | 'en') => {
    if (id === 'comp-id') {
      return target === 'zh'
        ? { name: '电脑操作', summary: '通过桌面控制观察并操作本机应用。', origin: 'automatic' as const }
        : { name: 'Computer use', summary: 'Observe and operate local desktop applications.', origin: 'automatic' as const }
    }
    return { name: id, summary: '自动翻译', origin: 'automatic' as const }
  },
  saveLocalization: async () => ({ ok: true as const }),
  translateFull: async (_workspace: string | undefined, _id: string, target: 'zh' | 'en') => ({
    text: target === 'zh'
      ? '# 拷问式思路压测\n\n不断追问用户，直到双方形成共同理解。\n\n## 按轮次推进设计树\n\n**当前前沿**是那些前置条件已经确定的决策。\n\n```text\nroot\n├── 决策 A\n└── 决策 B\n```\n\n[阅读指南](https://example.com/guide) 了解更多。'
      : '# Grilling\n\nInterview the user relentlessly until you share an understanding.',
    locale: target,
    cached: false,
    revision: 'rev-grilling',
  }),
  importDirectory: async () => ({ imported: 0, skipped: 0, failed: 0, results: [] }),
  importZip: async () => ({ imported: 0, skipped: 0, failed: 0, results: [] }),
  trashList: async () => ({ items: [] }),
  restoreTrash: async (): Promise<TrashItem> => ({ id: 'trash-1', name: 'grilling', kind: 'directory', originalPath: 'C:\\test', createdAt: new Date().toISOString() }),
  purgeTrash: async () => ({ ok: true as const }),
} as unknown as SkillCenterApi

function setLocale(next: 'zh' | 'en'): void {
  activeLocale = next
  snapshot = { active: next }
  for (const listener of [...listeners]) listener()
}

;(globalThis as any).__lscSetLocale = setLocale

const style = document.createElement('style')
style.textContent = STYLE_TEXT
document.head.appendChild(style)

const root = document.getElementById('root')!
function HostDocumentPortal({ children }: { children?: React.ReactNode }): React.ReactElement {
  return createPortal(React.createElement(React.Fragment, null, children), document.body)
}

createRoot(root).render(React.createElement(App, {
  api,
  locale,
  translate,
  useDocumentPortal: () => HostDocumentPortal,
}))
