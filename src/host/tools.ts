import { defineTool } from '@deepseek-ai/dsh-tools'
import { SkillCenterError } from '../core/errors.ts'
import { isLocale, isTargetRoot, LOCALES, type Locale, type TargetRoot } from '../core/types.ts'
import type { SkillCenterService } from '../core/service.ts'

function required(value: string | undefined, name: string): string {
  if (value === undefined || value === '') {
    throw new SkillCenterError('INVALID_ARGUMENT', `${name} is required for this action`, 400)
  }
  return value
}

function localeOf(value: string | undefined): Locale {
  if (!isLocale(value)) {
    throw new SkillCenterError('INVALID_LOCALE', `locale must be one of ${LOCALES.join(', ')}`, 400)
  }
  return value
}

function targetOf(value: string | undefined): TargetRoot {
  if (value === undefined) return 'user'
  if (!isTargetRoot(value)) {
    throw new SkillCenterError('INVALID_TARGET', 'target must be user, shared, or project', 400)
  }
  return value
}

function jsonSafe<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

/**
 * One model-facing tool for every Skill Center operation. Like every DSH tool,
 * its calls pass through the normal permission pipeline before reaching this
 * execute function. UI and tool both call SkillCenterService.
 */
export function createSkillCenterTool(service: SkillCenterService, context: { currentDirectory?: (exec: any) => string | undefined } = {}) {
  return defineTool({
    name: 'skill_center',
    description: [
      'Browse and manage local skills available to DSH through the Skill Center.',
      'Actions: list, read, create, update, set_enabled, delete, localize, save_localization, translate_full, import_directory, import_zip, trash_list, trash_restore, trash_purge.',
      'Mutations take effect immediately and are subject to DSH tool permissions. Call read before update and pass the returned revision as expectedRevision; the canonical skill name cannot be changed.',
      'locale is one of zh, en, ja, es, fr, de, ru, pt. target is user, shared, or project.',
      'Results are JSON. delete moves a complete skill to the recoverable trash; trash_purge is irreversible.',
      'If workspaceId is omitted, the current session workspace is preferred, otherwise the default workspace.',
    ].join(' '),
    parameters: {
      action: {
        type: 'string',
        required: true,
        enum: [
          'list', 'read', 'create', 'update', 'set_enabled', 'delete', 'localize',
          'save_localization', 'translate_full', 'import_directory', 'import_zip',
          'trash_list', 'trash_restore', 'trash_purge',
        ],
        description: 'Operation to perform.',
      },
      workspaceId: { type: 'string', description: 'Workspace id from a previous list result; omitted means current/default workspace.' },
      id: { type: 'string', description: 'Stable skill id returned by list; required by read/update/set_enabled/delete/localize/save_localization/translate_full.' },
      locale: { type: 'string', enum: [...LOCALES], description: 'Target language for localize/save_localization/translate_full.' },
      target: { type: 'string', enum: ['user', 'shared', 'project'], description: 'Destination root for create/import (default user).' },
      name: { type: 'string', description: 'New canonical kebab-case skill name for create.' },
      description: { type: 'string', description: 'Short original-language description for create.' },
      whenToUse: { type: 'string', description: 'Optional whenToUse guidance for create.' },
      body: { type: 'string', description: 'Markdown instruction body for create (without frontmatter).' },
      raw: { type: 'string', description: 'Complete SKILL.md text for update: YAML frontmatter plus body. Keep the original name.' },
      expectedRevision: { type: 'string', description: 'Revision returned by read; update rejects stale writes.' },
      enabled: { type: 'boolean', description: 'true enables model invocation, false writes disable-model-invocation: true.' },
      sourceDir: { type: 'string', description: 'Host directory for import_directory. It may be one skill folder or a folder containing skill folders.' },
      base64: { type: 'string', description: 'Base64-encoded ZIP bytes for import_zip.' },
      fileName: { type: 'string', description: 'Original ZIP filename, for display and diagnostics.' },
      trashId: { type: 'string', description: 'Trash item id for trash_restore/trash_purge.' },
      localizedName: { type: 'string', description: 'Author display name for save_localization; send empty localizedName and localizedSummary to clear.' },
      localizedSummary: { type: 'string', description: 'Author summary for save_localization.' },
    },
    output: {
      schema: { type: 'json' },
      render: (_args, value) => [{ type: 'text', text: JSON.stringify(value, null, 2) }],
    },
    timeoutMs: 300_000,
    async execute(args, exec) {
      const hasWorkspace = typeof args.workspaceId === 'string' && args.workspaceId !== ''
      let workspaceId = hasWorkspace ? args.workspaceId : undefined
      if (!hasWorkspace && context.currentDirectory !== undefined && exec.agent !== undefined) {
        try {
          const directory = context.currentDirectory(exec)
          if (directory !== undefined) workspaceId = await service.workspaceForDirectory(directory)
        } catch {
          // The default workspace remains a valid fallback.
        }
      }
      const action = args.action
      switch (action) {
        case 'list': {
          const result = await service.list(workspaceId)
          return jsonSafe({
            action,
            workspaceId: result.workspaceId,
            workspace: result.workspace,
            workspaces: result.workspaces,
            complete: result.complete,
            translation: result.translation,
            skills: result.skills.map((skill) => {
              const { translations, ...rest } = skill
              return { ...rest, translationLocales: Object.keys(translations) }
            }),
          }) as any
        }
        case 'read':
          return jsonSafe({ action, ...(await service.read(workspaceId, required(args.id, 'id'))) }) as any
        case 'create':
          return jsonSafe({
            action,
            ...(await service.create(workspaceId, {
              target: targetOf(args.target),
              name: required(args.name, 'name'),
              description: required(args.description, 'description'),
              ...(typeof args.whenToUse === 'string' ? { whenToUse: args.whenToUse } : {}),
              body: typeof args.body === 'string' ? args.body : '',
            })),
          }) as any
        case 'update':
          return jsonSafe({
            action,
            ...(await service.update(workspaceId, {
              id: required(args.id, 'id'),
              expectedRevision: required(args.expectedRevision, 'expectedRevision'),
              raw: required(args.raw, 'raw'),
            })),
          }) as any
        case 'set_enabled':
          if (typeof args.enabled !== 'boolean') throw new SkillCenterError('INVALID_ARGUMENT', 'enabled must be true or false', 400)
          return jsonSafe({ action, ...(await service.setEnabled(workspaceId, required(args.id, 'id'), args.enabled)) }) as any
        case 'delete':
          return jsonSafe({ action, ...(await service.deleteSkill(workspaceId, required(args.id, 'id'))) }) as any
        case 'localize':
          return jsonSafe({
            action,
            locale: args.locale,
            ...(await service.localize(workspaceId, required(args.id, 'id'), localeOf(args.locale))),
          }) as any
        case 'save_localization':
          await service.saveLocalization(workspaceId, required(args.id, 'id'), {
            locale: localeOf(args.locale),
            name: typeof args.localizedName === 'string' ? args.localizedName : '',
            summary: typeof args.localizedSummary === 'string' ? args.localizedSummary : '',
          })
          return jsonSafe({ action, ok: true }) as any
        case 'translate_full':
          return jsonSafe({
            action,
            ...(await service.translateFull(workspaceId, required(args.id, 'id'), localeOf(args.locale))),
          }) as any
        case 'import_directory':
          return jsonSafe({
            action,
            ...(await service.importDirectory(workspaceId, targetOf(args.target), required(args.sourceDir, 'sourceDir'))),
          }) as any
        case 'import_zip':
          return jsonSafe({
            action,
            ...(await service.importZip(
              workspaceId,
              targetOf(args.target),
              typeof args.fileName === 'string' ? args.fileName : 'archive.zip',
              required(args.base64, 'base64'),
            )),
          }) as any
        case 'trash_list':
          return jsonSafe({ action, items: await service.listTrash() }) as any
        case 'trash_restore':
          return jsonSafe({ action, ...(await service.restoreTrash(required(args.trashId, 'trashId'))) }) as any
        case 'trash_purge':
          await service.purgeTrash(required(args.trashId, 'trashId'))
          return jsonSafe({ action, ok: true }) as any
        default:
          throw new SkillCenterError('INVALID_ACTION', `unknown skill_center action: ${String(action)}`, 400)
      }
    },
  })
}
