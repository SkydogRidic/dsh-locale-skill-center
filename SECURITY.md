# Security policy

## Supported versions

Security fixes are applied to the latest `0.1.x` release. The project currently targets DSH `0.3.0-rc.4` and newer.

## Reporting a vulnerability

Please do not open a public Issue for a vulnerability that could affect users' files, credentials, or DSH sessions.

Use GitHub's **Report a vulnerability** flow in the repository's **Security → Advisories** area:

<https://github.com/SkydogRidic/dsh-locale-skill-center/security/advisories/new>

Include the affected version, a minimal reproduction, the impact, and any suggested mitigation. Redact local paths, tokens, and skill contents that are not needed to understand the issue.

## Scope reminders

- The plugin never creates anonymous management routes; it relies on DSH's own admission for its routes.
- Destructive operations must resolve the skill id against a fresh catalog and must not follow unexpected symlinks.
- Translation calls send the configured skill name/description (and the full body only after an explicit **Translate full text** action) to the user's configured DSH model. Do not report provider-side processing as a plugin secret leak unless the plugin sent data it promised not to send.
- Skills themselves are untrusted content. Prompt-injection or unsafe Markdown findings should identify a concrete plugin-side sink or validation gap.

If GitHub private vulnerability reporting is temporarily unavailable, contact the maintainer through their GitHub profile (<https://github.com/SkydogRidic>) without including exploit details in a public post.
