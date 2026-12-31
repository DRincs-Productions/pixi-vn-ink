// @vitest-environment node
import { vitePluginInk } from "@/vite/plugins";
import { vitePluginNqtr } from "@drincs/nqtr/vite";
import { vitePluginPixivn } from "@drincs/pixi-vn/vite";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { build, createServer, type Plugin, type ViteDevServer } from "vite";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Runs `vitePluginInk` in a real Vite, alone and together with the Vite plugins of Pixi'VN and
 * NQTR. They wait for each other (`contentLoaded`, `setExternalLabels`, `onReload`), so each
 * combination and order is a different startup sequence.
 */

const INK_FILES = 6;
const inkSource = (index: number, text = "Hello") =>
    `=== knot_${index} ===\nalice: ${text}\n+ Next\n    -> knot_${(index + 1) % INK_FILES}\n+ End\n    -> DONE\n`;

const FILES: Record<string, string> = {
    "index.html": `<!doctype html><html><body><script type="module" src="/src/main.ts"></script></body></html>`,
    "src/main.ts": "document.title = 'test';\n",
    "src/main-ink.ts": `import texts, { inkJsons } from "virtual:pixi-vn-ink";\nconsole.log(texts, inkJsons);\n`,
    "content/characters.ts": `import { CharacterBaseModel, RegisteredCharacters } from "@drincs/pixi-vn/characters";\nRegisteredCharacters.add([new CharacterBaseModel("alice", { name: "Alice" })]);\n`,
    "content/labels.ts": `import { newLabel } from "@drincs/pixi-vn/narration";\nexport const intro = newLabel("ts_intro", [() => {}]);\n`,
    "content/maps.ts": `import { MapBaseModel, RegisteredMaps } from "@drincs/nqtr";\nRegisteredMaps.add(new MapBaseModel("main_map", { name: "Main" }));\n`,
};

type Name = "pixivn" | "nqtr" | "ink";

const createPlugins: Record<Name, () => Plugin> = {
    pixivn: () =>
        vitePluginPixivn({
            characters: "./content/characters.ts",
            labels: "./content/labels.ts",
            typeFilePath: "./gen/pixi-vn.keys.gen.ts",
        }) as Plugin,
    nqtr: () =>
        vitePluginNqtr({
            maps: "./content/maps.ts",
            typeFilePath: "./gen/nqtr.keys.gen.ts",
        }) as Plugin,
    ink: () =>
        vitePluginInk({
            inkGlob: "./ink/**/*.ink",
            inkJsonOutputPattern: "./public/ink-json/[path][name].gen.json",
            inkJsonManifestPath: "./gen/ink-manifest.gen.json",
        }) as Plugin,
};

const COMBINATIONS: Name[][] = [
    ["ink"],
    ["pixivn"],
    ["nqtr"],
    ["pixivn", "ink"],
    ["pixivn", "nqtr"],
    ["nqtr", "ink"],
    ["ink", "nqtr"],
    ["pixivn", "nqtr", "ink"],
    ["ink", "nqtr", "pixivn"],
];
const WITH_INK = COMBINATIONS.filter((names) => names.includes("ink"));
const title = (names: Name[]) => names.join(" + ");

let root: string;
let server: ViteDevServer | undefined;
const logger = {
    info: vi.fn(),
    warn: vi.fn(),
    warnOnce: vi.fn(),
    error: vi.fn(),
    clearScreen: vi.fn(),
    hasErrorLogged: () => false,
    hasWarned: false,
};
const fetchSchema = vi.fn(async () => new Response("{}", { status: 200 }));

const read = (file: string) => fs.readFile(path.join(root, file), "utf-8");
const exists = (file: string) =>
    fs.access(path.join(root, file)).then(
        () => true,
        () => false,
    );
/** Polls generously: the machine can be busy with the other test files. */
const eventually = (check: () => unknown) => vi.waitFor(check, { timeout: 15_000, interval: 50 });
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

