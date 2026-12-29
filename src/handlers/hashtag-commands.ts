import type {
    HashtagHandler,
    HashtagHandlerOptions,
    MapperHandler,
} from "@/handlers/interfaces/HashtagHandler";
import { logger } from "@/utils/log-utility";
import { registerAnimatedSpriteMappers } from "./animated-sprite";
import { TRANSITION_TYPES } from "./canvas-transitions";
import type { ImageSprite, StepLabelProps } from "@drincs/pixi-vn";
import type {
    PixiVNJsonAnimate,
    PixiVNJsonCanvasEffect,
    PixiVNJsonLabelStep,
    PixiVNJsonMediaTransiotions,
    PixiVNJsonOperation,
} from "@drincs/pixi-vn-json";
import JSON5 from "json5";
import z, { ZodType } from "zod";

const EFFECT_TYPES: PixiVNJsonCanvasEffect["type"][] = [
    "shake",
    "bounce",
    "pulse",
    "hop",
    "wiggle",
    "nod",
    "sway",
    "punch",
    "glitch",
    "chromatic-aberration",
    "shockwave",
    "radial-blur",
    "blur-pulse",
    "vignette-pulse",
    "desaturate",
    "glow-pulse",
];

function effectDisplayName(type: string): string {
    const words = type.split("-").join(" ");
    return words.charAt(0).toUpperCase() + words.slice(1);
}

const SPACE_SEPARATOR = "§SPACE§";
const DOUBLE_QUOTES_CONVERTER = "§DOUBLE_QUOTES§";
const QUOTES_CONVERTER = "§QUOTES§";
const SPECIAL_QUOTES_CONVERTER = "SPECIAL_§QUOTES§";
const CURLY_BRACKETS_CONVERTER1 = "§CURLY_BRACKETS1§";
const INK_VARIABLE_CONVERTER = "§INK_VAR§";
const CURLY_BRACKETS_CONVERTER2 = "§CURLY_BRACKETS2§";

/**
 * This is a container for the functions related to the Hashtag-Command, a system that allows to run custom operations from the Ink command using a special syntax. The Hashtag-Command is a string that starts with `#` and is followed by the operation type and its parameters. The system will interpret the Hashtag-Command and run the corresponding operation before running the step. The developer can also add custom handlers to run custom operations from the Hashtag-Command using the {@link add} function.
 */
export namespace HashtagCommands {
    const handlers: { fn: HashtagHandler; opts: HashtagHandlerOptions }[] = [];
    const mapperHandlers: { fn: MapperHandler; opts: HashtagHandlerOptions }[] = [];
    async function runCustomCommand(
        script: string[],
        props: StepLabelProps,
    ): Promise<boolean | string> {
        for (let i = 0; i < handlers.length; i++) {
            try {
                const { validation } = handlers[i].opts;
                // "all" → always invoke this handler
                if (validation instanceof RegExp) {
                    // RegExp → join tokens with a space and test against the pattern
                    if (!validation.test(script.join(" "))) {
                        continue;
                    }
                } else if (validation instanceof ZodType) {
                    // Zod schema → validate the full string[] array
                    const result = validation.safeParse(script);
                    if (!result.success) {
                        continue;
                    }
                }
                const res = await handlers[i].fn(script, props, convertListStringToObj);
                if (res === true || typeof res === "string") {
                    return res;
                }
            } catch (_) {
                // ignore handler errors and continue to next
            }
        }
        return false;
    }

    /**
     * @deprecated Use the two-parameter overload with {@link HashtagHandlerOptions} instead.
     */
    export function add(handler: HashtagHandler): void;
    /**
     * This function add a new handler (middleware) that will be called before the system interprets a possible Hashtag-Command that starts with `#`.
     * The developer can use this function to run a custom Hashtag-Command. If the function returns `true`, the system will not interpret the Hashtag-Command.
     * If returns a array of strings, the system will interpret the array as a new Hashtag-Command.
     * @param handler The handler to run a custom Hashtag-Command
     * @param opts Configuration for this handler, including its name, optional description, and validation rule.
     * @example
     * ```ts title="content/ink/hashtag-commands.ts"
     * import { HashtagCommands } from 'pixi-vn-ink'
     *
     * HashtagCommands.add((script, props, convertListStringToObj) => {
     *    // script: # navigate scene_name prop1 "value 1" prop2 "value 2"
     *    if (script[0] === "navigate" && script.length > 1) {
     *        let prop = undefined
     *        if (script.length > 2) {
     *            prop = convertListStringToObj(script.slice(2))
     *        }
     *        navigateTo(script[1], prop)
     *        return true
     *    }
     *    return false
     * }, { name: "navigate-command", validation: /^navigate\b/ })
     * ```
     */
    export function add(handler: HashtagHandler, opts: HashtagHandlerOptions): void;
    export function add(
        handler: HashtagHandler,
        opts: HashtagHandlerOptions = {
            name: "custom-command",
            validation: /^/,
        },
    ) {
        handlers.unshift({ fn: handler, opts });
    }

    /**
     * This function returns an array of all the registered handlers with their configuration. It can be used to get information about the registered handlers, for example, to display a list of available Hashtag-Commands in a debug menu.
     * @returns An array of all the registered handlers with their configuration.
     */
    export function info(): HashtagHandlerOptions[] {
        return [...mapperHandlers.map((h) => h.opts), ...handlers.map((h) => h.opts)];
    }

    /**
     * Registers a new mapper that converts a specific Hashtag-Command pattern into a
     * {@link PixiVNJsonOperation}.
     *
     * Mappers are evaluated in registration order by
     * {@link HashtagCommands.convertOperation} **before** the built-in `switch` table.  The
     * first mapper whose {@link HashtagHandlerOptions.validation} matches the raw token list is
     * called and its return value is used as the operation; subsequent mappers (and the built-in
     * switch) are skipped.
     *
     * Use `addMapper` instead of {@link add} when you want to extend or override the built-in
     * command → operation translation without intercepting the full handler pipeline.
     *
     * @param handler A {@link MapperHandler} that receives the full token list and the current
     *   step, and returns either a {@link PixiVNJsonOperation} or `undefined`.
     * @param opts Configuration including a name, optional description, and the validation rule
     *   used to select this mapper.
     *
     * @example
     * ```ts title="content/ink/hashtag-commands.ts"
     * import { HashtagCommands } from 'pixi-vn-ink'
     * import { z } from 'zod'
     *
     * // Handle: # navigate scene_name
     * HashtagCommands.addMapper(
     *     (list, step) => {
     *         step.labelToOpen = { label: list[1], type: "jump" }
     *         step.goNextStep = undefined
     *         return undefined
     *     },
     *     {
     *         name: "navigate-command",
     *         validation: z.tuple([z.literal("navigate"), z.string()]),
     *     },
     * )
     * ```
     */
    export function addMapper(handler: MapperHandler, opts: HashtagHandlerOptions) {
        mapperHandlers.unshift({ fn: handler, opts });
    }

    /**
     * This function clear all the handlers added with the {@link add} function.
     */
    export function clear() {
        handlers.length = 0;
    }

    /**
     * Removes all mapper handlers registered with {@link addMapper}.
     *
     * Useful in tests to reset the mapper state between test cases, or in applications that need
     * to replace the default mappers with a custom set.
     */
    export function clearMappers() {
        mapperHandlers.length = 0;
    }

