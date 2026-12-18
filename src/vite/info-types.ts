import type { InkValidationInfo } from "@/parser/types";

export type { InkHashtagCommandInfo, InkValidationInfo } from "@drincs/pixi-vn-ink/parser";

/**
 * Serializable representation of a registered {@link TextReplaces} handler,
 * as exposed by the pixi-vn-ink Vite dev-server API.
 *
 * Instances of this type are returned by
 * `GET /__pixi-vn-ink/text-replaces`
 * and accepted by
 * `POST /__pixi-vn-ink/text-replaces`.
 *
 * @see https://pixi-vn.com/ink#vite-plugin
 */
export interface InkTextReplaceInfo {
    /**
     * Unique name that identifies the handler.
     * Matches {@link ReplaceHandlerOptions.name}.
     */
    name: string;
    /**
     * Human-readable description of what the handler does.
     * Matches {@link ReplaceHandlerOptions.description}.
     */
    description?: string;
    /**
     * Serializable form of {@link ReplaceHandlerOptions.validation}.
     */
    validation: InkValidationInfo;
    /**
     * When the handler runs relative to the translation step.
     * Matches {@link ReplaceHandlerOptions.type}.
     * @default "before-translation"
     */
    type?: "before-translation" | "after-translation";
}

/**
 * Static information about a running `@drincs/pixi-vn-ink` instance, as returned by
 * `GET /__pixi-vn-ink/info`.
 *
 * @see https://pixi-vn.com/ink#vite-plugin
 */
export interface InkLibraryInfo {
    /**
     * This `@drincs/pixi-vn-ink` package's own version (from its `package.json`).
     */
    version: string;
    /**
     * The JSON Schema URL (`PIXIVNJSON_SCHEMA_URL` from `@drincs/pixi-vn-json/constants`)
     * embedded as `$schema` in every exported `PixiVNJson` document.
     */
    schemaUrl: string;
}

export interface InkBranchEdge {
    from: string;
    file: string;
    /** Zero-based step index in the compiled PixiVN label. */
    step: number;
    kind: "choice" | "jump" | "call";
    /** A literal label ID, or null if the target is evaluated at runtime. */
    to: string | null;
    /** Whether the edge is inside a compiled conditional branch or alternative. */
    conditional: boolean;
    resolution: "ink" | "dynamic" | "unresolved";
}

/** JSON response from GET /__pixi-vn-ink/branch-map. File paths are relative to the Vite root. */
export interface InkBranchMap {
    labels: { id: string; file: string }[];
    edges: InkBranchEdge[];
    /** Files that could not be read or converted. */
    failedFiles: string[];
}
