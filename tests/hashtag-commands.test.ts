import { addBaseHashtagCommands, HashtagCommands } from "@/handlers/hashtag-commands";
import { convertInkToJson } from "@/loader";
import { InkCompiler } from "@/parser";
import type { InkHashtagCommandInfo } from "@/parser/types";
import type { PixiVNJsonLabelStep } from "@drincs/pixi-vn-json";
import { afterEach, expect, test, vi } from "vitest";
import { z } from "zod";
import { expectJsonInkRoundTrip } from "./json-to-ink-utils";

test("mergeJsonBlocks merges sibling JSON-like blocks", () => {
    expect(
        HashtagCommands.mergeJsonBlocks([
            "position",
            "{",
            "x:",
            "1",
            "}",
            "anchor",
            "{",
            "y:",
            "2",
            "}",
        ]),
    ).toEqual(["position", "{ x: 1 }", "anchor", "{ y: 2 }"]);
});

test("mergeJsonBlocks merges nested valid blocks", () => {
    expect(
        HashtagCommands.mergeJsonBlocks(["{", "x:", "1,", "nested:", "{", "y:", "2", "}", "}"]),
    ).toEqual(["{ x: 1, nested: { y: 2 } }"]);
});

test("mergeJsonBlocks keeps an invalid parent split while preserving valid children", () => {
    expect(
        HashtagCommands.mergeJsonBlocks(["{", "x:", "1", "nested:", "{", "y:", "2", "}", "}"]),
    ).toEqual(["{", "x:", "1", "nested:", "{ y: 2 }", "}"]);
});

test("convertTagTolist uses mergeJsonBlocks for repeated JSON-like props", () => {
    expect(
        HashtagCommands.convertTagTolist(
            "edit image bg position { x: 1 } anchor { y: 2 } visible true",
        ),
    ).toEqual([
        "edit",
        "image",
        "bg",
        "position",
        "{ x: 1 }",
        "anchor",
        "{ y: 2 }",
        "visible",
        "true",
    ]);
});

test("convertOperation maps shake with even key/value params", () => {
    const step = {} as unknown as PixiVNJsonLabelStep;
    expect(HashtagCommands.convertOperation(["shake", "bg", "x", "10", "y", "20"], step)).toEqual({
        alias: "bg",
        type: "shake",
        props: { x: 10, y: 20 },
    });
});

test("convertOperation maps shake with no params", () => {
    const step = {} as unknown as PixiVNJsonLabelStep;
    expect(HashtagCommands.convertOperation(["shake", "bg"], step)).toEqual({
        alias: "bg",
        type: "shake",
        props: {},
    });
});

test("convertOperation maps shake with quoted-string alias", () => {
    const step = {} as unknown as PixiVNJsonLabelStep;
    expect(HashtagCommands.convertOperation(["shake", "my bg"], step)).toEqual({
        alias: "my bg",
        type: "shake",
        props: {},
    });
});

test("convertOperation maps shake with string and boolean values", () => {
    const step = {} as unknown as PixiVNJsonLabelStep;
    expect(
        HashtagCommands.convertOperation(
            ["shake", "bg", "intensity", "high", "enabled", "true"],
            step,
        ),
    ).toEqual({
        alias: "bg",
        type: "shake",
        props: { intensity: "high", enabled: true },
    });
});

afterEach(() => {
    vi.restoreAllMocks();
});

test("convertOperation logs 'not valid' on a mapper miss by default", () => {
    const step = {} as unknown as PixiVNJsonLabelStep;
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    expect(HashtagCommands.convertOperation(["totally-unknown-command"], step)).toBeUndefined();

    expect(errorSpy).toHaveBeenCalledWith(
        expect.stringContaining("The operation is not valid"),
        ["totally-unknown-command"],
    );
});

test("convertOperation with { silent: true } suppresses the 'not valid' log on a mapper miss", () => {
    // Regression test: `adding-elements.ts` speculatively calls `convertOperation` to see if a
    // hashtag script resolves via the built-in mapper table, before falling back to a deferred
    // `operationtoconvert` step resolved later through the full `run()` pipeline (which also
    // checks custom `.add()`-registered handlers). Without `silent: true`, every command
    // registered only via `.add()` — e.g. app-specific commands, or `createNqtrHandler`'s
    // room/quest/activity commands — would log a false "not valid" error on every single parse,
    // even though it resolves correctly once `run()` reaches it.
    const step = {} as unknown as PixiVNJsonLabelStep;
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const result = HashtagCommands.convertOperation(["enter", "room", "mc_room"], step, {
        silent: true,
    });

    expect(result).toBeUndefined();
    expect(errorSpy).not.toHaveBeenCalled();
});

