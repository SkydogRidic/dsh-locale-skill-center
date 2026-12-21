import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const dir = 'src/client'
const keys = new Set()
for (const file of readdirSync(dir)) {
  if (!file.endsWith('.tsx') && !file.endsWith('.ts')) continue
  const source = readFileSync(join(dir, file), 'utf8')
  for (const match of source.matchAll(/\bt\(\s*'([^']+)'/g)) keys.add(match[1])
  for (const match of source.matchAll(/\bt\(\s*"([^"]+)"/g)) keys.add(match[1])
  for (const match of source.matchAll(/t\(`([^`]+)`/g)) keys.add(match[1])
}
for (const key of [...keys].sort()) console.log(key)
