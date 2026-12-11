import { convertInkToJson, escapeInkTagText } from "@/converter/converter";
import { HashtagCommands } from "@/handlers/hashtag-commands";
import { inferHashtagCommand } from "@/handlers/hashtag-inference";
import { InkCompiler } from "@/parser";
import {
    getAnimationName,
    type PixiVNJsonAnimationIdParts,
    type PixiVNJsonOperation,
    parseAnimationId,
} from "@drincs/pixi-vn-json";
import JSON5 from "json5";
import fs from "node:fs/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";

/** The URL the AnimatorKit editor posts its saves to. */
export const ANIMATORKIT_SAVE_URL = "/__docked__/save";
/** Marks a save that this middleware forwards to the editor's own server, so it lets it through. */
const FORWARDED_HEADER = "x-pixi-vn-ink-forwarded";

type ElementItem =
    | {
          keep: number;
          set?: { field: string; code: string }[];
          remove?: string[];
          bareAs?: string;
          keyed?: boolean;
      }
    | { code: string; keep?: undefined };

/** One edit of an AnimatorKit save request (the fields this middleware reads). */
interface SaveEntry {
    requestIndex: number;
    id: string;
    prop: string;
    op: "set" | "delete" | "arg" | "elements" | "remove";
    find: { by: "name" | "prop"; prop?: string; is?: string };
    path?: string[];
    code?: string;
    wrap?: string;
    items?: ElementItem[];
    literal?: { code: string } | null;
    required?: boolean;
}

interface SaveResult {
    resolved: number[];
    failed: { requestIndex: number; reason: string }[];
    notes: { requestIndex: number; note: string }[];
}

/** The hashtag command of an `.ink` file that starts the animation of a step. */
interface InkMatch {
    file: string;
    line: number;
    command: string;
    operation: PixiVNJsonOperation;
    /** The options of the animation in `operation`: the `props` of `# animate`/an effect or of a transition. */
    config: Record<string, unknown>;
}

export interface AnimatorKitSaveOptions {
    /** The `.ink` files to search, as absolute paths. */
    getInkFiles: () => Promise<string[]>;
    /** Reports a save written to an `.ink` file. */
    onWrite?: (file: string, line: number) => void;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
    return !!value && typeof value === "object" && !Array.isArray(value);
}

/** The options of the animation that `operation` starts: `props`, or `transition.props`. */
function animationOptions(operation: Record<string, unknown>): Record<string, unknown> {
    const owner = isPlainObject(operation.transition) ? operation.transition : operation;
    if (!isPlainObject(owner.props)) owner.props = {};
    return owner.props as Record<string, unknown>;
}

/** Compares two operations, ignoring `$origin` and the order of the keys. */
function sameOperation(a: unknown, b: unknown): boolean {
    const normalize = (value: unknown): unknown => {
        if (Array.isArray(value)) return value.map(normalize);
        if (!isPlainObject(value)) return value;
        return Object.fromEntries(
            Object.keys(value)
                .filter((key) => key !== "$origin" && value[key] !== undefined)
                .sort()
                .map((key) => [key, normalize(value[key])]),
        );
    };
    return JSON.stringify(normalize(a)) === JSON.stringify(normalize(b));
}

/** The operation of a compiled step, with the deferred `operationtoconvert` ones converted. */
function stepOperation(value: unknown): PixiVNJsonOperation | undefined {
    if (!isPlainObject(value)) return undefined;
    if (value.type !== "operationtoconvert") return value as unknown as PixiVNJsonOperation;
    const [text] = Array.isArray(value.values) ? value.values : [];
    if (typeof text !== "string") return undefined;
    try {
        const operation = HashtagCommands.convertOperation(
            HashtagCommands.convertTagTolist(text),
            {},
            { silent: true },
        );
        return isPlainObject(operation) ? operation : undefined;
    } catch {
        return undefined;
    }
}

/**
 * The 0-based lines `[first, end)` of the knot or stitch that holds the label `labelId`: from its
 * `== knot` (or `= stitch`) header to the next header. The lines of a knot stop at its first stitch.
 */
