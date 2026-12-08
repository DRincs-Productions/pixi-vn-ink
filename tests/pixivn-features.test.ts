import { convertInkToJson, convertJsonToInk } from "@/loader";
import { CharacterBaseModel, RegisteredCharacters } from "@drincs/pixi-vn";
import {
    type PixiVNJson,
    PIXIVNJSON_SCHEMA_URL,
    TextReplaces,
    translator,
} from "@drincs/pixi-vn-json";
import { expect, test } from "vitest";
import { convertOperation } from "./convertOperation";
import { expectJsonInkRoundTrip } from "./json-to-ink-utils";

test("Assign dialogue to a character", async () => {
    const alice = new CharacterBaseModel("alice", {
        name: "Alice",
    });
    RegisteredCharacters.add(alice);
    const expected: PixiVNJson = {
        $schema: PIXIVNJSON_SCHEMA_URL,
        labels: {
            start: [
                {
                    dialogue: {
                        character: "alice",
                        text: "Hello, world!",
                    },
                },
                {
                    end: "label_end",
                    goNextStep: true,
                },
            ],
        },
    };
    const res = convertInkToJson(`
=== start
alice: Hello, world!
-> DONE
`);
    expect(res).toEqual(expected);
    expectJsonInkRoundTrip(expected);
});

test("Assign dialogue to a character: double colons in a sentence", async () => {
    const james = new CharacterBaseModel("james", {
        name: "James",
    });
    RegisteredCharacters.add(james);
    const expected1: PixiVNJson = {
        $schema: PIXIVNJSON_SCHEMA_URL,
        labels: {
            start: [
                {
                    dialogue: {
                        character: "james",
                        text: "Well, I mean, you are kinda acting like a father. Like, I can totally see it: I'm the daughter, and you as my father, you want to make sure I'm going out with the right guy... or something...",
                    },
                },
                {
                    end: "label_end",
                    goNextStep: true,
                },
            ],
        },
    };
    const res = convertInkToJson(`
=== start ===
james: Well, I mean, you are kinda acting like a father. Like, I can totally see it: I'm the daughter, and you as my father, you want to make sure I'm going out with the right guy... or something...
-> DONE
`);
    expect(res).toEqual(expected1);
    expectJsonInkRoundTrip(expected1);
});

/**
 * Image
 */

test("show image", async () => {
    const expected1: PixiVNJson = {
        $schema: PIXIVNJSON_SCHEMA_URL,
        initialOperations: [
            {
                type: "value",
                storageOperationType: "set",
                storageType: "storage",
                key: "duration",
                value: 3,
            },
        ],
        labels: {
            start: [
                {
                    goNextStep: true,
                    operations: [
                        {
                            type: "image",
                            operationType: "show",
                            alias: "alias",
                            url: "alias",
                            $origin: "show image alias",
                        },
                    ],
                },
                {
                    goNextStep: true,
                    operations: [
                        {
                            type: "image",
                            operationType: "show",
                            alias: "bg",
                            url: "/image.png",
                            $origin: "show image bg /image.png",
                        },
                    ],
                },
                {
                    goNextStep: true,
                    operations: [
                        {
                            type: "image",
                            operationType: "show",
                            alias: "bg 2 alice",
                            url: "/image2.png",
                            $origin: 'show image "bg 2 alice" /image2.png',
                        },
                    ],
                },
                {
                    goNextStep: true,
                    operations: [
                        {
                            type: "image",
                            operationType: "show",
                            alias: "bg",
                            url: "/image.png",
                            transition: {
                                type: "dissolve",
                            },
                            $origin: "show image  bg '/image.png' with dissolve",
                        },
                    ],
                },
                {
                    goNextStep: true,
                    operations: [
                        {
                            type: "image",
                            operationType: "show",
                            alias: "bg",
                            url: "/image.png",
                            transition: {
                                type: "dissolve",
                                props: {
                                    duration: 3,
                                },
                            },
                            $origin: "show image bg /image.png  with dissolve duration 3",
                        },
                    ],
                },
                {
                    goNextStep: true,
                    operations: [
                        {
                            type: "operationtoconvert",
                            values: [
                                "show image bg `/image.png` x 10  with dissolve duration ",
                                {
                                    type: "ifelse",
                                    condition: {
                                        type: "value",
                                        storageType: "label",
                                        storageOperationType: "get",
                                        label: "start",
                                    },
                                    then: {
                                        type: "resulttocombine",
                                        combine: "cross",
                                        secondConditionalItem: [
                                            " ",
                                            {
                                                type: "value",
                                                storageOperationType: "get",
                                                storageType: "storage",
                                                key: "duration",
                                            },
                                            " ",
                                        ],
                                    },
                                    else: {
                                        type: "resulttocombine",
                                        combine: "cross",
                                        secondConditionalItem: [
                                            " ",
                                            {
                                                type: "stepswitch",
                                                elements: ["duration", " 0 == 0"],
                                                choiceType: "sequential",
                                                end: "lastItem",
                                                nestedId: "else",
                                            },
                                            " ",
                                        ],
                                    },
                                },
                            ],
                        },
                    ],
                },
                {
                    dialogue: "hello",
                },
                {
                    end: "label_end",
                    goNextStep: true,
                },
            ],
        },
    };
    const expected2: PixiVNJson = {
        $schema: PIXIVNJSON_SCHEMA_URL,
        initialOperations: [
            {
                type: "value",
                storageOperationType: "set",
                storageType: "storage",
                key: "duration",
                value: 3,
            },
        ],
        labels: {
            start: [
                {
                    goNextStep: true,
                    operations: [
                        {
                            type: "image",
                            operationType: "show",
                            alias: "alias",
                            url: "alias",
                        },
                    ],
                },
                {
                    goNextStep: true,
                    operations: [
                        {
                            type: "image",
                            operationType: "show",
                            alias: "bg",
                            url: "/image.png",
                        },
                    ],
                },
                {
                    goNextStep: true,
                    operations: [
                        {
                            type: "image",
                            operationType: "show",
                            alias: "bg 2 alice",
                            url: "/image2.png",
                        },
                    ],
                },
                {
                    goNextStep: true,
                    operations: [
                        {
                            type: "image",
                            operationType: "show",
                            alias: "bg",
                            url: "/image.png",
                            transition: {
                                type: "dissolve",
                            },
                        },
                    ],
                },
                {
                    goNextStep: true,
                    operations: [
                        {
                            type: "image",
                            operationType: "show",
                            alias: "bg",
                            url: "/image.png",
                            transition: {
                                type: "dissolve",
                                props: {
                                    duration: 3,
                                },
                            },
                        },
                    ],
                },
                {
                    goNextStep: true,
                    operations: [
                        {
                            type: "image",
                            operationType: "show",
                            alias: "bg",
                            url: "/image.png",
                            transition: {
                                type: "dissolve",
                                props: {
                                    duration: "ifelse",
                                },
                            },
                            props: {
                                x: 10,
                            },
                        },
                    ],
                },
                {
                    dialogue: "hello",
                },
                {
                    end: "label_end",
                    goNextStep: true,
                },
            ],
        },
    };
    const res = convertInkToJson(`
VAR duration = 3
=== start
#show image alias
#show image bg /image.png
# show image "bg 2 alice" /image2.png
# show image  bg '/image.png' with dissolve
#show image bg /image.png  with dissolve duration 3
#show image bg \`/image.png\` x 10  with dissolve duration {start: {duration} | {duration| 0 == 0} }
hello
-> DONE
`);
    expect(res).toEqual(expected1);
    await convertOperation(res);
    expect(res).toEqual(expected2);
    expectJsonInkRoundTrip(expected1);
});

