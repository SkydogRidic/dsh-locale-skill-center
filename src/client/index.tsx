import * as React from 'react'
import { App } from './App.tsx'
import { SkillCenterApi } from './api.ts'
import { dictionaries, translate } from './i18n.ts'
import { STYLE_TEXT } from './styles.ts'

const PACKAGE_ID = 'dsh-locale-skill-center'
const NAMESPACE = PACKAGE_ID
const PANEL_ID = 'locale-skill-center'
const STYLE_ID = 'dsh-locale-skill-center-styles'

export const inject = ['slots', 'locale']

function PanelIcon({ size, active }: { size: number; active: boolean }): React.ReactElement {
  return (
    <svg
      data-dsh-panel-entry={PANEL_ID}
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="4" y="3.5" width="16" height="17" rx="4" />
      <path d="M8.2 8.2h7.6M8.2 11.6h5.6M8.2 15h4.2" />
      <circle cx="16.3" cy="15.9" r="1.6" fill={active ? 'currentColor' : 'none'} />
    </svg>
  )
}

export function apply(ctx: any): void {
  ctx.effect(
    () => ctx.locale.register(NAMESPACE, dictionaries),
    'locale-skill-center: dictionaries',
  )
  const bound = ctx.locale.bind(NAMESPACE)
  const api = new SkillCenterApi()
  const face = { api, locale: ctx.locale, translate }

  ctx.effect(() => {
    if (typeof document === 'undefined' || document.head === null) return () => undefined
    const style = document.createElement('style')
    style.id = STYLE_ID
    style.textContent = STYLE_TEXT
    document.head.appendChild(style)
    return () => {
      if (style.parentNode !== null) style.parentNode.removeChild(style)
    }
  }, 'locale-skill-center: styles')

  ctx.effect(() => {
    const disposeSidebar = ctx.slots.inject('sidebar.panellist', () =>
      ctx.slots.register({
        name: 'sidebar.panellist',
        id: PANEL_ID,
        order: 31,
        label: () => bound('entry.label'),
      }, PanelIcon))
    const disposeMain = ctx.slots.inject('main', () =>
      ctx.slots.register({
        name: 'main',
        key: PANEL_ID,
        inject: () => face,
      }, App as never))
    return () => {
      disposeSidebar()
      disposeMain()
    }
  }, 'locale-skill-center: slots')
}

export { PACKAGE_ID }
