import { describe, expect, it } from 'vitest'
import {
  buildSkillDocument,
  invocationFromData,
  parseSkillDocument,
  setModelInvocation,
} from '../src/core/frontmatter.ts'

const RAW = `---
name: my-skill
description: A small test skill.
whenToUse: When testing.
metadata:
  owner: alice
  nested:
    value: 7
license: MIT
---

# Body

Keep this text.
`

describe('SKILL.md frontmatter', () => {
  it('parses and preserves unknown keys', () => {
    const parsed = parseSkillDocument(RAW)
    expect(parsed.data.name).toBe('my-skill')
    expect(parsed.data.metadata).toEqual({ owner: 'alice', nested: { value: 7 } })
    expect(parsed.body).toContain('Keep this text.')
  })

  it('toggles model invocation without dropping metadata or the body', () => {
    const disabled = setModelInvocation(RAW, false)
    const parsedDisabled = parseSkillDocument(disabled)
    expect(parsedDisabled.data['disable-model-invocation']).toBe(true)
    expect(parsedDisabled.data.license).toBe('MIT')
    expect(parsedDisabled.data.metadata).toEqual({ owner: 'alice', nested: { value: 7 } })
    expect(parsedDisabled.body.trim()).toBe('# Body\n\nKeep this text.')
    expect(invocationFromData(parsedDisabled.data)).toEqual({ modelInvocable: false, userInvocable: true })

    const enabled = setModelInvocation(disabled, true)
    const parsedEnabled = parseSkillDocument(enabled)
    expect(parsedEnabled.data['disable-model-invocation']).toBeUndefined()
    expect(invocationFromData(parsedEnabled.data).modelInvocable).toBe(true)
  })

  it('builds valid new skill documents', () => {
    const built = buildSkillDocument({
      name: 'new-skill',
      description: 'An example skill.',
      whenToUse: 'When a demo is needed.',
      body: '# New skill\n\nDo the thing.',
    })
    const parsed = parseSkillDocument(built)
    expect(parsed.data).toMatchObject({
      name: 'new-skill',
      description: 'An example skill.',
      whenToUse: 'When a demo is needed.',
    })
    expect(parsed.body).toContain('Do the thing.')
  })

  it('rejects malformed names and missing descriptions', () => {
    expect(() => parseSkillDocument('---\nname: Not Valid\ndescription: x\n---\nbody')).toThrow(/lowercase ASCII/)
    expect(() => parseSkillDocument('---\nname: valid-name\ndescription: "  "\n---\nbody')).toThrow(/description/)
    expect(() => parseSkillDocument('body only')).toThrow(/frontmatter/)
  })
})