test("edit image", async () => {
    const expected: PixiVNJson = {
        $schema: PIXIVNJSON_SCHEMA_URL,
        labels: {
            start: [
                {
                    goNextStep: true,
                    operations: [
                        {
                            type: "image",
                            operationType: "edit",
                            alias: "bg",
                            props: {
                                position: {
                                    x: -20.5,
                                    y: 30,
                                    test: "test } ' test",
                                    test2: "'",
                                },
                                visible: true,
                                cursor: "pointer",
                                alpha: 0.5,
                            },
                            $origin:
                                'edit image bg position { "x": -20.5, "y": 30, "test": "test \\} \' test", "test2": "\'" } visible true   cursor "pointer" alpha 0.5',
                        },
                    ],
                },
                {
                    dialogue: "hello",
                },
                {
                    end: "label_end",
                    goNextStep: true,
                },
            ],
        },
    };
    const res = convertInkToJson(`
=== start
#edit image bg position \\{ "x": -20.5, "y": 30, "test": "test \\\\\\} ' test", "test2": "'" \\} visible true   cursor "pointer" alpha 0.5 
hello
-> DONE
`);
    expect(res).toEqual(expected);
    expectJsonInkRoundTrip(expected);
});

test("remove image", async () => {
    const expected: PixiVNJson = {
        $schema: PIXIVNJSON_SCHEMA_URL,
        labels: {
            start: [
                {
                    goNextStep: true,
                    operations: [
                        {
                            type: "image",
                            operationType: "remove",
                            alias: "bg",
                            $origin: "remove image bg x 10 y 20",
                        },
                    ],
                },
                {
                    goNextStep: true,
                    operations: [
                        {
                            type: "image",
                            operationType: "remove",
                            alias: "bg",
                            $origin: "remove image bg",
                        },
                    ],
                },
                {
                    goNextStep: true,
                    operations: [
                        {
                            type: "image",
                            operationType: "remove",
                            alias: "bg 2",
                            $origin: 'remove image "bg 2"',
                        },
                    ],
                },
                {
                    goNextStep: true,
                    operations: [
                        {
                            type: "image",
                            operationType: "remove",
                            alias: "bg",
                            transition: {
                                type: "dissolve",
                            },
                            $origin: "remove image bg with dissolve",
                        },
                    ],
                },
                {
                    goNextStep: true,
                    operations: [
                        {
                            type: "image",
                            operationType: "remove",
                            alias: "bg",
                            transition: {
                                type: "dissolve",
                                props: {
                                    duration: 3,
                                },
                            },
                            $origin: "remove image bg with dissolve duration 3",
                        },
                    ],
                },
                {
                    goNextStep: true,
                    operations: [
                        {
                            type: "image",
                            operationType: "remove",
                            alias: "bg",
                            transition: {
                                type: "dissolve",
                                props: {
                                    duration: 5,
                                },
                            },
                            $origin:
                                'remove image bg "/image B.png" x 10 y 20 with dissolve duration 5',
                        },
                    ],
                },
                {
                    dialogue: "Hello",
                },
                {
                    end: "label_end",
                    goNextStep: true,
                },
            ],
        },
    };
    const res = convertInkToJson(`
=== start
#remove image bg x 10 y 20
#remove image bg
#remove image "bg 2"
#remove image bg with dissolve
#remove image bg with dissolve duration 3
#remove image bg "/image B.png" x 10 y 20 with dissolve duration 5
Hello
-> DONE
`);
    expect(res).toEqual(expected);
    expectJsonInkRoundTrip(expected);
});