test("convertOperation rejects shake with odd params", () => {
    const step = {} as unknown as PixiVNJsonLabelStep;
    expect(HashtagCommands.convertOperation(["shake", "bg", "x"], step)).toBeUndefined();
});

test("convertOperation maps animate with properties and options in one list", () => {
    const step = {} as unknown as PixiVNJsonLabelStep;
    expect(
        HashtagCommands.convertOperation(
            ["animate", "bg", "x", "100", "duration", "3", "ease", "outQuad"],
            step,
        ),
    ).toEqual({
        alias: "bg",
        type: "animate",
        props: { x: 100, duration: 3, ease: "outQuad" },
    });
});

test("convertOperation maps animate with no params", () => {
    const step = {} as unknown as PixiVNJsonLabelStep;
    expect(HashtagCommands.convertOperation(["animate", "bg"], step)).toEqual({
        alias: "bg",
        type: "animate",
        props: {},
    });
});

test("convertOperation maps the deprecated options form into one props object", () => {
    const step = {} as unknown as PixiVNJsonLabelStep;
    expect(
        HashtagCommands.convertOperation(
            ["animate", "bg", "x", "100", "y", "200", "options", "duration", "3"],
            step,
        ),
    ).toEqual({ alias: "bg", type: "animate", props: { x: 100, y: 200, duration: 3 } });
    expect(
        HashtagCommands.convertOperation(["animate", "bg", "options", "duration", "3"], step),
    ).toEqual({ alias: "bg", type: "animate", props: { duration: 3 } });
});

test("only the options form of animate uses the deprecated handler", () => {
    expect(HashtagCommands.findMapper(["animate", "bg", "x", "1", "options", "duration", "1"])?.opts).toMatchObject({
        name: "Animate with options",
        deprecated: true,
    });
    expect(HashtagCommands.findMapper(["animate", "bg", "x", "1", "duration", "1"])?.opts).toMatchObject({
        name: "Animate",
    });
    expect(HashtagCommands.findMapper(["animate", "bg", "x", "1"])?.opts.deprecated).toBeUndefined();
});

test("getDeprecatedHashtagCommands reports the line and the hint of a deprecated form", () => {
    const source = ["# animate bg x 1 duration 1", "Hello", "# animate bg x 1 options duration 1"].join("\n");
    const issues = InkCompiler.getDeprecatedHashtagCommands(source);
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({ line: 3, name: "Animate with options" });
    expect(issues[0].hint).toContain("without `options`");
});

test("getDeprecatedHashtagCommands ignores a command that a current handler also accepts", () => {
    // "Show image with source" (deprecated, positional source) also validates these, but they are
    // the current form of "Show image".
    const source = ["# show image hero source heroTex x 650 y 200", "# show image hero x 10"].join("\n");
    expect(HashtagCommands.findMapper(HashtagCommands.convertTagTolist(source.split("\n")[0].slice(2)))?.opts.deprecated).toBe(true);
    expect(InkCompiler.getDeprecatedHashtagCommands(source)).toEqual([]);
});

test("convertOperation rejects animate with duplicate options keyword", () => {
    const step = {} as unknown as PixiVNJsonLabelStep;
    expect(
        HashtagCommands.convertOperation(
            [
                "animate",
                "bg",
                "x",
                "100",
                "options",
                "duration",
                "3",
                "options",
                "easing",
                "linear",
            ],
            step,
        ),
    ).toBeUndefined();
});

test("convertOperation rejects animate with odd keyframes or options params", () => {
    const step = {} as unknown as PixiVNJsonLabelStep;
    expect(HashtagCommands.convertOperation(["animate", "bg", "x"], step)).toBeUndefined();
    expect(
        HashtagCommands.convertOperation(
            ["animate", "bg", "x", "100", "options", "duration"],
            step,
        ),
    ).toBeUndefined();
});

test("run custom handler uses regex validation filter", async () => {
    HashtagCommands.clear();
    const calls: string[] = [];
    HashtagCommands.add(
        (script) => {
            calls.push(script.join(" "));
            return true;
        },
        {
            name: "only-jump",
            validation: /^jump\b/,
        },
    );

    const step = {} as unknown as PixiVNJsonLabelStep;
    await HashtagCommands.run("pause", step, {});
    await HashtagCommands.run("jump target", step, {});

    expect(calls).toEqual(["jump target"]);
    HashtagCommands.clear();
});

test("run custom handler uses zod validation filter", async () => {
    HashtagCommands.clear();
    let called = 0;
    HashtagCommands.add(
        () => {
            called += 1;
            return true;
        },
        {
            name: "jump-zod",
            validation: z.tuple([z.literal("jump"), z.string()]),
        },
    );

    const step = {} as unknown as PixiVNJsonLabelStep;
    await HashtagCommands.run("jump dest", step, {});
    await HashtagCommands.run("jump", step, {});

    expect(called).toBe(1);
    HashtagCommands.clear();
});

