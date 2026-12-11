import { convertInkToJson } from "@/converter";
import { getAnimationName, type PixiVNJsonOperation } from "@drincs/pixi-vn-json";
import { addBaseHashtagCommands, HashtagCommands } from "@/handlers";
import { ANIMATORKIT_SAVE_URL, createAnimatorKitSaveMiddleware } from "@/vite/animatorkit-save";
import { EventEmitter } from "node:events";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, expect, test, vi } from "vitest";

let directory: string;
let storyFile: string;

beforeAll(() => {
    HashtagCommands.clearMappers();
    addBaseHashtagCommands();
});
afterAll(() => HashtagCommands.clearMappers());

beforeEach(async () => {
    directory = await fs.mkdtemp(path.join(os.tmpdir(), "pixi-vn-ink-animatorkit-"));
    storyFile = path.join(directory, "story.ink");
});
afterEach(async () => {
    vi.unstubAllGlobals();
    await fs.rm(directory, { recursive: true, force: true });
});

async function writeStory(...lines: string[]) {
    await fs.writeFile(storyFile, `${lines.join("\n")}\n`, "utf-8");
}

/** Posts a save request to the middleware, as the editor does. */
async function save(entries: object[], url = ANIMATORKIT_SAVE_URL, headers: Record<string, string> = {}) {
    const middleware = createAnimatorKitSaveMiddleware({ getInkFiles: async () => [storyFile] });
    const req = Object.assign(new EventEmitter(), {
        method: "POST",
        url,
        headers: { host: "localhost:5173", ...headers },
    });
    let body = "";
    const res = { statusCode: 0, setHeader: vi.fn(), end: (text: string) => (body = text) };
    const next = vi.fn();
    const done = middleware(req as never, res as never, next);
    req.emit("data", Buffer.from(JSON.stringify({ entries, importsFrom: "" })));
    req.emit("end");
    await done;
    return { status: res.statusCode, result: body ? JSON.parse(body) : undefined, next };
}

const setEntry = (requestIndex: number, id: string, pathKeys: string[], code: string) => ({
    requestIndex,
    id,
    prop: pathKeys.join("."),
    op: "set",
    find: { by: "prop", prop: "id", is: id, configArg: 1 },
    path: pathKeys,
    code,
});

/**
 * The id Pixi'VN JSON gives the `nth` animation called `name` of the label `labelId` when the
 * story runs: `"{label id} - {name} - {step index}"`.
 */
async function stepId(name: string, labelId = "start", nth = 0): Promise<string> {
    const json = convertInkToJson(await fs.readFile(storyFile, "utf-8"));
    const steps = json?.labels?.[labelId] ?? [];
    const indexes = steps.flatMap((step, index) =>
        (step.operations ?? []).some(
            (operation) => getAnimationName(operation as PixiVNJsonOperation) === name,
        )
            ? [index]
            : [],
    );
    if (indexes[nth] === undefined) throw new Error(`no "${name}" step in ${labelId}`);
    return `${labelId} - ${name} - ${indexes[nth]}`;
}

const lines = async () => (await fs.readFile(storyFile, "utf-8")).split("\n");

test("saves an edited option and keyframe of # animate in the .ink file", async () => {
    await writeStory(
        "=== start ===",
        '# animate hero y 180 duration 0.8 ease "outQuad"',
        "Hello",
        "-> DONE",
    );
    const id = await stepId("animate");
    const { result } = await save([
        setEntry(0, id, ["duration"], "1.5"),
        setEntry(1, id, ["y"], "[0, 240]"),
    ]);
    expect(result).toEqual({ resolved: [0, 1], failed: [], notes: [] });
    const source = await lines();
    expect(source[1]).toBe("# animate hero y [0, 240] duration 1.5 ease outQuad");
    expect(source[2]).toBe("Hello");
});

