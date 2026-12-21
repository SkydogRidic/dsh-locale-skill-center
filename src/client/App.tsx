import * as React from 'react'
import {
  LOCALES,
  type CreateSkillInput,
  type ImportResponse,
  type ListResponse,
  type Locale,
  type SkillDetail,
  type SkillListItem,
  type TargetRoot,
  type TrashItem,
} from '../core/types.ts'
import { ApiError, SkillCenterApi } from './api.ts'
import { SkillEditor } from './editor.tsx'
import { readPrefs, writePrefs } from './prefs.ts'

export type Translator = (key: string, params?: Record<string, string | number>) => string

export interface ClientLocale {
  getSnapshot(): { active?: string } | undefined
  subscribe(listener: () => void): () => void
}

export interface AppProps {
  api: SkillCenterApi
  locale: ClientLocale
  translate: (locale: Locale, key: string, params?: Record<string, string | number>) => string
  /** DSH slot standard prop: returns the host's document-level portal component. */
  useDocumentPortal?: () => React.ComponentType<{ children?: React.ReactNode }>
}

const LANGUAGE_LABELS: Record<Locale, string> = {
  zh: '中文',
  en: 'English',
  ja: '日本語',
  es: 'Español',
  fr: 'Français',
  de: 'Deutsch',
  ru: 'Русский',
  pt: 'Português (Brasil)',
}

const INTL_LOCALES: Record<Locale, string> = {
  zh: 'zh-CN',
  en: 'en-US',
  ja: 'ja-JP',
  es: 'es-ES',
  fr: 'fr-FR',
  de: 'de-DE',
  ru: 'ru-RU',
  pt: 'pt-BR',
}

const SOURCE_ORDER = ['bundled', 'project-dsh', 'project-agents', 'custom', 'user-dsh', 'user-agents', 'runtime'] as const
const TARGETS: readonly TargetRoot[] = ['user', 'shared', 'project']
const SOURCE_ACCENTS: Record<string, string> = {
  'user-dsh': 'var(--dsw-alias-state-business-primary)',
  'user-agents': 'var(--dsw-alias-state-business-primary)',
  'project-dsh': 'var(--dsw-alias-state-success-primary)',
  'project-agents': 'var(--dsw-alias-state-success-primary)',
  custom: 'var(--dsw-alias-state-warn-primary)',
  runtime: 'var(--dsw-alias-state-done-primary)',
  bundled: 'var(--dsw-alias-state-done-primary)',
}

function InlinePortal({ children }: { children?: React.ReactNode }): React.ReactElement {
  return React.createElement(React.Fragment, null, children)
}

function accentOfSource(source: string): string {
  return SOURCE_ACCENTS[source] ?? 'var(--dsw-alias-label-secondary)'
}

function normalizeLocale(value: unknown): Locale {
  const base = typeof value === 'string' ? value.toLowerCase().split('-')[0] : 'en'
  return (LOCALES as readonly string[]).includes(base) ? base as Locale : 'en'
}

function languageLabel(locale: Locale): string {
  return LANGUAGE_LABELS[locale]
}

function sourceLabel(t: Translator, source: string): string {
  if ((SOURCE_ORDER as readonly string[]).includes(source)) return t(`source.${source}`)
  if (source.startsWith('other:')) return `${t('source.other')} (${source.slice(6)})`
  return `${t('source.other')} (${source})`
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function targetLabel(t: Translator, target: TargetRoot): string {
  return t(`target.${target}`)
}

function createPageTranslator(locale: Locale, translate: AppProps['translate']): Translator {
  return (key, params) => translate(locale, key, params)
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(reader.error ?? new Error('Could not read file'))
    reader.onload = () => {
      const result = reader.result
      if (typeof result !== 'string' || !result.includes(',')) {
        reject(new Error('Unexpected file reader result'))
        return
      }
      resolve(result.slice(result.indexOf(',') + 1))
    }
    reader.readAsDataURL(file)
  })
}

interface CreateSeed {
  name?: string
  description?: string
  whenToUse?: string
  body?: string
  target?: TargetRoot
}

interface Notice {
  id: number
  tone: 'info' | 'success' | 'error'
  message: string
}

type Tab = 'skills' | 'import' | 'trash'
type ViewPref = 'all' | 'enabled' | 'disabled' | 'writable' | 'readonly'