    /**
     * This function run the Hashtag-Command, it will be called before running the step. It will interpret the Hashtag-Command and return the corresponding operation to run before the step. If the Hashtag-Command is not valid, it will return undefined and the system will run the step normally.
     * @param tag The Hashtag-Command to interpret, it is the string that starts with `#` and is followed by the operation type and its parameters.
     * @param step The step that will be run after the Hashtag-Command, the system will run the Hashtag-Command before running the step, so the operation returned by this function will be executed before the step. The step can be modified by the Hashtag-Command, for example, it can change the dialogue or the goNextStep properties of the step.
     * @param props The properties of the step label, it can be used to get information about the step and the label, for example, the label name or the step index. It can also be used to store custom properties that can be accessed by the handlers of the Hashtag-Command.
     * @returns The operation to run before the step, if the Hashtag-Command is not valid, it will return undefined and the system will run the step normally.
     */
    export async function run(
        tag: string,
        step: PixiVNJsonLabelStep,
        props: StepLabelProps,
    ): Promise<PixiVNJsonOperation | undefined> {
        try {
            const list = convertTagTolist(tag);

            // If is a custom command, it will run the custom operation
            let customCommand = await runCustomCommand(list, props);
            if (customCommand === true) {
                return undefined;
            } else if (typeof customCommand === "string") {
                if (customCommand.startsWith("#")) {
                    customCommand = customCommand.substring(1);
                }
                return await HashtagCommands.run(customCommand, step, props);
            }

            return convertOperation(list, step);
        } catch (e) {
            logger.error("Error parsing ink hashtag-command", tag);
            throw e;
        }
    }
    export function convertTagTolist(
        tag: string,
        options?: { mergeInkVariables?: boolean },
    ): string[] {
        tag = tag.replaceAll('\\"', DOUBLE_QUOTES_CONVERTER);
        tag = tag.replaceAll("\\'", QUOTES_CONVERTER);
        tag = tag.replaceAll("\\`", SPECIAL_QUOTES_CONVERTER);
        tag = tag.replaceAll("\\{", CURLY_BRACKETS_CONVERTER1);
        tag = tag.replaceAll("\\}", CURLY_BRACKETS_CONVERTER2);
        // At this point \{ and \} are placeholders; bare { } are Ink variable interpolations.
        // When requested (Vite plugin build path), collapse { ... } groups into a single token
        // so validators see them as one string instead of three separate tokens.
        if (options?.mergeInkVariables) {
            let prev: string;
            do {
                prev = tag;
                tag = tag.replace(/\{[^{}:]*\}/g, INK_VARIABLE_CONVERTER);
            } while (tag !== prev);
        }
        tag = tag.replaceAll("{", " { ");
        tag = tag.replaceAll("}", " } ");
        tag = tag.replaceAll(CURLY_BRACKETS_CONVERTER1, "{");
        tag = tag.replaceAll(CURLY_BRACKETS_CONVERTER2, "}");
        let list: string[] = [];
        // for string characters
        let startComment: '"' | "'" | "`" | undefined;
        let temp = "";
        for (let i = 0; i < tag.length; i++) {
            const char = tag[i];
            if (char === '"' || char === "'" || char === "`") {
                if (startComment === undefined) {
                    list.push(temp);
                    temp = "";
                    startComment = char;
                    temp += char;
                } else if (startComment === char) {
                    startComment = undefined;
                    temp += char;
                    list.push(temp);
                    temp = "";
                } else {
                    temp += char;
                }
            } else {
                temp += char;
            }
        }
        if (temp !== "") {
            list.push(temp);
        }

        list.forEach((item, index) => {
            // if index is odd
            if (index % 2 === 1) {
                list[index] = item.replaceAll(" ", SPACE_SEPARATOR);
            }
        });
        tag = list.join("");
        list = tag.split(" ").filter((item) => item !== "");
        list = list.map((item) =>
            item
                .replaceAll(SPACE_SEPARATOR, " ")
                .replaceAll(DOUBLE_QUOTES_CONVERTER, '"')
                .replaceAll(QUOTES_CONVERTER, "'")
                .replaceAll(SPECIAL_QUOTES_CONVERTER, "`"),
        );
        // find the { and } that are not between quotes and join only valid JSON-like blocks
        // ["edit","image","bg","position","{",'"x":',"-20.5,",'"y":',"30,",'"test":','"test } \' test",','"test2":','"\'"',"}","visible","true","cursor",'"pointer"',"alpha","0.5",];
        list = mergeJsonBlocks(list);
        list = list.flatMap((item) => splitEdgeBrackets(item));
        list = list.map((item) => {
            if (
                (item.startsWith('"') && item.endsWith('"')) ||
                (item.startsWith("'") && item.endsWith("'")) ||
                (item.startsWith("`") && item.endsWith("`"))
            ) {
                return item.slice(1, -1);
            }
            return item;
        });
        return list;
    }
    /**
     * Finds the `.addMapper()` handler that {@link convertOperation} would use for a token list: the most
     * recently registered one whose validation (refinements included) matches.
     * @param list The tokens of the Hashtag-Command, as returned by {@link convertTagTolist}.
     * @param options.skipDeprecated When `true`, ignores the handlers marked `deprecated`.
     * @returns The handler and its options, or `undefined` if no mapper matches.
     */
    export function findMapper(
        list: string[],
        options: { skipDeprecated?: boolean } = {},
    ): { fn: MapperHandler; opts: HashtagHandlerOptions } | undefined {
        return mapperHandlers.find(({ opts: { validation, deprecated } }) => {
            if (options.skipDeprecated && deprecated) return false;
            if (validation instanceof RegExp) {
                validation.lastIndex = 0;
                return validation.test(list.join(" "));
            }
            return validation instanceof ZodType && validation.safeParse(list).success;
        });
    }

    export function convertOperation(
        list: string[],
        step: PixiVNJsonLabelStep,
        options?: {
            /**
             * When `true`, suppresses the "The operation is not valid" error log on a mapper
             * miss. Callers that only speculatively probe the built-in `.addMapper()` table —
             * e.g. to decide whether a hashtag script can be resolved eagerly at parse time,
             * before falling back to a deferred `operationtoconvert` step that will later be
             * resolved through the full {@link run} pipeline (custom `.add()` handlers included)
             * — should pass `silent: true`. Otherwise every hashtag command registered only via
             * `.add()` (never a mapper) would log a false "not valid" error on every parse, even
             * though it resolves correctly once `run()` reaches it.
             */
            silent?: boolean;
        },
    ): PixiVNJsonOperation | undefined {
        // The first mapper whose validation matches wins; its return value (including undefined) is used directly.
        const mapper = findMapper(list);
        if (mapper) {
            return mapper.fn(list, step);
        }

        if (!options?.silent) {
            logger.error("The operation is not valid", list);
        }
        return undefined;
    }

    /**
     * For example:
     * Into Ink text:
     * duration 3 name "C J" surname Smith position "{ x: 2, y 3 }"
     * into string list:
     * ["duration", "3", "x", "2", "y", "3", "name", "C J", "surname", "Smith", "position", "{ x: 2, y 3 }"]
     * into object:
     * { "duration": 3, "x": 2, "y": 3, "name": "C J", "surname": "Smith", "position": { x: 2, y 3 } }
     */
    /**
     * Groups a `<key> <value> …` token list into its pairs. A value is a single token, or a list
     * between `[` and `]` (e.g. `alpha [0, 1]`, the tokens `[`, `0,`, `1`, `]`), nested lists included.
     * @returns The `[key, valueTokens]` pairs, or `undefined` if the list is not made of pairs.
     */
    export function groupKeyValueTokens(list: string[]): [string, string[]][] | undefined {
        const pairs: [string, string[]][] = [];
        let index = 0;
        while (index < list.length) {
            const key = list[index];
            if (index + 1 >= list.length || key === "[" || key === "]") return undefined;
            index++;
            if (list[index] !== "[") {
                pairs.push([key, [list[index]]]);
                index++;
                continue;
            }
            const start = index;
            let depth = 0;
            do {
                if (list[index] === "[") depth++;
                else if (list[index] === "]") depth--;
                index++;
            } while (depth > 0 && index < list.length);
            if (depth !== 0) return undefined;
            pairs.push([key, list.slice(start, index)]);
        }
        return pairs;
    }

