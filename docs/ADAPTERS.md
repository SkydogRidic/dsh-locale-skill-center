# Host adapter guide

This checkout ships a complete **DSH** implementation. Claude Code, Codex, and Qoder are not implemented or tested here. The boundary below exists so those hosts can be added without copying the file-management logic or the React panel.

## The two host-neutral ports

`src/core/service.ts` contains `SkillCenterService`: catalog listing, author localization, translation cache, editing, toggles, complete-folder import, trash, and restore. It imports only `node:*`, core modules, and these interfaces from `src/core/adapter.ts` and `src/core/translation.ts`.

```ts
export interface SkillHostAdapter {
  readonly id: string

  /** Stable workspace ids plus the directories they represent. */
  listWorkspaces(): Promise<WorkspaceInfo[]>

  /** The winning catalog for one workspace, already merged by host precedence. */
  discoverSkills(workspace: WorkspaceInfo): Promise<DiscoveredSkillSnapshot>

  /** Body of a skill that has no instruction file on disk. */
  loadVirtualSkill(workspace: WorkspaceInfo, name: string, scope?: unknown): Promise<string | undefined>

  /** Destination for create/import: a user, shared-user, or project root. */
  targetRoot(workspace: WorkspaceInfo, target: TargetRoot): string

  /** Drop host discovery caches after a write. */
  invalidate(): Promise<void> | void
}

export interface TranslationModel {
  describe(): TranslationAvailability
  localizeMetadata(name: string, description: string, locale: Locale, signal?: AbortSignal):
    Promise<LocalizedText & { model: string }>
  translateFullBody(body: string, locale: Locale, signal?: AbortSignal):
    Promise<{ text: string; model: string }>
}
```

Each `DiscoveredSkillRecord` carries:

- `name`, `description`, optional `whenToUse`;
- `source`, `provider`, optional `path`;
- `modelInvocable`, `userInvocable`;
- optional `editable`, the adapter's assertion that rewriting the instruction file through shared core semantics is safe on this host;
- optional opaque `scope` used only to load a virtual body later.

The service independently checks that the path exists, is not a symbolic link, and is not inside an archive before showing write controls. Hosts should still set `editable` only for directories they own and can safely rewrite. Bundled files, app archives, read-only plugin skill roots, and arbitrary external paths must set it to `false` or omit it.

`targetRoot()` should throw a `SkillCenterError('TARGET_UNSUPPORTED', ...)` for destinations the host cannot manage. The service handles a directory hierarchy of `<name>/SKILL.md` and flat `<name>.md` files. A host that only supports one layout still gets listing, viewing, translation, and trash; its create/import target support can be limited by throwing from this method.

## Existing DSH adapter

- `src/host/dsh-adapter.ts` implements `SkillHostAdapter`.
- It takes the union of the global `ctx.skills.snapshot()` and `snapshot({ scope: agent })` for every live Agent because DSH may mount the filesystem provider inside an Agent preset. Same-name entries are merged by DSH source rank.
- It marks `editable` for filesystem-backed project, custom, and user layers only. Bundled, runtime, and app-archive paths stay read-only.
- `targetRoot()` maps `user` → `$DSH_HOME/skills`, `shared` → `$DSH_AGENTS_HOME/skills`, and `project` → the nearest `.git` ancestor's `.dsh/skills`.
- `src/host/translator.ts` implements `TranslationModel` with `ctx.llm.stream` and DSH's default model selection.
- `src/host/routes.ts` and `src/client/api.ts` are only the DSH browser transport. The routes use DSH's authenticated `webServer` admission and are not anonymous.

## Adding another host

1. Implement `SkillHostAdapter` in a new `src/host-<name>/` package. Do not import DSH runtime objects in `src/core/`.
2. Implement `TranslationModel` using that host's available model, translator, or a user-configured provider. Return original text fallback at the UI/service boundary if no model exists.
3. Supply a transport: an HTTP route, a native host bridge, an MCP tool, or a CLI. It only has to call `SkillCenterService` and serialize JSON; all validation and state changes originate in core.
4. Supply a UI mount. `src/client/App.tsx` accepts `{ api, locale, translate, useDocumentPortal? }` and imports no DSH runtime package. DSH supplies `useDocumentPortal` as a standard slot prop, so drawers/dialogs/editor mount at document level and honor `--dsh-frame-chrome-top` / `--dsh-frame-overlay-top`. A host can reuse this React component if it can render HTML and adapt `SkillCenterApi`, a locale facade, and an equivalent document portal. A terminal-only UI (for example Claude Code mods) would need its own presentation but can reuse the same service and API shapes.
5. Add package/manifest, permissions, icon, locale strings, and install instructions for that host. Those are intentionally not present in this repository.

The file-system adapter used by `test/service.test.ts` is a small non-DSH implementation of the interface and is a useful starting point for host tests.

## What is portable and what is not

Portable as-is:

- the `SKILL.md` and Agent Skills standard fields;
- all file operations, frontmatter validation and preservation, import, trash, and localization sidecar logic;
- the service methods and JSON result shapes;
- optional cached author translations in `<name>.i18n.json` / `SKILL.i18n.json`.

Needs a host adapter:

- discovery roots, symlink and precedence rules;
- write safety (`editable`) and target roots;
- cache invalidation after a write;
- default model selection / credentials and translation calls;
- authentication, route registration, remote access, and startup wiring.

Needs a host UI adapter:

- DSH: `sidebar.panellist` + `main` slots and `ctx.locale` (implemented);
- Claude Code: `mods` element-tree panels if a future version keeps that API; it cannot embed the HTML/React DSH page directly;
- Codex: MCP App rendered from a tool call; there is no global Skill Center page entry in the API described in current docs;
- Qoder: MCP App in the desktop host, where a sidebar/fullscreen entry is available.

Those UI statements are research notes as of 2026-12-21, not compatibility claims. Verify them against the target version before implementing. Host manifests and UI APIs change independently, so no untested manifest skeleton is shipped here.

## Verification expectations for a future adapter

Reuse the service tests with a real host temp root, then exercise through the actual assembled host:

1. list a scoped filesystem skill and a read-only bundled/virtual skill;
2. localize and clear author text;
3. create, update with stale and fresh revisions, toggle, and check the actual loaded catalog;
4. delete, restore, delete again, purge;
5. import a complete folder with resources and a ZIP, then confirm a conflicting import skips;
6. verify a second host process cannot use a stale id or path to alter another skill.

Do not mark a host adapter as shipped until these checks pass in that host. The current repository has only verified the DSH adapter and the host-neutral tests.