test("effect image", async () => {
    const expected: PixiVNJson = {
        $schema: PIXIVNJSON_SCHEMA_URL,
        labels: {
            start: [
                {
                    goNextStep: true,
                    operations: [
                        {
                            alias: "bg",
                            type: "shake",
                            props: {},
                            $origin: "shake bg",
                        },
                    ],
                },
                {
                    goNextStep: true,
                    operations: [
                        {
                            alias: "bg",
                            type: "animate",
                            keyframes: {
                                angle: 90,
                            },
                            options: {},
                            $origin: "animate bg angle 90",
                        },
                    ],
                },
                {
                    goNextStep: true,
                    operations: [
                        {
                            alias: "bg",
                            type: "animate",
                            keyframes: {
                                x: 100,
                                y: 200,
                            },
                            options: {
                                duration: 3,
                            },
                            $origin: "animate bg x 100 y 200 options duration 3",
                        },
                    ],
                },
                {
                    operations: [
                        {
                            type: "dialogue",
                            operationType: "clean",
                            $origin: "pause",
                        },
                    ],
                },
                {
                    end: "label_end",
                    goNextStep: true,
                },
            ],
        },
    };
    const res = convertInkToJson(`
=== start
# shake bg
# animate bg angle 90
# animate bg x 100 y 200 options duration 3
# pause
-> DONE
`);
    expect(res).toEqual(expected);
    expectJsonInkRoundTrip(expected);
});

test("effect image with params", async () => {
    const expected: PixiVNJson = {
        $schema: PIXIVNJSON_SCHEMA_URL,
        labels: {
            start: [
                {
                    goNextStep: true,
                    operations: [
                        {
                            alias: "bg",
                            type: "shake",
                            props: { x: 10, y: 20 },
                            $origin: "shake bg x 10 y 20",
                        },
                    ],
                },
                {
                    goNextStep: true,
                    operations: [
                        {
                            alias: "bg",
                            type: "animate",
                            keyframes: {},
                            options: { duration: 0.5, spring: { bounce: 0.2 }, loop: true, loopDelay: 0.2 },
                            $origin: 'animate bg options duration 0.5 spring {"bounce":0.2} loop true loopDelay 0.2',
                        },
                    ],
                },
                {
                    end: "label_end",
                    goNextStep: true,
                },
            ],
        },
    };
    const res = convertInkToJson(`
=== start
# shake bg x 10 y 20
# animate bg options duration 0.5 spring \\{"bounce":0.2\\} loop true loopDelay 0.2
-> DONE
`);
    expect(res).toEqual(expected);
    expectJsonInkRoundTrip(expected);
});

/**
 * Video
 */
test("video", async () => {
    const expected: PixiVNJson = {
        $schema: PIXIVNJSON_SCHEMA_URL,
        labels: {
            start: [
                {
                    goNextStep: true,
                    operations: [
                        {
                            type: "video",
                            operationType: "show",
                            alias: "bg",
                            url: "/video A.mp4",
                            $origin: 'show video bg "/video A.mp4"',
                        },
                    ],
                },
                {
                    goNextStep: true,
                    operations: [
                        {
                            type: "video",
                            operationType: "pause",
                            alias: "bg",
                            $origin: "pause video bg",
                        },
                    ],
                },
                {
                    goNextStep: true,
                    operations: [
                        {
                            type: "video",
                            operationType: "resume",
                            alias: "bg",
                            $origin: "resume video bg",
                        },
                    ],
                },
                {
                    goNextStep: true,
                    operations: [
                        {
                            type: "video",
                            operationType: "remove",
                            alias: "bg",
                            $origin: "remove video bg",
                        },
                    ],
                },
                {
                    goNextStep: true,
                    operations: [
                        {
                            type: "video",
                            operationType: "remove",
                            alias: "bg",
                            $origin: "remove video bg x 1 y 2",
                        },
                    ],
                },
                {
                    goNextStep: true,
                    operations: [
                        {
                            type: "video",
                            operationType: "remove",
                            alias: "bg",
                            transition: {
                                type: "dissolve",
                                props: {
                                    duration: 2,
                                },
                            },
                            $origin:
                                'remove video bg "/video B.mp4" x 1 y 2 with dissolve duration 2',
                        },
                    ],
                },
                {
                    dialogue: "hello",
                },
                {
                    end: "label_end",
                    goNextStep: true,
                },
            ],
        },
    };
    const res = convertInkToJson(`
=== start
# show video bg "/video A.mp4"
# pause video bg
# resume video bg
# remove video bg
# remove video bg x 1 y 2
# remove video bg "/video B.mp4" x 1 y 2 with dissolve duration 2
hello
-> DONE
`);
    expect(res).toEqual(expected);
    expectJsonInkRoundTrip(expected);
});