test("finds the step in its knot and rewrites the deprecated form in the current one", async () => {
    await writeStory(
        "=== intro ===",
        "# animate hero y 180 options duration 0.8",
        "Intro",
        "-> start",
        "=== start ===",
        "Hi",
        "# animate hero y 180 options duration 0.8",
        "Hello",
        "-> DONE",
    );
    const { result } = await save([setEntry(0, await stepId("animate"), ["duration"], "2")]);
    expect(result.resolved).toEqual([0]);
    const source = await lines();
    expect(source[1]).toBe("# animate hero y 180 options duration 0.8");
    expect(source[6]).toBe("# animate hero y 180 duration 2");
});

test("saves the props of a transition and of an effect", async () => {
    await writeStory(
        "=== start ===",
        "# show image hero with movein direction left duration 0.5",
        "# sway hero duration 2",
        "Hello",
        "-> DONE",
    );
    const { result } = await save([
        setEntry(0, await stepId("movein"), ["duration"], "0.7"),
        { ...setEntry(1, await stepId("sway"), ["duration"], ""), op: "delete", code: undefined },
    ]);
    expect(result.resolved).toEqual([0, 1]);
    const source = await lines();
    expect(source[1]).toBe("# show image hero with movein direction left duration 0.7");
    expect(source[2]).toBe("# sway hero");
});

test("rewrites a keyframe list from the elements the editor keeps", async () => {
    await writeStory("=== start ===", "# animate hero x [0, 100, 0]", "Hello", "-> DONE");
    const { result } = await save([
        {
            ...setEntry(0, await stepId("animate"), ["x"], ""),
            op: "elements",
            code: undefined,
            items: [{ keep: 0 }, { keep: 1, set: [{ field: "duration", code: "0.3" }], bareAs: "to" }, { code: "50" }],
        },
    ]);
    expect(result.resolved).toEqual([0]);
    expect((await lines())[1]).toBe("# animate hero x [0, \\{ to: 100, duration: 0.3 \\}, 50]");
});

test("fails the entries it cannot write in an .ink file, and leaves the file as it was", async () => {
    await writeStory("=== start ===", "# animate hero y 180", "Hello", "-> DONE");
    const before = await fs.readFile(storyFile, "utf-8");
    const id = await stepId("animate");
    const { result } = await save([
        setEntry(0, id, ["y"], "utils.random(0, 100)"),
        { ...setEntry(1, id, [], ""), op: "remove" },
    ]);
    expect(result.resolved).toEqual([]);
    expect(result.failed.map(({ requestIndex }: { requestIndex: number }) => requestIndex)).toEqual([0, 1]);
    expect(result.failed[0].reason).toContain("not plain data");
    expect(await fs.readFile(storyFile, "utf-8")).toBe(before);
});

test("edits the line of its own step when the same command is written more than once", async () => {
    await writeStory("=== start ===", "# shake bg", "Hello", "# shake bg", "Bye", "-> DONE");
    const [first, second] = [await stepId("shake", "start", 0), await stepId("shake", "start", 1)];
    expect([first, second]).toEqual(["start - shake - 0", "start - shake - 2"]);
    expect((await save([setEntry(0, second, ["duration"], "2")])).result.resolved).toEqual([0]);
    expect((await save([setEntry(0, first, ["duration"], "1")])).result.resolved).toEqual([0]);
    const source = await lines();
    expect(source[1]).toBe("# shake bg duration 1");
    expect(source[3]).toBe("# shake bg duration 2");
});

test("gives two consecutive identical commands their own step and line", async () => {
    await writeStory("=== start ===", "# shake bg", "# shake bg", "Hello", "-> DONE");
    const ids = [await stepId("shake", "start", 0), await stepId("shake", "start", 1)];
    expect(ids).toEqual(["start - shake - 0", "start - shake - 1"]);
    expect((await save([setEntry(0, ids[1], ["strength"], "20")])).result.resolved).toEqual([0]);
    const source = await lines();
    expect(source[1]).toBe("# shake bg");
    expect(source[2]).toBe("# shake bg strength 20");
});

