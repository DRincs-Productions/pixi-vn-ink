import type { PixiVNJson } from "@drincs/pixi-vn-json/schema";
import type { InkBranchEdge, InkBranchMap } from "./info-types";

export function createInkBranchMap(
    stories: { file: string; story: PixiVNJson }[],
    failedFiles: string[],
): InkBranchMap {
    const labels = stories.flatMap(({ file, story }) =>
        Object.keys(story.labels ?? {}).map((id) => ({ id, file })),
    );
    const labelIds = new Set(labels.map(({ id }) => id));
    const edges: InkBranchEdge[] = [];

    function visit(
        node: unknown,
        source: { from: string; file: string; step: number },
        kind: InkBranchEdge["kind"] | undefined,
        conditional: boolean,
    ): void {
        if (Array.isArray(node)) {
            for (const item of node) visit(item, source, kind, conditional);
            return;
        }
        if (!node || typeof node !== "object") return;

        if (kind && "label" in node) {
            const to = typeof node.label === "string" ? node.label : null;
            edges.push({
                ...source,
                kind: kind === "jump" && "type" in node && node.type === "call" ? "call" : kind,
                to,
                conditional,
                resolution: to === null ? "dynamic" : labelIds.has(to) ? "ink" : "unresolved",
            });
        }

        if ("labelToOpen" in node) visit(node.labelToOpen, source, "jump", conditional);
        if ("choices" in node) visit(node.choices, source, "choice", conditional);
        if ("conditionalStep" in node) visit(node.conditionalStep, source, kind, true);
        if ("then" in node) visit(node.then, source, kind, true);
        if ("else" in node) visit(node.else, source, kind, true);
        if ("elements" in node) visit(node.elements, source, kind, true);
        if ("firstConditionalItem" in node) {
            visit(node.firstConditionalItem, source, kind, conditional);
        }
        if ("secondConditionalItem" in node) {
            visit(node.secondConditionalItem, source, kind, conditional);
        }
    }

    for (const { file, story } of stories) {
        for (const [from, steps] of Object.entries(story.labels ?? {})) {
            steps.forEach((value, step) => visit(value, { from, file, step }, undefined, false));
        }
    }

    return { labels, edges, failedFiles };
}