test("remove canvaselement", async () => {
    const expected: PixiVNJson = {
        $schema: PIXIVNJSON_SCHEMA_URL,
        labels: {
            start: [
                {
                    goNextStep: true,
                    operations: [
                        {
                            type: "canvaselement",
                            operationType: "remove",
                            alias: "box",
                            $origin: "remove canvaselement box x 10 y 20",
                        },
                    ],
                },
                {
                    goNextStep: true,
                    operations: [
                        {
                            type: "canvaselement",
                            operationType: "remove",
                            alias: "box",
                            transition: {
                                type: "dissolve",
                            },
                            $origin: "remove canvaselement box x 10 y 20 with dissolve",
                        },
                    ],
                },
                {
                    goNextStep: true,
                    operations: [
                        {
                            type: "canvaselement",
                            operationType: "remove",
                            alias: "box",
                            transition: {
                                type: "dissolve",
                                props: {
                                    duration: 2,
                                },
                            },
                            $origin: "remove canvaselement box x 10 y 20 with dissolve duration 2",
                        },
                    ],
                },
                {
                    end: "label_end",
                    goNextStep: true,
                },
            ],
        },
    };
    const res = convertInkToJson(`
=== start
# remove canvaselement box x 10 y 20
# remove canvaselement box x 10 y 20 with dissolve
# remove canvaselement box x 10 y 20 with dissolve duration 2
-> DONE
`);
    expect(res).toEqual(expected);
    expectJsonInkRoundTrip(expected);
});

/**
 * ImageContainer
 */
test("imagecontainer", async () => {
    const expected1: PixiVNJson = {
        $schema: PIXIVNJSON_SCHEMA_URL,
        labels: {
            start: [
                {
                    goNextStep: true,
                    operations: [
                        {
                            type: "imagecontainer",
                            operationType: "show",
                            alias: "bg",
                            urls: ["/image A.png", "image"],
                            transition: {
                                type: "dissolve",
                            },
                            props: {
                                x: 10,
                                y: 20,
                            },
                            $origin: 'show imagecontainer bg ["/image A.png" image  ] x 10 y 20 with dissolve',
                        },
                    ],
                },
                {
                    goNextStep: true,
                    operations: [
                        {
                            type: "imagecontainer",
                            operationType: "remove",
                            alias: "bg",
                            $origin: "remove imagecontainer bg",
                        },
                    ],
                },
                {
                    goNextStep: true,
                    operations: [
                        {
                            type: "imagecontainer",
                            operationType: "remove",
                            alias: "bg",
                            $origin: "remove imagecontainer bg x 10 y 20",
                        },
                    ],
                },
                {
                    goNextStep: true,
                    operations: [
                        {
                            type: "imagecontainer",
                            operationType: "remove",
                            alias: "bg",
                            transition: {
                                type: "dissolve",
                                props: {
                                    duration: 2,
                                },
                            },
                            $origin: "remove imagecontainer bg x 10 y 20 with dissolve duration 2",
                        },
                    ],
                },
                {
                    dialogue: "hello",
                },
                {
                    end: "label_end",
                    goNextStep: true,
                },
            ],
        },
    };
    const expected2: PixiVNJson = {
        $schema: PIXIVNJSON_SCHEMA_URL,
        labels: {
            start: [
                {
                    operations: [
                        {
                            type: "imagecontainer",
                            operationType: "show",
                            alias: "bg",
                            urls: ["/image A.png", "image"],
                            transition: {
                                type: "dissolve",
                            },
                            props: {
                                x: 10,
                                y: 20,
                            },
                        },
                    ],
                    goNextStep: true,
                },
                {
                    operations: [
                        {
                            type: "imagecontainer",
                            operationType: "remove",
                            alias: "bg",
                        },
                    ],
                    goNextStep: true,
                },
                {
                    operations: [
                        {
                            type: "imagecontainer",
                            operationType: "remove",
                            alias: "bg",
                        },
                    ],
                    goNextStep: true,
                },
                {
                    operations: [
                        {
                            type: "imagecontainer",
                            operationType: "remove",
                            alias: "bg",
                            transition: {
                                type: "dissolve",
                                props: {
                                    duration: 2,
                                },
                            },
                        },
                    ],
                    goNextStep: true,
                },
                {
                    dialogue: "hello",
                },
                {
                    end: "label_end",
                    goNextStep: true,
                },
            ],
        },
    };
    const res = convertInkToJson(`
=== start
# show imagecontainer bg ["/image A.png" image  ] x 10 y 20 with dissolve
# remove imagecontainer bg
# remove imagecontainer bg x 10 y 20
# remove imagecontainer bg x 10 y 20 with dissolve duration 2
hello
-> DONE
`);
    expect(res).toEqual(expected1);
    await convertOperation(res);
    expect(res).toEqual(expected2);
    expectJsonInkRoundTrip(expected1);
});

