# Changelog

All notable changes to this project are documented here.

## [0.1.0] - 2026-12-21

### Added

- Native DSH skill-center panel with source grouping, search, filters, workspace switching, and persisted view preferences.
- Localized short names, canonical English full names, and localized summaries in eight DSH languages.
- Author-provided localization sidecars, automatic model-generated summaries, and translation caches.
- Full `SKILL.md` editing with Markdown preview and a manual read-only full-text translation preview.
- Create, copy-as-template, enable/disable, complete-folder import, trash, restore, and purge.
- A shared `skill_center` agent tool for the same operations.
- Host-neutral `SkillHostAdapter` and `TranslationModel` ports with integration notes for other agent hosts.
- MIT license, bilingual documentation, contribution/security guidance, and CI.

### Changed

- No telemetry or install heartbeat is sent.
- Non-writable skills are read-only instead of showing a fake enable/disable switch.
- Unknown frontmatter and skill resources are preserved by edits and imports.
- The UI uses DSH theme tokens, explicit control borders, soft source-colored cards, and document-level portals for overlays.

### Fixed

- Long full-text translations no longer fail at a fixed 4096-token output limit; chunks are smaller and a truncated chunk is retried as smaller pieces.
- Editor overlays respect DSH window safe insets and no longer collide with the DeepSeek Harness brand/titlebar.
- Wide-to-narrow layout no longer overflows on 430px viewports.
