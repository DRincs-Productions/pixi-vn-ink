#!/usr/bin/env node
/**
 * Generates (or updates) the translation JSON of a Pixi'VN ink project: every dialogue and choice
 * text of the ink narration becomes a key, with the source text (or an empty string) as default
 * value. Existing translations are kept, so the script can be run again after every ink change.
 *
 * Run it from the root of the game project (where `@drincs/pixi-vn-ink` is installed):
 *
 *   node <this-script> --ink ./ink --out ./src/locales/en/narration.json
 *   node <this-script> --json ./public/ink-json --out ./strings_en.json --key narration
 *   node <this-script> --ink ./ink --out ./src/locales/it/narration.json --default empty_string --prune
 *   node <this-script> --ink ./ink --out ./src/locales/en/narration.json --check
 *
 * Options:
 *   --ink <path>       An .ink file or a folder searched recursively for .ink files (repeatable).
 *   --json <path>      A compiled PixiVNJson file or a folder searched recursively for .json files,
 *                      e.g. the files written by vitePluginInk's `inkJsonOutputPattern` (repeatable).
 *   --out <file>       The translation file to create or update.
 *   --key <name>       Write the keys under this property of the output file instead of at its root
 *                      (e.g. `narration` for a file holding every i18next namespace).
 *   --default <mode>   Value of new keys: `copy_key` (default, the source text) or `empty_string`.
 *   --prune            Remove keys that no longer exist in the narration.
 *   --check            Don't write anything: report missing/obsolete keys and exit with code 1 if
 *                      the file isn't up to date.
 *   --no-base-commands Don't register the built-in hashtag commands before compiling .ink files.
 */

import { existsSync, readdirSync, readFileSync, statSync, writeFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, extname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

function fail(message) {
    console.error(`generate-ink-translations: ${message}`);
    process.exit(2);
}

function parseArgs(argv) {
    const options = {
        ink: [],
        json: [],
        defaultValue: "copy_key",
        prune: false,
        check: false,
        baseCommands: true,
    };
    for (let i = 0; i < argv.length; i++) {
        const arg = argv[i];
        const value = () => {
            const next = argv[++i];
            if (next === undefined || next.startsWith("--")) fail(`${arg} needs a value`);
            return next;
        };
        switch (arg) {
            case "--ink":
                options.ink.push(value());
                break;
            case "--json":
                options.json.push(value());
                break;
            case "--out":
                options.out = value();
                break;
            case "--key":
                options.key = value();
                break;
            case "--default":
                options.defaultValue = value();
                if (!["copy_key", "empty_string"].includes(options.defaultValue)) {
                    fail("--default must be copy_key or empty_string");
                }
                break;
            case "--prune":
                options.prune = true;
                break;
            case "--check":
                options.check = true;
                break;
            case "--no-base-commands":
                options.baseCommands = false;
                break;
            case "--help":
            case "-h":
                console.log(readFileSync(new URL(import.meta.url), "utf8").split("*/")[0]);
                process.exit(0);
                break;
            default:
                fail(`unknown option ${arg} (see --help)`);
        }
    }
    if (options.ink.length === 0 && options.json.length === 0)
        fail("pass at least one --ink or --json path");
    if (!options.out) fail("--out is required");
    return options;
}

/** Every file with the given extension under `path` (a file or a folder, searched recursively). */
function collectFiles(path, extension) {
    const absolute = resolve(path);
    if (!existsSync(absolute)) fail(`${path} does not exist`);
    if (statSync(absolute).isFile()) return [absolute];
    const files = [];
    for (const entry of readdirSync(absolute, { withFileTypes: true })) {
        if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
        const child = join(absolute, entry.name);
        if (entry.isDirectory()) files.push(...collectFiles(child, extension));
        else if (extname(entry.name) === extension) files.push(child);
    }
    return files.sort();
}

/** Imports the project's own `@drincs/pixi-vn-ink` (ESM build), resolved from the current folder. */
async function importPixiVnInk() {
    const require = createRequire(join(process.cwd(), "package.json"));
    let entry;
    try {
        entry = require.resolve("@drincs/pixi-vn-ink");
    } catch {
        fail(
            "@drincs/pixi-vn-ink is not installed here: run this script from the game project's root",
        );
    }
    let packageDir = dirname(entry);
    while (!existsSync(join(packageDir, "package.json"))) packageDir = dirname(packageDir);
    const pkg = JSON.parse(readFileSync(join(packageDir, "package.json"), "utf8"));
    const esmEntry = pkg.exports?.["."]?.import ?? pkg.module;
    return import(pathToFileURL(esmEntry ? join(packageDir, esmEntry) : entry).href);
}

const options = parseArgs(process.argv.slice(2));
const ink = await importPixiVnInk();
if (options.baseCommands) ink.addBaseHashtagCommands();

const sources = [];
for (const path of options.ink) {
    for (const file of collectFiles(path, ".ink")) {
        // strip a UTF-8 BOM: it would hide the first knot from the compiler
        const json = await ink.convertInkToJson(readFileSync(file, "utf8").replace(/^﻿/, ""));
        if (!json) fail(`${file} could not be compiled (see the errors above)`);
        sources.push(json);
    }
}
for (const path of options.json) {
    for (const file of collectFiles(path, ".json")) {
        const json = JSON.parse(readFileSync(file, "utf8").replace(/^﻿/, ""));
        if (json && typeof json === "object" && "labels" in json) sources.push(json);
    }
}
if (sources.length === 0) fail("no ink narration found in the given paths");

// Every key the narration needs, with its default value.
let fresh = {};
for (const json of sources) {
    fresh = await ink.generateJsonInkTranslation(json, fresh, {
        defaultValue: options.defaultValue,
    });
}

const outPath = resolve(options.out);
const file = existsSync(outPath) ? JSON.parse(readFileSync(outPath, "utf8").replace(/^﻿/, "")) : {};
const current = options.key ? (file[options.key] ?? {}) : file;

const missing = Object.keys(fresh).filter((key) => !Object.hasOwn(current, key));
const obsolete = Object.keys(current).filter((key) => !Object.hasOwn(fresh, key));

console.log(
    `${sources.length} narration file(s), ${Object.keys(fresh).length} key(s): ${missing.length} missing, ${obsolete.length} not used by the narration`,
);

if (options.check) {
    for (const key of missing) console.log(`missing: ${JSON.stringify(key)}`);
    if (options.prune) for (const key of obsolete) console.log(`obsolete: ${JSON.stringify(key)}`);
    process.exit(missing.length > 0 || (options.prune && obsolete.length > 0) ? 1 : 0);
}

const updated = { ...current };
for (const key of missing) updated[key] = fresh[key];
if (options.prune) for (const key of obsolete) delete updated[key];

const result = options.key ? { ...file, [options.key]: updated } : updated;
mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, `${JSON.stringify(result, null, 4)}\n`, "utf8");
console.log(`written ${options.out}`);