    /** The JSON5 text of a list value (`[`, `0,`, `1`, `]`): its tokens, separated by commas. */
    function listValueJson(tokens: string[]): string {
        let text = "";
        for (const token of tokens) {
            if (token === "[" || token === "]") {
                text = token === "]" ? text.replace(/,$/, "") + token : text + token;
                continue;
            }
            const items = token.split(/^,|,$/).filter((item) => item !== "");
            for (const item of items) {
                if (text !== "" && !text.endsWith("[") && !text.endsWith(",")) text += ",";
                text += valueJson(item);
            }
            if (token.endsWith(",")) text += text.endsWith(",") ? "" : ",";
        }
        return text.replace(/,\]/g, "]");
    }

    /** The JSON5 text of a single value token. */
    function valueJson(item: string): string {
        switch (item) {
            case "null":
            case "undefined":
            case "true":
            case "false":
                return item;
            default:
                if (containExtraDoubleQuotes(item)) {
                    return `"${removeExtraDoubleQuotes(item)}"`;
                } else if (item.startsWith("{") && item.endsWith("}")) {
                    return item;
                } else if (item.startsWith('"') && item.endsWith('"')) {
                    return item;
                } else if (!Number.isNaN(parseFloat(item))) {
                    return item;
                }
                return `"${item}"`;
        }
    }

    export function convertListStringToObj(list: string[]): Record<string, unknown> {
        return parseListStringToObj(list, false);
    }

    /** {@link convertListStringToObj}, without logging its errors when `silent` is true. */
    function parseListStringToObj(list: string[], silent: boolean): Record<string, unknown> {
        if (list.length === 0) {
            return {};
        }
        const pairs = groupKeyValueTokens(list);
        if (!pairs) {
            if (!silent) logger.error("The props list must have a pair number of elements", list);
            throw new Error("The props list must have a pair number of elements");
        }
        const objJson = `{${pairs
            .map(
                ([key, value]) =>
                    `"${key}": ${value.length === 1 ? valueJson(value[0]) : listValueJson(value)}`,
            )
            .join(", ")}}`;
        try {
            return JSON5.parse(objJson);
        } catch (e) {
            if (!silent) logger.error("Error parsing ink json", objJson);
            throw e;
        }
    }

    /**
     * Inverse of {@link convertListStringToObj}: turns a props object into the list of Ink tokens
     * that `convertListStringToObj` reads back as the same object.
     *
     * Each key is followed by its value. Nested objects stay on one line as a JSON5 block.
     *
     * @example
     * `{ duration: 3 }` → `["duration", "3"]`, `{ xAlign: 0.5, yAlign: 1 }` →
     * `["xAlign", "0.5", "yAlign", "1"]`, `{ style: { fill: "#fff" } }` →
     * `["style", '{ fill: "#fff" }']`.
     * @throws if a value cannot be written as Ink tokens and read back unchanged.
     */
    export function convertObjToListString(props: Record<string, unknown>): string[] {
        const list: string[] = [];
        for (const [key, value] of Object.entries(props)) {
            if (value === undefined) continue;
            if (!/^[^\s"'`{}[\]]+$/.test(key)) {
                throw new Error(`The prop name "${key}" cannot be written in a Hashtag-Command`);
            }
            const candidates = propValueCandidates(value);
            const token = candidates.find((candidate) => {
                try {
                    const back = parseListStringToObj(
                        convertTagTolist(`${key} ${candidate}`),
                        true,
                    );
                    return sameJson(back, { [key]: value });
                } catch {
                    return false;
                }
            });
            if (token === undefined) {
                throw new Error(
                    `The value of the prop "${key}" cannot be written in a Hashtag-Command`,
                );
            }
            list.push(key, token);
        }
        return list;
    }

    /**
     * Inverse of {@link convertListStringToObj} as a string: `{ xAlign: 0.5, yAlign: 1 }` →
     * `xAlign 0.5 yAlign 1`. Useful in a {@link HashtagHandlerOptions.reverse} function.
     *
     * @throws if a value cannot be written as Ink text and read back unchanged.
     */
    export function convertObjToInkProps(props: Record<string, unknown>): string {
        return convertObjToListString(props).join(" ");
    }

    function sameJson(a: unknown, b: unknown): boolean {
        return JSON.stringify(sortJson(a)) === JSON.stringify(sortJson(b));
    }

    function sortJson(value: unknown): unknown {
        if (Array.isArray(value)) return value.map(sortJson);
        if (value && typeof value === "object") {
            return Object.fromEntries(
                Object.entries(value as Record<string, unknown>)
                    .filter(([, item]) => item !== undefined)
                    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
                    .map(([key, item]) => [key, sortJson(item)]),
            );
        }
        return value;
    }

    function json5Text(value: unknown): string {
        if (Array.isArray(value)) return `[ ${value.map(json5Text).join(", ")} ]`;
        if (value && typeof value === "object") {
            const entries = Object.entries(value as Record<string, unknown>)
                .filter(([, item]) => item !== undefined)
                .map(
                    ([key, item]) =>
                        `${/^[A-Za-z_$][\w$]*$/.test(key) ? key : JSON.stringify(key)}: ${json5Text(item)}`,
                );
            return `{ ${entries.join(", ")} }`;
        }
        return JSON.stringify(value);
    }

    function propValueCandidates(value: unknown): string[] {
        if (typeof value === "string") {
            const escaped = value.replaceAll('"', '\\"');
            return [value, `"${escaped}"`, `"\\"${escaped}\\""`];
        }
        if (Array.isArray(value)) return [listValueText(value), json5Text(value)];
        if (value !== null && typeof value === "object") return [json5Text(value)];
        return [String(value)];
    }

    /** `[0, 1]` as Ink text: `[0, 1]`, with lists and plain values written as {@link convertListStringToObj} reads them. */
    function listValueText(value: unknown[]): string {
        return `[${value
            .map((item) =>
                Array.isArray(item)
                    ? listValueText(item)
                    : typeof item === "string"
                      ? JSON.stringify(item)
                      : item !== null && typeof item === "object"
                        ? json5Text(item)
                        : String(item),
            )
            .join(", ")}]`;
    }

    function removeExtraDoubleQuotes(value: string): string {
        if (value.startsWith('"') && value.endsWith('"')) {
            return value.substring(1, value.length - 1);
        }
        if (value.startsWith("'") && value.endsWith("'")) {
            return value.substring(1, value.length - 1);
        }
        if (value.startsWith("`") && value.endsWith("`")) {
            return value.substring(1, value.length - 1);
        }
        return value;
    }
    function containExtraDoubleQuotes(value: string): boolean {
        if (value.startsWith('"') && value.endsWith('"')) {
            return true;
        }
        if (value.startsWith("'") && value.endsWith("'")) {
            return true;
        }
        if (value.startsWith("`") && value.endsWith("`")) {
            return true;
        }
        return false;
    }

    /**
     * Merges valid JSON-like blocks delimited by { }
     * into single strings.
     *
     * Rules:
     * - Braces must be balanced.
     * - Inner blocks are processed before parent blocks.
     * - Every generated block is validated with JSON5.parse().
     * - If a block is invalid:
     *   - the block remains split
     *   - all parent blocks also remain split
     * - Unmatched braces are treated as normal strings.
     */
    export function mergeJsonBlocks(tokens: string[]): string[] {
        return mergeJsonBlockRange(tokens).tokens;
    }

    function mergeJsonBlockRange(tokens: string[]): {
        tokens: string[];
        hasInvalidMatchedBlock: boolean;
    } {
        const result: string[] = [];
        let hasInvalidMatchedBlock = false;

        for (let i = 0; i < tokens.length; i++) {
            const token = tokens[i];

            if (token !== "{") {
                result.push(token);
                continue;
            }

            const currentClose = findMatchingClosingBrace(tokens, i);

            if (currentClose === -1) {
                result.push(token);
                continue;
            }

            const innerBlock = mergeJsonBlockRange(tokens.slice(i + 1, currentClose));
            const blockTokens = ["{", ...innerBlock.tokens, "}"];
            const merged = blockTokens.join(" ");

            if (!innerBlock.hasInvalidMatchedBlock) {
                try {
                    JSON5.parse(merged);
                    result.push(merged);
                    i = currentClose;
                    continue;
                } catch {
                    // keep the block split below
                }
            }

            hasInvalidMatchedBlock = true;
            result.push(...blockTokens);
            i = currentClose;
        }

        return {
            tokens: result,
            hasInvalidMatchedBlock,
        };
    }

    function findMatchingClosingBrace(tokens: string[], openIndex: number): number {
        let depth = 0;

        for (let i = openIndex; i < tokens.length; i++) {
            if (tokens[i] === "{") {
                depth++;
            } else if (tokens[i] === "}") {
                depth--;

                if (depth === 0) {
                    return i;
                }
            }
        }

        return -1;
    }

    /**
     * Splits any leading `[` and/or trailing `]` off a token into their own tokens, e.g.
     * `["foo` → `["`, `"foo`, and `foo]` → `foo`, `"]"`. Used so `[`/`]` are always standalone
     * tokens even when they end up glued to a quoted value (e.g. `["/image A.png"`), regardless
     * of whether the Ink author put spaces around them.
     */
    function splitEdgeBrackets(item: string): string[] {
        if (item === "[" || item === "]") {
            return [item];
        }
        let start = 0;
        let end = item.length;
        const leading: string[] = [];
        while (start < end && item[start] === "[") {
            leading.push("[");
            start++;
        }
        const trailing: string[] = [];
        while (end > start && item[end - 1] === "]") {
            trailing.unshift("]");
            end--;
        }
        const middle = item.slice(start, end);
        return middle === "" ? [...leading, ...trailing] : [...leading, middle, ...trailing];
    }
}

/**
 * @deprecated This function is deprecated, use {@link HashtagCommands.add} instead
 */
export function onInkHashtagScript(runCustomHashtagScript: HashtagHandler) {
    HashtagCommands.add(runCustomHashtagScript);
}

/**
 * Which built-in Hashtag-Command groups {@link addBaseHashtagCommands} registers. Every section
 * defaults to `true` (registering nothing new here — an app that never passes `sections` at all
 * still gets every built-in command, same as before this option existed). Pass `false` for a
 * section an app wants to opt out of — e.g. it registers its own canvas commands via
 * {@link HashtagCommands.addMapper} and doesn't want the built-in `# show`/`# edit ...` ones to
 * also match, or it doesn't use pixi-vn's sound system at all and would rather a typo'd `# paus
 * sound bg` be reported as a genuinely unknown command instead of matching nothing here either
 * way but still being considered for one.
 */