/**
 * Regression test: hashtag commands whose syntax legitimately contains literal `[`/`]`
 * tokens (e.g. `show imagecontainer`'s url list) must be resolved eagerly into a normal
 * operation with `$origin`, exactly like bracket-free commands (e.g. `show text`). They must
 * NOT be deferred as `operationtoconvert`, which previously happened because the eager-probe
 * guard mistook the command's structural brackets for legacy `[key]` text-replacement syntax.
 */
test("show imagecontainer is resolved eagerly with $origin, not deferred as operationtoconvert", async () => {
    const res = convertInkToJson(`
=== start
# show imagecontainer james [m01-body m01-eyes-smile m01-mouth-neutral01] xAlign 0.5 yAlign 1
-> DONE
`);
    const step = res.labels.start[0];
    expect(step.operations?.[0]).toEqual({
        type: "imagecontainer",
        operationType: "show",
        alias: "james",
        urls: ["m01-body", "m01-eyes-smile", "m01-mouth-neutral01"],
        props: {
            xAlign: 0.5,
            yAlign: 1,
        },
        $origin:
            "show imagecontainer james [m01-body m01-eyes-smile m01-mouth-neutral01] xAlign 0.5 yAlign 1",
    });
    expectJsonInkRoundTrip(res);
});

/**
 * ImageContainer
 */
test("text", async () => {
    const expected: PixiVNJson = {
        $schema: PIXIVNJSON_SCHEMA_URL,
        labels: {
            start: [
                {
                    goNextStep: true,
                    operations: [
                        {
                            type: "text",
                            operationType: "show",
                            alias: "myText",
                            text: "myText",
                            transition: {
                                type: "dissolve",
                                props: {
                                    duration: 1,
                                },
                            },
                            props: {
                                x: 10,
                                y: 20,
                            },
                            $origin: "show text myText x 10 y 20 with dissolve duration 1",
                        },
                    ],
                },
                {
                    goNextStep: true,
                    operations: [
                        {
                            type: "text",
                            operationType: "show",
                            alias: "myText",
                            text: "Hello world",
                            transition: {
                                type: "dissolve",
                            },
                            props: {
                                x: 10,
                                y: 20,
                                style: {
                                    fontFamily: "Arial",
                                    dropShadow: {
                                        alpha: 0.8,
                                        angle: 2.1,
                                        blur: 4,
                                        color: "0x111111",
                                        distance: 10,
                                    },
                                    fill: "#ffffff",
                                    stroke: {
                                        color: "#004620",
                                        width: 12,
                                        join: "round",
                                    },
                                    fontSize: 60,
                                    fontWeight: "lighter",
                                },
                            },
                            $origin:
                                'show text myText "Hello world" x 10 y 20 style { fontFamily: "Arial", dropShadow: { alpha: 0.8, angle: 2.1, blur: 4, color: "0x111111", distance: 10, }, fill: "#ffffff", stroke: { color: "#004620", width: 12, join: "round" }, fontSize: 60, fontWeight: "lighter" } with dissolve',
                        },
                    ],
                },
                {
                    goNextStep: true,
                    operations: [
                        {
                            type: "text",
                            operationType: "remove",
                            alias: "myText",
                            $origin: "remove text myText",
                        },
                    ],
                },
                {
                    goNextStep: true,
                    operations: [
                        {
                            type: "text",
                            operationType: "remove",
                            alias: "myText",
                            $origin: "remove text myText x 10 y 20",
                        },
                    ],
                },
                {
                    goNextStep: true,
                    operations: [
                        {
                            type: "text",
                            operationType: "remove",
                            alias: "myText",
                            transition: {
                                type: "dissolve",
                                props: {
                                    duration: 2,
                                },
                            },
                            $origin: "remove text myText x 10 y 20 with dissolve duration 2",
                        },
                    ],
                },
                {
                    operations: [
                        {
                            type: "dialogue",
                            operationType: "clean",
                            $origin: "pause",
                        },
                    ],
                },
                {
                    end: "label_end",
                    goNextStep: true,
                },
            ],
        },
    };
    const res = convertInkToJson(`
=== start
# show text myText x 10 y 20 with dissolve duration 1
# show text myText "Hello world" x 10 y 20 style \\{ fontFamily: "Arial", dropShadow: \\{ alpha: 0.8, angle: 2.1, blur: 4, color: "0x111111", distance: 10, \\}, fill: "\\#ffffff", stroke: \\{ color: "\\#004620", width: 12, join: "round" \\}, fontSize: 60, fontWeight: "lighter" \\} with dissolve
# remove text myText
# remove text myText x 10 y 20
# remove text myText x 10 y 20 with dissolve duration 2
# pause
-> DONE
`);
    expect(res).toEqual(expected);
    expectJsonInkRoundTrip(expected);
});