function labelLines(lines: string[], labelId: string): [number, number] {
    const knotHeader = /^\s*={2,}\s*(?:function\s+)?(\w+)/;
    const stitchHeader = /^\s*=(?!=)\s*(\w+)/;
    const [knot, stitch] = labelId.split("_|_");
    const knotStart = lines.findIndex((line) => knotHeader.exec(line)?.[1] === knot);
    if (knotStart < 0) return [0, lines.length];
    let knotEnd = lines.findIndex((line, index) => index > knotStart && knotHeader.test(line));
    if (knotEnd < 0) knotEnd = lines.length;
    const nextStitch = (from: number) => {
        const index = lines.findIndex(
            (line, i) => i > from && i < knotEnd && stitchHeader.test(line),
        );
        return index < 0 ? knotEnd : index;
    };
    const stitchStart = lines.findIndex(
        (line, index) =>
            index > knotStart && index < knotEnd && stitchHeader.exec(line)?.[1] === stitch,
    );
    if (stitch !== undefined && stitchStart >= 0) return [stitchStart, nextStitch(stitchStart)];
    return [knotStart, nextStitch(knotStart)];
}

/**
 * Finds the hashtag command that starts the animation with the id `parts`: compiles the `.ink`
 * files, takes the step `parts.stepIndex` of the label `parts.labelId`, then the tag of its knot
 * (or stitch) that compiles to the same operation; when that tag is written more than once, the
 * n-th step that runs it is its n-th line. Returns `undefined` when no `.ink` file has that label,
 * and a reason when the command cannot be found.
 */
async function findStepMatch(
    files: string[],
    parts: PixiVNJsonAnimationIdParts,
): Promise<InkMatch | { reason: string } | undefined> {
    const { labelId, name, stepIndex } = parts;
    for (const file of files) {
        const source = await fs.readFile(file, "utf-8");
        let steps: unknown;
        try {
            steps = convertInkToJson(source)?.labels?.[labelId];
        } catch {
            continue;
        }
        if (!Array.isArray(steps)) continue;
        const where = `step ${stepIndex} of the label "${labelId}" (${path.basename(file)})`;
        const step = steps[stepIndex] as { operations?: unknown[] } | undefined;
        const operations = (step?.operations ?? [])
            .map(stepOperation)
            .filter((operation) => operation && getAnimationName(operation) === name);
        if (operations.length !== 1) {
            return {
                reason:
                    operations.length === 0
                        ? `${where} has no "${name}" animation: save the .ink file and reload the game`
                        : `${where} has ${operations.length} "${name}" animations, so the editor cannot tell them apart`,
            };
        }
        const [operation] = operations as PixiVNJsonOperation[];
        // The same tag can be written more than once: the n-th step that runs it is its n-th line.
        const sameSteps = steps.flatMap((value, index) =>
            ((value as { operations?: unknown[] })?.operations ?? []).some((other) =>
                sameOperation(stepOperation(other), operation),
            )
                ? [index]
                : [],
        );
        const lines = source.split(/\r?\n/);
        const [first, end] = labelLines(lines, labelId);
        const candidates = InkCompiler.getHashtagCommands(source).filter(({ line, tokens }) => {
            if (line - 1 < first || line - 1 >= end) return false;
            try {
                const tag = HashtagCommands.convertOperation(tokens, {}, { silent: true });
                return sameOperation(tag, operation);
            } catch {
                return false;
            }
        });
        if (candidates.length === 0) {
            return {
                reason: `the hashtag command of ${where} was not found: register the hashtag commands (for example with addBaseHashtagCommands()) in a file that the Vite server loads`,
            };
        }
        if (candidates.length !== sameSteps.length) {
            return {
                reason: `the hashtag command of ${where} is written ${candidates.length} times (lines ${candidates
                    .map(({ line }) => line)
                    .join(
                        ", ",
                    )}), also in other parts of the knot such as choices: make them differ to edit one of them`,
            };
        }
        const { line, command, tokens } = candidates[sameSteps.indexOf(stepIndex)];
        const tagOperation = HashtagCommands.convertOperation(tokens, {}, { silent: true });
        if (!isPlainObject(tagOperation)) return { reason: `${where} cannot be read again` };
        return {
            file,
            line,
            command,
            operation: tagOperation,
            config: animationOptions(tagOperation),
        };
    }
    return undefined;
}

function entryId(entry: SaveEntry): string | undefined {
    if (
        entry.find?.by === "prop" &&
        entry.find.prop === "id" &&
        typeof entry.find.is === "string"
    ) {
        return entry.find.is;
    }
    return typeof entry.id === "string" ? entry.id : undefined;
}

/** The value of an encoded expression, if it is plain data (numbers, strings, arrays, objects). */
function decode(code: string): unknown {
    try {
        return JSON5.parse(code);
    } catch {
        throw new Error(
            `the value \`${code}\` is not plain data, so it cannot be written in an .ink file`,
        );
    }
}

