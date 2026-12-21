import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { dictionaries } from '../src/client/i18n.ts'
import { LOCALES } from '../src/core/types.ts'

function keysUsedByClient(): Set<string> {
  const keys = new Set<string>([
    'entry.label',
    'import.imported',
    'import.skipped',
    'import.failed',
    'source.bundled',
    'source.project-dsh',
    'source.project-agents',
    'source.custom',
    'source.user-dsh',
    'source.user-agents',
    'source.runtime',
    'target.user',
    'target.shared',
    'target.project',
    'trash.kindDirectory',
    'trash.kindFile',
  ])
  for (const file of readdirSync('src/client')) {
    if (!file.endsWith('.tsx') && !file.endsWith('.ts')) continue
    const source = readFileSync(join('src/client', file), 'utf8')
    for (const match of source.matchAll(/\bt\(\s*'([^']+)'/g)) keys.add(match[1]!)
    for (const match of source.matchAll(/\bt\(\s*"([^"]+)"/g)) keys.add(match[1]!)
  }
  return keys
}

function placeholderNames(message: string): string[] {
  return [...message.matchAll(/\{(\w+)\}/g)].map((match) => match[1]!).sort()
}

describe('client translations', () => {
  it('keeps the same key set in all eight DSH languages', () => {
    const expected = Object.keys(dictionaries.en).sort()
    expect(expected.length).toBeGreaterThan(100)
    for (const locale of LOCALES) {
      expect(Object.keys(dictionaries[locale]).sort(), locale).toEqual(expected)
    }
  })

  it('contains every literal UI key used by the client', () => {
    const missing = [...keysUsedByClient()].filter((key) => dictionaries.en[key] === undefined)
    expect(missing).toEqual([])
  })

  it('keeps placeholder names aligned with English', () => {
    for (const locale of LOCALES) {
      for (const [key, english] of Object.entries(dictionaries.en)) {
        expect(placeholderNames(dictionaries[locale][key] ?? ''), `${locale}:${key}`).toEqual(placeholderNames(english))
      }
    }
  })
})
