import { describe, expect, it } from 'vitest'
import {
  chunkMaskedMarkdown,
  maskMarkdownForTranslation,
  restoreMaskedContent,
} from '../src/core/markdown-mask.ts'

const SOURCE = [
  '# Translate this heading',
  '',
  'Use `npm install` and visit [the docs](https://example.com/docs?q=1).',
  '',
  '```ts',
  'const answer = 42',
  'console.log("keep this code exactly")',
  '```',
  '',
  'A bare URL https://example.org/path and an entity &amp; stay unchanged.',
  '',
  '> A quoted paragraph to translate.',
].join('\n')

describe('markdown translation masking', () => {
  it('protects code, links, URLs, entities, and HTML while leaving prose translatable', () => {
    const masked = maskMarkdownForTranslation(SOURCE, 'TEST')
    expect(masked.masked).not.toContain('const answer = 42')
    expect(masked.masked).not.toContain('https://example.org/path')
    expect(masked.masked).not.toContain('https://example.com/docs?q=1')
    expect(masked.masked).not.toContain('&amp;')
    expect(masked.masked).toContain('# Translate this heading')
    expect(masked.masked).toContain('A quoted paragraph to translate.')
    expect(masked.tokens.length).toBeGreaterThanOrEqual(5)
  })

  it('restores protected content exactly after an identified translation', () => {
    const masked = maskMarkdownForTranslation(SOURCE, 'TEST')
    const fake = masked.masked.replace('Translate this heading', '翻译标题')
    const restored = restoreMaskedContent(fake, masked.tokenPrefix, masked.tokens)
    expect(restored).toContain('# 翻译标题')
    expect(restored).toContain('const answer = 42')
    expect(restored).toContain('https://example.com/docs?q=1')
    expect(restored).toContain('&amp;')
    expect(restored).toContain('`npm install`')
  })

  it('rejects a translation that loses or duplicates a protected marker', () => {
    const masked = maskMarkdownForTranslation('Use `code` here.', 'TEST')
    expect(() => restoreMaskedContent('Use something here.', masked.tokenPrefix, masked.tokens)).toThrow(/protected content/)
    expect(() => restoreMaskedContent(masked.masked + masked.masked, masked.tokenPrefix, masked.tokens)).toThrow(/protected content/)
  })

  it('chunks long markup without splitting protected tokens', () => {
    const source = Array.from({ length: 60 }, (_, index) => `Paragraph ${index} with \`some code ${index}\` and ${'word '.repeat(25)}.`).join('\n\n')
    const masked = maskMarkdownForTranslation(source, 'TEST')
    const chunks = chunkMaskedMarkdown(masked.masked, 500)
    expect(chunks.length).toBeGreaterThan(1)
    expect(chunks.every((chunk) => chunk.length <= 500)).toBe(true)
    const joined = chunks.join('\n\n')
    for (let index = 0; index < masked.tokens.length; index += 1) {
      expect(joined).toContain(`${masked.tokenPrefix}${index}⟧`)
    }
  })
})
