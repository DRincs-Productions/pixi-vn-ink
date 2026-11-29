# Pixi'VN + ink: project setup

Part of the `pixi-vn-ink` skill — read `SKILL.md` (the index) first. Projects created with
`npm create pixi-vn@latest` (the "Ink + TypeScript" narrative option) are already wired up exactly
as described here; read this file only to add ink to an existing project, change the Vite plugin
options, or wire translations.

## Installation

```npm
npm install @drincs/pixi-vn @drincs/pixi-vn-ink
```

Peer dependencies: `@drincs/pixi-vn` (>=1.9.9) and `zod` (>=4.4.0, used by `HashtagCommands`/
`TextReplaces` validation). `vite` is an optional peer — only needed for the Vite plugin below, which
is the recommended setup for every real project.

### (Recommended) the Vite plugin: `@drincs/pixi-vn-ink/vite`

```ts title="vite.config.ts"
import { defineConfig } from "vite";
import { vitePluginInk } from "@drincs/pixi-vn-ink/vite";

export default defineConfig({
  plugins: [
    // other plugins (vitePluginPixivn, react(), ...)
    vitePluginInk({
      inkGlob: "./ink/**/*.ink",
      inkJsonOutputPattern: "./public/ink-json/[path][name].gen.json",
      inkJsonManifestPath: "./src/assets/ink-manifest.gen.json",
    }),
  ],
});
```

This is the exact configuration the official `pixi-vn-react-template` ships. What each option does:

- **`inkGlob`** — which `.ink` files to track (glob, resolved from Vite `root`). The plugin **imports
  them itself**: it generates a virtual module, `virtual:pixi-vn-ink`, exporting the raw text of every
  matched file as `string[]` — no hand-written `import.meta.glob` helper needed.
- **`inkJsonOutputPattern`** — when set, every matched `.ink` file is compiled with `convertInkToJson`
  and written to disk at the rendered path (placeholders: `[name]`, `[ext]`, `[extname]`, `[file]`,
  `[path]`, `[dir]`). **This is the actual game optimization**: ink source is parsed once, at build/dev
  time, into `PixiVNJson`; the shipped game loads pre-compiled JSON instead of running the ink compiler
  in the player's browser on every load. It also makes the virtual module additionally export
  `inkJsons` (the compiled `PixiVNJson[]`, used below).
- **`inkJsonManifestPath`** — where the generated `manifest.json` (listing every exported JSON file's
  URL, for bulk loading) is written; defaults to `manifest.json` inside the output directory if
  omitted.

Wire it up once in the app entry point — with this configuration, **no manual `importInkText` call is
needed**: initial load and every future hot-reload are both handled by the listener.

```ts title="main.ts"
import { setupInkHmrListener } from "@drincs/pixi-vn-ink/vite-listener";

await setupInkHmrListener();
```

`setupInkHmrListener()` imports the initial compiled JSON from the virtual module on startup, and
(only while the Vite dev server is attached) subscribes to an `ink-updated` HMR event so editing any
tracked `.ink` file live-reloads its compiled content without a full page reload. This is also the
path a production build takes (`import.meta.hot` is simply absent there, so only the one-time initial
import runs) — the same call works unmodified in dev and in a built game.

The lower-level primitives this wraps still exist and are occasionally useful directly:
`importInkText(text | text[])` (from `@drincs/pixi-vn-ink`) parses raw ink source strings and registers
their knots; `importJson(pixiVNJson | pixiVNJson[])` imports already-compiled `PixiVNJson`. Reach for
them only outside the Vite-plugin flow (e.g. a headless script, or loading ink fetched from a remote
source at runtime) — a normal app just calls `setupInkHmrListener()` and is done.

### VS Code

Install the [ink extension](https://marketplace.visualstudio.com/items?itemName=drincs-productions.pixi-vn-ink-vscode)
(syntax highlighting, a `pixi-vn` engine mode that suppresses warnings for Pixi'VN-only syntax, live
preview). Recommended `settings.json`, matching the official template:

```json title=".vscode/settings.json"
{
  "ink.mainFile": "start.ink",
  "ink.rootFolder": "ink",
  "ink.markup": "Markdown",
  "ink.engine": "pixi-vn"
}
```

## Generating the translation file

[Translation](https://pixi-vn.com/start/translate) wiring for ink goes through `onInkTranslate`:

```ts title="lib/hooks/ink-hooks.tsx"
import { onInkTranslate } from "@drincs/pixi-vn-ink";
import { useTranslation } from "react-i18next";

export default function useInkInitialization() {
  const { t } = useTranslation(["narration"]);
  useEffect(() => onInkTranslate(t), [t]);
  return null;
}
```

To generate the translation-file skeleton (every key ink narration text needs an entry for), use
`generateJsonInkTranslation(pixivnJson, targetObject, options?)` against each compiled ink JSON — this
is what every official template's settings-screen "download translations" button does:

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

`generateJsonInkTranslation` walks the JSON's labels/steps, collecting every dialogue string (running
each through `HashtagCommands.run` first, so operation-only lines don't pollute the translation file)
and adds a `defaultValue` entry (`"copy_key"` by default, or `"empty_string"`) for any key not already
present in the target object — safe to call repeatedly as new ink content is written.

## Related

- `SKILL.md` (this skill's index) — skill map, differences from native ink, checking your work with the Vite dev server.
- `pixi-vn` (core skill set, its `setup.md` file) — `Game.init` and the core `vitePluginPixivn` plugin, which `vitePluginInk` works alongside.
