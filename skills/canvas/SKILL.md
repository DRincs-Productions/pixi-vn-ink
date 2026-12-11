---

name: pixi-vn-ink-canvas
description: "Use when an ink script needs to show, edit, remove, pause/resume, animate, shake, or clear canvas elements — images, image containers, video, or text — via hashtag commands like # show, # edit, # remove, # animate, # shake, and # clear canvas. Part of the pixi-vn-ink skill set — install alongside pixi-vn-ink."
---

# Canvas from ink

Official docs: [pixi-vn.com/ink/canvas](https://pixi-vn.com/ink/canvas). Requires
`addBaseHashtagCommands()` to have run (its `canvas` section, on by default) — see
**pixi-vn-ink**. Assumes [Pixi'VN canvas
components](https://pixi-vn.com/start/canvas-components) as a concept — this covers driving them from
ink, not the underlying JS/TS canvas API.

## When to use this skill

Use whenever an `.ink` file needs to put something on screen (a background, a character sprite, a
video, on-canvas text), change one of those elements' properties, remove it (with or without a
transition), run a `motion`-driven animation on it, trigger a shake/bounce effect, or clear the whole
canvas.

## Component types

### Animated sprites (v1.4.0)

Requires `@drincs/pixi-vn >=1.9.9` and `@drincs/pixi-vn-json >=1.16.0`. Use `asprite` to show and control spritesheet animations.

```ink
# show asprite hero heroSheet animation walk useFrameDurations true
# show asprite blink heroSheet frames [ eyes_open.png eyes_closed.png ]
# pause asprite hero
# resume asprite hero
# edit asprite hero animationSpeed 0.5 loop false
# goto asprite hero 2
# remove asprite hero with moveout duration 1
```

The spritesheet defaults to the component alias. A positional spritesheet alias or the `spritesheet`
property selects another sheet. `animation`, `frames`, and `useFrameDurations` belong to the source.
Remaining properties configure the component. Editing source properties reloads its frames.
`goto` uses a zero-based frame index and preserves the current playing state. Show commands support
the existing entrance transitions. Remove commands support the existing canvas removal transitions.
Like `image`/`video`, these commands are built-in mappers: compilation converts them into static
`type: "asprite"` JSON operations (e.g. `{ "type": "asprite", "operationType": "goto", "alias":
"hero", "frame": 2 }`), which `@drincs/pixi-vn-json` executes. Invalid commands (unknown transition,
transition on `edit`, missing or non-integer `goto` frame, extra `pause`/`resume`/`goto`
arguments) are not converted and raise an error when the
step runs.

Spritesheets converted from Aseprite or LibreSprite use the same commands. Their tags are animation
names. Source format metadata is available to application code in the generated spritesheet JSON.

Every command below targets one of: `image`, `imagecontainer` (a composite sprite built from several
layered textures — e.g. body + eyes + mouth), `video`, `text`, or (edit/remove only) the generic
`canvaselement`. All commands share the same shape:

```
# <verb> <component type> <alias> [<source>] [<key> <value> ...]
```

- **`alias`** identifies the element for every later command that touches it — wrap it in double
  quotes if it contains spaces (`"eggHead 2"`).
- **`source`** (show only, optional) — the asset alias or URL to use as the texture; defaults to
  `alias` itself if omitted, so `# show image eggHead` looks up an asset registered under the alias
  `eggHead`.
- Bare parameters are `key value` pairs, space-separated. A string value containing spaces needs double
  quotes; an object value needs valid, escaped JSON — escape both curly braces (`\{ ... \}`), since a
  bare `{`/`}` is ink's own interpolation syntax.

## Show

```ink
# show image eggHead x 20 y 20
# show image "eggHead 2" eggHead xAlign 1 yAlign 1
# show imagecontainer james [m01-body m01-eyes m01-mouth] xAlign 0.5 yAlign 1
# show video my_video xAlign 1 yAlign 0
# show text hello "Hello, this is a text" xAlign 0.5 yAlign 0.5 style \{ "fill": "red", "fontSize": 30 \}
```

`imagecontainer`'s `source` is a bracketed list of texture aliases/URLs (`[tex1 tex2 tex3]`), not a
single value. Parameters are the properties of `PixiVNJsonCanvasImageVideoShowProps` (image/video),
`PixiVNJsonCanvasImageContainerShowProps` (image container), or `PixiVNJsonCanvasTextShowProps` (text) —
all optional.

### With a transition

Append `with <transition type> [<transition parameters>]` to animate the element in:

```ink
# show eggHead with dissolve duration 3
temp durationVar = 3
# show eggHead eggHead2 with fade duration {durationVar}
# show flowerTop x 20 y 30 with movein direction left
# show flowerTop x 20 y 30 with movein direction left spring \{ "bounce": 0.25 \} delay 0.3
# show helmlok x 20 y 30 with zoomin
# show skully x 20 y 30 with pushin
```

Transition types: `dissolve`, `fade`, `movein`, `zoomin`, `pushin`, `wipein`, `irisin`, `splitin`, `blurin`,
`pixelatein`, `flashin`, `glitchin`, `twistin`, `warpin`, `ripplein`, `noisedissolvein`, `tvin`, `pinchin`
(their parameters correspond to the matching `…Props` interface of each transition, e.g.
`ShowWithDissolveTransitionProps`, `MoveInOutProps`, `WipeInOutProps` — all optional). Transition parameter values can reference ink variables
with `{...}`, as in the `fade duration {durationVar}` example above.

## Edit

```ink
# edit image bg position \{ "x": 20, "y": 30 \} visible true cursor "pointer" alpha 0.5
# edit imagecontainer james alpha 0.8
# edit canvaselement bg alpha 0.5
# edit video my_video volume 0.5
# edit text hello text "New text"
```

`# edit <component type> <alias> [<key> <value> ...]` — property keys correspond to that component's
own memory-shape interface (`ImageSpriteMemory`, `ImageContainerMemory`, `VideoSpriteMemory`,
`TextMemory` — `canvaselement` uses a generic version of the same properties). No transition support
here; use `# animate` for a properties change that should tween smoothly instead of jump instantly.

## Remove

```ink
# remove image bg
# remove image "bg 2"
# remove imagecontainer james
# remove video my_video
# remove text hello
```

`# remove <component type> <alias>`. Add a transition the same way `show` does:

```ink
# remove image bg with dissolve duration 3
temp durationVar = 3
# remove image bg with fade duration {durationVar}
# remove image bg with moveout
# remove image bg with zoomout
# remove image bg with pushout
```

Transition types here: `dissolve`, `fade`, and the `…out` counterpart of every `…in` type above (`moveout`, `zoomout`, `pushout`, `wipeout`, …) — same parameter interfaces
as `show`'s transitions, "in" swapped for "out".

## Clear the whole canvas

```ink
# clear canvas
```

Removes every element currently on the canvas in one command — no alias, no transition. Useful at a
scene boundary instead of individually removing every element that scene put up.

## Pause / resume (video)

```ink title="ink/start.ink"
=== start ===
# show video my_video
Video started
# pause video my_video
Video
Video paused
# resume video my_video
Video resumed
-> DONE
```

`# pause video <alias>` / `# resume video <alias>` — video playback only; this is distinct from
[`# pause`](../pause-continue/SKILL.md) (no alias, stops the _story_ from auto-advancing) and from
[pausing a sound/channel](../sound/SKILL.md).

## Animate

```ink
# animate alien angle 360 duration 1
# animate alien xAlign 1 yAlign 0 ease "outQuad"
```

`# animate <alias> [<key> <value> ...]` — built on
[`canvas.animate`](https://jsdocs.pixi-vn.com/pixi-vn/index/interfaces/CanvasManagerInterface#animate).
One list holds both what to animate and how:

- **Properties** are the _target_ state to reach, from the same memory-shape interfaces as `edit`
  (`ImageSpriteMemory`, `VideoSpriteMemory`, `ImageContainerMemory`, `TextMemory`). A value can be a
  list of keyframes: `alpha [0, 1]` or `x [0 100 0]`.
- **Animation options** are Pixi'VN's Anime.js options, such as `duration`, `delay`, `ease`, `loop`,
  `alternate`, `loopDelay` and `spring`, plus ticker options such as `completeOnContinue`.
- Don't write an `id`: Pixi'VN JSON names every animation itself (see below).

All times are in seconds. Use `loop true` to repeat indefinitely.

```ink title="ink/start.ink"
=== start ===
# show alien
# animate alien angle 360 spring \{"bounce":0.2\} loop true loopDelay 0.2
# pause
-> DONE
```

Common patterns: move (`xAlign`/`yAlign`), rotate (`angle`), fade (`alpha`), zoom
(`scaleX`/`scaleY` toward `0`), mirror (`scaleX` toward `-1` then back to `1`).

### Edit ink animations from the AnimatorKit editor

Every animation, effect and transition that a step starts gets the Anime.js id
`"{label id} - {name} - {step index}"`, where the name is the effect or transition (`shake`,
`movein`, ...) or `animate`, for example `"start - shake - 4"`. The AnimatorKit editor lists them by
that id. To save the edits back into the `.ink` files, enable the `animatorKit` option of the Vite
plugin (dev server only):

```ts title="vite.config.ts"
vitePluginInk({ inkGlob: "./ink/**/*.ink", animatorKit: true });
```

When the editor saves, the plugin compiles the files matched by `inkGlob`, finds that step of that
label, rewrites only its tag in the `.ink` file and recompiles it; changes to animations written in
TypeScript go to the editor as usual. The hashtag commands must be registered in the Vite server too,
which a project does when its content files call `addBaseHashtagCommands()`. A save fails, with the
reason shown in the editor, when:

- a step starts two animations with the same name, or the same tag is written both in a knot (or
  stitch) and in one of its choices: make them differ. The same tag written twice in the same part
  is fine: each one is a different step, with its own id;
- the new value is code, not a literal (a function, `utils.*`, ...);
- the id is one Pixi'VN derives from a transition (`"start - dissolve - 4 (old out)"`): edit the
  transition itself instead;
- the `.ink` file changed since the game loaded it: reload the game and edit again.

The step that played the animation is not run again: go back and continue to see the saved values.

## Effects (shake and other articulated animations)

```ink
# shake bg
# shake "bg 2" strength 20
```

`# shake <alias> [<key> <value> ...]` triggers the built-in
[`shakeEffect`](https://jsdocs.pixi-vn.com/pixi-vn/index/namespaces/effects/functions/shakeEffect) — a ready-made multi-step
`canvas.animate` sequence. Parameters are the properties of `ShakeEffectProps`, all optional. The same syntax works for every other built-in effect: `bounce`, `pulse`, `hop`, `wiggle`, `nod`, `sway`,
`punch`, `glitch`, `chromatic-aberration`, `shockwave`, `radial-blur`, `blur-pulse`, `vignette-pulse`,
`desaturate`, `glow-pulse` (e.g. `# bounce bg`). A project can register more of its own the
same way (see **pixi-vn-ink-hashtag-commands**) if it has its own reusable multi-step effects.

## Related

- **pixi-vn-ink-assets** — loading the image/video/font assets these commands reference by alias,
  before showing them.
- **pixi-vn-ink-sound** — the equivalent command family for audio.
- **pixi-vn-ink-hashtag-commands** — registering a custom canvas-adjacent command of your own (e.g. a
  reusable multi-step effect like `# shake`).
- [pixi-vn.com/start/canvas-image](https://pixi-vn.com/start/canvas-image),
  [canvas-transition](https://pixi-vn.com/start/canvas-transition),
  [canvas-motion](https://pixi-vn.com/start/canvas-motion) — the JS/TS APIs these commands wrap.