test("keySchemas is purely a static-analysis hint: a malformed keySchemas section never prevents the handler from running", async () => {
    HashtagCommands.clear();
    let called = 0;
    HashtagCommands.add(
        (script) => {
            called += 1;
            return script[0] === "wait";
        },
        {
            name: "wait-with-options",
            validation: /^wait\b/,
            // "hours" is declared as a number, but the command below passes a string for it —
            // this would be reported by `InkCompiler.getHashtagKeySchemaIssues` (a static/build-
            // time check), but `HashtagCommands.run` must still execute the handler normally.
            keySchemas: {
                wait: {
                    type: "object",
                    properties: { hours: { type: "number" } },
                    additionalProperties: false,
                },
            },
        },
    );

    const step = {} as unknown as PixiVNJsonLabelStep;
    const result = await HashtagCommands.run("wait hours not-a-number", step, {});

    expect(called).toBe(1);
    expect(result).toBeUndefined();
    HashtagCommands.clear();
});

test("run custom handler supports deprecated add(handler) overload", async () => {
    HashtagCommands.clear();
    let called = 0;
    HashtagCommands.add(() => {
        called += 1;
        return false;
    });

    const step = {} as unknown as PixiVNJsonLabelStep;
    await HashtagCommands.run("shake bg", step, {});

    expect(called).toBe(1);
    HashtagCommands.clear();
});

test("add: last registered handler runs first", async () => {
    HashtagCommands.clear();
    const order: string[] = [];
    HashtagCommands.add(
        () => {
            order.push("first");
            return false;
        },
        { name: "first", validation: /^ping\b/ },
    );
    HashtagCommands.add(
        () => {
            order.push("second");
            return true;
        },
        { name: "second", validation: /^ping\b/ },
    );

    const step = {} as unknown as PixiVNJsonLabelStep;
    await HashtagCommands.run("ping", step, {});

    expect(order).toEqual(["second"]);
    HashtagCommands.clear();
});

test("addMapper: last registered mapper runs first", () => {
    HashtagCommands.clearMappers();
    const step = {} as unknown as PixiVNJsonLabelStep;

    HashtagCommands.addMapper(
        () => ({ type: "image", operationType: "edit", alias: "first" }),
        { name: "mapper-first", validation: z.tuple([z.literal("testmapper"), z.string()]) },
    );
    HashtagCommands.addMapper(
        () => ({ type: "image", operationType: "edit", alias: "second" }),
        { name: "mapper-second", validation: z.tuple([z.literal("testmapper"), z.string()]) },
    );

    const result = HashtagCommands.convertOperation(["testmapper", "bg"], step);

    expect((result as { alias: string }).alias).toBe("second");
    HashtagCommands.clearMappers();
});

// ── addBaseHashtagCommands(options) — bundleIds/assetAliasIds validation ───

test("addBaseHashtagCommands restricts 'load assets'/'load bundle' aliases to the known ids when provided", () => {
    HashtagCommands.clearMappers();
    addBaseHashtagCommands({ bundleIds: ["intro"], assetAliasIds: ["alice"] });
    const step = {} as unknown as PixiVNJsonLabelStep;

    expect(HashtagCommands.convertOperation(["load", "assets", "alice"], step)).toEqual({
        type: "assets",
        operationType: "load",
        aliases: ["alice"],
    });
    expect(HashtagCommands.convertOperation(["lazyload", "bundle", "intro"], step)).toEqual({
        type: "bundle",
        operationType: "lazyload",
        aliases: ["intro"],
    });

    // An id outside the known list matches neither union branch, so the mapper misses entirely.
    expect(
        HashtagCommands.convertOperation(["load", "assets", "unknown"], step, { silent: true }),
    ).toBeUndefined();
    expect(
        HashtagCommands.convertOperation(["load", "bundle", "unknown"], step, { silent: true }),
    ).toBeUndefined();

    HashtagCommands.clearMappers();
});