/**
 * Sound
 */
test("sound", async () => {
    const expected: PixiVNJson = {
        $schema: PIXIVNJSON_SCHEMA_URL,
        labels: {
            start: [
                {
                    goNextStep: true,
                    operations: [
                        {
                            type: "sound",
                            operationType: "play",
                            alias: "bird",
                            url: "bird",
                            props: {
                                volume: 100,
                            },
                            $origin: "play sound bird volume 100",
                        },
                    ],
                },
                {
                    goNextStep: true,
                    operations: [
                        {
                            type: "sound",
                            operationType: "play",
                            alias: "bird",
                            url: "bird 2",
                            props: {
                                volume: 100,
                            },
                            $origin: 'play sound bird "bird 2" volume 100',
                        },
                    ],
                },
                {
                    goNextStep: true,
                    operations: [
                        {
                            type: "sound",
                            operationType: "pause",
                            alias: "bird",
                            $origin: "pause sound bird",
                        },
                    ],
                },
                {
                    goNextStep: true,
                    operations: [
                        {
                            type: "sound",
                            operationType: "resume",
                            alias: "bird",
                            $origin: "resume sound bird",
                        },
                    ],
                },
                {
                    goNextStep: true,
                    operations: [
                        {
                            type: "sound",
                            operationType: "stop",
                            alias: "bird",
                            $origin: "remove sound bird",
                        },
                    ],
                },
                {
                    goNextStep: true,
                    operations: [
                        {
                            type: "sound",
                            operationType: "edit",
                            alias: "bird",
                            props: {
                                volume: 100,
                            },
                            $origin: "edit sound bird volume 100",
                        },
                    ],
                },
                {
                    goNextStep: true,
                    operations: [
                        {
                            type: "sound",
                            operationType: "edit",
                            alias: "bird",
                            props: {
                                muted: true,
                            },
                            $origin: "edit sound bird muted true",
                        },
                    ],
                },
                {
                    goNextStep: true,
                    operations: [
                        {
                            type: "all",
                            operationType: "pause",
                            $origin: "pause all sounds",
                        },
                    ],
                },
                {
                    goNextStep: true,
                    operations: [
                        {
                            type: "all",
                            operationType: "resume",
                            $origin: "resume all sounds",
                        },
                    ],
                },
                {
                    dialogue: "Hello",
                },
                {
                    end: "label_end",
                    goNextStep: true,
                },
            ],
        },
    };
    const res = convertInkToJson(`
=== start
# play sound bird volume 100
# play sound bird "bird 2" volume 100
# pause sound bird
# resume sound bird
# remove sound bird
# edit sound bird volume 100
# edit sound bird muted true
# pause all sounds
# resume all sounds
Hello
-> DONE
`);
    expect(res).toEqual(expected);
    expectJsonInkRoundTrip(expected);
});

/**
 * Assets
 */
test("assets", async () => {
    const expected: PixiVNJson = {
        $schema: PIXIVNJSON_SCHEMA_URL,
        labels: {
            start: [
                {
                    goNextStep: true,
                    operations: [
                        {
                            type: "assets",
                            operationType: "load",
                            aliases: ["url1", "url2"],
                            $origin: "load assets url1 url2",
                        },
                    ],
                },
                {
                    dialogue: "hello",
                },
                {
                    end: "label_end",
                    goNextStep: true,
                },
            ],
        },
    };
    const res = convertInkToJson(`
=== start
# load assets url1 url2
hello
-> DONE
`);
    expect(res).toEqual(expected);
    expectJsonInkRoundTrip(expected);
});

/**
 * Input
 */
test("input", async () => {
    const expected: PixiVNJson = {
        $schema: PIXIVNJSON_SCHEMA_URL,
        labels: {
            start: [
                {
                    goNextStep: true,
                    operations: [
                        {
                            type: "input",
                            operationType: "request",
                            $origin: "request input",
                        },
                    ],
                },
                {
                    goNextStep: true,
                    operations: [
                        {
                            type: "input",
                            operationType: "request",
                            valueType: "number",
                            defaultValue: 0,
                            $origin: "request input type number default 0",
                        },
                    ],
                },
                {
                    operations: [
                        {
                            type: "dialogue",
                            operationType: "clean",
                            $origin: "pause",
                        },
                    ],
                },
                {
                    goNextStep: true,
                    operations: [
                        {
                            type: "input",
                            operationType: "request",
                            valueType: "array of string",
                            $origin: "request input  type 'array of string'",
                        },
                    ],
                },
                {
                    dialogue: "Hello",
                },
                {
                    end: "label_end",
                    goNextStep: true,
                },
            ],
        },
    };
    const res = convertInkToJson(`
=== start
# request input
# request input type number default 0
# pause
# request input  type 'array of string'
Hello
-> DONE
`);
    expect(res).toEqual(expected);
    expectJsonInkRoundTrip(expected);
});

/**
 * Replace
 */
