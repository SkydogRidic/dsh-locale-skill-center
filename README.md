# dsh-locale-skill-center

English | [中文](README.zh.md) · [GitHub](https://github.com/SkydogRidic/dsh-locale-skill-center)

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![CI](https://github.com/SkydogRidic/dsh-locale-skill-center/actions/workflows/ci.yml/badge.svg)](https://github.com/SkydogRidic/dsh-locale-skill-center/actions/workflows/ci.yml)

A from-scratch skill center for DeepSeek Harness (DSH). It puts locally available skills on one native page and shows each one with a **localized short name, a stable English full name, and a localized summary**, while keeping management complete, safe, and recoverable.

![Skill center list UI preview with sample data](docs/images/skill-center-list.zh.png)

![Skill center dark-theme UI preview with sample data](docs/images/skill-center-list.zh-dark.png)

> The screenshot is from the local UI verification harness using sample skills and the built-in theme tokens of DSH 0.3.0-rc.4. The real page inherits DSH layout, login session, and language preference.

## Features

- One native centre-column page opened from the sidebar entry **Skill center**; no iframe and no second web application.
- A catalog merging DSH's global skill layer with every live Agent scope. Source groups, search, source/status/access filters, collapsible groups, workspace switching, and view preferences stored in `localStorage`.
- Three display fields per skill: localized short name, stable English `name` from `SKILL.md`, and localized summary. The details drawer keeps the original `description`, `whenToUse`, source, path, and invocation state.
- Eight DSH languages (`zh`, `en`, `ja`, `es`, `fr`, `de`, `ru`, `pt`) for UI text, short names, and summaries, updated live from DSH's locale service without reloading.
- Layered localization: author text in a sidecar JSON file wins; otherwise the DSH default model generates and caches a name and summary from the skill name and original description; original text is the fallback.
- Full lifecycle: create, copy as template, edit the complete `SKILL.md`, enable/disable, import complete folders, soft-delete complete folders, restore, and purge.
- A full-screen expandable editor with source, Markdown preview, and a manual read-only full-text translation preview. The translation is never written back to `SKILL.md`.
- A `skill_center` agent tool covers list, read, create, update, enable, delete, localization, full-text translation, folder/ZIP import, and trash. The panel and the agent tool call the same `SkillCenterService`.
- No telemetry and no install heartbeat.
- Management routes use DSH's normal authentication. There is no new anonymous management endpoint.

## Install and develop

Requires a running DSH version satisfying `>=0.3.0-rc.4`; verified on DSH `0.3.0-rc.4` Desktop.

### From source

```sh
git clone https://github.com/SkydogRidic/dsh-locale-skill-center.git
cd dsh-locale-skill-center
pnpm install
pnpm run check       # typecheck + tests + build
```

The build outputs are `lib/index.js` and `lib/client.js`; `package.json` and `cordis.patch.yml` declare the bundle, locale, icon, and client injection. After building, add the local directory through **Plugins → Add plugin** (or link it with the DSH CLI). On activation, **Skill center** appears in the sidebar and the plugin's manager entry uses the localized title and description.

### Prebuilt package

The [v0.1.0 Release](https://github.com/SkydogRidic/dsh-locale-skill-center/releases/tag/v0.1.0) carries `dsh-locale-skill-center-0.1.0.tgz`. Download and extract it, then add the extracted `package` directory through **Plugins → Add plugin**; no local rebuild is required.

## Using the page

### Visual language and layering

- Light and dark modes are driven entirely by DSH `--dsw-alias-*` tokens and transparent color mixes; no theme color is hard-coded, so the view follows DSH's theme switch.
- Source accents: user/shared skills are blue, project skills green, custom directories amber, and runtime/built-in skills violet. The accent carries through the group title band, card edge, and status labels.
- Skill cards, source groups, inputs, selects, buttons, icon buttons, the drawer, and dialogs all have explicit solid borders. Key interactive controls target roughly 3:1 boundary contrast and keep DSH's focus ring.
- The editor, details drawer, and dialogs mount through DSH's standard `useDocumentPortal` to `document.body`, escaping the centre-column stacking context. They honor `--dsh-frame-chrome-top` / `--dsh-frame-overlay-top` for Windows, macOS, and native fullscreen, so they no longer collide with the DeepSeek Harness brand row or titlebar.
- The ordinary skill-center page also respects `--dsh-frame-top-clearance`.

### Skills

- Search matches localized short names, full names, original descriptions, and generated translations.
- Source, enabled status, and writability filters compose; clearing search/filters restores the full list.
- Only `fileState: "writable"` skills expose edit, enable/disable, author-translation, and delete controls. `readonly` and `virtual` skills remain inspectable, copyable as a template, and usable for automatic translation.
- **Full name** is always the `SKILL.md` `name`: never translated and never overwritten by generated text.
- Every file write re-resolves the current catalog before acting. A stale page cannot use a path or a same-name fallback to edit another file.

![Skill details drawer preview](docs/images/skill-center-detail.zh.png)

### Editor and translation

Opening **Edit SKILL.md** enters an immersive editor across the workspace:

- **Source**: edit the complete `SKILL.md`, including frontmatter. Unknown fields such as other tools' metadata or `license` are preserved. The `name` and file location cannot be changed in the editor.
- **Preview**: read-only Markdown rendering of the current body.
- **Translated preview**: after a user clicks **Translate full text**, the saved body is translated to the target language and rendered read-only. Unsaved edits are not translated; saving invalidates the old preview.
- The target language is selectable and defaults to the current DSH language.
- Fenced code, inline code, links/images, HTML tags, URLs, reference definitions, and HTML entities are replaced with protected placeholders during translation. If the model loses or duplicates a placeholder, the request fails rather than returning a partially corrupted document.
- Full text is split into roughly 3600-character chunks without pinning `maxTokens` (the DSH adapter chooses the model's correct output cap), and uses a lower reasoning effort when the model advertises one. If a chunk still finishes with `max-tokens`, it is automatically split into smaller pieces and retried (up to four levels) instead of failing outright.
- Full-text translation covers the Markdown body, not frontmatter. It exists only in the plugin cache and never changes the instructions the model reads.

![Read-only full-text translation preview](docs/images/skill-center-translation.zh.png)

Short-name/summary generation follows the DSH default model and sends only the skill **name and description**. Only an explicit **Translate full text** action sends the full body. Results are cached by `(language, SHA-256 of name + description)`. Model selection is configurable.

### Create and import

**New skill** generates a standard `SKILL.md`. Targets:

| Target | Location |
| --- | --- |
| `user` | `$DSH_HOME/skills/<name>/SKILL.md` |
| `shared` | `$DSH_AGENTS_HOME/skills/<name>/SKILL.md` (default `~/.agents/skills`) |
| `project` | `.dsh/skills/<name>/SKILL.md` at the nearest project root containing `.git` |

Imports support:

- one host folder containing `SKILL.md`, or a host folder containing one level of skill folders and flat `.md` skills;
- a browser-selected `.zip` with skill folders at any depth that contain `SKILL.md`.

Scripts, references, assets, and other regular resources in the skill folder are kept. Symlinks are not followed. Absolute paths, traversal, escaping archive paths, and oversized content are rejected. Existing same-name skills are never overwritten; they are reported as skipped.

Current limits: 24 MiB ZIP, 32 MiB per file, 128 MiB expanded content, 5000 files, 512 KiB `SKILL.md`, 256 KiB author sidecar.

### Trash

**Move to trash** moves the complete skill folder (or a flat skill plus its `.i18n.json` sidecar) into plugin-owned storage. The Trash tab restores it to the original location or removes it permanently. Restore refuses to overwrite an occupied path.

Plugin data defaults to:

```text
$DSH_HOME/dsh-locale-skill-center/
  cache/translations.json
  trash/<entry-id>/
```

## Author localization sidecar

Author-written names and summaries live in a fixed JSON file beside the skill. It travels with the skill folder on copy/import/delete/move and is ignored by other hosts:

- directory skill: `<skill>/SKILL.i18n.json`
- flat skill: `<skill>.i18n.json`

```json
{
  "schemaVersion": 1,
  "locales": {
    "zh": {
      "name": "科研 PPT",
      "summary": "用于制作和检查有证据支撑的科研演示文稿。"
    },
    "en": {
      "name": "Research slides",
      "summary": "Build and review evidence-dense research presentations."
    }
  }
}
```

The details drawer's **Edit author translations** maintains the current language. Author text outranks automatic translation. Clearing both fields falls back to automatic text or the original. Read-only skills cannot write a sidecar and use the cache or original text.

## Configuration

Override the row in the DSH profile's `cordis.patch.yml`, for example:

```yaml
- id: locale-skill-center
  name: dsh-locale-skill-center
  config:
    translationEnabled: true
    translationProvider: qwen-token-plan-individual-cn
    translationModel: deepseek-v4.1-flash-1214
```

| Field | Default | Meaning |
| --- | --- | --- |
| `enabled` | `true` | `false` skips routes, tool, and the client entry |
| `translationEnabled` | `true` | `false` makes no model calls; original text is shown |
| `translationProvider` | unset | overrides the DSH provider used for translation |
| `translationModel` | unset | overrides the model id used for translation |
| `dataDir` | `$DSH_HOME/dsh-locale-skill-center` | cache and trash location |
| `dshHome` | `$DSH_HOME` or `~/.dsh` | user skill and data root |
| `agentsHome` | `$DSH_AGENTS_HOME` or `~/.agents` | shared skill root |

Either translation override may be set alone; the other part falls back to DSH's default selection. With neither set, the plugin uses `agentDefaultModel.currentSelection()`. If no provider/model is available, generation fails visibly and original text remains.

## Agent tool

The model-facing tool is `skill_center`. Every action shares the same host service and validation as the page and is subject to DSH's ordinary tool permission and approval policy:

| Action | Purpose |
| --- | --- |
| `list` | List workspaces and skills; omitted `workspaceId` prefers the current session workspace |
| `read` | Return metadata, raw `SKILL.md`, body, and frontmatter |
| `create` | Create a skill; `target` defaults to `user` |
| `update` | Replace with complete `raw`; requires `expectedRevision`; name immutable |
| `set_enabled` | Write or remove `disable-model-invocation` |
| `delete` | Move the complete skill to trash |
| `localize` | Generate/read a short name and summary for a language |
| `save_localization` | Save or clear author text for one language |
| `translate_full` | Return a cached read-only full-text translation |
| `import_directory` / `import_zip` | Complete-folder import; ZIP is base64 encoded |
| `trash_list` / `trash_restore` / `trash_purge` | Trash operations |

Results are JSON. `list` omits the full translation map and exposes `translationLocales` to control size.

## Security and privacy

- Routes register through DSH `webServer` with its default authenticated admission. There is no anonymous management route; browsers that pass DSH login/remote access can use the page.
- Reads, edits, deletes, and toggles resolve the opaque `id` against a fresh current workspace/skill view. Missing skills return 404 and stale writes return 409.
- Only real ordinary files in mutable skill folders are written. Files inside `.asar`, symlinks, and runtime/plugin-provided virtual skills are read-only.
- Import, unzip, and edit paths enforce size/count limits; path traversal, absolute paths, and symlink ZIP entries are rejected.
- No telemetry or install heartbeat. Only automatic localization text and explicit full-text translations are sent to the configured DSH model.
- Updates use `expectedRevision` optimistic concurrency. External edits prevent stale editors from overwriting the file.

## Deliberate differences from upstream

This is a from-scratch implementation, not a copy of `@linxin666/dsh-client-ui-skill-explorer`, and it is not namespace/route compatible with that package. Its user-facing baseline is version `0.4.33`, with these intentional differences:

- remove the daily anonymous install heartbeat;
- no fake toggle for sources whose state cannot affect what DSH loads;
- preserve unknown frontmatter and resources instead of dropping them when editing;
- import complete skill folders and move complete folders to a restorable trash;
- add localized three-field display, author sidecars, read-only full-text previews, an agent tool, and a host-neutral core.

## Known limitations

- Verified only against DSH `0.3.0-rc.4`.
- Skill providers are scope-layered. The panel merges the global layer plus all live Agent catalogs, so it is a global skill center and may differ from one Agent's visible catalog. A skill reachable only through a preset with no live Agent cannot be enumerated.
- Automatic translation needs a configured DSH model and depends on its quality; failure keeps the original.
- Full-text translation does not translate frontmatter. It protects code, link targets, URLs, and similar spans and shows only a read-only preview.
- ZIP discovery is based on `SKILL.md`; arbitrary nested resource-only bundles are not inferred.
- Symlinked skills are read-only; this plugin never modifies or deletes their targets.
- Runtime adapters for Claude Code, Codex, and Qoder are not implemented or claimed here. The host-neutral core, adapter contract, and integration notes are in [docs/ADAPTERS.md](docs/ADAPTERS.md).

## Architecture

```text
src/core/    host-neutral core: SKILL.md parsing, files, translation cache, trash, complete-folder import, translation port, SkillCenterService
src/host/    DSH host: DshSkillAdapter, DshTranslationModel, authenticated routes, skill_center tool
src/client/  DSH client: native centre page, detail drawer, full editor, eight-language dictionaries, theme-token styles
```

`SkillCenterService` depends only on `SkillHostAdapter` and `TranslationModel`; it reads no DSH runtime object. DSH's adapter handles discovery, scope merging, target roots, and invalidation. Other hosts can implement the same interfaces without changing the service or UI.

## License

MIT © 2026 SkydogRidic. See [LICENSE](LICENSE).

Contribution and vulnerability-reporting guidance is in [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md).
