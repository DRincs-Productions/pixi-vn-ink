import { convertInkToJson } from "@/converter";
import { PIXIVNJSON_SCHEMA_URL, type PixiVNJson } from "@drincs/pixi-vn-json";
import { expect, test } from "vitest";
import { expectJsonInkRoundTrip } from "./json-to-ink-utils";

// Choices
// https://github.com/inkle/ink/blob/master/Documentation/WritingWithInk.md#2-choices

test("Choices test 1", async () => {
    const expected: PixiVNJson = {
        $schema: PIXIVNJSON_SCHEMA_URL,
        labels: {
            test: [
                {
                    dialogue: "Hello world!",
                },
                {
                    choices: [
                        {
                            text: "Hello back!",
                            label: "test_|_c-0",
                            oneTime: true,
                            props: {},
                            type: "call",
                        },
                    ],
                },
            ],
            "test_|_c-0": [
                {
                    dialogue: "Hello back!",
                },
                {
                    dialogue: "Nice to hear from you!",
                },
            ],
        },
    };
    const res = convertInkToJson(`
=== test ===
Hello world!
*	Hello back!
	Nice to hear from you!
`);
    expect(res).toEqual(expected);

    expectJsonInkRoundTrip(expected);
});

test("Choices test 2", async () => {
    const expected: PixiVNJson = {
        $schema: PIXIVNJSON_SCHEMA_URL,
        labels: {
            test: [
                {
                    dialogue: "Hello world!",
                },
                {
                    dialogue: "Hello world!2",
                },
                {
                    choices: [
                        {
                            text: "Hello back!",
                            label: "test_|_c-0",
                            oneTime: true,
                            props: {},
                            type: "call",
                        },
                    ],
                },
            ],
            "test_|_c-0": [
                {
                    dialogue: "Nice to hear from you!",
                },
            ],
        },
    };
    const res = convertInkToJson(`
=== test ===
Hello world!
Hello world!2
*	[Hello back!]
	Nice to hear from you!
`);
    expect(res).toEqual(expected);

    expectJsonInkRoundTrip(expected);
});

test("Choices test 3", async () => {
    const expected: PixiVNJson = {
        $schema: PIXIVNJSON_SCHEMA_URL,
        labels: {
            "test_|_c-0": [
                {
                    dialogue: "Hello ",
                    glueEnabled: true,
                    goNextStep: true,
                },
                {
                    dialogue: " right back to you!",
                },
                {
                    dialogue: "Nice to hear from you!",
                },
            ],
            test: [
                {
                    dialogue: "Hello world!",
                },
                {
                    choices: [
                        {
                            text: ["Hello ", "back!"],
                            label: "test_|_c-0",
                            oneTime: true,
                            props: {},
                            type: "call",
                        },
                    ],
                },
            ],
        },
    };
    const res = convertInkToJson(`
=== test ===
Hello world!
*	Hello [back!] right back to you!
	Nice to hear from you!
`);
    expect(res).toEqual(expected);

    expectJsonInkRoundTrip(expected);
});

test("Choices test 4", async () => {
    const expected: PixiVNJson = {
        $schema: PIXIVNJSON_SCHEMA_URL,
        labels: {
            "test_|_c-0": [
                {
                    dialogue: '"I am somewhat tired',
                    glueEnabled: true,
                    goNextStep: true,
                },
                {
                    dialogue: '," I repeated.',
                },
                {
                    dialogue: '"Really," he responded. "How deleterious."',
                },
            ],
            test: [
                {
                    dialogue: '"What\'s that?" my master asked.',
                },
                {
                    choices: [
                        {
                            text: ['"I am somewhat tired', '."'],
                            label: "test_|_c-0",
                            oneTime: true,
                            props: {},
                            type: "call",
                        },
                    ],
                },
            ],
        },
    };
    const res = convertInkToJson(`
=== test ===
"What's that?" my master asked.
*	"I am somewhat tired[."]," I repeated.
	"Really," he responded. "How deleterious."
`);
    expect(res).toEqual(expected);

    expectJsonInkRoundTrip(expected);
});