test("replace", async () => {
    TextReplaces.add(
        (key) => {
            if (key === "john") {
                return "John";
            }
            if (key === "alice") {
                return "Alice";
            }
        },
        {
            name: "test replace",
            // all
            validation: "all",
        },
    );
    const res = translator.translate(`Hello [john], my name is [alice]`);
    expect(res).toEqual(`Hello John, my name is Alice`);
});

/**
 * markdown
 */
test("markdown", async () => {
    const expected: PixiVNJson = {
        $schema: PIXIVNJSON_SCHEMA_URL,
        labels: {
            start: [
                {
                    dialogue: "# Markdown Test \n",
                    glueEnabled: true,
                    goNextStep: true,
                },
                {
                    dialogue:
                        "Hello, this is a test of the markdown parser. Pixi'VN does not manage markdown, but you can implement a markdown parser to display text with markdown syntax. \n",
                    glueEnabled: true,
                    goNextStep: true,
                },
                {
                    dialogue:
                        "For example in React, you can use the library [react-markdown](https://www.npmjs.com/package/react-markdown). \n",
                    glueEnabled: true,
                    goNextStep: true,
                },
                {
                    dialogue: "## Colored Text \n",
                    glueEnabled: true,
                    goNextStep: true,
                },
                {
                    dialogue: '<span style="color:blue">some *blue* text</span>. \n',
                    glueEnabled: true,
                    goNextStep: true,
                },
                {
                    dialogue: '<span style="color:red">some *red* text</span>. \n',
                    glueEnabled: true,
                    goNextStep: true,
                },
                {
                    dialogue: '<span style="color:green">some *green* text</span>. \n',
                    glueEnabled: true,
                    goNextStep: true,
                },
                {
                    dialogue: "## Bold Text \n",
                    glueEnabled: true,
                    goNextStep: true,
                },
                {
                    dialogue: "**This is bold text.** \n",
                    glueEnabled: true,
                    goNextStep: true,
                },
                {
                    dialogue: "## Italic Text \n",
                    glueEnabled: true,
                    goNextStep: true,
                },
                {
                    dialogue: "*This is italic text.* \n",
                    glueEnabled: true,
                    goNextStep: true,
                },
                {
                    dialogue: "## Delete Text \n",
                    glueEnabled: true,
                    goNextStep: true,
                },
                {
                    dialogue: "~~This is deleted text.~~ \n",
                    glueEnabled: true,
                    goNextStep: true,
                },
                {
                    dialogue: "## Link Test \n",
                    glueEnabled: true,
                    goNextStep: true,
                },
                {
                    dialogue: "[Link to Google](https://www.google.com) \n",
                    glueEnabled: true,
                    goNextStep: true,
                },
                {
                    dialogue: "## H2 Test \n",
                    glueEnabled: true,
                    goNextStep: true,
                },
                {
                    dialogue: "### H3 Test \n",
                    glueEnabled: true,
                    goNextStep: true,
                },
                {
                    dialogue: "#### H4 Test \n",
                    glueEnabled: true,
                    goNextStep: true,
                },
                {
                    dialogue: "## Code Test \n",
                    glueEnabled: true,
                    goNextStep: true,
                },
                {
                    dialogue: "`Hello World` \n",
                    glueEnabled: true,
                    goNextStep: true,
                },
                {
                    dialogue: "```js \n",
                    glueEnabled: true,
                    goNextStep: true,
                },
                {
                    dialogue: 'console.log("Hello World") \n',
                    glueEnabled: true,
                    goNextStep: true,
                },
                {
                    dialogue: "``` \n",
                    glueEnabled: true,
                    goNextStep: true,
                },
                {
                    dialogue: "## List Test \n",
                    glueEnabled: true,
                    goNextStep: true,
                },
                {
                    dialogue: "- Item 1 \n",
                    glueEnabled: true,
                    goNextStep: true,
                },
                {
                    dialogue: "* Item 2 \n",
                    glueEnabled: true,
                    goNextStep: true,
                },
                {
                    dialogue: "- [x] Item 3 \n",
                    glueEnabled: true,
                    goNextStep: true,
                },
                {
                    dialogue: "## Table Test \n",
                    glueEnabled: true,
                    goNextStep: true,
                },
                {
                    dialogue: "| Header 1 | Header 2 | \n",
                    glueEnabled: true,
                    goNextStep: true,
                },
                {
                    dialogue: "| -------- | -------- | \n",
                    glueEnabled: true,
                    goNextStep: true,
                },
                {
                    dialogue: "| Cell 1   | Cell 2   | \n",
                    glueEnabled: true,
                    goNextStep: true,
                },
                {
                    dialogue: "## Separator Test \n",
                    glueEnabled: true,
                    goNextStep: true,
                },
                {
                    dialogue: "*** \n",
                    glueEnabled: true,
                    goNextStep: true,
                },
                {
                    dialogue: "Footer",
                },
                {
                    end: "label_end",
                    goNextStep: true,
                },
            ],
        },
    };
    const res = convertInkToJson(`
=== start
\\# Markdown Test \\\\n<>
Hello, this is a test of the markdown parser. Pixi'VN does not manage markdown, but you can implement a markdown parser to display text with markdown syntax. \\\\n<>

For example in React, you can use the library [react-markdown](https:\\/\\/www.npmjs.com/package/react-markdown). \\\\n<>

\\#\\# Colored Text \\\\n<>

<span style="color:blue">some *blue* text</span>. \\\\n<>

<span style="color:red">some *red* text</span>. \\\\n<>

<span style="color:green">some *green* text</span>. \\\\n<>

\\#\\# Bold Text \\\\n<>

\\**This is bold text.** \\\\n<>

\\#\\# Italic Text \\\\n<>

\\*This is italic text.* \\\\n<>

\\#\\# Delete Text \\\\n<>

\\~~This is deleted text.~~ \\\\n<>

\\#\\# Link Test \\\\n<>

[Link to Google](https:\\/\\/www.google.com) \\\\n<>

\\#\\# H2 Test \\\\n<>

\\#\\#\\# H3 Test \\\\n<>

\\#\\#\\#\\# H4 Test \\\\n<>
 
\\#\\# Code Test \\\\n<>

\\\`Hello World\\\` \\\\n<>

\\\`\\\`\\\`js \\\\n<>
console.log("Hello World") \\\\n<>
\\\`\\\`\\\` \\\\n<>

\\#\\# List Test \\\\n<>

\\- Item 1 \\\\n<>
\\* Item 2 \\\\n<>
\\- [x] Item 3 \\\\n<>

\\#\\# Table Test \\\\n<>

\\| Header 1 \\| Header 2 \\| \\\\n<>
\\| -------- \\| -------- \\| \\\\n<>
\\| Cell 1   \\| Cell 2   \\| \\\\n<>

\\#\\# Separator Test \\\\n<>

\\*\\*\\* \\\\n<>
Footer
-> DONE
`);
    expect(res).toEqual(expected);
    expectJsonInkRoundTrip(expected);
});

