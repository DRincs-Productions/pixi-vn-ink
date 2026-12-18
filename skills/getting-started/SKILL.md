---
name: pixi-vn-ink
description: "Index and entry point of the pixi-vn-ink skill set — start here for any task touching an .ink file or @drincs/pixi-vn-ink, then follow the skill map to the right pixi-vn-ink-* skill (install it together with the rest of this skill set, not alone). Covers the differences between Pixi'VN ink and native ink (read before writing or porting a script), checking your work with the Vite dev server (terminal warnings, the __pixi-vn-ink endpoints, validating the generated JSON against the PixiVNJson schema of the installed version), and core ink syntax (knots, diverts, choices, weave, variables, lists) as it applies to Pixi'VN. Installation and vitePluginInk/setupInkHmrListener configuration are in its setup.md file; translation files in pixi-vn-ink-translation."
---

# Pixi'VN + ink: skill index

Official docs: [pixi-vn.com/ink](https://pixi-vn.com/ink). Full native-ink language spec (Inkle):
bundled at `reference/writing-with-ink.md` in this skill, annotated inline wherever Pixi'VN behaves
differently — read this file first, reach for that one only for exhaustive syntax detail or a long
worked example (Tower of Hanoi, the crime-scene mystery, ...).

## Assume a project created with `npm create pixi-vn@latest`

Most projects come from the official generator, whose suggested narrative language is
**Ink + TypeScript**: `vitePluginInk`, `setupInkHmrListener`, the `ink/` folder and the VS Code
settings are already in place, and the project usually ships its own `AGENTS.md`/README describing
its folders — **read that first** and don't re-wire what's there. Read **`setup.md`** (in this skill
folder) only to add ink to an existing project, change the plugin options or wire translations; to
generate the translation files, use **pixi-vn-ink-translation**.

This is the index of the `pixi-vn-ink` skill set. It is split into modules the same way
`@drincs/pixi-vn`'s is, but **unlike that skill set, install every `pixi-vn-ink*` module together** —
they all teach one coherent "how to write ink for Pixi'VN" skill, and several depend on the
vocabulary this module establishes (knots-as-labels, the storage mapping, the hashtag-command
mechanism). Installing with `npx skills add DRincs-Productions/pixi-vn-ink --all` is the supported
path; don't cherry-pick a subset.

## Skill map: which skill to load

Find the task below, then load the matching skill before writing ink or hashtag-command code.

| Task | Skill |
| --- | --- |
| Core ink syntax for Pixi'VN (knots, diverts, choices, variables), differences from native ink, checking your work with the Vite dev server | **pixi-vn-ink** (this skill) |
| Install `@drincs/pixi-vn-ink`, configure `vitePluginInk`/`setupInkHmrListener`, VS Code extension, `onInkTranslate` wiring | [`setup.md`](setup.md) in this skill |
| Generate/update the narration translation JSON (script included), add a language, find untranslated keys | [pixi-vn-ink-translation](../translation/SKILL.md) |
| Attribute dialogue to a character, `[characterId]`, `id@emotion`, `# rename` | [pixi-vn-ink-characters](../characters/SKILL.md) |
| Prompt the player for input (`# request input`) | [pixi-vn-ink-input](../input/SKILL.md) |
| `# pause` and `<># continue` | [pixi-vn-ink-pause-continue](../pause-continue/SKILL.md) |
| Markdown/HTML/Tailwind in dialogue text, escaping symbols | [pixi-vn-ink-markup](../markup/SKILL.md) |
| Show/edit/remove/animate canvas elements (`# show`, `# edit`, `# remove`, ...) | [pixi-vn-ink-canvas](../canvas/SKILL.md) |
| Play/pause/edit/stop sounds and channels | [pixi-vn-ink-sound](../sound/SKILL.md) |
| Load/lazy-load assets and bundles (`# load`/`# lazyload`) | [pixi-vn-ink-assets](../assets/SKILL.md) |
| Inline `[key]` substitution via `TextReplaces.add` | [pixi-vn-ink-text-replacement](../text-replacement/SKILL.md) |
| Custom logic: write your own hashtag command instead of an ink function | [pixi-vn-ink-hashtag-commands](../hashtag-commands/SKILL.md) |
| Upgrade the package to a newer version | [pixi-vn-ink-migration](../migration/SKILL.md) |

### Core Pixi'VN skills

Ink content calls into the exact same engine APIs as plain TypeScript narration, so for anything outside ink itself (`Game.init`, canvas, sound, storage, saves, history, UI, testing, ...) use the core `@drincs/pixi-vn` skill set — start from its index skill, **pixi-vn**, which maps every task to a skill. Install: `npx skills@latest add DRincs-Productions/pixi-vn@latest --skill '*' -g -y`. For exact signatures and types of the engine API, see the JSDoc reference: [jsdocs.pixi-vn.com/pixi-vn](https://jsdocs.pixi-vn.com/pixi-vn). For this library's own API, see [jsdocs.pixi-vn.com/pixi-vn-ink](https://jsdocs.pixi-vn.com/pixi-vn-ink).

## Differences from native ink — read this before writing or porting ink

Pixi'VN runs ink through its own runtime (ink is compiled to Pixi'VN labels and steps), not through
inkle's story engine: the syntax is the same, but **a script that works in Inky doesn't necessarily
behave the same in a Pixi'VN game**. Check this table whenever you write ink, port an existing script,
or read the native reference (`reference/writing-with-ink.md`, which repeats these notes inline):

| Native ink (Inky) | Pixi'VN ink |
| --- | --- |
| The story starts at the top of the file; content outside knots runs | Content outside any knot is **ignored** (except `VAR`/`CONST`, a top-level `-> start` included); a knot runs only when started from JS/TS (`Game.start`, `narration.call`/`jump`), a divert or a choice |
| `# tag` is a free annotation the game may read or ignore | `#` is a **command**: it must match a registered hashtag command, otherwise the dev server warns "unknown hashtag command" (see `pixi-vn-ink-hashtag-commands`) |
| A knot is a section of one story | A knot **is a Pixi'VN label**: `-> knot` = `jump`, `-> knot ->` = `call`; diverts can target labels written in TS, and TS can call knots |
| `{variable}` is the only inline substitution | `{variable}` still works; `[characterId]` and `[key]` text replacements are Pixi'VN additions (`pixi-vn-ink-characters`, `pixi-vn-ink-text-replacement`) |
| Variables live in the ink story state | `VAR`/`CONST` are Pixi'VN storage keys (`storage.get("name")` from TS), `temp` is temporary storage — shared with TS and saved with the game |
| `sword` and `items.sword` are equivalent list-entry references | Only `items.sword` (qualified) works; a bare `sword` silently reads a plain storage key |
| `<-` forks a Thread, merging choice lists from multiple sources | `<-` just **calls** a knot, like `-> knot ->` |
| `{ shuffle: - A - B }` shows exactly one line as its own paragraph | Multiple shuffled lines are joined into **one** dialogue block |
| A one-time choice attached to a weave is invalidated by *reaching* it via divert | Invalidated only by actually **selecting** the choice (see "One-time choices and weaves") |
| `INCLUDE file.ink` | Ignored — every file matched by `inkGlob` is loaded (or `importInkText([...])`) |
| `=== function ... ===` runs in-language | Ignored — use a hashtag command or a function in `StepLabelProps` |
| `CHOICE_COUNT`, `TURNS`, `TURNS_SINCE`, `SEED_RANDOM`, most `LIST_*()` | Not implemented yet (see "Not yet supported in Pixi'VN ink") |

Each row is detailed in "Writing core ink for Pixi'VN" below.

## Check your work with the Vite dev server

**Whenever the dev server can run, use it as the source of truth before guessing.** Most ink-authoring
mistakes surface here immediately — don't rely on story-runtime behavior alone to tell whether a
`.ink` edit is correct.

### Warnings in the terminal

On every `.ink` save, and on `vite build`, `vitePluginInk` logs, prefixed `(pixi-vn-ink)`:

- **Ink compile errors/warnings** — from the ink compiler itself, with `file:line`.
- **Unknown hashtag commands** — `# some_typo ...` that matched no registered handler. This is the
  single most common authoring mistake; if a `#` line silently does nothing in-game, check here first.
- **Hashtag key-schema issues** — a recognized command whose object-shaped argument (e.g. `edit`'s
  properties, `animate`'s `options`) doesn't match that command's own schema.
- **Unknown divert targets** — `-> some_label` where `some_label` matches no known ink knot **or**
  JS/TS label.
- **JSON schema mismatches** — an exported file that doesn't validate against the `PixiVNJson` schema
  (most often a custom hashtag command returning a malformed operation), with the ink source line
  attached.
- A summary line per export: `N file(s) exported: M label(s), K hashtag-command(s), J text-replace(s)`.

These warnings are printed, not served by an endpoint: read the output of the running `npm run dev`
(start it in the background if you can read its output), or run `npm run build`, which runs the same
checks and exits. **Treat every `(pixi-vn-ink)` warning as a bug to fix** before considering an ink
change done.

### The dev-server API

While the dev server is up (default `http://localhost:5173`), plain `GET` requests return what is
actually registered — use them instead of reading handler source files or trusting memory:

| Endpoint | Returns |
| --- | --- |
| `GET /__pixi-vn-ink/hashtag-commands` | every registered hashtag command: name, description, validation rule |
| `GET /__pixi-vn-ink/text-replaces` | every registered `[key]` text-replace handler, same shape |
| `GET /__pixi-vn-ink/info` | `{ version, schemaUrl }`: the running `@drincs/pixi-vn-ink` version and the `PixiVNJson` schema URL of the installed `@drincs/pixi-vn-json` |
| `GET /__pixi-vn-ink/branch-map` | Compiled Ink labels and possible transitions from the files matched by `inkGlob` |
| `GET /__pixi-vn/labels`, `GET /__pixi-vn/characters` | from the core `vitePluginPixivn` (see the core `pixi-vn` skill): every label id — **ink knots included** — and the registered characters, e.g. to check a divert target or a `[characterId]` |

```bash
curl http://localhost:5173/__pixi-vn-ink/hashtag-commands
curl http://localhost:5173/__pixi-vn-ink/info
curl http://localhost:5173/__pixi-vn-ink/branch-map
```

The branch map works with `inkGlob` even without `inkJsonOutputPattern`. It reads
the current Ink files and returns `labels`, `edges` and `failedFiles`. Each edge
identifies the source label (`from`), relative file path, zero-based compiled
step, target (`to`), and transition kind (`choice`, `jump` or `call`). Generated
choice bodies and gathers can appear as labels. Edges inside conditional branches
or alternatives have `conditional: true`.

An edge's `resolution` is `ink` if its target appears in the map, `unresolved` if
its literal target is absent, or `dynamic` if the target is evaluated at runtime
(`to: null`). Check `failedFiles` before relying on a partial map. Use the map to
plan routes and `Game.testing` to check which are playable in a given state,
including flows initiated by TypeScript.

Each `validation` is serialized as `{ type: "regexp", source, flags }`, `{ type: "zod", schema }` (a
JSON Schema) or `{ type: "literal", value }` — enough to know exactly which `# ...` shapes a handler
accepts. The paths are exported as constants from `@drincs/pixi-vn-ink/vite`
(`INK_DEV_API_HASHTAG_COMMANDS`, `INK_DEV_API_TEXT_REPLACES`, `INK_DEV_API_INFO`).

### Check the generated JSON directly

When the project sets `inkJsonOutputPattern` (the templates do), every `.ink` file is compiled to a
`*.gen.json` file on disk — **that file is what the game actually runs**. Read it next to the `.ink`
source to confirm a line does what you meant, especially for hashtag commands and text replaces whose
result isn't otherwise visible.

Each generated file declares its schema in `$schema`: the same `schemaUrl` returned by
`GET /__pixi-vn-ink/info` (`https://pixi-vn.com/schemas/<pixi-vn-json version>/schema.json`). Validate
against that schema — the one of the **installed** version, not the latest — either with a
JSON-schema-aware editor (it picks up `$schema` automatically) or with a script (here with
[Ajv](https://ajv.js.org), `npm i -D ajv`):

```ts
import Ajv from "ajv";
import { readFileSync } from "node:fs";

const json = JSON.parse(readFileSync("public/ink-json/start.gen.json", "utf8"));
const schema = await fetch(json.$schema).then((r) => r.json());
const validate = new Ajv({ strict: false }).compile(schema);
if (!validate(json)) console.error(validate.errors);
```

The plugin already runs this validation on every export and warns about mismatches; doing it yourself
is useful when the dev server isn't running or to inspect one specific file.

### At runtime

To play the result, use the core `Game.testing` bridge (`window.pixiVN`) — see the core
`pixi-vn-testing` skill.

## Writing core ink for Pixi'VN

Everything Pixi'VN doesn't give its own dedicated module — content, comments, choices, knots, diverts,
glue, weave, gathers, variable text, `VAR`/`CONST`/`temp`, `LIST`, functions, tunnels — is plain,
standard ink. The full syntax reference is `reference/writing-with-ink.md`; this section covers only
what's specific to writing it *for Pixi'VN*.

Use `* ->` followed by branch content for a fallback choice with dialogue. A bracketed
choice with no branch content can appear in the menu without a separate PixiVN label.
An unnamed gather begins with `-` and brings preceding choices back together. Use `- (name)` for a named gather and qualify references from other knots or stitches.
Standalone function calls use an Ink logic line such as `~ award_points(5)`.
Multiline conditional branches can include dialogue, logic lines, and choices.
Keep a conditional inline when its surrounding spaces are part of the dialogue.
Inline conditional text can contain alternatives such as `{a|b}`.
Bracketed choice text can contain alternatives, for example `* [{&Hit|Smash} the target]`.

Initialize a variable with selected list members using qualified names, for example
`VAR inventory = (items.sword, items.key)`.

### Knots are Pixi'VN labels — in both directions

Creating a `knot` with ink registers a `label` internally, addressed exactly like a TS-authored one:

- `-> knot` (divert) is [`jump`](https://pixi-vn.com/start/labels#jump-to-a-label).
- `-> knot ->` (tunnel) is [`call`](https://pixi-vn.com/start/labels#call-to-a-label); `->->` and
  `-> DONE` are equivalent ways to close it.

Because both live in the same registry, **a divert can target a label defined in JS/TS**, and JS/TS can
call into a knot — this is the intended way to mix the two:

```ink title="ink/start.ink"
=== start ===
The story continues in code.
-> minigame_result
```

```ts title="content/labels/minigame-result.label.ts"
import { newLabel } from "@drincs/pixi-vn";

export const minigameResult = newLabel("minigame_result", [
  () => {
    /* ... */
  },
]);
```

```ts title="some ink label's JS counterpart"
import { narration } from "@drincs/pixi-vn";
await narration.call("start", {}); // "start" is the ink knot above
```

A choice inside a stitch can divert back to that stitch with `-> stitch_name`.
This re-enters the stitch at its first step, even when Ink compiles the target
as a relative path through anonymous containers.

### Diverting in the same step

By default a divert runs in the *next* step, so the diverted content only appears once the flow
continues. Put the divert directly after the text with no line break, and it runs in the **same** step,
so both are shown together — the same glue-adjacent rule as native ink:

```ink
=== start ===
It is, first and foremost...
-> add2       // next step: "...a story about the twelve labors of Hercules." shown separately

=== start ===
It is, first and foremost...-> add2   // same step: shown as one continuous block
```

### Threads work differently in Pixi'VN ink

Native ink Threads (fork the story, merge multiple sources' choice lists into one) have **no Pixi'VN
equivalent**. `<-` is simply repurposed to mean the same thing as a tunnel, `-> knot ->` — it calls the
target and returns. Don't expect combined choice lists or "shared but not forked" globals when porting
a script that used `<-` for real threading.

### Variables live in Pixi'VN storage

`VAR`/`CONST` are [regular storage](https://pixi-vn.com/start/storage); `temp` is
[temporary storage](https://pixi-vn.com/start/storage#temporary-storage) — same underlying mechanism,
just scoped to the current knot/stitch. The variable name **is** the storage key, so
`storage.get("myVariable")`/`storage.set(...)` from JS/TS reads and writes the exact same value an ink
`~ myVariable = ...` line does. `LIST name = a, b, c` stores both a list definition and each entry under
its **qualified key**, `name.entryName` — see "LIST entries need their qualified name" below; this is the single most common porting bug.

### Functions: define in JS/TS (prefer a hashtag command), not ink

`=== function name(...) === / ~ return ...` is parsed but **silently ignored** at runtime. See
**pixi-vn-ink-hashtag-commands** — a hashtag command is the preferred way to add custom logic; a plain
JS function exposed via `StepLabelProps` and called from ink with `~ myFunc(...)` also works but is
more limited (no optional parameters) and doesn't integrate with the dev-server introspection above.

### Not yet supported in Pixi'VN ink

Standard, documented parts of native ink that the Pixi'VN runtime does not implement yet — they parse
without error but won't behave as native ink/Inky would:

- `CHOICE_COUNT()`, `TURNS()`, `TURNS_SINCE()`, `SEED_RANDOM()`
- `LIST_RANDOM()`, `LIST_COUNT()`, `LIST_INVERT()`, `LIST_ALL()`, `LIST_RANGE()`, `LIST_MIN()`,
  `LIST_MAX()`, `LIST_VALUE()`

`RANDOM(min, max)`, `POW`, `INT`/`FLOOR`/`FLOAT`, and basic `LIST` set/get/`has`/`?`/`==`/`++`/`--`
operations *are* implemented and safe to use. Check [pixi-vn.com/ink](https://pixi-vn.com/ink)'s
"Upcoming features" section before assuming this list has changed.

### LIST entries need their qualified name

**Native ink** treats a list entry's short name (`sword`) and its qualified name (`items.sword`) as
interchangeable. **Pixi'VN does not** — always use the qualified form. A bare `sword` silently resolves
to an unrelated plain storage key named `"sword"`, not the list member, with no warning:

```ink
LIST items = sword, key, potion
~ myItem = items.sword   // ✅ correct
~ myItem = sword          // ❌ silently wrong — reads/writes a plain "sword" storage flag instead
```

### Syntax Pixi'VN ignores entirely

- **`INCLUDE other.ink`** — use multiple `.ink` files matched by `inkGlob` (or, manually,
  `importInkText([sourceA, sourceB, ...])`) instead.
- **`=== function ... ===`** — see above.
- **Narration outside any knot** — every top-level line that isn't a `VAR`/`CONST` declaration is
  ignored, including a top-level `-> start` divert; a knot only ever runs when JS/TS explicitly starts
  it (`narration.call`/`jump`, an ink divert/call from another knot, or a choice).

### One-time choices and weaves

The one-time-choice/weave interaction, worked through: given

```ink
-> start
=== start ===
* [1] -> shove
* (shove) [2] 2
* {shove} [3] -> END
- -> start
-> DONE
```

after choosing `1` once, revisiting `start`: **native ink** hides choice `2` (it treats reaching `shove`
via divert as equivalent to choosing it); **Pixi'VN ink** still offers both `2` and `3`. To get
native-ink parity, invalidate the choice explicitly: `* (shove) {!shove} [2] 2`.

## Convert PixiVN JSON to Ink

Use `convertJsonToInk` from `@drincs/pixi-vn-ink/converter` to convert PixiVN JSON to Ink source. Pass `{ inferHashtagCommands: true }` to write canvas/sound/asset operations without `$origin` as hashtag commands (see `hashtag-commands`).

## Related

- Every other `pixi-vn-ink-*` skill in this set (install together — see above).
- The `@drincs/pixi-vn` Agent Skills (`npx skills add DRincs-Productions/pixi-vn`; index skill
  **pixi-vn**) — `Game.init`, plain TS narration, canvas, sound, storage, characters, saves, UI. Ink
  content calls into the exact same APIs those skills document.
- [jsdocs.pixi-vn.com/pixi-vn](https://jsdocs.pixi-vn.com/pixi-vn) — the engine's JSDoc API reference.
- [jsdocs.pixi-vn.com/pixi-vn-ink](https://jsdocs.pixi-vn.com/pixi-vn-ink) — this library's JSDoc API reference
  (`importInkText`, `HashtagCommands`, `onInkTranslate`, the Vite plugin, ...).
- [pixi-vn.com/ink](https://pixi-vn.com/ink) — the rendered version of this integration's docs.
- [inkle/ink](https://github.com/inkle/ink) and [inkjs](https://github.com/inkle/inkjs) — the language
  and the JS runtime this integration is built on.