test("addBaseHashtagCommands accepts any element alias with 'source <url>' when assetAliasIds are provided", () => {
    HashtagCommands.clearMappers();
    addBaseHashtagCommands({ assetAliasIds: ["bg01", "music"] });
    const step = {} as unknown as PixiVNJsonLabelStep;
    const convert = (line: string) =>
        HashtagCommands.convertOperation(line.split(" "), step, { silent: true });

    for (const type of ["image", "video"]) {
        const op = convert(`show ${type} bg source bg01 xAlign 0 with fade`) as {
            alias: string;
            url: string;
        };
        expect(op).toBeDefined();
        expect(op.alias).toBe("bg");
        expect(op.url).toBe("bg01");
        // No `source`: the alias must still be a known asset.
        expect(convert(`show ${type} bg xAlign 0`)).toBeUndefined();
        // `source` after `with` belongs to the transition, not the element.
        expect(convert(`show ${type} bg xAlign 0 with fade source bg01`)).toBeUndefined();
    }

    const sound = convert("play sound bgm source music loop true") as {
        alias: string;
        url: string;
    };
    expect(sound).toBeDefined();
    expect(sound.alias).toBe("bgm");
    expect(sound.url).toBe("music");
    expect(convert("play sound bgm loop true")).toBeUndefined();

    HashtagCommands.clearMappers();
});

test("addBaseHashtagCommands accepts any alias when bundleIds/assetAliasIds are not provided", () => {
    HashtagCommands.clearMappers();
    addBaseHashtagCommands();
    const step = {} as unknown as PixiVNJsonLabelStep;

    expect(HashtagCommands.convertOperation(["load", "assets", "anything"], step)).toEqual({
        type: "assets",
        operationType: "load",
        aliases: ["anything"],
    });
    expect(HashtagCommands.convertOperation(["load", "bundle", "anything"], step)).toEqual({
        type: "bundle",
        operationType: "load",
        aliases: ["anything"],
    });

    HashtagCommands.clearMappers();
});

// ── addBaseHashtagCommands(options) — sections ──────────────────────────────

// "Jump" mutates `step.labelToOpen` and always returns `undefined` on a match (same as "Call") —
// unlike every other probe command used below, its return value alone can't tell a match from a
// miss, so these helpers check the mutation instead.
function jumps(step: PixiVNJsonLabelStep): boolean {
    step.labelToOpen = undefined;
    HashtagCommands.convertOperation(["jump", "knot_a"], step, { silent: true });
    return step.labelToOpen !== undefined;
}

test("addBaseHashtagCommands registers every section by default", () => {
    HashtagCommands.clearMappers();
    addBaseHashtagCommands();
    const step = {} as unknown as PixiVNJsonLabelStep;

    expect(HashtagCommands.convertOperation(["clear", "canvas"], step)).toBeDefined();
    expect(HashtagCommands.convertOperation(["pause", "sound", "bg"], step)).toBeDefined();
    expect(jumps(step)).toBe(true);
    expect(HashtagCommands.convertOperation(["load", "assets", "alice"], step)).toBeDefined();

    HashtagCommands.clearMappers();
});

test("addBaseHashtagCommands({ sections: { canvas: false } }) skips canvas commands only", () => {
    HashtagCommands.clearMappers();
    addBaseHashtagCommands({ sections: { canvas: false } });
    const step = {} as unknown as PixiVNJsonLabelStep;

    expect(
        HashtagCommands.convertOperation(["clear", "canvas"], step, { silent: true }),
    ).toBeUndefined();
    expect(
        HashtagCommands.convertOperation(["show", "image", "bg"], step, { silent: true }),
    ).toBeUndefined();
    expect(HashtagCommands.convertOperation(["pause", "sound", "bg"], step)).toBeDefined();
    expect(jumps(step)).toBe(true);
    expect(HashtagCommands.convertOperation(["load", "assets", "alice"], step)).toBeDefined();

    HashtagCommands.clearMappers();
});

test("addBaseHashtagCommands({ sections: { sound: false } }) skips sound commands only", () => {
    HashtagCommands.clearMappers();
    addBaseHashtagCommands({ sections: { sound: false } });
    const step = {} as unknown as PixiVNJsonLabelStep;

    expect(
        HashtagCommands.convertOperation(["pause", "sound", "bg"], step, { silent: true }),
    ).toBeUndefined();
    expect(
        HashtagCommands.convertOperation(["play", "sound", "bg"], step, { silent: true }),
    ).toBeUndefined();
    expect(HashtagCommands.convertOperation(["clear", "canvas"], step)).toBeDefined();
    expect(jumps(step)).toBe(true);
    expect(HashtagCommands.convertOperation(["load", "assets", "alice"], step)).toBeDefined();

    HashtagCommands.clearMappers();
});