test("Choices test 5", async () => {
    const expected: PixiVNJson = {
        $schema: PIXIVNJSON_SCHEMA_URL,
        labels: {
            "test_|_c-0": [
                {
                    dialogue: '"I am somewhat tired',
                    glueEnabled: true,
                    goNextStep: true,
                },
                {
                    dialogue: '," I repeated.',
                },
                {
                    dialogue: '"Really," he responded. "How deleterious."',
                },
            ],
            "test_|_c-1": [
                {
                    dialogue: '"Nothing, Monsieur!"',
                    glueEnabled: true,
                    goNextStep: true,
                },
                {
                    dialogue: " I replied.",
                },
                {
                    dialogue: '"Very good, then."',
                },
            ],
            "test_|_c-2": [
                {
                    dialogue: '"I said, this journey is appalling',
                    glueEnabled: true,
                    goNextStep: true,
                },
                {
                    dialogue: ' and I want no more of it."',
                },
                {
                    dialogue:
                        '"Ah," he replied, not unkindly. "I see you are feeling frustrated. Tomorrow, things will improve."',
                },
            ],
            test: [
                {
                    dialogue: '"What\'s that?" my master asked.',
                },
                {
                    choices: [
                        {
                            text: ['"I am somewhat tired', '."'],
                            label: "test_|_c-0",
                            oneTime: true,
                            props: {},
                            type: "call",
                        },
                        {
                            text: '"Nothing, Monsieur!"',
                            label: "test_|_c-1",
                            oneTime: true,
                            props: {},
                            type: "call",
                        },
                        {
                            text: ['"I said, this journey is appalling', '."'],
                            label: "test_|_c-2",
                            oneTime: true,
                            props: {},
                            type: "call",
                        },
                    ],
                },
            ],
        },
    };
    const res = convertInkToJson(`
=== test ===
"What's that?" my master asked.
*	"I am somewhat tired[."]," I repeated.
	"Really," he responded. "How deleterious."
*	"Nothing, Monsieur!"[] I replied.
	"Very good, then."
*  "I said, this journey is appalling[."] and I want no more of it."
	"Ah," he replied, not unkindly. "I see you are feeling frustrated. Tomorrow, things will improve."
`);
    expect(res).toEqual(expected);

    expectJsonInkRoundTrip(expected);
});

/**
 * https://github.com/inkle/ink/blob/master/Documentation/WritingWithInk.md#basic-branching
 */
test("Basic branching", async () => {
    const expected: PixiVNJson = {
        $schema: PIXIVNJSON_SCHEMA_URL,
        labels: {
            "paragraph_1_|_c-0": [
                {
                    labelToOpen: {
                        label: "paragraph_2",
                        type: "jump",
                    },
                    goNextStep: undefined,
                },
            ],
            "paragraph_1_|_c-1": [
                {
                    labelToOpen: {
                        label: "paragraph_3",
                        type: "jump",
                    },
                    goNextStep: undefined,
                },
            ],
            "paragraph_1_|_c-2": [
                {
                    labelToOpen: {
                        label: "paragraph_4",
                        type: "jump",
                    },
                    goNextStep: undefined,
                },
            ],
            paragraph_1: [
                {
                    dialogue: "You stand by the wall of Analand, sword in hand.",
                },
                {
                    choices: [
                        {
                            text: "Open the gate",
                            label: "paragraph_1_|_c-0",
                            oneTime: true,
                            props: {},
                            type: "call",
                        },
                        {
                            text: "Smash down the gate",
                            label: "paragraph_1_|_c-1",
                            oneTime: true,
                            props: {},
                            type: "call",
                        },
                        {
                            text: "Turn back and go home",
                            label: "paragraph_1_|_c-2",
                            oneTime: true,
                            props: {},
                            type: "call",
                        },
                    ],
                },
            ],
            paragraph_2: [
                {
                    dialogue: "You open the gate, and step out onto the path.",
                },
                {
                    end: "label_end",
                    goNextStep: true,
                },
            ],
            paragraph_3: [
                {
                    dialogue: "You open the gate, and step out onto the path.",
                },
                {
                    end: "label_end",
                    goNextStep: true,
                },
            ],
            paragraph_4: [
                {
                    dialogue: "You open the gate, and step out onto the path.",
                },
                {
                    end: "label_end",
                    goNextStep: true,
                },
            ],
        },
    };
    const res = convertInkToJson(`
-> paragraph_1
=== paragraph_1 ===
You stand by the wall of Analand, sword in hand.
* [Open the gate] -> paragraph_2
* [Smash down the gate] -> paragraph_3
* [Turn back and go home] -> paragraph_4
=== paragraph_2 ===
You open the gate, and step out onto the path.
-> DONE
=== paragraph_3 ===
You open the gate, and step out onto the path.
-> DONE
=== paragraph_4 ===
You open the gate, and step out onto the path.
-> DONE
`);
    expect(res).toEqual(expected);

    expectJsonInkRoundTrip(expected);
});

