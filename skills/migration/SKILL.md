---
name: pixi-vn-ink-migration
description: Use when upgrading an existing @drincs/pixi-vn-ink project to a newer version, or when a hashtag command that used to work silently stops firing after an upgrade. Index of every breaking change between versions, with one file of before/after code per version.
---

# Pixi'VN ink migration guide

Official docs: [pixi-vn.com/faq/migration](https://pixi-vn.com/faq/migration). That page also covers the
separate `@drincs/pixi-vn` and `nqtr` packages (its `## pixi-vn` and `## nqtr` sections) — this skill
only covers the `## pixi-vn-ink` section, since that's what this skill set documents.

## When to use this skill

Use this skill whenever a task is "upgrade this project's `@drincs/pixi-vn-ink` from version X to the
latest", or a developer reports that ink hashtag commands (`# show`, `# play sound`, ...) that used to
work now silently do nothing after a dependency bump.

1. Check the currently installed version first: the `package.json` dependency, or the `version` field
   returned by the Vite dev-server's `GET /__pixi-vn-ink/info` endpoint (see **pixi-vn-ink**).
2. In the table below, read **only** the files whose target version is newer than the installed one
   and not newer than the target, from the oldest to the newest — most changes don't apply unless a
   project is crossing that specific boundary.
3. Versions not listed have no breaking changes. The core engine (`@drincs/pixi-vn`) has its own
   migration guide in the core `pixi-vn-migration` skill.

## Breaking changes by version

Each file is in this skill folder and contains the before/after code for that upgrade.

| Upgrading to | What changed | File |
| --- | --- | --- |
| v1.1.0 | Base hashtag commands are no longer registered automatically: call `addBaseHashtagCommands()` | [`v1.1.0.md`](v1.1.0.md) |
| v1.5.0 | Canvas animation tags and transition options use Anime.js | [`v1.5.0.md`](v1.5.0.md) |
| v1.6.0 | `# animate` takes properties and options in one list (`options` is deprecated); requires Pixi'VN 1.11 and Pixi'VN JSON 1.18 | [`v1.6.0.md`](v1.6.0.md) |

## Related skills

- **pixi-vn-ink** — current installation, the Vite plugin, and the dev-server
  "Check your work with the Vite dev server" workflow (logs + `GET /__pixi-vn-ink/*` endpoints).
- **pixi-vn-ink-hashtag-commands** — current `addBaseHashtagCommands`/`HashtagCommands` API.
- **pixi-vn-ink-assets** — current `bundleIds`/`assetAliasIds` validation option.
