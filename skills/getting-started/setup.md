# Pixi'VN + ink: project setup

Part of the `pixi-vn-ink` skill — read `SKILL.md` (the index) first. Read this file only to add ink by
hand, change the Vite plugin options, or wire translations (generating the translation files:
**pixi-vn-ink-translation**). Adding ink to an official template is covered by the core `pixi-vn` skill
(`setup.md`).

## Installation

To add ink to a project by hand:

```npm
npm install @drincs/pixi-vn @drincs/pixi-vn-ink
```

Peer dependencies: `@drincs/pixi-vn` (>=1.10.0) and `zod` (>=4.4.0, used by `HashtagCommands`/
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
  `inkJsons` (the compiled `PixiVNJson[]`) and `loadInkJsons()`, which loads the same stories from
  separate files of about 500 KB, so the main bundle does not grow with the story. The listener below
  uses `loadInkJsons()`. A build only contains the exports the app imports: do not import `inkJsons`
  too, or the stories are in the main bundle again.
  Do not `fetch` the files in `public/ink-json` to start the game: their manifest URLs ignore Vite's
  `base` (404 when the game is in a sub-folder, e.g. on itch.io), and a PWA does not cache them by
  default. They are for tools, such as the translation export.
- **`inkJsonManifestPath`** — where the generated `manifest.json` (listing every exported JSON file's
  URL, for bulk loading) is written; defaults to `manifest.json` inside the output directory if
  omitted.
- **`animatorKit`** (optional, dev server only) — lets the AnimatorKit editor save animations, transitions
  and effects back into their `.ink` tags (see **pixi-vn-ink-canvas**).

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
## Translations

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

To generate or update the translation files themselves (every dialogue/choice text as a key), use
the **pixi-vn-ink-translation** skill: it includes a script that builds them from the project's
`.ink` files or compiled JSON.

## Related

- `SKILL.md` (this skill's index) — skill map, differences from native ink, checking your work with the Vite dev server.
- `pixi-vn` (core skill set, its `setup.md` file) — `Game.init` and the core `vitePluginPixivn` plugin, which `vitePluginInk` works alongside.
