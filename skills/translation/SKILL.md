---
name: pixi-vn-ink-translation
description: "Use when a Pixi'VN ink project needs its narration translated: generating or updating the translation JSON (every dialogue and choice text of the .ink files as a key), adding a new language, finding untranslated or obsolete keys after editing ink, or wiring onInkTranslate/generateJsonInkTranslation. Includes a ready-to-run script (scripts/generate-ink-translations.mjs) that builds the file from the project's .ink sources or compiled JSON. Part of the pixi-vn-ink skill set — install alongside pixi-vn-ink."
---

# Pixi'VN ink: translating the narration

Docs: [pixi-vn.com/start/translate](https://pixi-vn.com/start/translate).

## How ink translation works

- Every dialogue line and choice text of the ink narration is a **translation key**: the key is the
  source text itself (e.g. `"Hello there!"`), the value is the translated text.
- At runtime the app passes its translate function to `onInkTranslate` (from `@drincs/pixi-vn-ink`),
  usually an i18next `t` bound to a `narration` namespace — see `setup.md` in **pixi-vn-ink** for the
  wiring. Templates created with `npm create pixi-vn@latest` already do it.
- `#` hashtag lines become operations at compile time, so they are never keys; `{variable}` and
  `[key]` placeholders stay inside the key and are filled in at runtime (see
  **pixi-vn-ink-text-replacement** for whether a replacement runs before or after translation).
- Because the key is the source text, **editing a line in the `.ink` file creates a new key** and
  leaves the old one unused: regenerate the files after every ink change.

## Generate the translation file with the script

`scripts/generate-ink-translations.mjs` (in this skill folder) compiles the project's ink with the
project's own `@drincs/pixi-vn-ink` and writes every key into a JSON file, **keeping the translations
already there**. Run it from the game project's root with Node 20+:

```bash
# the base language: new keys get the source text as value
node <skill-folder>/scripts/generate-ink-translations.mjs --ink ./ink --out ./src/locales/en/narration.json

# another language: new keys are empty, keys removed from the ink are deleted
node <skill-folder>/scripts/generate-ink-translations.mjs --ink ./ink --out ./src/locales/it/narration.json --default empty_string --prune

# a file holding every namespace ({ "narration": {...}, "ui": {...} }): only "narration" is touched
node <skill-folder>/scripts/generate-ink-translations.mjs --ink ./ink --out ./strings_it.json --key narration

# verify without writing (exit code 1 if keys are missing, or obsolete with --prune)
node <skill-folder>/scripts/generate-ink-translations.mjs --ink ./ink --out ./src/locales/it/narration.json --check --prune
```

| Option | Meaning |
| --- | --- |
| `--ink <path>` | An `.ink` file or a folder searched recursively (repeatable). |
| `--json <path>` | Already compiled `PixiVNJson` files or a folder of them, e.g. the `*.gen.json` written by `vitePluginInk` (repeatable). Use it instead of `--ink` when those files exist: they are exactly what the game runs. |
| `--out <file>` | The translation file to create or update. |
| `--key <name>` | Write under this property instead of the file root. |
| `--default copy_key\|empty_string` | Value of new keys (default `copy_key`: the source text). |
| `--prune` | Delete keys the narration no longer uses. |
| `--check` | Report missing/obsolete keys and exit with 1 if the file isn't up to date; writes nothing. |
| `--no-base-commands` | Don't register the built-in hashtag commands before compiling. |

### Finding the paths

Don't guess — read them from the project:

- **ink sources:** `vitePluginInk`'s `inkGlob` in `vite.config.ts` (templates: `./ink/**/*.ink`, so
  `--ink ./ink`).
- **compiled JSON:** `inkJsonOutputPattern` in the same call (templates: `./public/ink-json/...`, so
  `--json ./public/ink-json`); the files exist after `npm run dev`/`npm run build`.
- **translation files:** the project's i18n setup (where its i18next resources are loaded, its
  `AGENTS.md`/README). Match the existing layout: one file per language and namespace → plain `--out`;
  one file per language with every namespace → `--key narration`. Never move or rename the existing
  files.

### Good to know

- The base language usually keeps `copy_key`; other languages use `empty_string`, so a missing
  translation is visible as an empty value (check how the project's i18next handles empty strings,
  e.g. `returnEmptyString: false` falls back to the key).
- The project's **custom** hashtag commands aren't registered by the script: their lines log
  `The operation is not valid [...]` and are still left out of the keys, so the output is correct.
- `--check` fits a pre-commit hook or CI step that fails when someone edits the ink but forgets the
  translations.
- After writing, translate the empty values (or ask the user to); keep the keys exactly as generated.

## From the game itself: `generateJsonInkTranslation`

The same logic is exported as `generateJsonInkTranslation(pixivnJson, targetObject, options?)`: it adds
every missing key of a compiled ink JSON to `targetObject` (with `defaultValue` `"copy_key"` or
`"empty_string"`) and returns it. Official templates use it for a settings-screen "download
translations" button:

```ts title="lib/i18n.ts"
import { generateJsonInkTranslation } from "@drincs/pixi-vn-ink";

async function generateResourceToTranslate(lng: string) {
  const res = { ...(await getLocalesResource(lng)) };
  res.narration ??= {};
  const manifest = await import("@/assets/ink-manifest.gen.json"); // written by inkJsonManifestPath
  for (const path of manifest.default) {
    const element = await fetch(path).then((r) => r.json());
    element && (await generateJsonInkTranslation(element, res.narration));
  }
  return res;
}

export async function downloadResourceToTranslate() {
  const lng = i18n.options.fallbackLng?.toString() || "en";
  const data = await generateResourceToTranslate(lng);
  const blob = new Blob([JSON.stringify(data)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `strings_${lng}.json`;
  a.click();
}
```

For an agent working on the project, prefer the script: it writes straight to the project's files and
can prune and check.

## Related skills

- **pixi-vn-ink** — `setup.md` for `onInkTranslate` wiring and the Vite plugin options that tell you
  where the ink sources and compiled JSON are.
- **pixi-vn-ink-text-replacement** — `[key]` placeholders and when they are replaced.
- **pixi-vn-ink-characters** — character names inside dialogue.
- The core `pixi-vn` skill set — i18n of the rest of the UI (`pixi-vn-ui`).