/**
 * Varying Choices
 */

/**
 * https://github.com/inkle/ink/blob/master/Documentation/WritingWithInk.md#example-of-a-fallback-choice
 */
test("Example of a fallback choice", async () => {
    const expected: PixiVNJson = {
        $schema: PIXIVNJSON_SCHEMA_URL,
        labels: {
            "find_help_|_c-0": [
                {
                    dialogue: "The woman in the hat",
                    glueEnabled: true,
                    goNextStep: true,
                },
                {
                    dialogue: " pushes you roughly aside. ",
                    goNextStep: true,
                },
                {
                    labelToOpen: {
                        label: "find_help",
                        type: "jump",
                    },
                    glueEnabled: true,
                },
            ],
            "find_help_|_c-1": [
                {
                    dialogue: "The man with the briefcase",
                    glueEnabled: true,
                    goNextStep: true,
                },
                {
                    dialogue: " looks disgusted as you stumble past him. ",
                    goNextStep: true,
                },
                {
                    labelToOpen: {
                        label: "find_help",
                        type: "jump",
                    },
                    glueEnabled: true,
                },
            ],
            "find_help_|_c-2": [
                {
                    dialogue:
                        "But it is too late: you collapse onto the station platform. This is the end.",
                },
                {
                    end: "game_end",
                },
            ],
            find_help: [
                {
                    dialogue: "You search desperately for a friendly face in the crowd.",
                },
                {
                    choices: [
                        {
                            text: ["The woman in the hat", "?"],
                            label: "find_help_|_c-0",
                            props: {},
                            type: "call",
                            oneTime: true,
                        },
                        {
                            text: ["The man with the briefcase", "?"],
                            label: "find_help_|_c-1",
                            props: {},
                            type: "call",
                            oneTime: true,
                        },
                        {
                            autoSelect: true,
                            label: "find_help_|_c-2",
                            oneTime: true,
                            onlyHaveNoChoice: true,
                            props: {},
                            text: [],
                            type: "call",
                        },
                    ],
                },
            ],
        },
    };
    const res = convertInkToJson(`
-> find_help
=== find_help ===

	You search desperately for a friendly face in the crowd.
	*	The woman in the hat[?] pushes you roughly aside. -> find_help
	*	The man with the briefcase[?] looks disgusted as you stumble past him. -> find_help
	*	->
		But it is too late: you collapse onto the station platform. This is the end.
		-> END
`);
    expect(res).toEqual(expected);

    expectJsonInkRoundTrip(expected);
});

/**
 * https://github.com/inkle/ink/blob/master/Documentation/WritingWithInk.md#sticky-choices
 */
