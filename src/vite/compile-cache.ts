import { InkCompiler } from "@/parser";
import type { CompileSharedType } from "@/parser/types";

type CompileResult = ReturnType<typeof InkCompiler.compile>;
type CompileShared = Omit<CompileSharedType, "textSource">;

/**
 * Remembers the last compilation of each `.ink` file.
 *
 * The dev server needs the same compilation several times (label ids, JSON export, `transform`,
 * HMR). Only the Ink compiler output is cached, because it depends on the source text alone. The
 * conversion to Pixi'VN JSON also depends on registered commands and characters, so it always runs.
 *
 * One entry per file is kept, so editing a file replaces its entry instead of adding one.
 */
export function createInkCompileCache() {
    const entries = new Map<
        string,
        { source: string; result: CompileResult; placeholders: CompileShared }
    >();

    return {
        compile(file: string, source: string, shared?: CompileShared): CompileResult {
            const key = file.replaceAll("\\", "/");
            let entry = entries.get(key);
            if (entry?.source !== source) {
                const placeholders: CompileShared = {
                    labelToRemove: [],
                    initialVarsToRemove: [],
                    functions: [],
                    enums: {},
                };
                entry = {
                    source,
                    result: InkCompiler.compile(source, placeholders),
                    placeholders,
                };
                entries.set(key, entry);
            }
            // The compiler reports the placeholders it added by filling `shared`.
            shared?.labelToRemove.push(...entry.placeholders.labelToRemove);
            shared?.initialVarsToRemove.push(...entry.placeholders.initialVarsToRemove);
            shared?.functions.push(...entry.placeholders.functions.map((fn) => ({ ...fn })));
            return { ...entry.result, issues: entry.result.issues.map((issue) => ({ ...issue })) };
        },
        delete(file: string): void {
            entries.delete(file.replaceAll("\\", "/"));
        },
    };
}