beforeEach(async () => {
    vi.clearAllMocks();
    vi.stubGlobal("fetch", fetchSchema);
    // The real path: Vite compares file paths, and the temp directory can be a link or a short name.
    root = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), "pixi-vn-ink-combo-")));
    await fs.symlink(path.resolve("node_modules"), path.join(root, "node_modules"), "junction");
    const files = { ...FILES };
    for (let i = 0; i < INK_FILES; i++) files[`ink/file_${i}.ink`] = inkSource(i);
    for (const [file, content] of Object.entries(files)) {
        await fs.mkdir(path.dirname(path.join(root, file)), { recursive: true });
        await fs.writeFile(path.join(root, file), content);
    }
});

afterEach(async () => {
    await server?.close();
    server = undefined;
    vi.unstubAllGlobals();
    // The link goes first, so removing the project can never reach the real node_modules.
    await fs.unlink(path.join(root, "node_modules"));
    await fs.rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
});

const config = (plugins: Plugin[]) => ({
    root,
    configFile: false as const,
    cacheDir: path.join(root, ".vite"),
    customLogger: logger,
    plugins,
});

async function startServer(names: Name[]) {
    server = await createServer({
        ...config(names.map((name) => createPlugins[name]())),
        server: { port: 0, host: "127.0.0.1" },
        optimizeDeps: { noDiscovery: true },
    });
    const sent: { event?: string; type?: string; data?: { inkJson?: unknown[] } }[] = [];
    const hot = server.environments.client.hot;
    const send = hot.send.bind(hot) as (...args: unknown[]) => void;
    hot.send = ((...args: unknown[]) => {
        sent.push(args[0] as (typeof sent)[number]);
        send(...args);
    }) as typeof hot.send;
    await server.listen();
    return { server, inkUpdates: () => sent.filter((message) => message?.event === "ink-updated") };
}

/** Waits for the watcher to see the change, then for its consequences to settle. */
async function settle(condition: () => boolean) {
    await eventually(() => expect(condition()).toBe(true));
    await sleep(600);
}

async function expectGeneratedFiles(names: Name[]) {
    if (names.includes("pixivn")) {
        await eventually(async () => {
            const keys = await read("gen/pixi-vn.keys.gen.ts");
            expect(keys).toContain('characterIds = ["alice"]');
            expect(keys).toContain('"ts_intro"');
            if (names.includes("ink")) expect(keys).toContain('"knot_0"');
        });
    }
    if (names.includes("nqtr")) {
        await eventually(async () =>
            expect(await read("gen/nqtr.keys.gen.ts")).toContain('nqtrMapIds = ["main_map"]'),
        );
    }
    if (names.includes("ink")) {
        expect(JSON.parse(await read("gen/ink-manifest.gen.json"))).toHaveLength(INK_FILES);
        const story = JSON.parse(await read("public/ink-json/file_0.gen.json"));
        expect(Object.keys(story.labels)).toContain("knot_0");
        if (names.includes("pixivn")) {
            // The speaker is only recognised when the characters are loaded before the export.
            expect(JSON.stringify(story)).toContain('"character":"alice"');
        }
    } else {
        expect(await exists("public/ink-json")).toBe(false);
    }
    expect(logger.error).not.toHaveBeenCalled();
}