export interface BaseHashtagCommandsSections {
    /**
     * `# show`/`# edit`/`# remove` for images, videos, image-containers, text, and other canvas
     * elements, plus `# shake`, `# animate`, and `# clear canvas`.
     * @default true
     */
    canvas?: boolean;
    /**
     * `# pause`/`# resume`/`# stop` for an individual sound, an audio channel, or every sound at
     * once, plus `# edit sound`/`# play sound`.
     * @default true
     */
    sound?: boolean;
    /**
     * `# call`, `# jump`, `# pause` (the dialogue-clearing one, not `# pause sound`/`# pause
     * video`/...), `# continue`, and `# request input`.
     * @default true
     */
    narration?: boolean;
    /**
     * `# load`/`# lazyload` for assets and bundles.
     * @default true
     */
    assets?: boolean;
}

/**
 * Options for {@link addBaseHashtagCommands}.
 */
export interface BaseHashtagCommandsOptions {
    /**
     * Known asset bundle names — e.g. `bundleIds` from the file generated by `vitePluginPixivn`'s
     * `assetsManifest` option. When provided, `# load bundle <alias...>` /
     * `# lazyload bundle <alias...>` do a runtime membership check instead of accepting any
     * string.
     */
    bundleIds?: readonly string[];
    /**
     * Known asset aliases — e.g. `assetAliasIds` from the same generated file. When provided,
     * `# load assets <alias...>` / `# lazyload assets <alias...>` do a runtime membership check
     * instead of accepting any string.
     */
    assetAliasIds?: readonly string[];
    /**
     * Which of the four built-in groups to actually register — see
     * {@link BaseHashtagCommandsSections}. Any section left unset (or `sections` itself left
     * unset) defaults to `true`.
     */
    sections?: BaseHashtagCommandsSections;
}

/**
 * Registers every built-in Hashtag-Command → operation mapper (`call`, `jump`, `pause`,
 * `continue`, `show`/`edit`/`remove` for images/videos/text/canvas elements, sound and channel
 * controls, asset/bundle loading, input requests, …).
 *
 * **This replaces the old behavior of registering these mappers as a side effect of importing
 * `@drincs/pixi-vn-ink`.** Call this once, near the start of your app (alongside e.g.
 * `createNqtrHandler`), before any Ink content is parsed.
 *
 * @example
 * ```ts
 * import { addBaseHashtagCommands } from '@drincs/pixi-vn-ink';
 *
 * addBaseHashtagCommands();
 * ```
 * @param options Optional configuration for known bundle/asset-alias ids, and which built-in
 *                command sections (see {@link BaseHashtagCommandsSections}) to register.
 */