test("Sticky choices", async () => {
    const expected: PixiVNJson = {
        $schema: PIXIVNJSON_SCHEMA_URL,
        labels: {
            "homers_couch_|_c-0": [
                {
                    dialogue: "You eat another donut. ",
                    goNextStep: true,
                },
                {
                    labelToOpen: {
                        label: "homers_couch",
                        type: "jump",
                    },
                    glueEnabled: true,
                },
            ],
            "homers_couch_|_c-1": [
                {
                    dialogue: "You struggle up off the couch to go and compose epic poetry.",
                },
                {
                    end: "game_end",
                },
            ],
            homers_couch: [
                {
                    choices: [
                        {
                            text: "Eat another donut",
                            label: "homers_couch_|_c-0",
                            props: {},
                            type: "call",
                        },
                        {
                            text: "Get off the couch",
                            label: "homers_couch_|_c-1",
                            props: {},
                            type: "call",
                            oneTime: true,
                        },
                    ],
                },
            ],
        },
    };
    const res = convertInkToJson(`
-> homers_couch
=== homers_couch ===
	+	[Eat another donut]
		You eat another donut. -> homers_couch
	*	[Get off the couch]
		You struggle up off the couch to go and compose epic poetry.
		-> END
`);
    expect(res).toEqual(expected);

    expectJsonInkRoundTrip(expected);
});

/**
 * https://github.com/inkle/ink/blob/master/Documentation/WritingWithInk.md#conditional-choices
 */