export function App({ api, locale, translate, useDocumentPortal }: AppProps): React.ReactElement {
  const subscribe = React.useCallback((listener: () => void) => locale.subscribe(listener), [locale])
  const getSnapshot = React.useCallback(() => locale.getSnapshot(), [locale])
  const localeSnapshot = React.useSyncExternalStore(subscribe, getSnapshot)
  const lang = normalizeLocale(localeSnapshot?.active)
  const t = React.useMemo<Translator>(() => createPageTranslator(lang, translate), [lang, translate])
  const languageLabelFor = React.useCallback((value: Locale) => languageLabel(value), [])
  const Portal = useDocumentPortal?.() ?? InlinePortal

  const [initialPrefs] = React.useState(readPrefs)
  const [data, setData] = React.useState<ListResponse | null>(null)
  const [workspaceId, setWorkspaceId] = React.useState<string | undefined>(initialPrefs.workspaceId)
  const [loading, setLoading] = React.useState(true)
  const [loadError, setLoadError] = React.useState<string | null>(null)
  const [tab, setTab] = React.useState<Tab>('skills')
  const [search, setSearch] = React.useState('')
  const [sourceFilter, setSourceFilter] = React.useState<string>(initialPrefs.sourceFilter ?? 'all')
  const [statusFilter, setStatusFilter] = React.useState<ViewPref>(initialPrefs.statusFilter ?? 'all')
  const [accessFilter, setAccessFilter] = React.useState<ViewPref>(initialPrefs.accessFilter ?? 'all')
  const [collapsed, setCollapsed] = React.useState<Set<string>>(() => new Set(initialPrefs.collapsed ?? []))
  const [selectedId, setSelectedId] = React.useState<string | null>(null)
  const [editorDetail, setEditorDetail] = React.useState<SkillDetail | null>(null)
  const [createSeed, setCreateSeed] = React.useState<CreateSeed | undefined>(undefined)
  const [createOpen, setCreateOpen] = React.useState(false)
  const [localizingSkill, setLocalizingSkill] = React.useState<SkillListItem | null>(null)
  const [notice, setNotice] = React.useState<Notice | null>(null)
  const [autoWarning, setAutoWarning] = React.useState<string | null>(null)
  const [pending, setPending] = React.useState<Set<string>>(new Set())
  const [trashItems, setTrashItems] = React.useState<TrashItem[]>([])
  const [trashLoading, setTrashLoading] = React.useState(false)
  const [trashBusyId, setTrashBusyId] = React.useState<string | null>(null)
  const [trashError, setTrashError] = React.useState<string | null>(null)
  const attemptsRef = React.useRef(new Set<string>())
  const loadSequence = React.useRef(0)
  const noticeSequence = React.useRef(0)

  const flash = React.useCallback((message: string, tone: Notice['tone'] = 'info') => {
    noticeSequence.current += 1
    setNotice({ id: noticeSequence.current, message, tone })
  }, [])

  React.useEffect(() => {
    if (notice === null) return
    const handle = window.setTimeout(() => setNotice(null), notice.tone === 'error' ? 8000 : 4200)
    return () => window.clearTimeout(handle)
  }, [notice])

  React.useEffect(() => {
    writePrefs({
      workspaceId,
      sourceFilter,
      statusFilter: statusFilter === 'all' || statusFilter === 'enabled' || statusFilter === 'disabled' ? statusFilter : 'all',
      accessFilter: accessFilter === 'all' || accessFilter === 'writable' || accessFilter === 'readonly' ? accessFilter : 'all',
      collapsed: [...collapsed],
    })
  }, [workspaceId, sourceFilter, statusFilter, accessFilter, collapsed])

  const loadList = React.useCallback(async (target?: string): Promise<ListResponse | undefined> => {
    const sequence = ++loadSequence.current
    setLoading(true)
    setLoadError(null)
    try {
      const response = await api.list(target)
      if (sequence !== loadSequence.current) return undefined
      setData(response)
      if (response.workspaceId !== workspaceId) setWorkspaceId(response.workspaceId)
      writePrefs({ ...readPrefs(), workspaceId: response.workspaceId })
      setSelectedId((previous) => previous !== null && response.skills.some((skill) => skill.id === previous) ? previous : null)
      attemptsRef.current.clear()
      setAutoWarning(null)
      return response
    } catch (error) {
      if (sequence !== loadSequence.current) return undefined
      if (error instanceof ApiError && error.code === 'WORKSPACE_NOT_FOUND' && target !== undefined) {
        writePrefs({ ...readPrefs(), workspaceId: undefined })
        setWorkspaceId(undefined)
        setSelectedId(null)
        return undefined
      }
      setLoadError(errorMessage(error))
      return undefined
    } finally {
      if (sequence === loadSequence.current) setLoading(false)
    }
  }, [api, workspaceId])

  React.useEffect(() => {
    void loadList(workspaceId)
  }, [workspaceId, loadList])

  const refreshTrash = React.useCallback(async (): Promise<void> => {
    setTrashLoading(true)
    setTrashError(null)
    try {
      const response = await api.trashList()
      setTrashItems(response.items)
    } catch (error) {
      setTrashError(errorMessage(error))
    } finally {
      setTrashLoading(false)
    }
  }, [api])

  React.useEffect(() => {
    if (tab === 'trash') void refreshTrash()
  }, [tab, refreshTrash])

  React.useEffect(() => {
    if (data === null || !data.translation.available) return
    const missing = data.skills.filter((skill) => {
      const key = `${skill.id}:${skill.descriptionHash}:${lang}`
      return skill.translations[lang] === undefined && !attemptsRef.current.has(key)
    })
    if (missing.length === 0) return
    let stopped = false
    let next = 0
    const worker = async (): Promise<void> => {
      while (!stopped) {
        const skill = missing[next]
        next += 1
        if (skill === undefined) return
        const key = `${skill.id}:${skill.descriptionHash}:${lang}`
        if (attemptsRef.current.has(key)) continue
        attemptsRef.current.add(key)
        setPending((previous) => {
          const result = new Set(previous)
          result.add(key)
          return result
        })
        try {
          const translated = await api.localize(data.workspaceId, skill.id, lang)
          setData((previous) => {
            if (previous === null || previous.workspaceId !== data.workspaceId) return previous
            let changed = false
            const skills = previous.skills.map((item) => {
              if (item.id !== skill.id || item.descriptionHash !== skill.descriptionHash) return item
              changed = true
              return { ...item, translations: { ...item.translations, [lang]: translated } }
            })
            return changed ? { ...previous, skills } : previous
          })
        } catch (error) {
          setAutoWarning(errorMessage(error))
        } finally {
          setPending((previous) => {
            const result = new Set(previous)
            result.delete(key)
            return result
          })
        }
      }
    }
    void Promise.all([worker(), worker()])
    return () => { stopped = true }
  }, [data, lang, api])

  const allSkills = data?.skills ?? []
  const sourceOptions = React.useMemo(() => {
    const set = new Set(allSkills.map((skill) => skill.source))
    return [...set].sort((a, b) => {
      const ai = (SOURCE_ORDER as readonly string[]).indexOf(a)
      const bi = (SOURCE_ORDER as readonly string[]).indexOf(b)
      if (ai >= 0 || bi >= 0) return (ai < 0 ? 999 : ai) - (bi < 0 ? 999 : bi)
      return a.localeCompare(b)
    })
  }, [allSkills])

  const visibleSkills = React.useMemo(() => {
    const needle = search.trim().toLowerCase()
    return allSkills.filter((skill) => {
      if (sourceFilter !== 'all' && skill.source !== sourceFilter) return false
      if (statusFilter === 'enabled' && !skill.modelInvocable) return false
      if (statusFilter === 'disabled' && skill.modelInvocable) return false
      if (accessFilter === 'writable' && skill.fileState !== 'writable') return false
      if (accessFilter === 'readonly' && skill.fileState === 'writable') return false
      if (needle === '') return true
      if (skill.name.toLowerCase().includes(needle) || skill.description.toLowerCase().includes(needle)
        || (skill.whenToUse ?? '').toLowerCase().includes(needle)) return true
      return Object.values(skill.translations).some((value) => value !== undefined
        && (value.name.toLowerCase().includes(needle) || value.summary.toLowerCase().includes(needle)))
    })
  }, [allSkills, search, sourceFilter, statusFilter, accessFilter])

  const groups = React.useMemo(() => {
    const map = new Map<string, SkillListItem[]>()
    for (const skill of visibleSkills) {
      const list = map.get(skill.source)
      if (list === undefined) map.set(skill.source, [skill])
      else list.push(skill)
    }
    const extra = [...map.keys()].filter((key) => !(SOURCE_ORDER as readonly string[]).includes(key)).sort()
    return [...SOURCE_ORDER, ...extra].flatMap((key) => {
      const skills = map.get(key)
      return skills === undefined ? [] : [{ key, label: sourceLabel(t, key), skills }]
    })
  }, [visibleSkills, t])

  const hasActiveFilter = search.trim() !== '' || sourceFilter !== 'all' || statusFilter !== 'all' || accessFilter !== 'all'
  const selectedSkill = selectedId === null ? undefined : allSkills.find((skill) => skill.id === selectedId)
  const sourceName = (source: string): string => sourceLabel(t, source)

  const clearFilters = (): void => {
    setSearch('')
    setSourceFilter('all')
    setStatusFilter('all')
    setAccessFilter('all')
  }

  const changeWorkspace = (next: string): void => {
    if (next === workspaceId) return
    setData(null)
    setSelectedId(null)
    setEditorDetail(null)
    setWorkspaceId(next)
  }

  const toggleGroup = (key: string): void => {
    setCollapsed((previous) => {
      const result = new Set(previous)
      if (result.has(key)) result.delete(key)
      else result.add(key)
      return result
    })
  }

  const openEditor = async (skill: SkillListItem): Promise<void> => {
    try {
      const detail = await api.read(workspaceId, skill.id)
      setEditorDetail(detail)
    } catch (error) {
      flash(errorMessage(error), 'error')
    }
  }

  const reloadEditorFromDisk = async (): Promise<void> => {
    if (editorDetail === null) return
    try {
      const detail = await api.read(workspaceId, editorDetail.skill.id)
      setEditorDetail(detail)
      await loadList(workspaceId)
    } catch (error) {
      flash(errorMessage(error), 'error')
    }
  }

  const openLocalization = (skill: SkillListItem): void => {
    if (skill.fileState !== 'writable') return
    setLocalizingSkill(skill)
  }

  const copyAsTemplate = async (skill: SkillListItem): Promise<void> => {
    try {
      const detail = await api.read(workspaceId, skill.id)
      const suffix = '-copy'
      const name = skill.name.length + suffix.length > 64
        ? `${skill.name.slice(0, 64 - suffix.length).replace(/-+$/u, '')}${suffix}`
        : `${skill.name}${suffix}`
      setSelectedId(null)
      setCreateSeed({
        name,
        description: detail.skill.description,
        whenToUse: detail.skill.whenToUse ?? '',
        body: detail.body ?? '',
        target: 'user',
      })
      setCreateOpen(true)
    } catch (error) {
      flash(errorMessage(error), 'error')
    }
  }

  const toggleEnabled = async (skill: SkillListItem): Promise<void> => {
    try {
      await api.setEnabled(workspaceId, skill.id, !skill.modelInvocable)
      await loadList(workspaceId)
    } catch (error) {
      flash(errorMessage(error), 'error')
    }
  }

  const deleteSkill = async (skill: SkillListItem): Promise<void> => {
    if (!window.confirm(t('confirm.deleteSkill', { name: skill.name }))) return
    try {
      await api.deleteSkill(workspaceId, skill.id)
      setSelectedId(null)
      setEditorDetail((current) => current?.skill.id === skill.id ? null : current)
      await loadList(workspaceId)
      flash(t('state.deleted', { name: skill.name }), 'success')
    } catch (error) {
      flash(errorMessage(error), 'error')
    }
  }

  const afterCreate = async (name: string): Promise<void> => {
    setCreateOpen(false)
    setCreateSeed(undefined)
    const response = await loadList(workspaceId)
    if (response !== undefined) {
      const created = response.skills.find((skill) => skill.name === name)
      setSelectedId(created?.id ?? null)
    }
    flash(t('create.created'), 'success')
  }

  const afterImport = async (): Promise<void> => {
    await loadList(workspaceId)
  }

  const afterLocalization = async (): Promise<void> => {
    await loadList(workspaceId)
  }

  const refreshCurrent = (): void => {
    attemptsRef.current.clear()
    if (tab === 'trash') void refreshTrash()
    else void loadList(workspaceId)
  }

  const restoreTrash = async (item: TrashItem): Promise<void> => {
    if (!window.confirm(t('trash.restoreConfirm', { name: item.name }))) return
    setTrashBusyId(item.id)
    try {
      await api.restoreTrash(item.id)
      await refreshTrash()
      await loadList(workspaceId)
      flash(t('trash.restored'), 'success')
    } catch (error) {
      flash(t('trash.failed', { reason: errorMessage(error) }), 'error')
    } finally {
      setTrashBusyId(null)
    }
  }

  const purgeTrash = async (item: TrashItem): Promise<void> => {
    if (!window.confirm(t('trash.purgeConfirm', { name: item.name }))) return
    setTrashBusyId(item.id)
    try {
      await api.purgeTrash(item.id)
      await refreshTrash()
      flash(t('trash.purged'), 'success')
    } catch (error) {
      flash(t('trash.failed', { reason: errorMessage(error) }), 'error')
    } finally {
      setTrashBusyId(null)
    }
  }

  const formatDate = (iso: string): string => {
    try {
      return new Intl.DateTimeFormat(INTL_LOCALES[lang], { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso))
    } catch {
      return iso
    }
  }

  return (
    <div className="lsc-page" data-dsh-locale-skill-center="">
      <header className="lsc-header">
        <div className="lsc-mark" aria-hidden="true">
          <svg viewBox="0 0 48 48" width="42" height="42" fill="none">
            <rect x="5" y="7" width="38" height="34" rx="10" fill="currentColor" opacity="0.12" />
            <path d="M15 14.5h10.5c3.3 0 6 2.6 6 5.9V34h-4.2V21.2c0-1.3-1-2.3-2.3-2.3H15z" fill="currentColor" opacity="0.88" />
            <path d="M15 19.5h7.8c1.3 0 2.2 1 2.2 2.2V34h-4.2V24h-5.8z" fill="currentColor" opacity="0.42" />
            <circle cx="35" cy="15" r="3.2" fill="currentColor" opacity="0.65" />
          </svg>
        </div>
        <div className="lsc-header-copy">
          <h1>{t('app.title')}</h1>
          <div className="lsc-identity-line"><code>dsh-locale-skill-center</code></div>
          <p>{t('app.description')}</p>
        </div>
        <div className="lsc-header-actions">
          <button type="button" className="lsc-btn lsc-btn-primary" onClick={() => { setCreateSeed(undefined); setCreateOpen(true) }}>
            + {t('action.new')}
          </button>
        </div>
      </header>

      <div className="lsc-nav">
        <div className="lsc-tabs" role="tablist" aria-label={t('app.sections')}>
          <button type="button" role="tab" aria-selected={tab === 'skills'} className={tab === 'skills' ? 'lsc-tab lsc-tab-active' : 'lsc-tab'} onClick={() => setTab('skills')}>
            {t('tab.skills')}{data !== null && <span className="lsc-tab-count">{data.skills.length}</span>}
          </button>
          <button type="button" role="tab" aria-selected={tab === 'import'} className={tab === 'import' ? 'lsc-tab lsc-tab-active' : 'lsc-tab'} onClick={() => setTab('import')}>
            {t('tab.import')}
          </button>
          <button type="button" role="tab" aria-selected={tab === 'trash'} className={tab === 'trash' ? 'lsc-tab lsc-tab-active' : 'lsc-tab'} onClick={() => setTab('trash')}>
            {t('tab.trash')}{trashItems.length > 0 && <span className="lsc-tab-count">{trashItems.length}</span>}
          </button>
        </div>
        <div className="lsc-nav-right">
          {tab !== 'trash' && (
            <label className="lsc-workspace-select">
              <span>{t('app.workspace')}</span>
              <select
                value={data?.workspaceId ?? workspaceId ?? ''}
                disabled={data === null || loading}
                onChange={(event) => changeWorkspace(event.target.value)}
              >
                {data?.workspaces.map((workspace) => <option key={workspace.id} value={workspace.id}>{workspace.title}</option>)}
              </select>
            </label>
          )}
          <button type="button" className="lsc-btn lsc-btn-small" disabled={tab === 'trash' ? trashLoading : loading} onClick={refreshCurrent}>
            {tab === 'trash' ? (trashLoading ? t('action.loading') : t('app.refresh')) : (loading ? t('action.loading') : t('app.refresh'))}
          </button>
        </div>
      </div>

      {data !== null && !data.translation.available && tab === 'skills' && (
        <div className="lsc-banner lsc-banner-info">{t('state.translationUnavailable', { reason: data.translation.reason ?? '' })}</div>
      )}
      {autoWarning !== null && tab === 'skills' && (
        <div className="lsc-banner lsc-banner-warn" role="status">
          <span>{t('state.translationFailed', { reason: autoWarning })}</span>
          <button type="button" className="lsc-icon-btn" aria-label={t('action.close')} onClick={() => setAutoWarning(null)}>×</button>
        </div>
      )}
      {loadError !== null && (
        <div className="lsc-banner lsc-banner-error" role="alert">
          <span>{t('state.loadError', { reason: loadError })}</span>
          <button type="button" className="lsc-btn lsc-btn-small" onClick={refreshCurrent}>{t('action.retry')}</button>
        </div>
      )}

      {tab === 'skills' && (
        <main className="lsc-main">
          {data === null && loading && <div className="lsc-loading"><span className="lsc-spinner" aria-hidden="true" />{t('state.loading')}</div>}
          {data !== null && (
            <>
              <div className="lsc-toolbar">
                <div className="lsc-search">
                  <svg viewBox="0 0 20 20" width="17" height="17" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.4" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="m12.6 12.6 4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
                  <input
                    type="search"
                    value={search}
                    aria-label={t('search.placeholder')}
                    placeholder={t('search.placeholder')}
                    onChange={(event) => setSearch(event.target.value)}
                  />
                </div>
                <div className="lsc-filters">
                  <label><span>{t('filter.source')}</span>
                    <select aria-label={t('filter.source')} value={sourceFilter} onChange={(event) => setSourceFilter(event.target.value)}>
                      <option value="all">{t('filter.all')}</option>
                      {sourceOptions.map((source) => <option key={source} value={source}>{sourceName(source)}</option>)}
                    </select>
                  </label>
                  <label><span>{t('filter.status')}</span>
                    <select aria-label={t('filter.status')} value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as ViewPref)}>
                      <option value="all">{t('filter.all')}</option>
                      <option value="enabled">{t('filter.enabled')}</option>
                      <option value="disabled">{t('filter.disabled')}</option>
                    </select>
                  </label>
                  <label><span>{t('filter.access')}</span>
                    <select aria-label={t('filter.access')} value={accessFilter} onChange={(event) => setAccessFilter(event.target.value as ViewPref)}>
                      <option value="all">{t('filter.all')}</option>
                      <option value="writable">{t('filter.writable')}</option>
                      <option value="readonly">{t('filter.readonly')}</option>
                    </select>
                  </label>
                  {hasActiveFilter && <button type="button" className="lsc-btn lsc-btn-quiet lsc-btn-small" onClick={clearFilters}>{t('filter.clear')}</button>}
                </div>
              </div>
              <div className="lsc-result-line">
                <span>{t('filter.count', { shown: visibleSkills.length, total: allSkills.length })}</span>
                {loading && <span className="lsc-inline-loading"><span className="lsc-spinner lsc-spinner-small" aria-hidden="true" />{t('state.loading')}</span>}
              </div>
              {allSkills.length === 0
                ? <div className="lsc-empty"><div className="lsc-empty-icon">◇</div><h2>{t('state.empty')}</h2></div>
                : visibleSkills.length === 0
                  ? <div className="lsc-empty"><div className="lsc-empty-icon">⌕</div><h2>{t('state.emptyFiltered')}</h2><button type="button" className="lsc-btn lsc-btn-small" onClick={clearFilters}>{t('filter.clear')}</button></div>
                  : <div className="lsc-groups">
                      {groups.map((group) => {
                        const isCollapsed = collapsed.has(group.key)
                        return (
                          <section
                            className="lsc-group"
                            key={group.key}
                            style={{ '--lsc-accent': accentOfSource(group.key) } as React.CSSProperties}
                          >
                            <button
                              type="button"
                              className="lsc-group-head"
                              aria-expanded={!isCollapsed}
                              onClick={() => toggleGroup(group.key)}
                            >
                              <span className="lsc-chevron" aria-hidden="true">{isCollapsed ? '›' : '⌄'}</span>
                              <span className="lsc-group-mark" aria-hidden="true" />
                              <span className="lsc-group-title">{group.label}</span>
                              <span className="lsc-group-count">{group.skills.length}</span>
                            </button>
                            {!isCollapsed && (
                              <div className="lsc-list">
                                {group.skills.map((skill) => {
                                  const translated = skill.translations[lang]
                                  const displayName = translated?.name ?? skill.name
                                  const displaySummary = translated?.summary ?? skill.description
                                  const pendingNow = pending.has(`${skill.id}:${skill.descriptionHash}:${lang}`)
                                  return (
                                    <button
                                      type="button"
                                      key={skill.id}
                                      className="lsc-skill-row"
                                      style={{ '--lsc-row-accent': accentOfSource(skill.source) } as React.CSSProperties}
                                      onClick={() => setSelectedId(skill.id)}
                                    >
                                      <span className="lsc-skill-main">
                                        <span className="lsc-skill-title-line">
                                          <span className="lsc-skill-title">{displayName}</span>
                                          {translated !== undefined && <span className={`lsc-chip ${translated.origin === 'author' ? 'lsc-chip-author' : 'lsc-chip-auto'}`}>{translated.origin === 'author' ? t('state.author') : t('state.auto')}</span>}
                                          {!skill.modelInvocable && <span className="lsc-chip lsc-chip-muted">{t('state.disabled')}</span>}
                                          {skill.fileState !== 'writable' && <span className="lsc-chip lsc-chip-muted">{t('state.readOnly')}</span>}
                                          {skill.linked && <span className="lsc-chip lsc-chip-muted">{t('state.linked')}</span>}
                                          {skill.fileState === 'virtual' && <span className="lsc-chip lsc-chip-muted">{t('state.noFile')}</span>}
                                          {pendingNow && <span className="lsc-chip lsc-chip-muted">{t('state.pending')}</span>}
                                        </span>
                                        <code className="lsc-skill-fullname">{skill.name}</code>
                                        <span className="lsc-skill-summary" title={displaySummary}>{displaySummary}</span>
                                      </span>
                                      <span className="lsc-row-chevron" aria-hidden="true">›</span>
                                    </button>
                                  )
                                })}
                              </div>
                            )}
                          </section>
                        )
                      })}
                    </div>}
            </>
          )}
        </main>
      )}

      {tab === 'import' && (
        <main className="lsc-main">
          <ImportPanel api={api} workspaceId={data?.workspaceId} t={t} onImported={afterImport} flash={flash} />
        </main>
      )}

      {tab === 'trash' && (
        <main className="lsc-main">
          <section className="lsc-panel">
            <div className="lsc-panel-head">
              <div>
                <h2>{t('trash.title')}</h2>
                <p>{t('trash.description')}</p>
              </div>
            </div>
            {trashError !== null && <div className="lsc-banner lsc-banner-error" role="alert"><span>{t('trash.failed', { reason: trashError })}</span><button type="button" className="lsc-btn lsc-btn-small" onClick={() => void refreshTrash()}>{t('action.retry')}</button></div>}
            {trashLoading
              ? <div className="lsc-loading"><span className="lsc-spinner" aria-hidden="true" />{t('state.loadingTrash')}</div>
              : trashItems.length === 0
                ? <div className="lsc-empty lsc-empty-compact"><div className="lsc-empty-icon">⌫</div><h2>{t('trash.empty')}</h2></div>
                : <div className="lsc-trash-list">
                    {trashItems.map((item) => (
                      <article className="lsc-trash-row" key={item.id}>
                        <div className="lsc-trash-main">
                          <div className="lsc-skill-title-line"><span className="lsc-skill-title">{item.name}</span><span className="lsc-chip lsc-chip-muted">{t(item.kind === 'directory' ? 'trash.kindDirectory' : 'trash.kindFile')}</span></div>
                          <dl className="lsc-meta-list lsc-meta-compact">
                            <div><dt>{t('trash.deletedAt')}</dt><dd>{formatDate(item.createdAt)}</dd></div>
                            <div><dt>{t('trash.originalPath')}</dt><dd className="lsc-break"><code>{item.originalPath}</code></dd></div>
                          </dl>
                        </div>
                        <div className="lsc-trash-actions">
                          <button type="button" className="lsc-btn lsc-btn-small" disabled={trashBusyId === item.id} onClick={() => void restoreTrash(item)}>{t('action.restore')}</button>
                          <button type="button" className="lsc-btn lsc-btn-small lsc-btn-danger" disabled={trashBusyId === item.id} onClick={() => void purgeTrash(item)}>{t('action.purge')}</button>
                        </div>
                      </article>
                    ))}
                  </div>}
          </section>
        </main>
      )}

      {selectedSkill !== undefined && (
        <Portal>
          <div className="lsc-drawer-scrim" role="presentation" onClick={() => setSelectedId(null)} />
          <aside className="lsc-drawer" role="dialog" aria-modal="false" aria-label={t('detail.title')}>
            <div className="lsc-drawer-head">
              <div>
                <div className="lsc-eyebrow">{t('detail.title')}</div>
                <h2>{selectedSkill.translations[lang]?.name ?? selectedSkill.name}</h2>
                <code className="lsc-fullname">{selectedSkill.name}</code>
              </div>
              <button type="button" className="lsc-icon-btn" aria-label={t('action.close')} onClick={() => setSelectedId(null)}>×</button>
            </div>
            <div className="lsc-drawer-tags">
              {selectedSkill.translations[lang] !== undefined && <span className={`lsc-chip ${selectedSkill.translations[lang]!.origin === 'author' ? 'lsc-chip-author' : 'lsc-chip-auto'}`}>{selectedSkill.translations[lang]!.origin === 'author' ? t('state.author') : t('state.auto')}</span>}
              <span className="lsc-chip lsc-chip-muted">{selectedSkill.modelInvocable ? t('state.enabled') : t('state.disabled')}</span>
              {selectedSkill.fileState !== 'writable' && <span className="lsc-chip lsc-chip-muted">{t('state.readOnly')}</span>}
              {selectedSkill.linked && <span className="lsc-chip lsc-chip-muted">{t('state.linked')}</span>}
            </div>
            <p className="lsc-drawer-summary">{selectedSkill.translations[lang]?.summary ?? selectedSkill.description}</p>
            <dl className="lsc-meta-list">
              <div><dt>{t('detail.source')}</dt><dd>{sourceName(selectedSkill.source)}</dd></div>
              <div><dt>{t('detail.fullName')}</dt><dd><code>{selectedSkill.name}</code></dd></div>
              <div><dt>{t('detail.path')}</dt><dd className="lsc-break">{selectedSkill.path !== undefined ? <code>{selectedSkill.path}</code> : t('detail.noPath')}</dd></div>
              <div><dt>{t('detail.modelInvocable')}</dt><dd>{selectedSkill.modelInvocable ? t('state.enabled') : t('state.disabled')}</dd></div>
              <div><dt>{t('detail.userInvocable')}</dt><dd>{selectedSkill.userInvocable ? t('state.enabled') : t('state.disabled')}</dd></div>
            </dl>
            <section className="lsc-drawer-section">
              <h3>{t('detail.original')}</h3>
              <p>{selectedSkill.description}</p>
            </section>
            {selectedSkill.whenToUse !== undefined && (
              <section className="lsc-drawer-section">
                <h3>{t('detail.whenToUse')}</h3>
                <p>{selectedSkill.whenToUse}</p>
              </section>
            )}
            <div className="lsc-drawer-actions">
              <button type="button" className="lsc-btn lsc-btn-primary" onClick={() => void openEditor(selectedSkill)}>
                {selectedSkill.fileState === 'writable' ? t('action.edit') : t('action.view')}
              </button>
              <button type="button" className="lsc-btn" onClick={() => void copyAsTemplate(selectedSkill)}>{t('action.copyTemplate')}</button>
              {selectedSkill.fileState === 'writable' && (
                <button type="button" className="lsc-btn" onClick={() => void toggleEnabled(selectedSkill)}>
                  {selectedSkill.modelInvocable ? t('action.disable') : t('action.enable')}
                </button>
              )}
              {selectedSkill.fileState === 'writable' && (
                <button type="button" className="lsc-btn" onClick={() => openLocalization(selectedSkill)}>{t('action.openLocalization')}</button>
              )}
              {selectedSkill.fileState === 'writable' && (
                <button type="button" className="lsc-btn lsc-btn-danger" onClick={() => void deleteSkill(selectedSkill)}>{t('action.delete')}</button>
              )}
            </div>
          </aside>
        </Portal>
      )}

      {editorDetail !== null && (
        <Portal>
          <SkillEditor
            key={`${editorDetail.skill.id}:${editorDetail.skill.revision ?? editorDetail.skill.descriptionHash}`}
            detail={editorDetail}
            workspaceId={data?.workspaceId ?? workspaceId ?? ''}
            activeLocale={lang}
            t={t}
            languageLabel={languageLabelFor}
            api={api}
            onClose={() => setEditorDetail(null)}
            onSaved={async () => { await loadList(workspaceId) }}
            onReload={reloadEditorFromDisk}
            flash={flash}
          />
        </Portal>
      )}

      {createOpen && (
        <Portal>
          <CreateDialog
            api={api}
            workspaceId={data?.workspaceId ?? workspaceId ?? ''}
            seed={createSeed}
            t={t}
            onClose={() => { setCreateOpen(false); setCreateSeed(undefined) }}
            onCreated={afterCreate}
          />
        </Portal>
      )}

      {localizingSkill !== null && (
        <Portal>
          <LocalizationDialog
            skill={localizingSkill}
            activeLocale={lang}
            api={api}
            workspaceId={data?.workspaceId ?? workspaceId ?? ''}
            t={t}
            languageLabel={languageLabelFor}
            onClose={() => setLocalizingSkill(null)}
            onSaved={afterLocalization}
            flash={flash}
          />
        </Portal>
      )}

      {notice !== null && (
        <Portal>
          <div className={`lsc-toast lsc-toast-${notice.tone}`} role={notice.tone === 'error' ? 'alert' : 'status'}>
            <span>{notice.message}</span>
            <button type="button" className="lsc-icon-btn" aria-label={t('action.close')} onClick={() => setNotice(null)}>×</button>
          </div>
        </Portal>
      )}
    </div>
  )
}

