import type { Locale, LocalizedText, TranslationAvailability } from './types.ts'

export const TRANSLATION_CACHE_VERSION = '1'

/**
 * Host-neutral text generation port used by the skill center service. DSH
 * implements this with its configured LLM; another host can wrap its own model
 * or translation service. Author-sidecar text and the lookup cache are handled
 * by the service itself.
 */
export interface TranslationModel {
  describe(): TranslationAvailability
  localizeMetadata(
    name: string,
    description: string,
    locale: Locale,
    signal?: AbortSignal,
  ): Promise<LocalizedText & { model: string }>
  translateFullBody(
    body: string,
    locale: Locale,
    signal?: AbortSignal,
  ): Promise<{ text: string; model: string }>
}