test("Conditional Choices", async () => {
    const expected: PixiVNJson = {
        $schema: PIXIVNJSON_SCHEMA_URL,
        labels: {
            "visit_paris_|_c-0": [
                {
                    labelToOpen: {
                        label: "visit_paris",
                        type: "jump",
                    },
                },
            ],
            "visit_paris_|_c-1": [
                {
                    labelToOpen: {
                        label: "visit_paris",
                        type: "jump",
                    },
                },
            ],
            "visit_paris_|_c-2": [
                {
                    labelToOpen: {
                        label: "phone_estelle",
                        type: "jump",
                    },
                },
            ],
            "visit_paris_|_c-3": [
                {
                    labelToOpen: {
                        label: "bored_of_paris",
                        type: "jump",
                    },
                },
            ],
            "visit_paris_|_met_estelle": [
                {
                    dialogue: "met_estelle",
                },
                {
                    end: "label_end",
                    goNextStep: true,
                },
            ],
            visit_paris: [
                {
                    choices: [
                        {
                            type: "ifelse",
                            condition: {
                                type: "union",
                                unionType: "not",
                                condition: {
                                    type: "value",
                                    storageType: "label",
                                    storageOperationType: "get",
                                    label: "visit_paris",
                                },
                            },
                            then: {
                                text: "Go to Paris",
                                label: "visit_paris_|_c-0",
                                props: {},
                                type: "call",
                                oneTime: true,
                            },
                        },
                        {
                            type: "ifelse",
                            condition: {
                                type: "union",
                                unionType: "and",
                                conditions: [
                                    {
                                        type: "value",
                                        storageType: "label",
                                        storageOperationType: "get",
                                        label: "visit_paris",
                                    },
                                    {
                                        type: "union",
                                        unionType: "not",
                                        condition: {
                                            type: "value",
                                            storageType: "label",
                                            storageOperationType: "get",
                                            label: "bored_of_paris",
                                        },
                                    },
                                ],
                            },
                            then: {
                                text: "Return to Paris",
                                label: "visit_paris_|_c-1",
                                props: {},
                                type: "call",
                            },
                        },
                        {
                            type: "ifelse",
                            condition: {
                                type: "value",
                                storageType: "label",
                                storageOperationType: "get",
                                label: "visit_paris_|_met_estelle",
                            },
                            then: {
                                text: " Telephone Mme Estelle ",
                                label: "visit_paris_|_c-2",
                                props: {},
                                type: "call",
                                oneTime: true,
                            },
                        },
                        {
                            type: "ifelse",
                            condition: {
                                type: "union",
                                unionType: "or",
                                conditions: [
                                    {
                                        type: "union",
                                        unionType: "and",
                                        conditions: [
                                            {
                                                type: "union",
                                                unionType: "and",
                                                conditions: [
                                                    {
                                                        type: "union",
                                                        unionType: "not",
                                                        condition: {
                                                            type: "union",
                                                            unionType: "or",
                                                            conditions: [
                                                                {
                                                                    type: "union",
                                                                    unionType: "or",
                                                                    conditions: [
                                                                        {
                                                                            type: "value",
                                                                            storageType: "label",
                                                                            storageOperationType:
                                                                                "get",
                                                                            label: "visit_paris",
                                                                        },
                                                                        {
                                                                            type: "value",
                                                                            storageType: "label",
                                                                            storageOperationType:
                                                                                "get",
                                                                            label: "phone_estelle",
                                                                        },
                                                                    ],
                                                                },
                                                                {
                                                                    type: "value",
                                                                    storageType: "label",
                                                                    storageOperationType: "get",
                                                                    label: "bored_of_paris",
                                                                },
                                                            ],
                                                        },
                                                    },
                                                    {
                                                        type: "union",
                                                        unionType: "or",
                                                        conditions: [
                                                            {
                                                                type: "value",
                                                                storageType: "label",
                                                                storageOperationType: "get",
                                                                label: "phone_estelle",
                                                            },
                                                            {
                                                                type: "union",
                                                                unionType: "not",
                                                                condition: {
                                                                    type: "value",
                                                                    storageType: "label",
                                                                    storageOperationType: "get",
                                                                    label: "bored_of_paris",
                                                                },
                                                            },
                                                        ],
                                                    },
                                                ],
                                            },
                                            {
                                                type: "union",
                                                unionType: "or",
                                                conditions: [
                                                    {
                                                        type: "value",
                                                        storageType: "label",
                                                        storageOperationType: "get",
                                                        label: "phone_estelle",
                                                    },
                                                    {
                                                        type: "union",
                                                        unionType: "not",
                                                        condition: {
                                                            type: "value",
                                                            storageType: "label",
                                                            storageOperationType: "get",
                                                            label: "bored_of_paris",
                                                        },
                                                    },
                                                ],
                                            },
                                        ],
                                    },
                                    {
                                        type: "union",
                                        unionType: "not",
                                        condition: {
                                            type: "value",
                                            storageType: "label",
                                            storageOperationType: "get",
                                            label: "bored_of_paris",
                                        },
                                    },
                                ],
                            },
                            then: {
                                text: " Wait. Go where? I'm confused. ",
                                label: "visit_paris_|_c-3",
                                props: {},
                                type: "call",
                                oneTime: true,
                            },
                        },
                        {
                            type: "ifelse",
                            condition: {
                                type: "compare",
                                operator: ">",
                                rightValue: 3,
                                leftValue: {
                                    type: "value",
                                    storageType: "label",
                                    storageOperationType: "get",
                                    label: "visit_paris",
                                },
                            },
                            then: {
                                text: "Flat-out arrest Mr Jefferson",
                                label: "visit_paris_|_c-4",
                                props: {},
                                type: "call",
                                oneTime: true,
                            },
                        },
                    ],
                },
            ],
            phone_estelle: [
                {
                    dialogue: "phone_estelle",
                },
                {
                    end: "label_end",
                    goNextStep: true,
                },
            ],
            bored_of_paris: [
                {
                    dialogue: "bored_of_paris",
                },
                {
                    end: "label_end",
                    goNextStep: true,
                },
            ],
        },
    };
    const res = convertInkToJson(`
-> visit_paris
=== visit_paris ===
*	{ not visit_paris } 	[Go to Paris] -> visit_paris
+ 	{ visit_paris } { not bored_of_paris }
	[Return to Paris] -> visit_paris
*	{ visit_paris.met_estelle } [ Telephone Mme Estelle ] -> phone_estelle
*	{ (not (visit_paris or phone_estelle || bored_of_paris) && (phone_estelle || not bored_of_paris) && (phone_estelle || not bored_of_paris)) || not bored_of_paris } [ Wait. Go where? I'm confused. ] -> bored_of_paris
* 	{visit_paris > 3} [Flat-out arrest Mr Jefferson]
= met_estelle
met_estelle
-> DONE

=== phone_estelle ===
phone_estelle
-> DONE

=== bored_of_paris ===
bored_of_paris
-> DONE
`);
    expect(res).toEqual(expected);

    expectJsonInkRoundTrip(expected);
});