test("addBaseHashtagCommands({ sections: { narration: false } }) skips narration commands only", () => {
    HashtagCommands.clearMappers();
    addBaseHashtagCommands({ sections: { narration: false } });
    const step = {} as unknown as PixiVNJsonLabelStep;

    expect(jumps(step)).toBe(false);
    expect(
        HashtagCommands.convertOperation(["request", "input"], step, { silent: true }),
    ).toBeUndefined();
    expect(HashtagCommands.convertOperation(["clear", "canvas"], step)).toBeDefined();
    expect(HashtagCommands.convertOperation(["pause", "sound", "bg"], step)).toBeDefined();
    expect(HashtagCommands.convertOperation(["load", "assets", "alice"], step)).toBeDefined();

    HashtagCommands.clearMappers();
});

test("addBaseHashtagCommands({ sections: { assets: false } }) skips asset/bundle loading only", () => {
    HashtagCommands.clearMappers();
    addBaseHashtagCommands({ sections: { assets: false } });
    const step = {} as unknown as PixiVNJsonLabelStep;

    expect(
        HashtagCommands.convertOperation(["load", "assets", "alice"], step, { silent: true }),
    ).toBeUndefined();
    expect(HashtagCommands.convertOperation(["clear", "canvas"], step)).toBeDefined();
    expect(HashtagCommands.convertOperation(["pause", "sound", "bg"], step)).toBeDefined();
    expect(jumps(step)).toBe(true);

    HashtagCommands.clearMappers();
});

test("addBaseHashtagCommands({ sections: {} }) registers every section, same as omitting sections entirely", () => {
    HashtagCommands.clearMappers();
    addBaseHashtagCommands({ sections: {} });
    const step = {} as unknown as PixiVNJsonLabelStep;

    expect(HashtagCommands.convertOperation(["clear", "canvas"], step)).toBeDefined();
    expect(HashtagCommands.convertOperation(["pause", "sound", "bg"], step)).toBeDefined();
    expect(jumps(step)).toBe(true);
    expect(HashtagCommands.convertOperation(["load", "assets", "alice"], step)).toBeDefined();

    HashtagCommands.clearMappers();
});

test("addBaseHashtagCommands can skip multiple sections at once", () => {
    HashtagCommands.clearMappers();
    addBaseHashtagCommands({ sections: { canvas: false, sound: false } });
    const step = {} as unknown as PixiVNJsonLabelStep;

    expect(
        HashtagCommands.convertOperation(["clear", "canvas"], step, { silent: true }),
    ).toBeUndefined();
    expect(
        HashtagCommands.convertOperation(["pause", "sound", "bg"], step, { silent: true }),
    ).toBeUndefined();
    expect(jumps(step)).toBe(true);
    expect(HashtagCommands.convertOperation(["load", "assets", "alice"], step)).toBeDefined();

    HashtagCommands.clearMappers();
});

test("addBaseHashtagCommands restricts 'show imagecontainer' urls to the known assetAliasIds when provided", () => {
    HashtagCommands.clearMappers();
    addBaseHashtagCommands({ assetAliasIds: ["img1", "img2"] });
    const step = {} as unknown as PixiVNJsonLabelStep;

    expect(
        HashtagCommands.convertOperation(
            ["show", "imagecontainer", "bg", "[", "img1", "img2", "]"],
            step,
        ),
    ).toEqual({
        type: "imagecontainer",
        operationType: "show",
        alias: "bg",
        urls: ["img1", "img2"],
    });

    // A url outside the known list matches no mapper, so it misses entirely.
    expect(
        HashtagCommands.convertOperation(
            ["show", "imagecontainer", "bg", "[", "img1", "unknown", "]"],
            step,
            { silent: true },
        ),
    ).toBeUndefined();

    HashtagCommands.clearMappers();
});

test("addBaseHashtagCommands accepts any 'show imagecontainer' url when assetAliasIds is not provided", () => {
    HashtagCommands.clearMappers();
    addBaseHashtagCommands();
    const step = {} as unknown as PixiVNJsonLabelStep;

    expect(
        HashtagCommands.convertOperation(
            ["show", "imagecontainer", "bg", "[", "anything1", "anything2", "]"],
            step,
        ),
    ).toEqual({
        type: "imagecontainer",
        operationType: "show",
        alias: "bg",
        urls: ["anything1", "anything2"],
    });

    HashtagCommands.clearMappers();
});

test("end-to-end: 'show imagecontainer' with a quoted url glued to '[' tokenizes and validates correctly", () => {
    HashtagCommands.clearMappers();
    addBaseHashtagCommands();
    const step = {} as unknown as PixiVNJsonLabelStep;

    const list = HashtagCommands.convertTagTolist(
        'show imagecontainer bg ["/image A.png" image  ] x 10 y 20 with dissolve',
    );

    expect(HashtagCommands.convertOperation(list, step)).toEqual({
        type: "imagecontainer",
        operationType: "show",
        alias: "bg",
        urls: ["/image A.png", "image"],
        transition: { type: "dissolve" },
        props: { x: 10, y: 20 },
    });

    HashtagCommands.clearMappers();
});