/**
 * markdown
 */
test("jump", async () => {
    const expected1: PixiVNJson = {
        $schema: PIXIVNJSON_SCHEMA_URL,
        labels: {
            start: [
                {
                    dialogue: "Start",
                },
                {
                    goNextStep: undefined,
                    labelToOpen: {
                        label: "after",
                        type: "jump",
                    },
                    operations: [
                        {
                            type: "operationtoconvert",
                            values: ["jump after"],
                        },
                    ],
                },
                {
                    dialogue: "Start End",
                },
                {
                    end: "label_end",
                    goNextStep: true,
                },
            ],
            after: [
                {
                    dialogue: "After",
                },
                {
                    dialogue: "After End",
                },
                {
                    end: "label_end",
                    goNextStep: true,
                },
            ],
        },
    };
    const expected2: PixiVNJson = {
        $schema: PIXIVNJSON_SCHEMA_URL,
        labels: {
            start: [
                {
                    dialogue: "Start",
                },
                {
                    operations: [],
                    goNextStep: undefined,
                    labelToOpen: {
                        label: "after",
                        type: "jump",
                    },
                },
                {
                    dialogue: "Start End",
                },
                {
                    end: "label_end",
                    goNextStep: true,
                },
            ],
            after: [
                {
                    dialogue: "After",
                },
                {
                    dialogue: "After End",
                },
                {
                    end: "label_end",
                    goNextStep: true,
                },
            ],
        },
    };
    const res = convertInkToJson(`
=== start ===
Start
# jump after // [!code focus]
Start End
-> DONE

=== after ===
After
After End
-> DONE
`);
    expect(res).toEqual(expected1);
    await convertOperation(res);
    expect(res).toEqual(expected2);
    expect(convertJsonToInk(expected1)).not.toContain("-> after");
    expectJsonInkRoundTrip(expected1);
});

test("continue", async () => {
    const expected2: PixiVNJson = {
        $schema: PIXIVNJSON_SCHEMA_URL,
        labels: {
            "hurry_home_|_c-1": [
                {
                    end: "label_end",
                    goNextStep: true,
                },
            ],
            hurry_home: [
                {
                    dialogue: "We hurried home ",
                    glueEnabled: true,
                    goNextStep: true,
                },
                {
                    operations: [],
                    goNextStep: true,
                    glueEnabled: false,
                },
                {
                    choices: [
                        {
                            text: "1",
                            label: "hurry_home_|_c-0",
                            props: {},
                            type: "call",
                        },
                        {
                            text: "2",
                            label: "hurry_home_|_c-1",
                            props: {},
                            type: "call",
                        },
                    ],
                },
            ],
        },
    };
    const res = convertInkToJson(`
=== hurry_home ===
We hurried home <># continue
+ [1]
+ [2]
-> DONE
`);
    const expectedRaw = structuredClone(expected2);
    expectedRaw.labels!.hurry_home[1].operations = [
        { type: "operationtoconvert", values: ["continue"] },
    ];
    expect(res).toEqual(expectedRaw);
    await convertOperation(res);
    expect(res).toEqual(expected2);
    expectJsonInkRoundTrip(expectedRaw);
});
