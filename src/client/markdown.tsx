import * as React from 'react'
import DOMPurify from 'dompurify'
import { marked } from 'marked'

export function stripFrontmatterForDisplay(raw: string): string {
  const match = /^(?:\uFEFF)?---[ \t]*\r?\n[\s\S]*?\r?\n(?:---|\.\.\.)[ \t]*(?:\r?\n|$)/u.exec(raw)
  return match === null ? raw : raw.slice(match[0].length)
}

export function renderMarkdown(markdown: string): string {
  const rendered = marked.parse(markdown, { async: false, gfm: true, breaks: false })
  const html = typeof rendered === 'string' ? rendered : ''
  return DOMPurify.sanitize(html, {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ['style', 'script', 'iframe', 'object', 'embed', 'form', 'input', 'button'],
    FORBID_ATTR: ['style', 'onerror', 'onclick', 'onload'],
  })
}

export function MarkdownPreview({ markdown }: { markdown: string }): React.ReactElement {
  const html = React.useMemo(() => renderMarkdown(markdown), [markdown])
  return React.createElement('div', {
    className: 'lsc-markdown',
    dangerouslySetInnerHTML: { __html: html },
  })
}
