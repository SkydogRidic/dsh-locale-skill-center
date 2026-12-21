import { join } from 'node:path'
import { TranslationCache } from '../core/cache.ts'
import { SkillTrash } from '../core/trash.ts'
import { SkillCenterService } from '../core/service.ts'
import { DshSkillAdapter, resolveDshHomes } from './dsh-adapter.ts'
import { createHttpRoutes } from './routes.ts'
import { createSkillCenterTool } from './tools.ts'
import { DshTranslationModel, type PluginConfig } from './translator.ts'

export const name = 'locale-skill-center'
export const inject = [
  'webServer',
  'skills',
  'tools',
  'llm',
  'agentDefaultModel',
  'agents',
  'workspaceRegistry',
  'workingDirectory',
]

export type { PluginConfig } from './translator.ts'
export { SkillCenterService } from '../core/service.ts'
export type { SkillHostAdapter, DiscoveredSkillSnapshot } from '../core/adapter.ts'
export { SkillTrash } from '../core/trash.ts'

/**
 * DSH entry point. All DSH-specific discovery lives in DshSkillAdapter; the
 * same SkillCenterService can be driven by a future host adapter.
 */
export function apply(ctx: any, config: PluginConfig = {}): void {
  if (config.enabled === false) return
  const homes = resolveDshHomes(config)
  const dataDir = config.dataDir ?? join(homes.dshHome, 'dsh-locale-skill-center')
  const adapter = new DshSkillAdapter(ctx, homes)
  const cache = new TranslationCache(dataDir)
  const trash = new SkillTrash(dataDir)
  const translator = new DshTranslationModel(ctx, config)
  const service = new SkillCenterService({ adapter, cache, trash, translator })
  const logger = {
    warn: (error: unknown) => {
      try {
        ctx.logger?.warn?.(error)
      } catch {
        // Logging must never turn an operation into a failure.
      }
    },
  }

  ctx.effect(
    () => {
      const routes = createHttpRoutes(service, logger)
      const disposers = routes.map((route) => ctx.webServer.register(route))
      return () => {
        for (const dispose of disposers.reverse()) {
          try {
            dispose()
          } catch {
            // Continue releasing the remaining routes.
          }
        }
      }
    },
    'locale-skill-center: routes',
  )

  ctx.effect(
    () => {
      const tool = createSkillCenterTool(service, {
        currentDirectory: (exec: any) => {
          try {
            if (exec?.agent === undefined) return undefined
            const directory = ctx.workingDirectory?.get?.(exec.agent)
            return typeof directory === 'string' ? directory : undefined
          } catch {
            return undefined
          }
        },
      })
      return ctx.tools.register(tool)
    },
    'locale-skill-center: skill_center tool',
  )
}
