import {ILineSpec} from "@voxmate/orc/spatial";
import {IStory} from "./story";

export const TEST_OUTLINE = `
| Clue | Key | Phase | Place | Who | Key line | What it opens as a Human |
| --- | --- | --- | --- | --- | --- | --- |
| 1. The whisper | Yes | Morning | House, by the door | Anna, Ben | "Who rang it?" "I rang it late." | Ask Ben about the bell |
| 2. The confession | Yes | Evening | Beside the well | Ben, alone | "It was me." | Confront Ben |
`;

export const TEST_LINE_MS = 2_000;

export function line(id: string, speaker: string, text: string): ILineSpec {
    return {id, speaker, text, recording: `voices/${id}.ogg`};
}

export function testStory(): IStory {
    return {
        map: {
            name: "Hamlet", bounds: [-20, -20, 20, 20], floor: "grass",
            walls: [
                {id: "south", line: [0, 0, 10, 0], material: "wood"},
                {id: "east", line: [10, 0, 10, 8], material: "wood"},
                {id: "north", line: [0, 8, 10, 8], material: "wood"},
                {id: "west_south", line: [0, 0, 0, 3], material: "wood"},
                {id: "west_north", line: [0, 5, 0, 8], material: "wood"}
            ],
            doors: [{id: "front_door", name: "Front door", line: [0, 3, 0, 5], material: "wood", open: true}],
            rooms: [{id: "house", name: "House", rect: [0, 0, 10, 8], floor: "planks"}],
            areas: [
                {id: "square", name: "Square", corners: [[-12, -10], [-2, -10], [-2, -2], [-12, -2]]},
                {id: "woods", name: "Woods", corners: [[-20, 10], [-5, 10], [-5, 20], [-20, 20]]}
            ],
            landmarks: [{id: "church", name: "Church", x: 0, y: 25, sound: "core/bell.ogg"}],
            marks: [
                {id: "clearing", x: -10, y: 15},
                {id: "church_rope", x: 0, y: 18},
                {id: "table", x: 7, y: 6},
                {id: "chair", x: 7, y: 4},
                {id: "well", x: -6, y: -6},
                {id: "listen_house", x: 2, y: 4},
                {id: "listen_well", x: -10, y: -6}
            ]
        },
        day: {
            start: {anna: "table", ben: "church_rope"},
            phases: [
                {
                    id: "morning", name: "Morning", durationMs: 60_000,
                    walks: [
                        {villager: "ben", at: 1_000, to: "chair"},
                        {villager: "ben", at: 40_000, to: "church_rope"}
                    ],
                    scenes: [{
                        id: "whisper", at: 20_000, cast: {anna: "table", ben: "chair"}, requiresHidden: true,
                        lines: [line("whisper_1", "anna", "Who rang it?"), line("whisper_2", "ben", "[whispers] I rang it late.")],
                        cover: [line("whisper_cover", "anna", "Nice weather.")],
                        clue: {id: "whisper", line: "whisper_2"}
                    }]
                },
                {
                    id: "evening", name: "Evening", durationMs: 60_000,
                    walks: [
                        {villager: "ben", at: 1_000, to: "well"},
                        {villager: "ben", at: 40_000, to: "church_rope"}
                    ],
                    scenes: [{
                        id: "confession", at: 22_000, cast: {ben: "well"}, requiresHidden: true,
                        lines: [line("confession_1", "ben", "Nobody is here. [sighs] It was me.")],
                        cover: [line("confession_cover", "ben", "Good evening.")],
                        clue: {id: "confession", line: "confession_1"}
                    }]
                }
            ]
        },
        sounds: {
            footsteps: {grass: "boot/steps.ogg"},
            doorOpen: "core/open.ogg", doorClose: "core/close.ogg", bump: "boot/bump.ogg",
            bell: "core/bell.ogg", bellLandmark: "church"
        },
        extraSounds: ["core/hum.ogg"],
        tuning: {walkSpeed: 3, villagerSpeed: 2},
        voices: {narrator: "cast:narrator"},
        suspects: [
            {id: "anna", name: "Lady Anna", voice: "cast:woman_warm", description: "", greeting: line("anna_greeting", "anna", "Yes?")},
            {id: "ben", name: "Ben", voice: "cast:man_gruff", description: "", greeting: line("ben_greeting", "ben", "What?")}
        ],
        things: [],
        clues: [
            {
                id: "whisper", name: "The whisper", note: "", key: true, phase: "morning", scene: "whisper",
                where: "House, by the door", place: "house", listenAt: "listen_house"
            },
            {
                id: "confession", name: "The confession", note: "", key: true, phase: "evening", scene: "confession",
                where: "Beside the well", place: "square", listenAt: "listen_well"
            }
        ],
        questions: [
            {id: "ben_bell", suspect: "ben", clue: "whisper", question: "", answer: [line("ben_bell_1", "ben", "I do.")]}
        ],

        culprit: "ben",
        decidingClue: "whisper",
        keyCluesNeeded: 1,
        accusationPlaces: ["square"],
        changingPlace: "woods",

        start: "clearing",
        introduction: [],
        firstChange: [],
        accusation: line("accusation", "narrator", "Say the name."),
        endings: {
            solved: {id: "solved", solved: true, bellBefore: "solved_1", lines: [line("solved_1", "ben", "It was late.")]},
            notProven: {
                id: "not_proven", solved: false, bellBefore: "not_proven_1",
                lines: [line("not_proven_1", "narrator", "Nobody believes it.")]
            },
            wrong: {
                anna: {
                    id: "wrong_anna", solved: false, bellBefore: "wrong_anna_1",
                    lines: [line("wrong_anna_1", "anna", "It was not me.")]
                }
            }
        }
    };
}