interface CreateDialogProps {
  api: SkillCenterApi
  workspaceId: string
  seed: CreateSeed | undefined
  t: Translator
  onClose: () => void
  onCreated: (name: string) => Promise<void> | void
}

function CreateDialog({ api, workspaceId, seed, t, onClose, onCreated }: CreateDialogProps): React.ReactElement {
  const [name, setName] = React.useState(seed?.name ?? '')
  const [description, setDescription] = React.useState(seed?.description ?? '')
  const [whenToUse, setWhenToUse] = React.useState(seed?.whenToUse ?? '')
  const [body, setBody] = React.useState(seed?.body ?? '')
  const [target, setTarget] = React.useState<TargetRoot>(seed?.target ?? 'user')
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  const submit = async (event: React.FormEvent): Promise<void> => {
    event.preventDefault()
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(name)) {
      setError(t('create.nameHint'))
      return
    }
    if (description.trim() === '') {
      setError(t('create.missingDescription'))
      return
    }
    setBusy(true)
    setError(null)
    try {
      const input: CreateSkillInput = {
        target,
        name,
        description,
        ...(whenToUse.trim() === '' ? {} : { whenToUse }),
        body,
      }
      const result = await api.create(workspaceId, input)
      await onCreated(result.name)
    } catch (cause) {
      setError(t('create.failed', { reason: errorMessage(cause) }))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="lsc-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="lsc-modal" role="dialog" aria-modal="true" aria-label={t('create.title')}>
        <div className="lsc-modal-head">
          <div><div className="lsc-eyebrow">SKILL.md</div><h2>{t('create.title')}</h2></div>
          <button type="button" className="lsc-icon-btn" aria-label={t('action.close')} onClick={onClose}>×</button>
        </div>
        <form onSubmit={(event) => void submit(event)}>
          {error !== null && <div className="lsc-banner lsc-banner-error" role="alert">{error}</div>}
          <label className="lsc-field">
            <span>{t('create.name')}</span>
            <input autoFocus required value={name} placeholder="my-skill" onChange={(event) => setName(event.target.value)} spellCheck={false} />
            <small>{t('create.nameHint')}</small>
          </label>
          <label className="lsc-field">
            <span>{t('create.description')}</span>
            <textarea required rows={2} value={description} onChange={(event) => setDescription(event.target.value)} />
          </label>
          <label className="lsc-field">
            <span>{t('create.whenToUse')}</span>
            <input value={whenToUse} onChange={(event) => setWhenToUse(event.target.value)} />
          </label>
          <label className="lsc-field">
            <span>{t('create.body')}</span>
            <textarea className="lsc-body-input" rows={10} value={body} onChange={(event) => setBody(event.target.value)} spellCheck={false} />
          </label>
          <label className="lsc-field">
            <span>{t('create.target')}</span>
            <select value={target} onChange={(event) => setTarget(event.target.value as TargetRoot)}>
              {TARGETS.map((value) => <option key={value} value={value}>{targetLabel(t, value)}</option>)}
            </select>
          </label>
          <p className="lsc-note">{t('create.hint')}</p>
          <div className="lsc-modal-actions">
            <button type="button" className="lsc-btn" onClick={onClose}>{t('action.cancel')}</button>
            <button type="submit" className="lsc-btn lsc-btn-primary" disabled={busy}>{busy ? t('action.saving') : t('action.create')}</button>
          </div>
        </form>
      </section>
    </div>
  )
}

