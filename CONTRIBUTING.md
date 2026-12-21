# Contributing to dsh-locale-skill-center

Thanks for helping improve the skill center. Bug reports, compatibility findings, translations, documentation fixes, and focused pull requests are welcome.

## Development setup

- Node.js 22 or newer.
- pnpm 11.28.x (also declared as `packageManager` in `package.json`).
- DSH `0.3.0-rc.4` or newer for manual/manual-host verification.

```sh
pnpm install
pnpm run check       # typecheck, tests, and build
```

Useful commands:

```sh
pnpm run typecheck
pnpm run test
pnpm run build
pnpm run ui:preview  # headless light/dark UI screenshots; needs Edge, Chrome, or Chromium
```

For UI review on another browser path, set `LSC_BROWSER_PATH` to the Chromium-compatible executable. The preview uses the DSH theme package's real light/dark CSS tokens and writes images to the ignored `artifacts/` directory.

The built `lib/` output, `node_modules/`, `artifacts/`, release archives, and credentials must not be committed. Each GitHub Release attaches a built package archive.

## Pull requests

- Keep a change focused and explain the user-visible behavior it changes.
- Add or update tests for logic changes. UI changes should mention what you checked in light and dark mode.
- Update `README.md` and `README.zh.md` when installation, behavior, configuration, or limitations change.
- Preserve DSH authentication and trust checks. Do not add anonymous management endpoints.
- Do not include personal paths, tokens, credentials, or generated release artifacts.

Conventional Commit-style subjects such as `fix: ...`, `feat: ...`, `docs: ...`, and `test: ...` are appreciated but not required.

## Reporting a bug

Open a GitHub Issue with:

1. DSH version, operating system, and light/dark theme.
2. Steps to reproduce.
3. Expected and actual behavior.
4. Relevant logs or screenshots with local paths and credentials redacted.

For security-sensitive reports, use the channel in [SECURITY.md](SECURITY.md) rather than a public Issue.