function parentOf(config: Record<string, unknown>, keys: string[]): Record<string, unknown> {
    let target = config;
    for (const key of keys) {
        if (!isPlainObject(target[key])) target[key] = {};
        target = target[key] as Record<string, unknown>;
    }
    return target;
}

function applyElements(current: unknown, entry: SaveEntry): unknown {
    if (entry.literal) return decode(entry.literal.code);
    const source = Array.isArray(current) ? current : current === undefined ? [] : [current];
    const items = (entry.items ?? []).map((item) => {
        if (item.keep === undefined) return decode(item.code);
        let value = source[item.keep];
        if (item.set?.length || item.remove?.length || item.keyed) {
            if (!isPlainObject(value)) value = item.bareAs ? { [item.bareAs]: value } : {};
            const object = { ...(value as Record<string, unknown>) };
            for (const field of item.remove ?? []) delete object[field];
            for (const { field, code } of item.set ?? []) object[field] = decode(code);
            value = object;
        }
        return value;
    });
    return Array.isArray(current) || items.length !== 1 ? items : items[0];
}

/** Applies one save entry to the object that holds the `id`. */
function applyEntry(config: Record<string, unknown>, entry: SaveEntry): void {
    if (entry.op !== "set" && entry.op !== "delete" && entry.op !== "elements") {
        throw new Error(`"${entry.op}" edits cannot be saved in an .ink file`);
    }
    if (entry.wrap) {
        throw new Error(
            `a value wrapped in \`${entry.wrap}(...)\` cannot be written in an .ink file`,
        );
    }
    const keys = entry.path ?? [];
    if (keys.length === 0) throw new Error("the edit has no property path");
    const parent = parentOf(config, keys.slice(0, -1));
    const key = keys[keys.length - 1];
    if (entry.op === "delete") {
        delete parent[key];
    } else if (entry.op === "set") {
        parent[key] = decode(entry.code ?? "");
    } else {
        parent[key] = applyElements(parent[key], entry);
    }
}

/** Applies the entries of one hashtag command and writes it back. Returns the entries it resolved. */
async function saveInkMatch(
    match: InkMatch,
    entries: SaveEntry[],
    result: SaveResult,
    onWrite?: (file: string, line: number) => void,
): Promise<void> {
    const applied: number[] = [];
    const failures: SaveResult["failed"] = [];
    for (const entry of entries) {
        try {
            applyEntry(match.config, entry);
            applied.push(entry.requestIndex);
        } catch (error) {
            failures.push({ requestIndex: entry.requestIndex, reason: (error as Error).message });
        }
    }
    const requiredFailed = failures.some(
        ({ requestIndex }) =>
            entries.find((entry) => entry.requestIndex === requestIndex)?.required,
    );
    const location = `${path.basename(match.file)}:${match.line}`;
    const failAll = (reason: string) => {
        result.failed.push(
            ...failures,
            ...applied.map((requestIndex) => ({ requestIndex, reason })),
        );
    };
    if (requiredFailed) {
        failAll(`not saved: a required change of "# ${match.command}" (${location}) failed`);
        return;
    }
    if (applied.length === 0) {
        result.failed.push(...failures);
        return;
    }
    const command = inferHashtagCommand(match.operation);
    if (command === undefined) {
        failAll(
            `the edited "# ${match.command}" (${location}) cannot be written back as a hashtag command`,
        );
        return;
    }
    const source = await fs.readFile(match.file, "utf-8");
    const lines = source.split(/(?<=\n)/);
    const line = lines[match.line - 1];
    if (line === undefined || !line.includes(match.command)) {
        failAll(`"# ${match.command}" changed in ${location} while saving`);
        return;
    }
    const text = escapeInkTagText(command);
    lines[match.line - 1] = line.replace(match.command, () => text);
    const temporary = `${match.file}.${process.pid}.animatorkit.tmp`;
    await fs.writeFile(temporary, lines.join(""), "utf-8");
    await fs.rename(temporary, match.file);
    result.resolved.push(...applied);
    result.failed.push(...failures);
    onWrite?.(match.file, match.line);
}

function readBody(req: IncomingMessage): Promise<string> {
    return new Promise((resolve, reject) => {
        let body = "";
        req.on("data", (chunk: Buffer) => {
            body += chunk.toString();
        });
        req.on("end", () => resolve(body));
        req.on("error", reject);
    });
}

