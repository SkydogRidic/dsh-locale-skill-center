import { randomBytes } from 'node:crypto'
import { SkillCenterError } from './errors.ts'

export interface MaskedMarkdown {
  masked: string
  tokens: string[]
  tokenPrefix: string
}

function protectFencedBlocks(text: string, protect: (value: string) => string): string {
  const lines = text.split('\n')
  const out: string[] = []
  let index = 0
  while (index < lines.length) {
    const line = lines[index] ?? ''
    const opening = /^( {0,3})(`{3,}|~{3,})/u.exec(line)
    if (opening === null) {
      out.push(line)
      index += 1
      continue
    }
    const char = opening[2]![0]!
    const minimumLength = opening[2]!.length
    const closing = new RegExp(`^ {0,3}${char}{${minimumLength},}[ \\t]*$`, 'u')
    let end = index + 1
    while (end < lines.length && !closing.test(lines[end] ?? '')) end += 1
    end = Math.min(end, lines.length - 1)
    out.push(protect(lines.slice(index, end + 1).join('\n')))
    index = end + 1
  }
  return out.join('\n')
}

function isTokenBoundarySafe(text: string, cut: number): number {
  if (cut <= 0) return Math.max(1, cut)
  const before = text.slice(0, cut)
  const open = before.lastIndexOf('⟦')
  const close = before.lastIndexOf('⟧')
  if (open > close) return open
  return cut
}

function splitLongPart(part: string, maxChars: number): string[] {
  const chunks: string[] = []
  let rest = part
  while (rest.length > maxChars) {
    let cut = rest.lastIndexOf('\n', maxChars)
    if (cut < Math.floor(maxChars * 0.5)) cut = rest.lastIndexOf(' ', maxChars)
    if (cut < Math.floor(maxChars * 0.5)) cut = maxChars
    cut = isTokenBoundarySafe(rest, cut)
    if (cut <= 0) throw new SkillCenterError('TRANSLATION_CHUNK_FAILED', 'could not split text safely for translation', 500)
    chunks.push(rest.slice(0, cut).trimEnd())
    rest = rest.slice(cut).trimStart()
  }
  if (rest !== '') chunks.push(rest)
  return chunks
}

/**
 * Split already-masked Markdown into model-sized chunks without cutting a
 * protected token. Paragraph breaks are normalised when chunks are joined.
 */
export function chunkMaskedMarkdown(masked: string, maxChars = 6000): string[] {
  const chunks: string[] = []
  let current = ''
  for (const paragraph of masked.split(/\n{2,}/u)) {
    const parts = paragraph.length > maxChars ? splitLongPart(paragraph, maxChars) : [paragraph]
    for (const part of parts) {
      const next = current === '' ? part : `${current}\n\n${part}`
      if (next.length > maxChars && current !== '') {
        chunks.push(current)
        current = part
      } else {
        current = next
      }
    }
  }
  if (current !== '') chunks.push(current)
  return chunks
}

/**
 * Replace code blocks, inline code, links/images, HTML tags, URL autolinks,
 * reference definitions, and entities with stable placeholders. The model is
 * asked to keep those placeholders intact, and restoreMaskedContent verifies
 * that before restoring the original bytes.
 */
export function maskMarkdownForTranslation(text: string, nonce = randomBytes(4).toString('hex')): MaskedMarkdown {
  const tokenPrefix = `⟦LSC${nonce}KEEP`
  const tokens: string[] = []
  const protect = (value: string): string => {
    const token = `${tokenPrefix}${tokens.length}⟧`
    tokens.push(value)
    return token
  }

  let masked = protectFencedBlocks(text, protect)
  masked = masked.replace(/(`+)([^`\n]+?)\1/gu, (match) => protect(match))
  masked = masked.replace(/!?\[[^\]\n]*\]\([^)\n]*\)/gu, (match) => protect(match))
  masked = masked.replace(/<!--[\s\S]*?-->/gu, (match) => protect(match))
  masked = masked.replace(/<\/?[A-Za-z][^>\n]*>/gu, (match) => protect(match))
  masked = masked.replace(/https?:\/\/[^\s<>）)]+/gu, (match) => protect(match))
  masked = masked.replace(/^ {0,3}\[[^\]\n]+\]:[^\n]+$/gmu, (match) => protect(match))
  masked = masked.replace(/&(?:#\d+|#x[\da-f]+|[a-z][a-z0-9]+);/giu, (match) => protect(match))

  return { masked, tokens, tokenPrefix }
}

function countOccurrences(haystack: string, needle: string): number {
  if (needle === '') return 0
  let count = 0
  let offset = 0
  for (;;) {
    const at = haystack.indexOf(needle, offset)
    if (at < 0) return count
    count += 1
    offset = at + needle.length
  }
}

/**
 * Validate and restore protected values. If any placeholder was removed,
 * duplicated, or changed by the model, the translation is rejected instead of
 * silently shipping a corrupted document.
 */
export function restoreMaskedContent(
  translatedMasked: string,
  tokenPrefix: string,
  tokens: readonly string[],
): string {
  for (let i = 0; i < tokens.length; i += 1) {
    const token = `${tokenPrefix}${i}⟧`
    const count = countOccurrences(translatedMasked, token)
    if (count !== 1) {
      throw new SkillCenterError(
        'TRANSLATION_PLACEHOLDER_INVALID',
        `translation did not preserve protected content marker ${i + 1} (found ${count}); nothing was saved`,
        502,
      )
    }
  }
  let restored = translatedMasked
  for (let i = 0; i < tokens.length; i += 1) {
    const token = `${tokenPrefix}${i}⟧`
    restored = restored.split(token).join(tokens[i] ?? '')
  }
  return restored
}

export function restoreMasked(masked: MaskedMarkdown, translatedMasked: string): string {
  return restoreMaskedContent(translatedMasked, masked.tokenPrefix, masked.tokens)
}