test.each([
    [
        'show imagecontainer james [m01-body m01-eyes] xAlign 0.5 with movein direction right spring { "stiffness": 100, "damping": 10 } delay 0.3',
        {
            type: "imagecontainer",
            operationType: "show",
            alias: "james",
            urls: ["m01-body", "m01-eyes"],
            transition: {
                type: "movein",
                props: { direction: "right", spring: { stiffness: 100, damping: 10 }, delay: 0.3 },
            },
            props: { xAlign: 0.5 },
        },
    ],
    [
        "show image bg bg01 position { x: 10, y: 20 } alpha 0.5 with dissolve spring { bounce: 0.25, duration: 0.5 }",
        {
            type: "image",
            operationType: "show",
            alias: "bg",
            url: "bg01",
            transition: { type: "dissolve", props: { spring: { bounce: 0.25, duration: 0.5 } } },
            props: { position: { x: 10, y: 20 }, alpha: 0.5 },
        },
    ],
    [
        'remove image james with moveout direction right spring { "bounce": 0.25, "duration": 0.5 } delay 0.05',
        {
            type: "image",
            operationType: "remove",
            alias: "james",
            transition: {
                type: "moveout",
                props: { direction: "right", spring: { bounce: 0.25, duration: 0.5 }, delay: 0.05 },
            },
        },
    ],
    [
        'show text title "Hi" style { fill: "#fff", dropShadow: { blur: 4 } } with fade spring { "mass": 1 }',
        {
            type: "text",
            operationType: "show",
            alias: "title",
            text: "Hi",
            transition: { type: "fade", props: { spring: { mass: 1 } } },
            props: { style: { fill: "#fff", dropShadow: { blur: 4 } } },
        },
    ],
])("convertOperation keeps object props before and after 'with': %s", (tag, expected) => {
    HashtagCommands.clearMappers();
    addBaseHashtagCommands();
    const step = {} as unknown as PixiVNJsonLabelStep;

    const list = HashtagCommands.convertTagTolist(tag);
    expect(HashtagCommands.convertOperation(list, step)).toEqual(expected);

    HashtagCommands.clearMappers();
});

test("ink transition with an object prop keeps every transition prop", async () => {
    HashtagCommands.clearMappers();
    addBaseHashtagCommands();
    const res = convertInkToJson(`
=== start
# show imagecontainer james [m01-body m01-eyes] xAlign 0.5 with movein direction right spring \\{ "stiffness": 100, "damping": 10 \\} delay 0.3
Hello
-> DONE
`);
    const { convertOperation } = await import("./convertOperation");
    await convertOperation(res);
    const op = res?.labels?.start?.[0]?.operations?.[0];
    expect(op).toMatchObject({
        type: "imagecontainer",
        transition: {
            type: "movein",
            props: { direction: "right", spring: { stiffness: 100, damping: 10 }, delay: 0.3 },
        },
        props: { xAlign: 0.5 },
    });

    HashtagCommands.clearMappers();
});

test("convertOperation maps 'clear canvas' to a canvas clear operation", () => {
    HashtagCommands.clearMappers();
    addBaseHashtagCommands();
    const step = {} as unknown as PixiVNJsonLabelStep;

    expect(HashtagCommands.convertOperation(["clear", "canvas"], step)).toEqual({
        type: "canvas",
        operationType: "clear",
    });

    HashtagCommands.clearMappers();
});

// ── mergeInkVariables (Vite plugin path) ────────────────────────────────────

test("convertTagTolist mergeInkVariables: { varname } becomes a single token", () => {
    expect(
        HashtagCommands.convertTagTolist("pause sound { myvalue }", {
            mergeInkVariables: true,
        }),
    ).toEqual(["pause", "sound", "§INK_VAR§"]);
});

test("convertTagTolist mergeInkVariables: nested Ink variable becomes a single token", () => {
    expect(
        HashtagCommands.convertTagTolist("pause sound { obj.{ nested } }", {
            mergeInkVariables: true,
        }),
    ).toEqual(["pause", "sound", "§INK_VAR§"]);
});

test("convertTagTolist mergeInkVariables: escaped \\{ \\} are NOT merged", () => {
    // \{ and \} are escaped: they should stay as literal { and } chars
    // inside their token, not be collapsed into a single placeholder
    const withMerge = HashtagCommands.convertTagTolist("pause sound \\{ myvalue \\}", {
        mergeInkVariables: true,
    });
    const withoutMerge = HashtagCommands.convertTagTolist("pause sound \\{ myvalue \\}");
    expect(withMerge).toEqual(withoutMerge);
});