test("start_|_s", async () => {
    const expected: PixiVNJson = {
        $schema: PIXIVNJSON_SCHEMA_URL,
        initialOperations: [
            {
                type: "value",
                storageOperationType: "set",
                storageType: "storage",
                key: "_input_value_",
                value: "",
            },
        ],
        labels: {
            "start_|_c-0": [
                {
                    dialogue: "Yes, I want to continue",
                    goNextStep: true,
                },
                {
                    labelToOpen: {
                        label: "second_part",
                        type: "jump",
                        params: undefined,
                    },
                    glueEnabled: undefined,
                },
            ],
            "start_|_c-1": [
                {
                    dialogue: "No, I want to stop here",
                    goNextStep: true,
                },
                {
                    end: "game_end",
                },
            ],
            start: [
                {
                    operations: [
                        {
                            $origin: "show image bg bg01-hallway",
                            alias: "bg",
                            operationType: "show",
                            type: "image",
                            url: "bg01-hallway",
                        },
                    ],
                    goNextStep: true,
                },
                {
                    operations: [
                        {
                            $origin:
                                "show imagecontainer james [m01-body m01-eyes-smile m01-mouth-neutral01] xAlign 0.5 yAlign 1",
                            alias: "james",
                            operationType: "show",
                            type: "imagecontainer",
                            urls: ["m01-body", "m01-eyes-smile", "m01-mouth-neutral01"],
                            props: {
                                xAlign: 0.5,
                                yAlign: 1,
                            },
                        },
                    ],
                    goNextStep: true,
                },
                {
                    dialogue: "james: You're my roommate's replacement, huh?",
                },
                {
                    dialogue: "You want continue to the next part?",
                },
                {
                    choices: [
                        {
                            text: "Yes, I want to continue",
                            label: "start_|_c-0",
                            props: {},
                            type: "call",
                            oneTime: true,
                        },
                        {
                            text: "No, I want to stop here",
                            label: "start_|_c-1",
                            props: {},
                            type: "call",
                            oneTime: true,
                        },
                    ],
                },
            ],
            second_part: [
                {
                    operations: [
                        {
                            $origin: "show image bg bg02-dorm",
                            alias: "bg",
                            operationType: "show",
                            type: "image",
                            url: "bg02-dorm",
                        },
                    ],
                    goNextStep: true,
                },
                {
                    operations: [
                        {
                            $origin:
                                "show imagecontainer steph [fm02-body fm02-eyes-wow fm02-mouth-nervous00]",
                            alias: "steph",
                            operationType: "show",
                            type: "imagecontainer",
                            urls: ["fm02-body", "fm02-eyes-wow", "fm02-mouth-nervous00"],
                        },
                    ],
                    goNextStep: true,
                },
                {
                    dialogue: "She enters my room before I'VE even had a chance to.",
                },
                {
                    end: "label_end",
                    goNextStep: true,
                },
            ],
        },
    };
    const res = convertInkToJson(`
VAR _input_value_ = ""

=== start ===
# show image bg bg01-hallway
# show imagecontainer james [m01-body m01-eyes-smile m01-mouth-neutral01] xAlign 0.5 yAlign 1
james: You're my roommate's replacement, huh?

You want continue to the next part?
* Yes, I want to continue
-> second_part
* No, I want to stop here
-> END

=== second_part ===

# show image bg bg02-dorm
# show imagecontainer steph [fm02-body fm02-eyes-wow fm02-mouth-nervous00]
She enters my room before I'VE even had a chance to.

-> DONE
`);
    expect(res).toEqual(expected);

    expectJsonInkRoundTrip(expected);
});

/**
 * https://github.com/inkle/ink/blob/master/Documentation/WritingWithInk.md#conditional-choices
 * Tests the `not` operator on a knot label used as a visit count.
 */
