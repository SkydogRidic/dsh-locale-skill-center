import { describe, expect, it, vi } from 'vitest'
import { DshTranslationModel } from '../src/host/translator.ts'

interface CapturedCall {
  provider: string
  model: string
  reasoningEffort?: string
  maxTokens?: number
  prompt: string
}

function makeContext(onCall: (call: CapturedCall, index: number) => { text: string; finish: string }) {
  const calls: CapturedCall[] = []
  const ctx = {
    agentDefaultModel: { currentSelection: () => ({ provider: 'test-provider', model: 'test-model' }) },
    llm: {
      resolveModelInfo: vi.fn(async () => ({ reasoning: { efforts: [{ id: 'low' }, { id: 'high' }] } })),
      stream: vi.fn((options: any) => {
        const prompt = options.messages[0].content[0].text as string
        calls.push({
          provider: options.provider,
          model: options.model,
          reasoningEffort: options.reasoningEffort,
          maxTokens: options.maxTokens,
          prompt,
        })
        const response = onCall(calls[calls.length - 1]!, calls.length - 1)
        return (async function* () {
          yield { type: 'text-delta', index: 0, text: response.text }
          yield { type: 'finish', reason: { kind: response.finish } }
        })()
      }),
    },
  }
  return { ctx, calls }
}

function sourceOf(call: CapturedCall): string {
  const match = /SOURCE_MARKDOWN_START\n([\s\S]*?)\nSOURCE_MARKDOWN_END/u.exec(call.prompt)
  if (match === null) throw new Error('source block missing')
  return match[1] ?? ''
}

async function translateWith(ctx: unknown, body: string, locale: 'zh' | 'en' = 'zh') {
  const model = new DshTranslationModel(ctx, {})
  return model.translateFullBody(body, locale)
}

describe('DshTranslationModel full-text translation', () => {
  it('omits a pinned output limit and prefers the model low reasoning effort', async () => {
    const { ctx, calls } = makeContext((call) => ({
      text: sourceOf(call).replaceAll('Hello', '你好'),
      finish: 'stop',
    }))
    const body = 'Hello world.\n\nUse `npm install` and visit [docs](https://example.com).'
    const result = await translateWith(ctx, body)
    expect(result.text).toContain('你好 world.')
    expect(result.text).toContain('`npm install`')
    expect(result.text).toContain('https://example.com')
    expect(calls).toHaveLength(1)
    expect(calls[0]?.maxTokens).toBeUndefined()
    expect(calls[0]?.reasoningEffort).toBe('low')
  })

  it('splits a truncated chunk into smaller recovery pieces and still restores content', async () => {
    let truncatedOnce = false
    const { ctx, calls } = makeContext((call) => {
      const source = sourceOf(call)
      if (!truncatedOnce) {
        truncatedOnce = true
        return { text: source.slice(0, 12), finish: 'max-tokens' }
      }
      return { text: source.replaceAll('Translate me', '请翻译我'), finish: 'stop' }
    })
    const body = Array.from({ length: 20 }, (_, index) => `Translate me paragraph ${index} with enough text to need several pieces.`).join('\n\n')
    const result = await translateWith(ctx, body)
    expect(calls.length).toBeGreaterThanOrEqual(3)
    expect(calls.some((call) => call.prompt.includes('recovery part'))).toBe(true)
    expect(result.text).toContain('请翻译我 paragraph 19')
    expect(calls.every((call) => call.maxTokens === undefined)).toBe(true)
  })

  it('keeps the localizeJson path small but still uses the selected model', async () => {
    const { ctx, calls } = makeContext(() => ({
      text: '{"name":"测试技能","summary":"这是一个测试技能。"}',
      finish: 'stop',
    }))
    const model = new DshTranslationModel(ctx, {})
    expect(model.describe()).toMatchObject({ available: true, provider: 'test-provider', model: 'test-model' })
    const result = await model.localizeMetadata('test-skill', 'A test skill for translation.', 'zh')
    expect(result.name).toBe('测试技能')
    expect(result.model).toBe('test-provider/test-model')
    expect(calls[0]?.maxTokens).toBe(700)
    expect(calls[0]?.reasoningEffort).toBe('low')
  })
})