describe("dev server", () => {
    it.each(COMBINATIONS.map((names) => [title(names), names] as const))(
        "starts and generates every file: %s",
        async (_title, names) => {
            const { server } = await startServer(names);
            await expectGeneratedFiles(names);

            if (names.includes("ink")) {
                // Ready as soon as the server listens: the first page must not get an empty story.
                const virtual = await server.transformRequest("virtual:pixi-vn-ink");
                expect(virtual?.code).toContain("knot_5");
                const exports = logger.info.mock.calls.filter(([m]) =>
                    String(m).includes("file(s) exported"),
                );
                expect(exports).toHaveLength(1);
            }
        },
        40_000,
    );

    it.each(WITH_INK.map((names) => [title(names), names] as const))(
        "saving one .ink file updates the browser once and rewrites one JSON: %s",
        async (_title, names) => {
            const { inkUpdates } = await startServer(names);
            await sleep(400); // startup writes reach the watcher
            const before = inkUpdates().length;
            expect(before).toBe(0);
            const mtime = async (i: number) =>
                (await fs.stat(path.join(root, `public/ink-json/file_${i}.gen.json`))).mtimeMs;
            const oldTimes = await Promise.all([...Array(INK_FILES).keys()].map(mtime));

            await fs.writeFile(path.join(root, "ink/file_2.ink"), inkSource(2, "Changed"));
            await settle(() => inkUpdates().length > 0);

            expect(inkUpdates()).toHaveLength(1);
            expect(inkUpdates()[0].data?.inkJson).toHaveLength(INK_FILES);
            expect(JSON.stringify(inkUpdates()[0])).toContain("Changed");
            const newTimes = await Promise.all([...Array(INK_FILES).keys()].map(mtime));
            expect(newTimes.map((time, i) => time !== oldTimes[i])).toEqual(
                oldTimes.map((_, i) => i === 2),
            );
            expect(logger.error).not.toHaveBeenCalled();
        },
        40_000,
    );

    it("adds, renames and deletes labels in the keys file of Pixi'VN", async () => {
        const { inkUpdates } = await startServer(["pixivn", "nqtr", "ink"]);
        await sleep(400);

        await fs.writeFile(path.join(root, "ink/file_9.ink"), "=== brand_new ===\nHi\n-> DONE\n");
        await settle(() => inkUpdates().length === 1);
        expect(await read("gen/pixi-vn.keys.gen.ts")).toContain('"brand_new"');
        expect(await exists("public/ink-json/file_9.gen.json")).toBe(true);

        await fs.writeFile(path.join(root, "ink/file_9.ink"), "=== renamed ===\nHi\n-> DONE\n");
        await settle(() => inkUpdates().length === 2);
        expect(await read("gen/pixi-vn.keys.gen.ts")).toContain('"renamed"');
        expect(await read("gen/pixi-vn.keys.gen.ts")).not.toContain('"brand_new"');

        await fs.rm(path.join(root, "ink/file_9.ink"));
        await settle(() => inkUpdates().length === 3);
        expect(await read("gen/pixi-vn.keys.gen.ts")).not.toContain('"renamed"');
        expect(await exists("public/ink-json/file_9.gen.json")).toBe(false);
        // Its JSON was removed by the plugin itself: no further message.
        expect(inkUpdates()).toHaveLength(3);
    }, 40_000);

    it("converts unchanged .ink files again when the characters change", async () => {
        const { inkUpdates } = await startServer(["pixivn", "ink"]);
        await sleep(400);
        await fs.writeFile(
            path.join(root, "content/characters.ts"),
            FILES["content/characters.ts"].replaceAll("alice", "bob"),
        );
        await settle(() => inkUpdates().length > 0);
        expect(await read("public/ink-json/file_0.gen.json")).not.toContain('"character": "alice"');
        expect(inkUpdates()).toHaveLength(1);
    }, 40_000);

    it("serves the new story when the page is loaded again after an edit", async () => {
        const { server, inkUpdates } = await startServer(["ink"]);
        const load = async () => {
            const loader = await server.transformRequest("virtual:pixi-vn-ink");
            const story = await server.transformRequest("virtual:pixi-vn-ink/stories-0");
            return { loader: loader?.code ?? "", story: story?.code ?? "" };
        };
        const first = await load();
        expect(first.loader).toContain("stories-0");
        expect(first.story).toContain("knot_0");
        await sleep(400);

        await fs.writeFile(path.join(root, "ink/file_0.ink"), inkSource(0, "Edited"));
        await settle(() => inkUpdates().length > 0);
        const second = await load();
        expect(second.story).toContain("Edited");
        expect(second.loader).toContain("Edited"); // `inkJsons`
    }, 40_000);

    it("restores a generated JSON changed by hand at the next save, and reports the change", async () => {
        const { inkUpdates } = await startServer(["ink"]);
        await sleep(400);
        const json = "public/ink-json/file_0.gen.json";
        const original = await read(json);
        await fs.writeFile(path.join(root, json), "{}\n");
        await settle(() => inkUpdates().length > 0);
        expect(inkUpdates()).toHaveLength(1);

        await fs.writeFile(path.join(root, "ink/file_1.ink"), inkSource(1, "Again"));
        await settle(() => inkUpdates().length > 1);
        expect(await read(json)).toBe(original);
    }, 40_000);

    it("reports an ink error, then clears it when the file is fixed", async () => {
        const { inkUpdates } = await startServer(["ink"]);
        await sleep(400);
        const file = path.join(root, "ink/file_0.ink");
        await fs.writeFile(file, "=== knot_0 ===\nHi {broken\n-> DONE\n");
        await eventually(() => expect(logger.error).toHaveBeenCalled());
        await sleep(300);
        expect(inkUpdates()).toHaveLength(0);

        await fs.writeFile(file, inkSource(0));
        await settle(() => inkUpdates().length > 0);
        expect(inkUpdates()).toHaveLength(1);
    }, 40_000);

    it("keeps the JSON schema on disk, so the next start does not download it", async () => {
        await startServer(["ink"]);
        expect(fetchSchema).toHaveBeenCalledTimes(1);
        const cached = await fs.readdir(path.join(root, ".vite/pixi-vn-ink"));
        expect(cached).toHaveLength(1);

        await server?.close();
        await startServer(["ink"]);
        expect(fetchSchema).toHaveBeenCalledTimes(1);

        // A damaged copy is downloaded again instead of disabling the validation.
        await server?.close();
        await fs.writeFile(path.join(root, ".vite/pixi-vn-ink", cached[0]), "{ damaged");
        await startServer(["ink"]);
        expect(fetchSchema).toHaveBeenCalledTimes(2);
        expect(logger.warn).not.toHaveBeenCalled();
    }, 40_000);
});