test("Conditional choice with NOT operator", async () => {
    const expected: PixiVNJson = {
        $schema: PIXIVNJSON_SCHEMA_URL,
        labels: {
            visited_london: [
                {
                    dialogue: "You are in London.",
                },
                {
                    end: "label_end",
                    goNextStep: true,
                },
            ],
            "start_|_c-0": [
                {
                    labelToOpen: {
                        label: "visited_london",
                        type: "jump",
                    },
                },
            ],
            start: [
                {
                    choices: [
                        {
                            type: "ifelse",
                            condition: {
                                type: "union",
                                unionType: "not",
                                condition: {
                                    type: "value",
                                    storageType: "label",
                                    storageOperationType: "get",
                                    label: "visited_london",
                                },
                            },
                            then: {
                                text: "Go to London",
                                label: "start_|_c-0",
                                props: {},
                                type: "call",
                                oneTime: true,
                            },
                        },
                    ],
                },
            ],
        },
    };
    const res = convertInkToJson(`
=== visited_london ===
You are in London.
-> DONE
=== start ===
* { not visited_london } [Go to London] -> visited_london
`);
    expect(res).toEqual(expected);

    expectJsonInkRoundTrip(expected);
});

/**
 * https://github.com/inkle/ink/blob/master/Documentation/WritingWithInk.md#logical-operators-and-and-or
 * Tests the OR operator (`or`) inside brackets on knot labels.
 */
test("Conditional choice with OR in brackets", async () => {
    const expected: PixiVNJson = {
        $schema: PIXIVNJSON_SCHEMA_URL,
        labels: {
            visit_paris: [
                {
                    end: "label_end",
                    goNextStep: true,
                },
            ],
            visit_rome: [
                {
                    end: "label_end",
                    goNextStep: true,
                },
            ],
            "start_|_c-0": [
                {
                    labelToOpen: {
                        label: "somewhere_new",
                        type: "jump",
                    },
                },
            ],
            start: [
                {
                    choices: [
                        {
                            type: "ifelse",
                            condition: {
                                type: "union",
                                unionType: "not",
                                condition: {
                                    type: "union",
                                    unionType: "or",
                                    conditions: [
                                        {
                                            type: "value",
                                            storageType: "label",
                                            storageOperationType: "get",
                                            label: "visit_paris",
                                        },
                                        {
                                            type: "value",
                                            storageType: "label",
                                            storageOperationType: "get",
                                            label: "visit_rome",
                                        },
                                    ],
                                },
                            },
                            then: {
                                text: "Go somewhere new",
                                label: "start_|_c-0",
                                props: {},
                                type: "call",
                                oneTime: true,
                            },
                        },
                    ],
                },
            ],
            somewhere_new: [
                {
                    dialogue: "You are somewhere new.",
                },
                {
                    end: "label_end",
                    goNextStep: true,
                },
            ],
        },
    };
    const res = convertInkToJson(`
=== visit_paris ===
-> DONE
=== visit_rome ===
-> DONE
=== start ===
* { not (visit_paris or visit_rome) } [Go somewhere new] -> somewhere_new
=== somewhere_new ===
You are somewhere new.
-> DONE
`);
    expect(res).toEqual(expected);

    expectJsonInkRoundTrip(expected);
});

/**
 * https://github.com/inkle/ink/blob/master/Documentation/WritingWithInk.md#advanced-multiple-conditions
 * Tests multiple separate conditions on a sticky choice, which are combined with AND.
 */
test("Multiple conditions AND on sticky choice", async () => {
    const expected: PixiVNJson = {
        $schema: PIXIVNJSON_SCHEMA_URL,
        initialOperations: [
            {
                type: "value",
                storageOperationType: "set",
                storageType: "storage",
                key: "bored_of_paris",
                value: false,
            },
        ],
        labels: {
            visit_paris: [
                {
                    end: "label_end",
                    goNextStep: true,
                },
            ],
            "start_|_c-0": [
                {
                    labelToOpen: {
                        label: "visit_paris",
                        type: "jump",
                    },
                },
            ],
            start: [
                {
                    choices: [
                        {
                            type: "ifelse",
                            condition: {
                                type: "union",
                                unionType: "and",
                                conditions: [
                                    {
                                        type: "value",
                                        storageType: "label",
                                        storageOperationType: "get",
                                        label: "visit_paris",
                                    },
                                    {
                                        type: "union",
                                        unionType: "not",
                                        condition: {
                                            type: "value",
                                            storageOperationType: "get",
                                            storageType: "storage",
                                            key: "bored_of_paris",
                                        },
                                    },
                                ],
                            },
                            then: {
                                text: "Return to Paris",
                                label: "start_|_c-0",
                                props: {},
                                type: "call",
                            },
                        },
                    ],
                },
            ],
        },
    };
    const res = convertInkToJson(`
VAR bored_of_paris = false
=== visit_paris ===
-> DONE
=== start ===
+ { visit_paris } { not bored_of_paris } [Return to Paris] -> visit_paris
`);
    expect(res).toEqual(expected);

    expectJsonInkRoundTrip(expected);
});