test("convertTagTolist mergeInkVariables: valid JSON object is still merged by mergeJsonBlocks", () => {
    // { "x": 1 } is valid JSON5, mergeJsonBlocks handles it before mergeInkVariables runs
    expect(
        HashtagCommands.convertTagTolist('edit image bg position { "x": 1 }', {
            mergeInkVariables: true,
        }),
    ).toEqual(["edit", "image", "bg", "position", '{ "x": 1 }']);
});

test("convertTagTolist without mergeInkVariables: { varname } stays split (runtime behavior unchanged)", () => {
    expect(HashtagCommands.convertTagTolist("pause sound { myvalue }")).toEqual([
        "pause",
        "sound",
        "{",
        "myvalue",
        "}",
    ]);
});

// ── getUnknownHashtagCommands with Ink variables ─────────────────────────────

const pauseSoundCommand: InkHashtagCommandInfo = {
    name: "pause-sound",
    validation: {
        type: "zod",
        schema: {
            type: "array",
            prefixItems: [
                { type: "string", const: "pause" },
                { type: "string", const: "sound" },
                { type: "string" },
            ],
            minItems: 3,
            maxItems: 3,
            items: false,
        },
    },
};

test("getUnknownHashtagCommands: pause sound { varname } is not unknown", () => {
    const source = "=== start ===\n# pause sound { myvalue }\n";
    const unknown = InkCompiler.getUnknownHashtagCommands(source, [pauseSoundCommand]);
    expect(unknown).toHaveLength(0);
});

test("getUnknownHashtagCommands: pause sound { obj.field } is not unknown", () => {
    const source = "=== start ===\n# pause sound { obj.field }\n";
    const unknown = InkCompiler.getUnknownHashtagCommands(source, [pauseSoundCommand]);
    expect(unknown).toHaveLength(0);
});

test("getUnknownHashtagCommands: pause sound static_alias is not unknown", () => {
    const source = "=== start ===\n# pause sound my_sound\n";
    const unknown = InkCompiler.getUnknownHashtagCommands(source, [pauseSoundCommand]);
    expect(unknown).toHaveLength(0);
});

test("getUnknownHashtagCommands: unregistered command is still reported as unknown", () => {
    const source = "=== start ===\n# pause sound { myvalue }\n";
    const unknown = InkCompiler.getUnknownHashtagCommands(source, []);
    expect(unknown).toHaveLength(1);
    expect(unknown[0].command).toBe("pause sound { myvalue }");
});

// ── regression: `# rename <id> { _input_value_ }` (Ink variable as 3rd token) ─

test("convertTagTolist mergeInkVariables: { _input_value_ } collapses to a single token", () => {
    // This mirrors `# rename mc { _input_value_ }`, where `{ _input_value_ }` is an Ink
    // variable interpolation resolved by inkjs at runtime, not yet evaluated when the raw
    // source is statically scanned for unknown hashtag commands.
    expect(
        HashtagCommands.convertTagTolist("rename mc { _input_value_ }", {
            mergeInkVariables: true,
        }),
    ).toEqual(["rename", "mc", "§INK_VAR§"]);
});

test("getUnknownHashtagCommands: `rename <enum-id> { _input_value_ }` is not unknown", () => {
    // Same shape as the app-level "character rename" command:
    // zod.tuple([zod.literal("rename"), zod.enum(characterIds), zod.string()])
    const renameCommand: InkHashtagCommandInfo = {
        name: "character rename",
        validation: {
            type: "zod",
            schema: z.toJSONSchema(
                z.tuple([z.literal("rename"), z.enum(["mc", "james"]), z.string()]),
            ) as Record<string, unknown>,
        },
    };
    const source = "=== start ===\n# rename mc { _input_value_ }\n";
    const unknown = InkCompiler.getUnknownHashtagCommands(source, [renameCommand]);
    expect(unknown).toHaveLength(0);
});

test("converting a `.ink` script does not log a false 'not valid' error for a command registered only via HashtagCommands.add", () => {
    // End-to-end regression test for the bug where every custom hashtag command (registered via
    // `.add()`, e.g. app-specific commands or `createNqtrHandler`'s room/quest/activity
    // commands) logged a spurious "The operation is not valid" error on every single `.ink`
    // parse — even though the command works perfectly once actually run. The parser
    // speculatively checks the built-in mapper table before deferring to `operationtoconvert`
    // (resolved later via the full `run()` pipeline, which does check `.add()` handlers); that
    // speculative check must stay silent on a miss.
    HashtagCommands.add(
        () => true,
        { name: "enter-room-test", validation: z.tuple([z.literal("enter"), z.literal("room"), z.string()]) },
    );
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    try {
        convertInkToJson("=== start ===\n# enter room mc_room\nHello!\n");
    } finally {
        HashtagCommands.clear();
    }

    expect(errorSpy).not.toHaveBeenCalledWith(
        expect.stringContaining("The operation is not valid"),
        expect.anything(),
    );
});

