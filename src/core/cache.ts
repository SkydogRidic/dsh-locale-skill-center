import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { randomId } from './hash.ts'
import type { Locale } from './types.ts'

export interface CachedSummary {
  name: string
  summary: string
  model?: string
  createdAt: number
}

export interface CachedFullText {
  text: string
  model?: string
  createdAt: number
}

interface CacheDocument {
  version: 1
  summaries: Record<string, CachedSummary>
  fullText: Record<string, CachedFullText>
}

const EMPTY: CacheDocument = { version: 1, summaries: {}, fullText: {} }

function cacheKey(locale: Locale, hash: string): string {
  return `${locale}:${hash}`
}

/**
 * Small JSON-file cache for model-produced translations. The cache is kept in
 * plugin-owned storage; it is never written into a skill directory.
 */
export class TranslationCache {
  readonly file: string
  private document: CacheDocument = { version: 1, summaries: {}, fullText: {} }
  private loaded = false
  private loading: Promise<void> | undefined
  private writeChain: Promise<void> = Promise.resolve()

  constructor(
    dataDir: string,
    private readonly maxSummaries = 3000,
    private readonly maxFullTexts = 1000,
  ) {
    this.file = join(dataDir, 'cache', 'translations.json')
  }

  private async ensureLoaded(): Promise<void> {
    if (this.loaded) return
    this.loading ??= (async () => {
      try {
        const raw = await readFile(this.file, 'utf8')
        const parsed = JSON.parse(raw) as Partial<CacheDocument>
        if (parsed.version === 1 && parsed.summaries !== null && typeof parsed.summaries === 'object'
          && parsed.fullText !== null && typeof parsed.fullText === 'object') {
          this.document = {
            version: 1,
            summaries: parsed.summaries ?? {},
            fullText: parsed.fullText ?? {},
          }
        }
      } catch {
        this.document = { version: 1, summaries: {}, fullText: {} }
      } finally {
        this.loaded = true
      }
    })()
    await this.loading
  }

  async getSummary(locale: Locale, hash: string): Promise<CachedSummary | undefined> {
    await this.ensureLoaded()
    const found = this.document.summaries[cacheKey(locale, hash)]
    return found === undefined ? undefined : { ...found }
  }

  async putSummary(locale: Locale, hash: string, value: CachedSummary): Promise<void> {
    await this.ensureLoaded()
    this.document.summaries[cacheKey(locale, hash)] = { ...value }
    this.prune(this.document.summaries, this.maxSummaries)
    await this.persist()
  }

  async getFullText(locale: Locale, hash: string): Promise<CachedFullText | undefined> {
    await this.ensureLoaded()
    const found = this.document.fullText[cacheKey(locale, hash)]
    return found === undefined ? undefined : { ...found }
  }

  async putFullText(locale: Locale, hash: string, value: CachedFullText): Promise<void> {
    await this.ensureLoaded()
    this.document.fullText[cacheKey(locale, hash)] = { ...value }
    this.prune(this.document.fullText, this.maxFullTexts)
    await this.persist()
  }

  private prune(record: Record<string, { createdAt: number }>, limit: number): void {
    const keys = Object.keys(record)
    if (keys.length <= limit) return
    keys.sort((a, b) => (record[a]?.createdAt ?? 0) - (record[b]?.createdAt ?? 0))
    for (const key of keys.slice(0, keys.length - limit)) delete record[key]
  }

  private async persist(): Promise<void> {
    this.writeChain = this.writeChain.catch(() => undefined).then(async () => {
      await mkdir(dirname(this.file), { recursive: true })
      const temp = join(dirname(this.file), `.translations-${process.pid}-${randomId()}.tmp`)
      try {
        await writeFile(temp, `${JSON.stringify(this.document, null, 2)}\n`, 'utf8')
        await rename(temp, this.file)
      } catch (error) {
        await rm(temp, { force: true }).catch(() => undefined)
        throw error
      }
    })
    await this.writeChain
  }
}