export function addBaseHashtagCommands(options: BaseHashtagCommandsOptions = {}): void {
    const includeCanvas = options.sections?.canvas ?? true;
    const includeSound = options.sections?.sound ?? true;
    const includeNarration = options.sections?.narration ?? true;
    const includeAssets = options.sections?.assets ?? true;

    function idSchema(
        ids: readonly string[] | undefined,
    ): z.ZodString | z.ZodEnum<Record<string, string>> {
        if (ids && ids.length > 0) {
            return z.enum(Object.fromEntries(ids.map((id) => [id, id])));
        }
        return z.string();
    }

    /**
     * Validation for `# <verb> <type> <alias> [<key> <value> …]`: the alias must be a known asset
     * alias, unless the properties (before any `with`) give the URL with `source <url>`, in which
     * case the alias only names the element and can be anything.
     */
    function aliasOrSourceSchema(verb: string, type: string, ids: readonly string[] | undefined) {
        return z
            .tuple([z.literal(verb), z.literal(type), z.string()])
            .rest(z.string())
            .refine((arr) => {
                if (!ids || ids.length === 0 || ids.includes(arr[2])) return true;
                const rest = arr.slice(3);
                const withIndex = rest.indexOf("with");
                const props = withIndex === -1 ? rest : rest.slice(0, withIndex);
                const pairs = HashtagCommands.groupKeyValueTokens(props);
                return pairs?.some(([key]) => key === "source") ?? false;
            });
    }

    if (includeNarration) {
        HashtagCommands.addMapper(
            (list: string[], step: PixiVNJsonLabelStep) => {
                step.labelToOpen = {
                    label: list[1],
                    type: "call",
                };
                step.goNextStep = undefined;
            },
            {
                name: "Call",
                deprecated: true,
                description: `Calls the label specified by the second token, then returns to the current position.

\`\`\`ink
# call label_name
\`\`\``,
                validation: z.tuple([z.literal("call"), z.string()]),
            },
        );

        HashtagCommands.addMapper(
            (list: string[], step: PixiVNJsonLabelStep) => {
                step.labelToOpen = {
                    label: list[1],
                    type: "jump",
                };
                step.goNextStep = undefined;
            },
            {
                name: "Jump",
                deprecated: true,
                description: `Jumps to the label specified by the second token without returning.

\`\`\`ink
# jump label_name
\`\`\``,
                validation: z.tuple([z.literal("jump"), z.string()]),
            },
        );

        HashtagCommands.addMapper(
            (_list: string[], step: PixiVNJsonLabelStep) => {
                if ("dialogue" in step) {
                    delete step.dialogue;
                }
                if ("goNextStep" in step) {
                    delete step.goNextStep;
                }
                return {
                    type: "dialogue",
                    operationType: "clean",
                };
            },
            {
                name: "Pause",
                description: `Clears the current dialogue and waits for user input before advancing.

\`\`\`ink
# pause
\`\`\``,
                validation: z.tuple([z.literal("pause")]),
            },
        );

        HashtagCommands.addMapper(
            (_list: string[], step: PixiVNJsonLabelStep) => {
                step.goNextStep = true;
                step.glueEnabled = false;
                return undefined;
            },
            {
                name: "Continue",
                description: `Forces the story to proceed to the next step automatically.

\`\`\`ink
# continue
\`\`\``,
                validation: z.tuple([z.literal("continue")]),
            },
        );
    }

    if (includeCanvas) {
        registerAnimatedSpriteMappers();
        HashtagCommands.addMapper(
            (list) => ({
                type: "video",
                operationType: list[0] as "pause" | "resume",
                alias: list[2],
            }),
            {
                name: "Pause/Resume video",
                description: `Pauses or resumes a video canvas element identified by its alias.

\`\`\`ink
# pause video <alias>
# resume video <alias>
\`\`\``,
                validation: z.tuple([z.enum(["pause", "resume"]), z.literal("video"), z.string()]),
            },
        );
    }

    if (includeAssets) {
        HashtagCommands.addMapper(
            (list) => ({
                type: list[1] as "assets" | "bundle",
                operationType: list[0] as "load" | "lazyload",
                aliases: list.slice(2),
            }),
            {
                name: "Load assets/bundle",
                description: `Loads (eagerly or lazily) a set of asset or bundle aliases.

\`\`\`ink
# load assets <alias...>
# lazyload assets <alias...>
# load bundle <alias...>
# lazyload bundle <alias...>
\`\`\``,
                validation: z.union([
                    z
                        .tuple([z.enum(["load", "lazyload"]), z.literal("assets")])
                        .rest(idSchema(options.assetAliasIds)),
                    z
                        .tuple([z.enum(["load", "lazyload"]), z.literal("bundle")])
                        .rest(idSchema(options.bundleIds)),
                ]),
            },
        );
    }

    if (includeSound) {
        HashtagCommands.addMapper(
            (list) => ({
                type: "all",
                operationType: list[0] as "pause" | "resume" | "stop",
            }),
            {
                name: "Pause/Resume/Stop all sounds",
                description: `Pauses, resumes, or stops all active sounds at once.

\`\`\`ink
# pause all sounds
# resume all sounds
# stop all sounds
\`\`\``,
                validation: z.tuple([
                    z.enum(["pause", "resume", "stop"]),
                    z.literal("all"),
                    z.enum(["sounds", "sound"]),
                ]),
            },
        );

        HashtagCommands.addMapper(
            (list) => ({
                type: "sound",
                operationType: "pause",
                alias: list[2],
            }),
            {
                name: "Pause sound",
                description: `Pauses the sound identified by its alias.

\`\`\`ink
# pause sound <alias>
\`\`\``,
                validation: z.tuple([z.literal("pause"), z.literal("sound"), z.string()]),
            },
        );

        HashtagCommands.addMapper(
            (list) => ({
                type: "channel",
                operationType: "pause",
                alias: list[2],
            }),
            {
                name: "Pause channel",
                description: `Pauses the audio channel identified by its alias.

\`\`\`ink
# pause channel <alias>
\`\`\``,
                validation: z.tuple([z.literal("pause"), z.literal("channel"), z.string()]),
            },
        );

        HashtagCommands.addMapper(
            (list) => ({
                type: "sound",
                operationType: "resume",
                alias: list[2],
            }),
            {
                name: "Resume sound",
                description: `Resumes the sound identified by its alias.

\`\`\`ink
# resume sound <alias>
\`\`\``,
                validation: z.tuple([z.literal("resume"), z.literal("sound"), z.string()]),
            },
        );

        HashtagCommands.addMapper(
            (list) => ({
                type: "channel",
                operationType: "resume",
                alias: list[2],
            }),
            {
                name: "Resume channel",
                description: `Resumes the audio channel identified by its alias.

\`\`\`ink
# resume channel <alias>
\`\`\``,
                validation: z.tuple([z.literal("resume"), z.literal("channel"), z.string()]),
            },
        );

        HashtagCommands.addMapper(
            (list) => ({
                type: "sound",
                operationType: "stop",
                alias: list[2],
            }),
            {
                name: "Stop sound",
                description: `Stops the sound identified by its alias.

\`\`\`ink
# stop sound <alias>
\`\`\``,
                validation: z.tuple([z.literal("stop"), z.literal("sound"), z.string()]),
            },
        );

        HashtagCommands.addMapper(
            (list) => ({
                type: "sound",
                operationType: "stop",
                alias: list[2],
            }),
            {
                name: "Remove sound",
                description: `Removes (stops) the sound identified by its alias.

\`\`\`ink
# remove sound <alias>
\`\`\``,
                deprecated: true,
                validation: z.tuple([z.literal("remove"), z.literal("sound"), z.string()]),
            },
        );

        HashtagCommands.addMapper(
            (list) => ({
                type: "sound",
                operationType: "edit",
                alias: list[2],
                props: HashtagCommands.convertListStringToObj(list.slice(3)),
            }),
            {
                name: "Edit sound",
                description: `Edits the properties of a sound identified by its alias.

\`\`\`ink
# edit sound <alias> [<key> <value> …]
\`\`\``,
                validation: z
                    .tuple([z.literal("edit"), z.literal("sound"), z.string()])
                    .rest(z.string())
                    .refine((arr) => (arr.length - 3) % 2 === 0),
            },
        );

        HashtagCommands.addMapper(
            (list) => {
                const alias = list[2];
                const op: PixiVNJsonOperation = {
                    type: "sound",
                    operationType: "play",
                    alias,
                    url: alias,
                };
                if (list.length > 3) {
                    const props = HashtagCommands.convertListStringToObj(list.slice(3)) as Record<
                        string,
                        unknown
                    >;
                    if ("source" in props && typeof props.source === "string") {
                        op.url = props.source;
                        delete props.source;
                    }
                    if (Object.keys(props).length > 0) {
                        op.props = props;
                    }
                }
                return op;
            },
            {
                name: "Play sound",
                description: `Plays a sound using its alias as the URL, with optional key/value properties. Pass \`source <value>\` among the key/value properties to use a different URL than the alias.

\`\`\`ink
# play sound <alias> [<key> <value> …]
# play sound <alias> source <url> [<key> <value> …]
\`\`\``,
                validation: aliasOrSourceSchema("play", "sound", options.assetAliasIds).refine(
                    (arr) => (arr.length - 3) % 2 === 0,
                ),
            },
        );

        HashtagCommands.addMapper(
            (list) => {
                const alias = list[2];
                const url = list[3];
                const op: PixiVNJsonOperation = {
                    type: "sound",
                    operationType: "play",
                    alias,
                    url,
                };
                if (list.length > 4) {
                    op.props = HashtagCommands.convertListStringToObj(list.slice(4));
                }
                return op;
            },
            {
                name: "Play sound with source",
                deprecated: true,
                description: `**Deprecated**: use \`# play sound <alias> source <url> [<key> <value> …]\` instead, passing the URL as a \`source\` key/value property rather than as a positional argument.

Plays a sound with an explicit source URL and optional key/value properties.

\`\`\`ink
# play sound <alias> <source> [<key> <value> …]
\`\`\`
`,
                validation: z
                    .tuple([
                        z.literal("play"),
                        z.literal("sound"),
                        z.string(),
                        idSchema(options.assetAliasIds),
                    ])
                    .rest(z.string())
                    .refine((arr) => arr.length > 3 && (arr.length - 3) % 2 !== 0),
            },
        );
    }

    if (includeCanvas) {
        /**
         * Returns how many `{` a token opens minus how many `}` it closes, ignoring braces inside
         * quoted strings.
         */
        function curlyBracketsBalance(token: string): number {
            let balance = 0;
            let quote: string | undefined;
            for (let i = 0; i < token.length; i++) {
                const char = token[i];
                if (quote) {
                    if (char === "\\") i++;
                    else if (char === quote) quote = undefined;
                } else if (char === '"' || char === "'" || char === "`") {
                    quote = char;
                } else if (char === "{") {
                    balance++;
                } else if (char === "}") {
                    balance--;
                }
            }
            return balance;
        }

        /**
         * Joins the tokens of an object value split across several tokens (`{`, `x:`, `1`, `}`)
         * into a single token. A complete block such as `{ "x": 1 }`, as already merged by
         * {@link HashtagCommands.convertTagTolist}, is kept as one token, and so are the tokens
         * after it.
         */
        function convertListStringToPropListForMapper(listParm: string[]): string[] {
            const list: string[] = [];
            let curlyBrackets = 0;
            let temp: string[] = [];
            for (const item of listParm) {
                if (curlyBrackets === 0 && !item.startsWith("{")) {
                    list.push(item);
                    continue;
                }
                temp.push(item);
                curlyBrackets += curlyBracketsBalance(item);
                if (curlyBrackets <= 0) {
                    list.push(temp.join(" "));
                    temp = [];
                    curlyBrackets = 0;
                }
            }
            if (temp.length > 0) {
                list.push(...temp);
            }
            return list;
        }

        function getTransitionForMapper(
            transitionType: string,
            propsList: string[],
        ): PixiVNJsonMediaTransiotions | undefined {
            if (!TRANSITION_TYPES.includes(transitionType as PixiVNJsonMediaTransiotions["type"])) {
                return undefined;
            }
            const transition: PixiVNJsonMediaTransiotions = {
                type: transitionType as PixiVNJsonMediaTransiotions["type"],
            } as PixiVNJsonMediaTransiotions;
            if (propsList.length > 0) {
                try {
                    transition.props = HashtagCommands.convertListStringToObj(propsList);
                } catch (_) {}
            }
            return transition;
        }

        function getImageOrVideoShowOperationForMapper(
            type: "image" | "video",
            alias: string,
            list: string[],
        ): PixiVNJsonOperation | undefined {
            let url: string;
            let propList: string[];
            if (list.length % 2 === 0) {
                url = alias;
                propList = list;
            } else {
                url = list[0];
                propList = list.slice(1);
            }
            const op: PixiVNJsonOperation = {
                type,
                operationType: "show",
                alias,
                url,
            };
            if (propList.length > 0) {
                if (propList.includes("with") && propList.length > propList.indexOf("with") + 1) {
                    const transitionType = propList[propList.indexOf("with") + 1];
                    const transitionList = propList.slice(propList.indexOf("with") + 2);
                    propList = propList.slice(0, propList.indexOf("with"));
                    const transition = getTransitionForMapper(transitionType, transitionList);
                    if (transition !== undefined) {
                        op.transition = transition;
                    }
                }
                if (propList.length > 0) {
                    const props = HashtagCommands.convertListStringToObj(propList) as Record<
                        string,
                        unknown
                    >;
                    if ("source" in props && typeof props.source === "string") {
                        op.url = props.source;
                        delete props.source;
                    }
                    if (Object.keys(props).length > 0) {
                        op.props = props;
                    }
                }
            }
            return op;
        }

        function getTextShowOperationForMapper(
            alias: string,
            list: string[],
        ): PixiVNJsonOperation | undefined {
            let text: string;
            let propList: string[];
            if (list.length % 2 === 0) {
                text = alias;
                propList = list;
            } else {
                text = list[0];
                propList = list.slice(1);
            }
            const op: PixiVNJsonOperation = {
                type: "text",
                operationType: "show",
                alias,
                text,
            };
            if (propList.length > 0) {
                if (propList.includes("with") && propList.length > propList.indexOf("with") + 1) {
                    const transitionType = propList[propList.indexOf("with") + 1];
                    const transitionList = propList.slice(propList.indexOf("with") + 2);
                    propList = propList.slice(0, propList.indexOf("with"));
                    const transition = getTransitionForMapper(transitionType, transitionList);
                    if (transition !== undefined) {
                        op.transition = transition;
                    }
                }
                if (propList.length > 0) {
                    op.props = HashtagCommands.convertListStringToObj(propList);
                }
            }
            return op;
        }

        function getCanvasRemoveOperationForMapper(
            type: "image" | "video" | "canvaselement" | "text" | "imagecontainer",
            alias: string,
            list: string[],
        ): PixiVNJsonOperation | undefined {
            const op: PixiVNJsonOperation = {
                type,
                operationType: "remove",
                alias,
            };
            if (list.includes("with") && list.length > list.indexOf("with") + 1) {
                const transitionType = list[list.indexOf("with") + 1];
                const transitionList = list.slice(list.indexOf("with") + 2);
                const transition = getTransitionForMapper(transitionType, transitionList);
                if (transition !== undefined) {
                    op.transition = transition;
                }
            }
            return op;
        }

        function getImageContainerShowOperationForMapper(
            alias: string,
            list: string[],
        ): PixiVNJsonOperation | undefined {
            const removeExtraDoubleQuotesForMapper = (value: string): string => {
                if (value.startsWith('"') && value.endsWith('"')) {
                    return value.substring(1, value.length - 1);
                }
                if (value.startsWith("'") && value.endsWith("'")) {
                    return value.substring(1, value.length - 1);
                }
                if (value.startsWith("`") && value.endsWith("`")) {
                    return value.substring(1, value.length - 1);
                }
                return value;
            };
            // `[`/`]` are always standalone tokens (see `splitEdgeBrackets` in `convertTagTolist`).
            const startIndex = list.indexOf("[");
            const endIndex = list.indexOf("]", startIndex + 1);
            if (startIndex === -1 || endIndex === -1) {
                logger.error("Show imagecontainer must have a list of image ulrs", list);
                return undefined;
            }
            const urls = list.slice(startIndex + 1, endIndex);
            if (urls.length === 0) {
                logger.error("Show imagecontainer must have a list of image ulrs", list);
                return undefined;
            }
            const op: PixiVNJsonOperation = {
                type: "imagecontainer",
                operationType: "show",
                alias,
                urls: urls.map((item) => removeExtraDoubleQuotesForMapper(item)),
            };
            let propList = list.slice(endIndex + 1);
            if (propList.length > 0) {
                if (propList.includes("with") && propList.length > propList.indexOf("with") + 1) {
                    const transitionType = propList[propList.indexOf("with") + 1];
                    const transitionList = propList.slice(propList.indexOf("with") + 2);
                    propList = propList.slice(0, propList.indexOf("with"));
                    const transition = getTransitionForMapper(transitionType, transitionList);
                    if (transition !== undefined) {
                        op.transition = transition;
                    }
                }
                if (propList.length > 0) {
                    op.props = HashtagCommands.convertListStringToObj(propList);
                }
            }
            return op;
        }

        /**
         * Parses the tail of a `# show imagecontainer <alias> [ <url…> ] [<key> <value> …] [with …]`
         * command for validation. `fullList[3]` is expected to already be the literal `"["` token
         * (enforced by the mapper's `z.tuple` prefix), so the url list runs from index 4 up to the
         * matching `"]"`.
         */
        function splitImageContainerShowListForValidation(
            fullList: string[],
        ): { urls: string[]; beforeWith: string[]; afterWith: string[] } | undefined {
            const closeIndex = fullList.indexOf("]", 4);
            if (closeIndex === -1) {
                return undefined;
            }
            const urls = fullList.slice(4, closeIndex);
            const propList = fullList.slice(closeIndex + 1);
            const withIndex = propList.indexOf("with");
            if (withIndex === -1) {
                return { urls, beforeWith: propList, afterWith: [] };
            }
            return {
                urls,
                beforeWith: propList.slice(0, withIndex),
                afterWith: propList.slice(withIndex + 1),
            };
        }

        for (const effectType of EFFECT_TYPES) {
            HashtagCommands.addMapper(
                (list) =>
                    ({
                        alias: list[1],
                        type: effectType,
                        props: HashtagCommands.convertListStringToObj(list.slice(2)),
                    }) as PixiVNJsonCanvasEffect,
                {
                    name: effectDisplayName(effectType),
                    description: `Applies the ${effectType} effect to a canvas alias with optional key/value parameters.

\`\`\`ink
# ${effectType} <alias> [<key> <value> …]
\`\`\``,
                    validation: z
                        .tuple([z.literal(effectType), z.string()])
                        .rest(z.string())
                        .refine(
                            (arr) =>
                                HashtagCommands.groupKeyValueTokens(arr.slice(2)) !== undefined,
                        ),
                },
            );
        }

        HashtagCommands.addMapper(
            (list) => {
                const commandList = list.slice(2);
                const optionsIndex = commandList.indexOf("options");
                const animate: PixiVNJsonAnimate<ImageSprite> = {
                    alias: list[1],
                    type: "animate",
                    props: {
                        ...HashtagCommands.convertListStringToObj(
                            commandList.slice(0, optionsIndex),
                        ),
                        ...HashtagCommands.convertListStringToObj(
                            commandList.slice(optionsIndex + 1),
                        ),
                    },
                };
                return animate;
            },
            {
                name: "Animate with options",
                deprecated: true,
                description: `**Deprecated**: write the properties and the options together, without \`options\`: \`# animate <alias> [<key> <value> …]\`.

Animates a canvas alias: the properties to animate, then \`options\` and the options of the animation. All times are in seconds.

\`\`\`ink
# animate <alias> [<key> <value> …] options [<key> <value> …]
\`\`\``,
                validation: z
                    .tuple([z.literal("animate"), z.string()])
                    .rest(z.string())
                    .refine((arr) => {
                        const commandList = arr.slice(2);
                        const optionsIndex = commandList.indexOf("options");
                        return (
                            optionsIndex !== -1 &&
                            commandList.lastIndexOf("options") === optionsIndex &&
                            HashtagCommands.groupKeyValueTokens(
                                commandList.slice(0, optionsIndex),
                            ) !== undefined &&
                            HashtagCommands.groupKeyValueTokens(
                                commandList.slice(optionsIndex + 1),
                            ) !== undefined
                        );
                    }),
            },
        );

        HashtagCommands.addMapper(
            (list) => {
                const animate: PixiVNJsonAnimate<ImageSprite> = {
                    alias: list[1],
                    type: "animate",
                    props: HashtagCommands.convertListStringToObj(list.slice(2)),
                };
                return animate;
            },
            {
                name: "Animate",
                description: `Animates a canvas alias with Pixi'VN's Anime.js animations, like \`canvas.animate\`: the properties to animate and the options of the animation (\`duration\`, \`delay\`, \`ease\`, \`loop\`, \`id\`, ...) are key/value pairs of the same list. All times are in seconds.

\`\`\`ink
# animate <alias> [<key> <value> …]
\`\`\``,
                validation: z
                    .tuple([z.literal("animate"), z.string()])
                    .rest(z.string())
                    .refine((arr) => {
                        const pairs = HashtagCommands.groupKeyValueTokens(arr.slice(2));
                        return pairs !== undefined && pairs.every(([key]) => key !== "options");
                    }),
            },
        );

        HashtagCommands.addMapper(
            (list) => {
                const alias = list[2];
                const propsList = convertListStringToPropListForMapper(list.slice(3));
                return getImageOrVideoShowOperationForMapper("image", alias, propsList);
            },
            {
                name: "Show image",
                description: `Shows an image canvas element with optional key/value properties and transition effect. Pass \`source <value>\` among the key/value properties to use a different URL than the alias.

\`\`\`ink
# show image <alias> [<key> <value> …] [with dissolve|fade|movein|moveout|zoomin|zoomout|pushin|pushout|wipein|wipeout|irisin|irisout|splitin|splitout|blurin|blurout|pixelatein|pixelateout|flashin|flashout|glitchin|glitchout|twistin|twistout|warpin|warpout|ripplein|rippleout|noisedissolvein|noisedissolveout|tvin|tvout|pinchin|pinchout [<key> <value> …]]
# show image <alias> source <url> [<key> <value> …] [with dissolve|fade|movein|moveout|zoomin|zoomout|pushin|pushout|wipein|wipeout|irisin|irisout|splitin|splitout|blurin|blurout|pixelatein|pixelateout|flashin|flashout|glitchin|glitchout|twistin|twistout|warpin|warpout|ripplein|rippleout|noisedissolvein|noisedissolveout|tvin|tvout|pinchin|pinchout [<key> <value> …]]
\`\`\``,
                validation: aliasOrSourceSchema("show", "image", options.assetAliasIds),
            },
        );

        HashtagCommands.addMapper(
            (list) => {
                const alias = list[2];
                const propsList = convertListStringToPropListForMapper(list.slice(3));
                return getImageOrVideoShowOperationForMapper("image", alias, propsList);
            },
            {
                name: "Show image with source",
                deprecated: true,
                description: `**Deprecated**: use \`# show image <alias> source <url> [<key> <value> …]\` instead, passing the URL as a \`source\` key/value property rather than as a positional argument.

Shows an image canvas element with an explicit source URL, optional key/value properties, and transition effect.

\`\`\`ink
# show image <alias> <source> [<key> <value> …] [with dissolve|fade|movein|moveout|zoomin|zoomout|pushin|pushout|wipein|wipeout|irisin|irisout|splitin|splitout|blurin|blurout|pixelatein|pixelateout|flashin|flashout|glitchin|glitchout|twistin|twistout|warpin|warpout|ripplein|rippleout|noisedissolvein|noisedissolveout|tvin|tvout|pinchin|pinchout [<key> <value> …]]
\`\`\``,
                validation: z
                    .tuple([
                        z.literal("show"),
                        z.literal("image"),
                        z.string(),
                        idSchema(options.assetAliasIds),
                    ])
                    .rest(z.string()),
            },
        );

        const imageContainerUrlSchema = idSchema(options.assetAliasIds);

        HashtagCommands.addMapper(
            (list) =>
                getImageContainerShowOperationForMapper(
                    list[2],
                    convertListStringToPropListForMapper(list.slice(3)),
                ),
            {
                name: "Show imagecontainer",
                description: `Shows an image-container canvas element with a list of image URLs and optional key/value properties.

\`\`\`ink
# show imagecontainer <alias> [ <source1> <ursource2> … ] [<key> <value> …]
\`\`\``,
                validation: z
                    .tuple([
                        z.literal("show"),
                        z.literal("imagecontainer"),
                        z.string(),
                        z.literal("["),
                    ])
                    .rest(z.string())
                    .refine((arr) => {
                        const split = splitImageContainerShowListForValidation(arr);
                        if (split === undefined) {
                            return false;
                        }
                        return (
                            split.urls.length > 0 &&
                            split.urls.every(
                                (url) => imageContainerUrlSchema.safeParse(url).success,
                            ) &&
                            split.afterWith.length === 0 &&
                            split.beforeWith.length % 2 === 0
                        );
                    }),
            },
        );

        HashtagCommands.addMapper(
            (list) =>
                getImageContainerShowOperationForMapper(
                    list[2],
                    convertListStringToPropListForMapper(list.slice(3)),
                ),
            {
                name: "Show imagecontainer with transition",
                description: `Shows an image-container canvas element with a list of image URLs, optional properties, and a transition effect.

\`\`\`ink
# show imagecontainer <alias> [ <ursource1> <source2> … ] [<key> <value> …] with dissolve|fade|movein|moveout|zoomin|zoomout|pushin|pushout|wipein|wipeout|irisin|irisout|splitin|splitout|blurin|blurout|pixelatein|pixelateout|flashin|flashout|glitchin|glitchout|twistin|twistout|warpin|warpout|ripplein|rippleout|noisedissolvein|noisedissolveout|tvin|tvout|pinchin|pinchout
\`\`\``,
                validation: z
                    .tuple([
                        z.literal("show"),
                        z.literal("imagecontainer"),
                        z.string(),
                        z.literal("["),
                    ])
                    .rest(z.string())
                    .refine((arr) => {
                        const split = splitImageContainerShowListForValidation(arr);
                        if (split === undefined) {
                            return false;
                        }
                        return (
                            split.urls.length > 0 &&
                            split.urls.every(
                                (url) => imageContainerUrlSchema.safeParse(url).success,
                            ) &&
                            split.afterWith.length === 1 &&
                            split.beforeWith.length % 2 === 0
                        );
                    }),
            },
        );

        HashtagCommands.addMapper(
            (list) =>
                getImageContainerShowOperationForMapper(
                    list[2],
                    convertListStringToPropListForMapper(list.slice(3)),
                ),
            {
                name: "Show imagecontainer with transition and props",
                description: `Shows an image-container canvas element with a list of image URLs, optional properties, a transition effect, and transition key/value properties.

\`\`\`ink
# show imagecontainer <alias> [ <url1> <url2> … ] [<key> <value> …] with dissolve|fade|movein|moveout|zoomin|zoomout|pushin|pushout|wipein|wipeout|irisin|irisout|splitin|splitout|blurin|blurout|pixelatein|pixelateout|flashin|flashout|glitchin|glitchout|twistin|twistout|warpin|warpout|ripplein|rippleout|noisedissolvein|noisedissolveout|tvin|tvout|pinchin|pinchout <key> <value> …
\`\`\``,
                validation: z
                    .tuple([
                        z.literal("show"),
                        z.literal("imagecontainer"),
                        z.string(),
                        z.literal("["),
                    ])
                    .rest(z.string())
                    .refine((arr) => {
                        const split = splitImageContainerShowListForValidation(arr);
                        if (split === undefined) {
                            return false;
                        }
                        return (
                            split.urls.length > 0 &&
                            split.urls.every(
                                (url) => imageContainerUrlSchema.safeParse(url).success,
                            ) &&
                            split.afterWith.length > 1 &&
                            (split.afterWith.length - 1) % 2 === 0 &&
                            split.beforeWith.length % 2 === 0
                        );
                    }),
            },
        );

        HashtagCommands.addMapper(
            (list) => {
                const alias = list[2];
                const propsList = convertListStringToPropListForMapper(list.slice(3));
                return getImageOrVideoShowOperationForMapper("video", alias, propsList);
            },
            {
                name: "Show video",
                description: `Shows a video canvas element with optional key/value properties and transition effect. Pass \`source <value>\` among the key/value properties to use a different URL than the alias.

\`\`\`ink
# show video <alias> [<key> <value> …] [with dissolve|fade|movein|moveout|zoomin|zoomout|pushin|pushout|wipein|wipeout|irisin|irisout|splitin|splitout|blurin|blurout|pixelatein|pixelateout|flashin|flashout|glitchin|glitchout|twistin|twistout|warpin|warpout|ripplein|rippleout|noisedissolvein|noisedissolveout|tvin|tvout|pinchin|pinchout [<key> <value> …]]
# show video <alias> source <url> [<key> <value> …] [with dissolve|fade|movein|moveout|zoomin|zoomout|pushin|pushout|wipein|wipeout|irisin|irisout|splitin|splitout|blurin|blurout|pixelatein|pixelateout|flashin|flashout|glitchin|glitchout|twistin|twistout|warpin|warpout|ripplein|rippleout|noisedissolvein|noisedissolveout|tvin|tvout|pinchin|pinchout [<key> <value> …]]
\`\`\``,
                validation: aliasOrSourceSchema("show", "video", options.assetAliasIds),
            },
        );

        HashtagCommands.addMapper(
            (list) => {
                const alias = list[2];
                const propsList = convertListStringToPropListForMapper(list.slice(3));
                return getImageOrVideoShowOperationForMapper("video", alias, propsList);
            },
            {
                name: "Show video with source",
                deprecated: true,
                description: `**Deprecated**: use \`# show video <alias> source <url> [<key> <value> …]\` instead, passing the URL as a \`source\` key/value property rather than as a positional argument.

Shows a video canvas element with an explicit source URL, optional key/value properties, and transition effect.

\`\`\`ink
# show video <alias> <source> [<key> <value> …] [with dissolve|fade|movein|moveout|zoomin|zoomout|pushin|pushout|wipein|wipeout|irisin|irisout|splitin|splitout|blurin|blurout|pixelatein|pixelateout|flashin|flashout|glitchin|glitchout|twistin|twistout|warpin|warpout|ripplein|rippleout|noisedissolvein|noisedissolveout|tvin|tvout|pinchin|pinchout [<key> <value> …]]
\`\`\``,
                validation: z
                    .tuple([
                        z.literal("show"),
                        z.literal("video"),
                        z.string(),
                        idSchema(options.assetAliasIds),
                    ])
                    .rest(z.string()),
            },
        );

        HashtagCommands.addMapper(
            (list) => {
                const alias = list[2];
                return getTextShowOperationForMapper(alias, list.slice(3));
            },
            {
                name: "Show text",
                description: `Shows a text canvas element with optional text content, key/value properties, and transition effect.

\`\`\`ink
# show text <alias> [<text>] [<key> <value> …] [with dissolve|fade|movein|moveout|zoomin|zoomout|pushin|pushout|wipein|wipeout|irisin|irisout|splitin|splitout|blurin|blurout|pixelatein|pixelateout|flashin|flashout|glitchin|glitchout|twistin|twistout|warpin|warpout|ripplein|rippleout|noisedissolvein|noisedissolveout|tvin|tvout|pinchin|pinchout [<key> <value> …]]
\`\`\``,
                validation: z
                    .tuple([z.literal("show"), z.literal("text"), z.string()])
                    .rest(z.string()),
            },
        );

        HashtagCommands.addMapper(
            (list) => {
                const alias = list[2];
                const propsList = convertListStringToPropListForMapper(list.slice(3));
                return getCanvasRemoveOperationForMapper("image", alias, propsList);
            },
            {
                name: "Remove image",
                description: `Removes an image canvas element with an optional transition effect.

\`\`\`ink
# remove image <alias> [with dissolve|fade|movein|moveout|zoomin|zoomout|pushin|pushout|wipein|wipeout|irisin|irisout|splitin|splitout|blurin|blurout|pixelatein|pixelateout|flashin|flashout|glitchin|glitchout|twistin|twistout|warpin|warpout|ripplein|rippleout|noisedissolvein|noisedissolveout|tvin|tvout|pinchin|pinchout [<key> <value> …]]
\`\`\``,
                validation: z
                    .tuple([z.literal("remove"), z.literal("image"), z.string()])
                    .rest(z.string()),
            },
        );

        HashtagCommands.addMapper(
            (list) => {
                const alias = list[2];
                const propsList = convertListStringToPropListForMapper(list.slice(3));
                return getCanvasRemoveOperationForMapper("video", alias, propsList);
            },
            {
                name: "Remove video",
                description: `Removes a video canvas element with an optional transition effect.

\`\`\`ink
# remove video <alias> [with dissolve|fade|movein|moveout|zoomin|zoomout|pushin|pushout|wipein|wipeout|irisin|irisout|splitin|splitout|blurin|blurout|pixelatein|pixelateout|flashin|flashout|glitchin|glitchout|twistin|twistout|warpin|warpout|ripplein|rippleout|noisedissolvein|noisedissolveout|tvin|tvout|pinchin|pinchout [<key> <value> …]]
\`\`\``,
                validation: z
                    .tuple([z.literal("remove"), z.literal("video"), z.string()])
                    .rest(z.string()),
            },
        );

        HashtagCommands.addMapper(
            (list) => {
                const alias = list[2];
                const propsList = convertListStringToPropListForMapper(list.slice(3));
                return getCanvasRemoveOperationForMapper("canvaselement", alias, propsList);
            },
            {
                name: "Remove canvas element",
                description: `Removes a canvas element with an optional transition effect.

\`\`\`ink
# remove canvaselement <alias> [with dissolve|fade|movein|moveout|zoomin|zoomout|pushin|pushout|wipein|wipeout|irisin|irisout|splitin|splitout|blurin|blurout|pixelatein|pixelateout|flashin|flashout|glitchin|glitchout|twistin|twistout|warpin|warpout|ripplein|rippleout|noisedissolvein|noisedissolveout|tvin|tvout|pinchin|pinchout [<key> <value> …]]
\`\`\``,
                validation: z
                    .tuple([z.literal("remove"), z.literal("canvaselement"), z.string()])
                    .rest(z.string()),
            },
        );

        HashtagCommands.addMapper(
            (list) => {
                const alias = list[2];
                const propsList = convertListStringToPropListForMapper(list.slice(3));
                return getCanvasRemoveOperationForMapper("text", alias, propsList);
            },
            {
                name: "Remove text",
                description: `Removes a text canvas element with an optional transition effect.

\`\`\`ink
# remove text <alias> [with dissolve|fade|movein|moveout|zoomin|zoomout|pushin|pushout|wipein|wipeout|irisin|irisout|splitin|splitout|blurin|blurout|pixelatein|pixelateout|flashin|flashout|glitchin|glitchout|twistin|twistout|warpin|warpout|ripplein|rippleout|noisedissolvein|noisedissolveout|tvin|tvout|pinchin|pinchout [<key> <value> …]]
\`\`\``,
                validation: z
                    .tuple([z.literal("remove"), z.literal("text"), z.string()])
                    .rest(z.string()),
            },
        );

        HashtagCommands.addMapper(
            (list) => {
                const alias = list[2];
                const propsList = convertListStringToPropListForMapper(list.slice(3));
                return getCanvasRemoveOperationForMapper("imagecontainer", alias, propsList);
            },
            {
                name: "Remove imagecontainer",
                description: `Removes an image-container canvas element with an optional transition effect.

\`\`\`ink
# remove imagecontainer <alias> [with dissolve|fade|movein|moveout|zoomin|zoomout|pushin|pushout|wipein|wipeout|irisin|irisout|splitin|splitout|blurin|blurout|pixelatein|pixelateout|flashin|flashout|glitchin|glitchout|twistin|twistout|warpin|warpout|ripplein|rippleout|noisedissolvein|noisedissolveout|tvin|tvout|pinchin|pinchout [<key> <value> …]]
\`\`\``,
                validation: z
                    .tuple([z.literal("remove"), z.literal("imagecontainer"), z.string()])
                    .rest(z.string()),
            },
        );

        HashtagCommands.addMapper(
            () => ({
                type: "canvas",
                operationType: "clear",
            }),
            {
                name: "Clear canvas",
                description: `Removes every element currently on the canvas.

\`\`\`ink
# clear canvas
\`\`\``,
                validation: z.tuple([z.literal("clear"), z.literal("canvas")]),
            },
        );

        HashtagCommands.addMapper(
            (list) => ({
                type: "image",
                operationType: "edit",
                alias: list[2],
                props: HashtagCommands.convertListStringToObj(list.slice(3)),
            }),
            {
                name: "Edit image",
                description: `Edits the properties of an image canvas element identified by its alias.

\`\`\`ink
# edit image <alias> [<key> <value> …]
\`\`\``,
                validation: z
                    .tuple([z.literal("edit"), z.literal("image"), z.string()])
                    .rest(z.string()),
            },
        );

        HashtagCommands.addMapper(
            (list) => ({
                type: "imagecontainer",
                operationType: "edit",
                alias: list[2],
                props: HashtagCommands.convertListStringToObj(list.slice(3)),
            }),
            {
                name: "Edit imagecontainer",
                description: `Edits the properties of an image-container canvas element identified by its alias.

\`\`\`ink
# edit imagecontainer <alias> [<key> <value> …]
\`\`\``,
                validation: z
                    .tuple([z.literal("edit"), z.literal("imagecontainer"), z.string()])
                    .rest(z.string()),
            },
        );

        HashtagCommands.addMapper(
            (list) => ({
                type: "canvaselement",
                operationType: "edit",
                alias: list[2],
                props: HashtagCommands.convertListStringToObj(list.slice(3)),
            }),
            {
                name: "Edit canvas element",
                description: `Edits the properties of a canvas element identified by its alias.

\`\`\`ink
# edit canvaselement <alias> [<key> <value> …]
\`\`\``,
                validation: z
                    .tuple([z.literal("edit"), z.literal("canvaselement"), z.string()])
                    .rest(z.string()),
            },
        );

        HashtagCommands.addMapper(
            (list) => ({
                type: "video",
                operationType: "edit",
                alias: list[2],
                props: HashtagCommands.convertListStringToObj(list.slice(3)),
            }),
            {
                name: "Edit video",
                description: `Edits the properties of a video canvas element identified by its alias.

\`\`\`ink
# edit video <alias> [<key> <value> …]
\`\`\``,
                validation: z
                    .tuple([z.literal("edit"), z.literal("video"), z.string()])
                    .rest(z.string()),
            },
        );

        HashtagCommands.addMapper(
            (list) => ({
                type: "text",
                operationType: "edit",
                alias: list[2],
                props: HashtagCommands.convertListStringToObj(list.slice(3)),
            }),
            {
                name: "Edit text",
                description: `Edits the properties of a text canvas element identified by its alias.

\`\`\`ink
# edit text <alias> [<key> <value> …]
\`\`\``,
                validation: z
                    .tuple([z.literal("edit"), z.literal("text"), z.string()])
                    .rest(z.string()),
            },
        );
    }

    if (includeNarration) {
        HashtagCommands.addMapper(
            (_list) => ({
                type: "input",
                operationType: "request",
            }),
            {
                name: "Request input",
                description: `Requests player input without any additional constraints.

\`\`\`ink
# request input
\`\`\``,
                validation: z.tuple([z.literal("request"), z.literal("input")]),
            },
        );

        HashtagCommands.addMapper(
            (list) => {
                const op: PixiVNJsonOperation = {
                    type: "input",
                    operationType: "request",
                };
                try {
                    const props = HashtagCommands.convertListStringToObj(list.slice(2)) as Record<
                        string,
                        unknown
                    >;
                    if ("type" in props && typeof props.type === "string") {
                        op.valueType = props.type;
                    }
                    if ("default" in props) {
                        op.defaultValue = props.default;
                    }
                } catch (_) {}
                return op;
            },
            {
                name: "Request input with params",
                description: `Requests player input with optional key/value parameters (e.g. type, default).

\`\`\`ink
# request input <key> <value> [<key> <value> …]
# request input type number default 18
\`\`\``,
                validation: z
                    .tuple([z.literal("request"), z.literal("input")])
                    .rest(z.string())
                    .refine((arr) => arr.length > 2 && (arr.length - 2) % 2 === 0),
            },
        );
    }
}