// ── deprecated "with source" mappers ────────────────────────────────────────
// The positional `<source>` argument (`# play sound <alias> <source> ...`) is deprecated in
// favor of passing `source <value>` inside the `[<key> <value> ...]` properties instead.

test("the positional-source mappers are flagged as deprecated", () => {
    HashtagCommands.clearMappers();
    addBaseHashtagCommands();
    const byName = Object.fromEntries(HashtagCommands.info().map((opts) => [opts.name, opts]));
    expect(byName["Play sound with source"]?.deprecated).toBe(true);
    expect(byName["Show image with source"]?.deprecated).toBe(true);
    expect(byName["Show video with source"]?.deprecated).toBe(true);
    // the non-deprecated counterparts must still be registered and not themselves deprecated
    expect(byName["Play sound"]?.deprecated).toBeFalsy();
    expect(byName["Show image"]?.deprecated).toBeFalsy();
    expect(byName["Show video"]?.deprecated).toBeFalsy();
});

test("`source` as a key/value property overrides the URL for play sound, show image, and show video", () => {
    HashtagCommands.clearMappers();
    addBaseHashtagCommands();
    const res = convertInkToJson(`
=== start
# play sound bird source "bird 2" volume 100
# show image bg source "/image 2.png" x 10
# show video bg source "/video 2.mp4" x 10
-> DONE
`);
    const operations = Object.values(res.labels)
        .flat()
        .flatMap((step) => step.operations ?? []);
    expect(operations).toEqual([
        {
            type: "sound",
            operationType: "play",
            alias: "bird",
            url: "bird 2",
            props: { volume: 100 },
            $origin: 'play sound bird source "bird 2" volume 100',
        },
        {
            type: "image",
            operationType: "show",
            alias: "bg",
            url: "/image 2.png",
            props: { x: 10 },
            $origin: 'show image bg source "/image 2.png" x 10',
        },
        {
            type: "video",
            operationType: "show",
            alias: "bg",
            url: "/video 2.mp4",
            props: { x: 10 },
            $origin: 'show video bg source "/video 2.mp4" x 10',
        },
    ]);
    expectJsonInkRoundTrip(res);
});

test("convertOperation maps every new effect like shake", () => {
    const step = {} as PixiVNJsonLabelStep;
    for (const type of ["bounce", "glow-pulse", "chromatic-aberration"]) {
        expect(HashtagCommands.convertOperation([type, "bg", "x", "10"], step)).toEqual({
            alias: "bg",
            type,
            props: { x: 10 },
        });
    }
});

test("convertOperation maps new transitions on show and remove", () => {
    const step = {} as PixiVNJsonLabelStep;
    const show = HashtagCommands.convertOperation(
        ["show", "image", "bg", "with", "wipein", "duration", "2"],
        step,
    ) as any;
    expect(show.transition).toEqual({ type: "wipein", props: { duration: 2 } });
    const remove = HashtagCommands.convertOperation(
        ["remove", "image", "bg", "with", "noisedissolveout"],
        step,
    ) as any;
    expect(remove.transition).toEqual({ type: "noisedissolveout" });
});

test("animate reads list values: keyframes, quoted strings and tweens", () => {
    const step = {} as unknown as PixiVNJsonLabelStep;
    const convert = (tag: string) =>
        HashtagCommands.convertOperation(HashtagCommands.convertTagTolist(tag), step);
    expect(convert("animate hero alpha [0, 1] x [0 100 0] duration 1")).toEqual({
        alias: "hero",
        type: "animate",
        props: { alpha: [0, 1], x: [0, 100, 0], duration: 1 },
    });
    expect(convert('animate hero tint ["red", "blue"] y [{ to: 10, duration: 0.2 }, { to: 0 }]')).toEqual({
        alias: "hero",
        type: "animate",
        props: { tint: ["red", "blue"], y: [{ to: 10, duration: 0.2 }, { to: 0 }] },
    });
    expect(convert("animate hero alpha [0, 1 duration 1")).toBeUndefined();
});

test("list values are written back so that they read the same", () => {
    const props = { alpha: [0, 1], y: [{ to: 10, duration: 0.2 }, { to: 0 }], tint: ["red"] };
    const tokens = HashtagCommands.convertObjToListString(props);
    expect(HashtagCommands.convertListStringToObj(HashtagCommands.convertTagTolist(tokens.join(" ")))).toEqual(
        props,
    );
});