interface LocalizationDialogProps {
  skill: SkillListItem
  activeLocale: Locale
  api: SkillCenterApi
  workspaceId: string
  t: Translator
  languageLabel: (locale: Locale) => string
  onClose: () => void
  onSaved: () => Promise<void> | void
  flash: (message: string, tone?: Notice['tone']) => void
}

function LocalizationDialog({
  skill, activeLocale, api, workspaceId, t, languageLabel, onClose, onSaved, flash,
}: LocalizationDialogProps): React.ReactElement {
  const initial = skill.translations[activeLocale]
  const [targetLocale, setTargetLocale] = React.useState<Locale>(activeLocale)
  const [name, setName] = React.useState(initial?.name ?? '')
  const [summary, setSummary] = React.useState(initial?.summary ?? '')
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  const changeLocale = (next: Locale): void => {
    setTargetLocale(next)
    setName(skill.translations[next]?.name ?? '')
    setSummary(skill.translations[next]?.summary ?? '')
    setError(null)
  }

  const persist = async (nextName: string, nextSummary: string, message: string): Promise<void> => {
    setBusy(true)
    setError(null)
    try {
      await api.saveLocalization(workspaceId, skill.id, targetLocale, nextName, nextSummary)
      await onSaved()
      flash(message, 'success')
      onClose()
    } catch (cause) {
      setError(t('localization.failed', { reason: errorMessage(cause) }))
    } finally {
      setBusy(false)
    }
  }

  const save = async (): Promise<void> => {
    if ((name.trim() === '') !== (summary.trim() === '')) {
      setError(t('localization.missing'))
      return
    }
    await persist(name, summary, t('localization.saved'))
  }

  return (
    <div className="lsc-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="lsc-modal" role="dialog" aria-modal="true" aria-label={t('localization.title')}>
        <div className="lsc-modal-head">
          <div><div className="lsc-eyebrow">{skill.name}</div><h2>{t('localization.title')}</h2></div>
          <button type="button" className="lsc-icon-btn" aria-label={t('action.close')} onClick={onClose}>×</button>
        </div>
        {error !== null && <div className="lsc-banner lsc-banner-error" role="alert">{error}</div>}
        <p className="lsc-note">{t('localization.description')}</p>
        <label className="lsc-field">
          <span>{t('localization.language')}</span>
          <select value={targetLocale} onChange={(event) => changeLocale(event.target.value as Locale)}>
            {LOCALES.map((value) => <option key={value} value={value}>{languageLabel(value)}</option>)}
          </select>
        </label>
        <label className="lsc-field">
          <span>{t('localization.name')}</span>
          <input value={name} onChange={(event) => setName(event.target.value)} />
        </label>
        <label className="lsc-field">
          <span>{t('localization.summary')}</span>
          <textarea rows={5} value={summary} onChange={(event) => setSummary(event.target.value)} />
        </label>
        <p className="lsc-note">{t('localization.prefill')}</p>
        <div className="lsc-modal-actions">
          <button type="button" className="lsc-btn" onClick={onClose}>{t('action.cancel')}</button>
          <button type="button" className="lsc-btn lsc-btn-danger" disabled={busy} onClick={() => void persist('', '', t('localization.cleared'))}>{t('localization.clear')}</button>
          <button type="button" className="lsc-btn lsc-btn-primary" disabled={busy} onClick={() => void save()}>{busy ? t('action.saving') : t('action.saveLocalization')}</button>
        </div>
      </section>
    </div>
  )
}

