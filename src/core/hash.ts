import { createHash, randomBytes } from 'node:crypto'

export function sha256(value: string | Uint8Array): string {
  return createHash('sha256').update(value).digest('hex')
}

export function shortHash(value: string | Uint8Array, length = 16): string {
  return sha256(value).slice(0, length)
}

export function randomId(): string {
  return randomBytes(8).toString('hex')
}

const SKILL_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export function isSkillName(value: unknown): value is string {
  return typeof value === 'string' && SKILL_NAME.test(value)
}

export function skillIdOf(input: {
  source: string
  provider: string
  name: string
  path?: string
}): string {
  return shortHash(`${input.source}\u0000${input.provider}\u0000${input.name}\u0000${input.path ?? ''}`, 20)
}

export function descriptionHashOf(name: string, description: string): string {
  return sha256(`${name}\u0000${description}`)
}
