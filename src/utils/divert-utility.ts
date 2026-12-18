import { CHOISE_LABEL_KEY_SEPARATOR } from "@/constant";

export function resolveRelativeDiverts<T extends unknown[]>(root: T): T {
    function visit(container: unknown[], path: string[]): unknown[] {
        return container.map((item, index) => {
            if (Array.isArray(item)) {
                const metadata: unknown = item.at(-1);
                const name =
                    metadata && typeof metadata === "object" && "#n" in metadata
                        ? String(metadata["#n"])
                        : String(index);
                return visit(item, [...path, name]);
            }
            if (!item || typeof item !== "object") {
                return item;
            }

            return Object.fromEntries(
                Object.entries(item).map(([key, value]) => {
                    if (Array.isArray(value)) {
                        return [key, visit(value, [...path, key])];
                    }
                    if (
                        (key !== "->" && key !== "->t->") ||
                        ("var" in item && item.var) ||
                        typeof value !== "string" ||
                        !value.startsWith(".^")
                    ) {
                        return [key, value];
                    }

                    // The first parent component leaves the divert itself. Further
                    // components climb the Ink containers, including anonymous ones.
                    const target = [...path];
                    for (const component of value.split(".").slice(2)) {
                        if (component === "^") {
                            target.pop();
                        } else {
                            target.push(component);
                        }
                    }
                    // Keep the mapper's existing handling of internal weave paths.
                    const isNamedTarget = target.every(
                        (part) => /^\w+$/.test(part) && !/^\d+$/.test(part),
                    );
                    return [key, target.length && isNamedTarget ? target.join(".") : value];
                }),
            );
        });
    }

    return visit(root, []) as T;
}

export function getLabelByStandardDivert(divertName: string, labelKey: string): string | undefined {
    // .^.^.10.s
    if (divertName.endsWith(".s")) {
        return;
    }

    // start.0.g-1
    if (new RegExp(/.*\.[0-9]+\..*$/).test(divertName)) {
        // remove .number. with regex
        const items = divertName.split(".").filter((item) => {
            return !item.match(/^[0-9]+$/);
        });
        divertName = items.join(".");
        if (!divertName.startsWith(".")) {
            return divertName.replaceAll(".", CHOISE_LABEL_KEY_SEPARATOR);
        }
    }

    // start_|_g-0
    if (!new RegExp(/^\.\^.*$/).test(divertName) && divertName.includes("g-")) {
        const list = divertName.split("g-");
        return (
            getLabelByStandardDivertInternal(labelKey) +
            CHOISE_LABEL_KEY_SEPARATOR +
            "g-" +
            list[list.length - 1]
        );
    }

    let counter = 0;

    while (new RegExp(/^\.\^.*$/).test(divertName)) {
        counter++;
        divertName = divertName.substring(2);
    }
    counter = counter - 1;

    if (
        // if there are a sub label "=label"
        new RegExp(/^\..*$/).test(divertName) &&
        labelKey
    ) {
        const endOfLabel = divertName.substring(1);
        return (
            getLabelByStandardDivertInternal(labelKey, counter) +
            CHOISE_LABEL_KEY_SEPARATOR +
            endOfLabel.replaceAll(".", CHOISE_LABEL_KEY_SEPARATOR)
        );
    }
    return (
        divertName.replaceAll(".", CHOISE_LABEL_KEY_SEPARATOR) ||
        getLabelByStandardDivertInternal(labelKey, counter).replaceAll(
            ".",
            CHOISE_LABEL_KEY_SEPARATOR,
        )
    );
}

function getLabelByStandardDivertInternal(labelKey: string, counter: number = 0): string {
    const array = labelKey.split(CHOISE_LABEL_KEY_SEPARATOR);
    while (array.length > 1 && counter > 0) {
        const i = array.pop();
        if (i?.includes("g-")) {
            counter--;
        }
        counter--;
    }
    return array.join(CHOISE_LABEL_KEY_SEPARATOR);
}