interface ImportPanelProps {
  api: SkillCenterApi
  workspaceId: string | undefined
  t: Translator
  onImported: () => Promise<void> | void
  flash: (message: string, tone?: Notice['tone']) => void
}

function ImportPanel({ api, workspaceId, t, onImported, flash }: ImportPanelProps): React.ReactElement {
  const [target, setTarget] = React.useState<TargetRoot>('user')
  const [sourceDir, setSourceDir] = React.useState('')
  const [file, setFile] = React.useState<File | null>(null)
  const [busy, setBusy] = React.useState(false)
  const [result, setResult] = React.useState<ImportResponse | null>(null)
  const [error, setError] = React.useState<string | null>(null)

  const run = async (operation: () => Promise<ImportResponse>): Promise<void> => {
    setBusy(true)
    setError(null)
    try {
      const response = await operation()
      setResult(response)
      await onImported()
      flash(t('import.finished'), 'success')
    } catch (cause) {
      setError(t('import.failedWith', { reason: errorMessage(cause) }))
    } finally {
      setBusy(false)
    }
  }

  const importDirectory = (event: React.FormEvent): void => {
    event.preventDefault()
    if (sourceDir.trim() === '') { setError(t('import.noFolder')); return }
    if (workspaceId === undefined) return
    void run(() => api.importDirectory(workspaceId, target, sourceDir.trim()))
  }

  const importZip = async (): Promise<void> => {
    if (file === null) { setError(t('import.needZip')); return }
    if (file.size > 24 * 1024 * 1024) { setError(t('import.tooLarge')); return }
    if (workspaceId === undefined) return
    let base64: string
    try {
      base64 = await readFileAsBase64(file)
    } catch (cause) {
      setError(t('import.readFailed', { reason: errorMessage(cause) }))
      return
    }
    await run(() => api.importZip(workspaceId, target, file.name, base64))
  }

  return (
    <section className="lsc-panel">
      <div className="lsc-panel-head"><div><h2>{t('import.title')}</h2><p>{t('import.description')}</p></div></div>
      {error !== null && <div className="lsc-banner lsc-banner-error" role="alert">{error}</div>}
      <label className="lsc-field lsc-field-short">
        <span>{t('import.target')}</span>
        <select value={target} onChange={(event) => setTarget(event.target.value as TargetRoot)}>
          {TARGETS.map((value) => <option key={value} value={value}>{targetLabel(t, value)}</option>)}
        </select>
      </label>
      <div className="lsc-import-grid">
        <form className="lsc-import-card" onSubmit={importDirectory}>
          <h3>{t('import.folder')}</h3>
          <p>{t('import.folderHint')}</p>
          <label className="lsc-field">
            <span>{t('import.folderPlaceholder')}</span>
            <input value={sourceDir} onChange={(event) => setSourceDir(event.target.value)} placeholder="/absolute/path/to/skills" spellCheck={false} />
          </label>
          <button type="submit" className="lsc-btn" disabled={busy || workspaceId === undefined}>{busy ? t('import.busy') : t('action.importFolder')}</button>
        </form>
        <div className="lsc-import-card">
          <h3>{t('import.zip')}</h3>
          <p>{t('import.zipHint')}</p>
          <label className="lsc-file-picker">
            <input type="file" accept=".zip,application/zip" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
            <span className="lsc-btn lsc-btn-small">{t('action.chooseZip')}</span>
            <span className="lsc-file-name">{file === null ? t('import.zipNone') : t('import.zipSelected', { name: file.name, size: Math.round(file.size / 1024) })}</span>
          </label>
          <button type="button" className="lsc-btn" disabled={busy || workspaceId === undefined} onClick={() => void importZip()}>{busy ? t('import.busy') : t('action.importZip')}</button>
        </div>
      </div>
      {result !== null && (
        <section className="lsc-import-results" aria-live="polite">
          <h3>{t('import.results')}</h3>
          <p className="lsc-muted">{t('import.resultSummary', { imported: result.imported, skipped: result.skipped, failed: result.failed })}</p>
          <ul>
            {result.results.map((item, index) => (
              <li key={`${item.name ?? item.path ?? 'item'}:${index}`} className={`lsc-result-${item.status}`}>
                <span className="lsc-result-status">{t(`import.${item.status}`)}</span>
                <span className="lsc-result-name">{item.name ?? item.path ?? '—'}</span>
                {item.reason !== undefined && <span className="lsc-result-reason">{item.reason}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </section>
  )
}
