import type { TargetRoot, WorkspaceInfo } from './types.ts'

export interface DiscoveredSkillRecord {
  name: string
  description: string
  whenToUse?: string
  source: string
  provider: string
  path?: string
  modelInvocable: boolean
  userInvocable: boolean
  /**
   * The adapter's assertion that this host may safely rewrite the instruction
   * file in place. Core still verifies that the path exists, is not a symlink,
   * and is not inside an archive before offering write controls.
   */
  editable?: boolean
  /** Opaque host scope used to load a virtual skill body later. */
  scope?: unknown
}

export interface DiscoveredSkillSnapshot {
  skills: DiscoveredSkillRecord[]
  complete: boolean
}

/**
 * Host-neutral discovery boundary. File editing, import, trash, localization,
 * and caching are implemented once in core; a host adapter only supplies
 * workspace discovery, the winning skill catalog, virtual skill bodies, target
 * roots, and catalog invalidation.
 *
 * Claude Code, Codex, Qoder, or a standalone CLI can implement this interface
 * later without importing DSH runtime code. See docs/ADAPTERS.md.
 */
export interface SkillHostAdapter {
  readonly id: string
  listWorkspaces(): Promise<WorkspaceInfo[]>
  discoverSkills(workspace: WorkspaceInfo): Promise<DiscoveredSkillSnapshot>
  loadVirtualSkill(workspace: WorkspaceInfo, name: string, scope?: unknown): Promise<string | undefined>
  targetRoot(workspace: WorkspaceInfo, target: TargetRoot): string
  invalidate(): Promise<void> | void
}
