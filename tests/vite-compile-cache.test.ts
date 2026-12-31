import { convertInkToJson } from "@/converter";
import { InkCompiler } from "@/parser";
import { createInkCompileCache } from "@/vite/compile-cache";
import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => vi.restoreAllMocks());

const convert = (cache: ReturnType<typeof createInkCompileCache>, source: string) =>
    convertInkToJson(source, {
        compile: (text, shared) => cache.compile("a.ink", text, shared),
    });

describe("createInkCompileCache", () => {
    it("compiles a file once until its source changes", () => {
        const compile = vi.spyOn(InkCompiler, "compile");
        const cache = createInkCompileCache();
        cache.compile("C:\\game\\a.ink", "=== a ===\nOne\n-> DONE\n");
        cache.compile("C:/game/a.ink", "=== a ===\nOne\n-> DONE\n");
        expect(compile).toHaveBeenCalledTimes(1);

        const changed = cache.compile("C:/game/a.ink", "=== b ===\nTwo\n-> DONE\n");
        expect(compile).toHaveBeenCalledTimes(2);
        expect(changed.json).toContain("Two");

        cache.delete("C:/game/a.ink");
        cache.compile("C:/game/a.ink", "=== b ===\nTwo\n-> DONE\n");
        expect(compile).toHaveBeenCalledTimes(3);
    });

    // The compiler adds placeholders for what a file uses but does not define, and the conversion
    // removes them. A cached compilation must report them too, or they end up in the story.
    it.each([
        ["knot of another file", "=== a ===\nHi\n-> elsewhere\n"],
        ["unknown variable", "=== a ===\nHi {gold}\n~ gold = 3\n-> DONE\n"],
        ["unknown function", "=== a ===\n{give(1, 2)}\n-> DONE\n"],
        ["list", "LIST mood = calm, (angry)\n=== a ===\n~ mood = calm\nHi {mood}\n-> DONE\n"],
        ["choices", "=== a ===\n+ One\n    -> elsewhere\n* Two\n    -> DONE\n"],
    ])("gives the same story as without a cache, every time: %s", (_name, source) => {
        const expected = convertInkToJson(source);
        expect(expected).toBeDefined();
        const cache = createInkCompileCache();
        expect(convert(cache, source)).toEqual(expected);
        expect(convert(cache, source)).toEqual(expected);
        expect(convert(cache, source)).toEqual(expected);
    });

    it("returns the same issues every time, even if the caller changes them", () => {
        const cache = createInkCompileCache();
        const source = "=== a ===\nHi {broken\n-> DONE\n";
        const first = cache.compile("a.ink", source);
        expect(first.issues.length).toBeGreaterThan(0);
        const copy = structuredClone(first.issues);
        first.issues[0].message = "changed";
        first.issues.length = 0;
        expect(cache.compile("a.ink", source).issues).toEqual(copy);
    });
});