describe("vite build", () => {
    const bundle = async () => {
        await build(config([createPlugins.ink()]));
        const files = await fs.readdir(path.join(root, "dist/assets"));
        const code = await Promise.all(
            files.filter((file) => file.endsWith(".js")).map((file) => read(`dist/assets/${file}`)),
        );
        return code.join("\n");
    };
    /** Only the raw source has the knot header: the JSON has label ids and dialogue. */
    const RAW = "=== knot_3 ===";

    it.each([
        ["only the JSON", "{ inkJsons }", "inkJsons", false, true],
        ["only the raw text", "texts", "texts", true, false],
        ["both", "texts, { inkJsons }", "texts, inkJsons", true, true],
    ])(
        "bundles what the app imports: %s",
        async (_name, names, used, hasRaw, hasJson) => {
            await fs.writeFile(
                path.join(root, "src/main.ts"),
                `import ${names} from "virtual:pixi-vn-ink";\nconsole.log(${used});\n`,
            );
            const code = await bundle();
            expect(code.includes(RAW)).toBe(hasRaw);
            expect(/["`]?labels["`]?:/.test(code)).toBe(hasJson);
        },
        40_000,
    );

    describe("loadInkJsons", () => {
        type Story = { labels: Record<string, unknown> };
        /** Builds the app, runs it, and returns the stories it loads. */
        async function buildAndLoad(base = "/") {
            await fs.writeFile(
                path.join(root, "src/main.ts"),
                `import { loadInkJsons } from "virtual:pixi-vn-ink";\nglobalThis.__stories = loadInkJsons();\n`,
            );
            await fs.writeFile(path.join(root, "package.json"), '{ "type": "module" }');
            // The polyfill needs a browser, and this runs in Node.
            const options = { modulePreload: { polyfill: false } };
            await build({ ...config([createPlugins.ink()]), base, build: options });
            const files = (await fs.readdir(path.join(root, "dist/assets"))).filter((file) =>
                file.endsWith(".js"),
            );
            const entry = (await read("dist/index.html")).match(/assets\/([^"]+\.js)/)?.[1] ?? "";
            await import(/* @vite-ignore */ pathToFileURL(path.join(root, "dist/assets", entry)).href);
            const stories = await (globalThis as unknown as { __stories: Promise<Story[]> }).__stories;
            const size = async (file: string) =>
                (await fs.stat(path.join(root, "dist/assets", file))).size;
            return { stories, entry, chunks: files.filter((file) => file !== entry), size };
        }
        const labels = (stories: Story[]) => stories.flatMap((story) => Object.keys(story.labels));

        it.each(["/", "./", "/my-game/"])("keeps the story out of the main file, base %s", async (base) => {
            const { stories, entry, chunks } = await buildAndLoad(base);
            expect(stories).toHaveLength(INK_FILES);
            expect(labels(stories)).toEqual(expect.arrayContaining(["knot_0", "knot_5"]));
            const main = await read(`dist/assets/${entry}`);
            expect(main).not.toContain("knot_0");
            // A file name with a hash, relative to the main file: no address of the site in it.
            expect(chunks).toHaveLength(1);
            expect(main).toMatch(/import\(["`']\.\/stories-0-[\w-]+\.js["`']\)/);
        }, 40_000);

        it("splits a large story in several files and keeps the order", async () => {
            const long = "word ".repeat(40_000);
            for (let i = 0; i < INK_FILES; i++) {
                await fs.writeFile(path.join(root, `ink/file_${i}.ink`), inkSource(i, long));
            }
            const { stories, entry, chunks, size } = await buildAndLoad();
            expect(chunks).toHaveLength(3);
            for (const chunk of chunks) expect(await size(chunk)).toBeLessThan(600_000);
            expect(await size(entry)).toBeLessThan(20_000);
            const knots = labels(stories).filter((label) => /^knot_\d$/.test(label));
            expect(knots).toEqual([...Array(INK_FILES).keys()].map((i) => `knot_${i}`));
        }, 40_000);

        it("loads special characters unchanged", async () => {
            const text = "è “quoted” 'single' `tick` 日本 \u2028 </script> ${x}".replace("${x}", "$x");
            await fs.writeFile(path.join(root, "ink/file_0.ink"), inkSource(0, text));
            const { stories } = await buildAndLoad();
            const exported = JSON.parse(await read("public/ink-json/file_0.gen.json"));
            expect(stories.find((story) => "knot_0" in story.labels)).toEqual(exported);
        }, 40_000);
    });

    it("still reports the errors of an ink file when only the JSON is imported", async () => {
        await fs.writeFile(
            path.join(root, "src/main.ts"),
            `import { inkJsons } from "virtual:pixi-vn-ink";\nconsole.log(inkJsons);\n`,
        );
        await fs.writeFile(path.join(root, "ink/file_0.ink"), "=== knot_0 ===\nHi {broken\n-> DONE\n");
        await expect(bundle()).rejects.toThrow(/file_0\.ink/);
    }, 40_000);

    it.each(COMBINATIONS.map((names) => [title(names), names] as const))(
        "generates every file: %s",
        async (_title, names) => {
            if (names.includes("ink")) {
                await fs.writeFile(path.join(root, "src/main.ts"), FILES["src/main-ink.ts"]);
            }
            await build(config(names.map((name) => createPlugins[name]())));
            await expectGeneratedFiles(names);
            if (names.includes("ink")) {
                const assets = await fs.readdir(path.join(root, "dist/assets"));
                const code = await read(`dist/assets/${assets.find((f) => f.endsWith(".js"))}`);
                expect(code).toContain("knot_5");
            }
        },
        40_000,
    );
});
