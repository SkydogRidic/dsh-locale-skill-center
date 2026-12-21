import * as React from 'react'
import { LOCALES, type Locale, type SkillDetail } from '../core/types.ts'
import { ApiError, type SkillCenterApi } from './api.ts'
import { MarkdownPreview, stripFrontmatterForDisplay } from './markdown.tsx'

type Translator = (key: string, params?: Record<string, string | number>) => string

interface EditorProps {
  detail: SkillDetail
  workspaceId: string
  activeLocale: Locale
  t: Translator
  languageLabel: (locale: Locale) => string
  api: SkillCenterApi
  onClose: () => void
  onSaved: () => Promise<void> | void
  onReload: () => Promise<void> | void
  flash: (message: string, tone?: 'info' | 'success' | 'error') => void
}

type EditorTab = 'source' | 'preview' | 'translation'

export function SkillEditor({
  detail,
  workspaceId,
  activeLocale,
  t,
  languageLabel,
  api,
  onClose,
  onSaved,
  onReload,
  flash,
}: EditorProps): React.ReactElement {
  const readOnly = detail.skill.fileState !== 'writable'
  const [draft, setDraft] = React.useState(detail.raw ?? detail.body ?? '')
  const [savedRaw, setSavedRaw] = React.useState(detail.raw ?? detail.body ?? '')
  const [revision, setRevision] = React.useState(detail.skill.revision ?? '')
  const [tab, setTab] = React.useState<EditorTab>('source')
  const [targetLocale, setTargetLocale] = React.useState<Locale>(activeLocale)
  const [translation, setTranslation] = React.useState<{ text: string; locale: Locale; cached: boolean; revision?: string } | null>(null)
  const [translating, setTranslating] = React.useState(false)
  const [saving, setSaving] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [conflict, setConflict] = React.useState(false)

  const dirty = draft !== savedRaw
  const hasCurrentTranslation = translation !== null
    && translation.locale === targetLocale
    && translation.revision === revision
  const bodyForPreview = React.useMemo(() => stripFrontmatterForDisplay(draft), [draft])

  const close = (): void => {
    if (dirty && !readOnly && !window.confirm(t('editor.discardConfirm'))) return
    onClose()
  }

  React.useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') close()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const save = async (): Promise<void> => {
    if (readOnly || !dirty || saving) return
    setSaving(true)
    setError(null)
    setConflict(false)
    try {
      const result = await api.update(workspaceId, {
        id: detail.skill.id,
        expectedRevision: revision,
        raw: draft,
      })
      setRevision(result.revision)
      setSavedRaw(draft)
      setTranslation(null)
      await onSaved()
      flash(t('editor.saved'), 'success')
    } catch (cause) {
      if (cause instanceof ApiError && cause.code === 'REVISION_CONFLICT') {
        setConflict(true)
        setError(t('editor.conflict'))
      } else {
        setError(t('editor.saveFailed', { reason: cause instanceof Error ? cause.message : String(cause) }))
      }
    } finally {
      setSaving(false)
    }
  }

  const translate = async (): Promise<void> => {
    if (dirty || translating) return
    setTranslating(true)
    setError(null)
    try {
      const result = await api.translateFull(workspaceId, detail.skill.id, targetLocale)
      setTranslation(result)
      setTab('translation')
    } catch (cause) {
      setError(t('editor.translateFailed', { reason: cause instanceof Error ? cause.message : String(cause) }))
    } finally {
      setTranslating(false)
    }
  }

  const onTextareaKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>): void => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
      event.preventDefault()
      void save()
    }
  }

  return (
    <div className="lsc-editor-backdrop" role="dialog" aria-modal="true" aria-label={readOnly ? t('editor.viewTitle') : t('editor.editTitle')}>
      <div className="lsc-editor-shell">
        <header className="lsc-editor-head">
          <div className="lsc-editor-heading">
            <button type="button" className="lsc-btn lsc-btn-quiet lsc-back-btn" onClick={close}>
              ← {t('action.close')}
            </button>
            <div>
              <div className="lsc-eyebrow">{readOnly ? t('editor.viewTitle') : t('editor.editTitle')}</div>
              <div className="lsc-editor-name"><code>{detail.skill.name}</code></div>
            </div>
            {readOnly && <span className="lsc-chip lsc-chip-muted">{t('state.readOnly')}</span>}
            {dirty && !readOnly && <span className="lsc-chip lsc-chip-warn">{t('state.unsaved')}</span>}
          </div>
          <div className="lsc-editor-head-actions">
            {!readOnly && (
              <button type="button" className="lsc-btn lsc-btn-primary" disabled={!dirty || saving} onClick={() => void save()}>
                {saving ? t('action.saving') : t('action.save')}
              </button>
            )}
          </div>
        </header>

        {error !== null && (
          <div className="lsc-banner lsc-banner-error" role="alert">
            <span>{error}</span>
            {conflict && (
              <button type="button" className="lsc-btn lsc-btn-small" onClick={() => void onReload()}>
                {t('action.reload')}
              </button>
            )}
            <button type="button" className="lsc-icon-btn" aria-label={t('action.close')} onClick={() => setError(null)}>×</button>
          </div>
        )}

        <div className="lsc-editor-tabs" role="tablist" aria-label={t('editor.tabs')}>
          <button type="button" role="tab" aria-selected={tab === 'source'} className={tab === 'source' ? 'lsc-segment lsc-segment-active' : 'lsc-segment'} onClick={() => setTab('source')}>
            {t('editor.sourceTab')}
          </button>
          <button type="button" role="tab" aria-selected={tab === 'preview'} className={tab === 'preview' ? 'lsc-segment lsc-segment-active' : 'lsc-segment'} onClick={() => setTab('preview')}>
            {t('editor.previewTab')}
          </button>
          <button type="button" role="tab" aria-selected={tab === 'translation'} className={tab === 'translation' ? 'lsc-segment lsc-segment-active' : 'lsc-segment'} onClick={() => setTab('translation')}>
            {t('editor.translationTab')}
          </button>
        </div>

        <div className="lsc-editor-main">
          <section className="lsc-editor-canvas">
            <div className="lsc-editor-pane">
              {tab === 'source' && (
                <textarea
                  className="lsc-source-editor"
                  aria-label={t('editor.sourceTab')}
                  value={draft}
                  readOnly={readOnly}
                  spellCheck={false}
                  autoFocus
                  onChange={(event) => setDraft(event.target.value)}
                  onKeyDown={onTextareaKeyDown}
                />
              )}
              {tab === 'preview' && (
                bodyForPreview.trim() === ''
                  ? <p className="lsc-muted lsc-pad">{t('editor.previewEmpty')}</p>
                  : <div className="lsc-preview-scroll"><MarkdownPreview markdown={bodyForPreview} /></div>
              )}
              {tab === 'translation' && (
                <div className="lsc-translation-pane">
                  {dirty && (
                    <p className="lsc-banner lsc-banner-info">{t('editor.saveBeforeTranslate')}</p>
                  )}
                  {hasCurrentTranslation
                    ? (
                      <>
                        <div className="lsc-translation-banner">
                          <span>{t('editor.translatedReadonly')}</span>
                          <span>{languageLabel(targetLocale)}</span>
                        </div>
                        <div className="lsc-preview-scroll"><MarkdownPreview markdown={translation.text} /></div>
                      </>
                    )
                    : !dirty && (
                      <p className="lsc-muted lsc-pad">{t('editor.translateEmpty')}</p>
                    )}
                </div>
              )}
            </div>
          </section>

          <aside className="lsc-editor-side">
            {readOnly && <p className="lsc-note lsc-note-warn">{t('editor.readonlyNotice')}</p>}
            {!readOnly && <p className="lsc-note">{t('editor.immutableNotice')}</p>}
            <dl className="lsc-meta-list">
              <div><dt>{t('detail.fullName')}</dt><dd><code>{detail.skill.name}</code></dd></div>
              <div><dt>{t('detail.source')}</dt><dd>{detail.skill.source}</dd></div>
              {detail.skill.path !== undefined && <div><dt>{t('detail.path')}</dt><dd className="lsc-break"><code>{detail.skill.path}</code></dd></div>}
            </dl>

            <div className="lsc-editor-translate-card">
              <h3>{t('editor.translationTitle')}</h3>
              <p className="lsc-muted">{t('editor.translateHint')}</p>
              <label className="lsc-field">
                <span>{t('editor.targetLanguage')}</span>
                <select
                  value={targetLocale}
                  onChange={(event) => setTargetLocale(event.target.value as Locale)}
                >
                  {LOCALES.map((locale) => <option key={locale} value={locale}>{languageLabel(locale)}</option>)}
                </select>
              </label>
              <button
                type="button"
                className="lsc-btn lsc-btn-primary lsc-full-width"
                disabled={dirty || translating}
                title={dirty ? t('editor.saveBeforeTranslate') : undefined}
                onClick={() => void translate()}
              >
                {translating ? t('action.translating') : t('action.translateFull')}
              </button>
              {hasCurrentTranslation && <span className="lsc-chip lsc-chip-muted">{translation.cached ? t('editor.cached') : t('editor.translatedReadonly')}</span>}
            </div>
          </aside>
        </div>
      </div>
    </div>
  )
}