/**
 * https://github.com/inkle/ink/blob/master/Documentation/WritingWithInk.md#advanced-knotstitch-labels-are-actually-read-counts
 * Tests using a knot visit count directly in a comparison expression.
 */
test("Knot label read count comparison in conditional choice", async () => {
    const expected: PixiVNJson = {
        $schema: PIXIVNJSON_SCHEMA_URL,
        labels: {
            seen_clue: [
                {
                    end: "label_end",
                    goNextStep: true,
                },
            ],
            "start_|_c-0": [
                {
                    labelToOpen: {
                        label: "arrest",
                        type: "jump",
                    },
                },
            ],
            start: [
                {
                    choices: [
                        {
                            type: "ifelse",
                            condition: {
                                type: "compare",
                                operator: ">",
                                rightValue: 3,
                                leftValue: {
                                    type: "value",
                                    storageType: "label",
                                    storageOperationType: "get",
                                    label: "seen_clue",
                                },
                            },
                            then: {
                                text: "Flat-out arrest Mr Jefferson",
                                label: "start_|_c-0",
                                props: {},
                                type: "call",
                                oneTime: true,
                            },
                        },
                    ],
                },
            ],
            arrest: [
                {
                    dialogue: "You arrest Mr Jefferson.",
                },
                {
                    end: "label_end",
                    goNextStep: true,
                },
            ],
        },
    };
    const res = convertInkToJson(`
=== seen_clue ===
-> DONE
=== start ===
* { seen_clue > 3 } [Flat-out arrest Mr Jefferson] -> arrest
=== arrest ===
You arrest Mr Jefferson.
-> DONE
`);
    expect(res).toEqual(expected);

    expectJsonInkRoundTrip(expected);
});

test("A repeatable choice diverts back to its own stitch", () => {
    const expected: PixiVNJson = {
        $schema: PIXIVNJSON_SCHEMA_URL,
        labels: {
            intro_test: [
                { dialogue: "Intro." },
                { labelToOpen: { type: "jump", label: "intro_test_|_long_menu_name" } },
            ],
            "intro_test_|_long_menu_name": [
                {
                    choices: [
                        {
                            text: "A",
                            label: "intro_test_|_long_menu_name_|_c-0",
                            props: {},
                            type: "call",
                        },
                    ],
                },
            ],
            "intro_test_|_long_menu_name_|_c-0": [
                { dialogue: "Text A." },
                { labelToOpen: { type: "jump", label: "intro_test_|_long_menu_name" } },
            ],
        },
    };

    expect(convertInkToJson(`
=== intro_test ===
Intro.
-> long_menu_name

= long_menu_name
+ [A]
    Text A.
    -> long_menu_name
`)).toEqual(expected);
    expectJsonInkRoundTrip(expected);
});

test("A tunnel inside a choice calls its own stitch", () => {
    const result = convertInkToJson(`
=== intro_test ===
Intro.
-> long_menu_name

= long_menu_name
+ [A]
    Text A.
    -> long_menu_name ->
    -> DONE
`);
    expect(result?.labels?.["intro_test_|_long_menu_name_|_c-0"]).toContainEqual({
        labelToOpen: { type: "call", label: "intro_test_|_long_menu_name" },
    });
    expectJsonInkRoundTrip(result);
});
