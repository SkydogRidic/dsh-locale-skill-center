import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import type {
  DiscoveredSkillRecord,
  DiscoveredSkillSnapshot,
  SkillHostAdapter,
} from '../core/adapter.ts'
import { pathCompareKey } from '../core/disk.ts'
import type { TargetRoot, WorkspaceInfo } from '../core/types.ts'
import type { PluginConfig } from './translator.ts'

function envPath(name: string): string | undefined {
  const value = process.env[name]
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined
}

export function resolveDshHomes(config: PluginConfig): { dshHome: string; agentsHome: string } {
  return {
    dshHome: config.dshHome ?? envPath('DSH_HOME') ?? join(homedir(), '.dsh'),
    agentsHome: config.agentsHome ?? envPath('DSH_AGENTS_HOME') ?? join(homedir(), '.agents'),
  }
}

export function findProjectRoot(start: string): string {
  let current = resolve(start)
  for (;;) {
    if (existsSync(join(current, '.git'))) return current
    const parent = dirname(current)
    if (parent === current) return resolve(start)
    current = parent
  }
}

interface DshWorkspace {
  id?: unknown
  title?: unknown
  path?: unknown
}

interface DshSkillSummary {
  name?: unknown
  description?: unknown
  whenToUse?: unknown
  source?: unknown
  provider?: unknown
  path?: unknown
  invocation?: { modelInvocable?: unknown; userInvocable?: unknown }
}

const WRITABLE_SOURCES = new Set([
  'project-dsh',
  'project-agents',
  'custom',
  'user-dsh',
  'user-agents',
])

/**
 * DSH-specific adapter around the skills registry and workspace registry.
 * Everything filesystem-facing lives in core and is shared with future hosts.
 */
export class DshSkillAdapter implements SkillHostAdapter {
  readonly id = 'dsh'

  constructor(
    private readonly ctx: any,
    private readonly homes: { dshHome: string; agentsHome: string },
  ) {}

  async listWorkspaces(): Promise<WorkspaceInfo[]> {
    let raw: DshWorkspace[] = []
    try {
      const listed = this.ctx.workspaceRegistry?.list?.()
      if (Array.isArray(listed)) raw = listed as DshWorkspace[]
    } catch {
      raw = []
    }
    const workspaces: WorkspaceInfo[] = []
    const seen = new Set<string>()
    for (const workspace of raw) {
      if (typeof workspace?.path !== 'string' || workspace.path.trim() === '') continue
      const path = resolve(workspace.path)
      const key = pathCompareKey(path)
      if (seen.has(key)) continue
      seen.add(key)
      workspaces.push({
        id: typeof workspace.id === 'string' ? workspace.id : `workspace:${key}`,
        title: typeof workspace.title === 'string' && workspace.title.trim() !== '' ? workspace.title : basename(path) || path,
        path,
      })
    }
    if (workspaces.length === 0) {
      const fallback = this.ctx.workingDirectory?.defaultDirectory
      const path = resolve(typeof fallback === 'string' && fallback !== '' ? fallback : process.cwd())
      workspaces.push({ id: '__default__', title: basename(path) || path, path })
    }
    const preferredPath = this.ctx.workingDirectory?.defaultDirectory
    if (typeof preferredPath === 'string' && preferredPath !== '') {
      const index = workspaces.findIndex((workspace) => pathCompareKey(workspace.path) === pathCompareKey(preferredPath))
      if (index > 0) workspaces.unshift(...workspaces.splice(index, 1))
    }
    return workspaces
  }

  async discoverSkills(workspace: WorkspaceInfo): Promise<DiscoveredSkillSnapshot> {
    const snapshots: Array<{ skills: DshSkillSummary[]; complete: boolean; scope?: unknown }> = []
    try {
      const global = await this.ctx.skills.snapshot({ cwd: workspace.path })
      snapshots.push({
        skills: Array.isArray(global?.skills) ? global.skills as DshSkillSummary[] : [],
        complete: global?.complete === true,
      })
    } catch {
      snapshots.push({ skills: [], complete: false })
    }
    // Many DSH installations mount the filesystem skill provider inside an
    // agent preset. Its skills only exist in that agent's scope; a scope-less
    // snapshot sees the global layer alone. Merge every live Agent's view so
    // the center lists the skills the model can actually receive.
    let agents: unknown[] = []
    try {
      const listed = this.ctx.agents?.list?.()
      if (Array.isArray(listed)) agents = listed
    } catch {
      agents = []
    }
    for (const agent of agents) {
      try {
        const snapshot = await this.ctx.skills.snapshot({ cwd: workspace.path, scope: agent })
        snapshots.push({
          skills: Array.isArray(snapshot?.skills) ? snapshot.skills as DshSkillSummary[] : [],
          complete: snapshot?.complete === true,
          scope: agent,
        })
      } catch {
        snapshots.push({ skills: [], complete: false })
      }
    }
    const rankOfSource = (source: string): number => ({
      'project-dsh': 100,
      'project-agents': 200,
      runtime: 250,
      custom: 300,
      'user-dsh': 400,
      'user-agents': 500,
      bundled: 600,
    } as Record<string, number>)[source] ?? 1000
    const byName = new Map<string, { record: DiscoveredSkillRecord; rank: number }>()
    for (const snapshot of snapshots) {
      for (const skill of snapshot.skills) {
        const name = String(skill.name ?? '')
        if (name === '') continue
        const source = String(skill.source ?? 'other')
        const record: DiscoveredSkillRecord = {
          name,
          description: String(skill.description ?? ''),
          ...(typeof skill.whenToUse === 'string' && skill.whenToUse.trim() !== '' ? { whenToUse: skill.whenToUse } : {}),
          source,
          provider: String(skill.provider ?? ''),
          ...(typeof skill.path === 'string' && skill.path !== '' ? { path: skill.path } : {}),
          modelInvocable: skill.invocation?.modelInvocable !== false,
          userInvocable: skill.invocation?.userInvocable !== false,
          editable: WRITABLE_SOURCES.has(source) && String(skill.provider ?? '') === 'filesystem',
          ...(snapshot.scope === undefined ? {} : { scope: snapshot.scope }),
        }
        const rank = rankOfSource(source)
        const existing = byName.get(name)
        if (existing === undefined || rank < existing.rank
          || (rank === existing.rank && existing.record.path === undefined && record.path !== undefined)) {
          byName.set(name, { record, rank })
        }
      }
    }
    return {
      complete: snapshots.every((snapshot) => snapshot.complete),
      skills: [...byName.values()].map((entry) => entry.record),
    }
  }

  async loadVirtualSkill(workspace: WorkspaceInfo, name: string, scope?: unknown): Promise<string | undefined> {
    const definition = await this.ctx.skills.get(name, { cwd: workspace.path, ...(scope === undefined ? {} : { scope }) })
    return typeof definition?.content === 'string' ? definition.content : undefined
  }

  targetRoot(workspace: WorkspaceInfo, target: TargetRoot): string {
    if (target === 'project') return join(findProjectRoot(workspace.path), '.dsh', 'skills')
    if (target === 'user') return join(this.homes.dshHome, 'skills')
    return join(this.homes.agentsHome, 'skills')
  }

  async invalidate(): Promise<void> {
    try {
      const target = this.ctx.skills
      if (typeof target?.invalidateCache === 'function') target.invalidateCache()
    } catch {
      // Discovery is retried by the registry on the next call anyway.
    }
    try {
      this.ctx.emit?.('plugin-manager/changed', { reason: 'plugin' })
    } catch {
      // Optional notification used by DSH's own discovery UI.
    }
  }
}