test("edits a repeated command of a stitch, and not the one of its knot", async () => {
    await writeStory(
        "=== start ===",
        "# shake bg",
        "Hello",
        "-> part",
        "= part",
        "# shake bg",
        "Bye",
        "-> DONE",
    );
    const { result } = await save([setEntry(0, await stepId("shake", "start_|_part"), ["duration"], "3")]);
    expect(result.resolved).toEqual([0]);
    const source = await lines();
    expect(source[1]).toBe("# shake bg");
    expect(source[5]).toBe("# shake bg duration 3");
});

test("fails when the same command is also in a choice of the knot", async () => {
    await writeStory(
        "=== start ===",
        "# shake bg",
        "Hello",
        "* [Go]",
        "  # shake bg",
        "  Gone",
        "- -> DONE",
    );
    const { result } = await save([setEntry(0, await stepId("shake"), ["duration"], "1")]);
    expect(result.failed).toEqual([
        { requestIndex: 0, reason: expect.stringContaining("written 2 times (lines 2, 5)") },
    ]);
});

test("fails a step that has no animation with that name", async () => {
    await writeStory("=== start ===", "# shake bg", "Hello", "-> DONE");
    const { result } = await save([setEntry(0, "start - bounce - 0", ["duration"], "1")]);
    expect(result.failed[0].reason).toContain('has no "bounce" animation');
});

test("fails an id that Pixi'VN derives from a transition", async () => {
    const { result } = await save([setEntry(0, "start - dissolve - 3 (old out)", ["duration"], "1")]);
    expect(result.failed[0].reason).toContain('edit that one');
});

test("forwards the entries that are not in .ink files to the editor, renumbered", async () => {
    await writeStory("=== start ===", "# animate hero y 180", "Hello", "-> DONE");
    const fetchMock = vi.fn(async (_url: string, init: { body: string }) => {
        const { entries } = JSON.parse(init.body);
        expect(entries.map((entry: { requestIndex: number }) => entry.requestIndex)).toEqual([0, 1]);
        return new Response(
            JSON.stringify({ resolved: [0], failed: [{ requestIndex: 1, reason: "no call" }], notes: [] }),
        );
    });
    vi.stubGlobal("fetch", fetchMock);
    const { result } = await save([
        setEntry(0, "intro - js animation", ["x"], "1"),
        setEntry(1, await stepId("animate"), ["y"], "200"),
        setEntry(2, "other - animate - 3", ["x"], "2"),
    ]);
    expect(fetchMock).toHaveBeenCalledWith(
        `http://localhost:5173${ANIMATORKIT_SAVE_URL}`,
        expect.objectContaining({ headers: expect.objectContaining({ "x-pixi-vn-ink-forwarded": "1" }) }),
    );
    expect(result.resolved.sort()).toEqual([0, 1]);
    expect(result.failed).toEqual([{ requestIndex: 2, reason: "no call" }]);
});

test("lets other requests and forwarded saves through", async () => {
    expect((await save([], "/__docked__/ping")).next).toHaveBeenCalled();
    expect((await save([], ANIMATORKIT_SAVE_URL, { "x-pixi-vn-ink-forwarded": "1" })).next).toHaveBeenCalled();
});

test("keeps the braces of an object value escaped, so Ink reads the tag unchanged", async () => {
    await writeStory(
        "=== start ===",
        '# show image james with movein direction right spring \\{ "stiffness": 100, "damping": 10 \\}',
        "Hello",
        "-> DONE",
    );
    const { result } = await save([setEntry(0, await stepId("movein"), ["delay"], "0.2")]);
    expect(result.resolved).toEqual([0]);
    const line = (await lines())[1];
    expect(line).toContain("spring \\{ stiffness: 100, damping: 10 \\}");
    expect(line).not.toMatch(/(^|[^\\])[{}]/);
    expect(line).toContain("delay 0.2");
    const json = JSON.stringify(convertInkToJson(`=== start ===\n${line}\nHello\n-> DONE`));
    expect(json).toContain('"spring":{"stiffness":100,"damping":10}');
    expect(json).toContain('"delay":0.2');
});