/** Sends the entries that are not in any `.ink` file to the editor's own server, renumbered from 0. */
async function forwardToEditor(
    req: IncomingMessage,
    entries: SaveEntry[],
    importsFrom: unknown,
    result: SaveResult,
): Promise<void> {
    const reindexed = entries.map((entry, index) => ({ ...entry, requestIndex: index }));
    const originalIndex = (index: number) => entries[index]?.requestIndex ?? index;
    let forwarded: Partial<SaveResult> | undefined;
    let error = "the editor's server did not answer";
    try {
        const response = await fetch(`http://${req.headers.host}${ANIMATORKIT_SAVE_URL}`, {
            method: "POST",
            headers: { "Content-Type": "application/json", [FORWARDED_HEADER]: "1" },
            body: JSON.stringify({ entries: reindexed, importsFrom }),
        });
        const text = await response.text();
        if (response.ok) forwarded = JSON.parse(text);
        else error = text || `the editor's server answered ${response.status}`;
    } catch (e) {
        error = (e as Error).message;
    }
    if (!forwarded || !Array.isArray(forwarded.resolved) || !Array.isArray(forwarded.failed)) {
        result.failed.push(...entries.map(({ requestIndex }) => ({ requestIndex, reason: error })));
        return;
    }
    result.resolved.push(...forwarded.resolved.map(originalIndex));
    result.failed.push(
        ...forwarded.failed.map(({ requestIndex, reason }) => ({
            requestIndex: originalIndex(requestIndex),
            reason,
        })),
    );
    result.notes.push(
        ...(forwarded.notes ?? []).map(({ requestIndex, note }) => ({
            requestIndex: originalIndex(requestIndex),
            note,
        })),
    );
}

/**
 * Saves the edits of the AnimatorKit editor to `.ink` files. It answers the editor's
 * `POST /__docked__/save` before the editor's own server. Pixi'VN JSON gives every animation a
 * label step starts the id `"{label id} - {name} - {step index}"`: an entry with such an id is
 * applied to the hashtag command of that step (`# animate`, an effect, or the transition of a
 * `show`/`remove`), which is then written again in its current form. Every other entry is
 * forwarded to the editor's server, which saves it in the JavaScript/TypeScript sources as usual.
 */
export function createAnimatorKitSaveMiddleware(options: AnimatorKitSaveOptions) {
    return async (req: IncomingMessage, res: ServerResponse, next: () => void): Promise<void> => {
        if (
            req.method !== "POST" ||
            req.url !== ANIMATORKIT_SAVE_URL ||
            req.headers[FORWARDED_HEADER]
        ) {
            next();
            return;
        }
        const result: SaveResult = { resolved: [], failed: [], notes: [] };
        try {
            const body = JSON.parse(await readBody(req)) as {
                entries?: SaveEntry[];
                importsFrom?: unknown;
            };
            const entries = Array.isArray(body.entries) ? body.entries : [];
            const files = await options.getInkFiles();

            const byMatch = new Map<string, { match: InkMatch; entries: SaveEntry[] }>();
            const notInk: SaveEntry[] = [];
            const found = new Map<string, Awaited<ReturnType<typeof findStepMatch>>>();
            for (const entry of entries) {
                const id = entryId(entry) ?? "";
                const derived = /^(.*) \((.+)\)$/.exec(id);
                if (derived && parseAnimationId(derived[1])) {
                    result.failed.push({
                        requestIndex: entry.requestIndex,
                        reason: `"${id}" is one of the animations of the transition "${derived[1]}": edit that one`,
                    });
                    continue;
                }
                const parts = parseAnimationId(id);
                if (!parts) {
                    notInk.push(entry);
                    continue;
                }
                if (!found.has(id)) found.set(id, await findStepMatch(files, parts));
                const match = found.get(id);
                if (match === undefined) {
                    notInk.push(entry);
                } else if ("reason" in match) {
                    result.failed.push({ requestIndex: entry.requestIndex, reason: match.reason });
                } else {
                    const key = `${match.file}:${match.line}`;
                    const group = byMatch.get(key) ?? { match, entries: [] };
                    group.entries.push(entry);
                    byMatch.set(key, group);
                }
            }
            for (const { match, entries: matchEntries } of byMatch.values()) {
                await saveInkMatch(match, matchEntries, result, options.onWrite);
            }
            if (notInk.length > 0) await forwardToEditor(req, notInk, body.importsFrom, result);
        } catch (error) {
            res.statusCode = 400;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ error: (error as Error).message }));
            return;
        }
        res.statusCode = 200;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify(result));
    };
}
