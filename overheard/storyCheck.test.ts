import {readFileSync} from "node:fs";
import {describe, expect, test, vi} from "vitest";

vi.hoisted(() => {
    (globalThis as any).voxmate = {};
});

import {ISceneSpec, Segment} from "@voxmate/orc/spatial";
import {assets} from "./assets.lock.json";
import {STORY} from "./script";
import {IStory} from "./story";
import {checkStory} from "./storyCheck";
import {line, TEST_LINE_MS, TEST_OUTLINE, testStory} from "./testStory";

type Change = (story: IStory) => void;
type Broken = [title: string, change: Change, problems: string[]];

const allTheSame = () => TEST_LINE_MS;

function problemsAfter(change: Change, durations: (recording: string) => number = allTheSame): string[] {
    const story = testStory();
    change(story);
    return checkStory(story, {outline: TEST_OUTLINE, durations});
}

function whisper({day}: IStory): ISceneSpec {
    return day.phases[0].scenes[0];
}

function scene(id: string, at: number, cast: { [villager: string]: string }, rest: Partial<ISceneSpec> = {}): ISceneSpec {
    return {id, at, cast, lines: Object.keys(cast).map(speaker => line(`${id}_${speaker}`, speaker, "Hm.")), ...rest};
}

function addVault({map}: IStory) {
    const sides: Segment[] = [[12, -14, 18, -14], [18, -14, 18, -8], [12, -8, 18, -8], [12, -14, 12, -8]];
    map.walls.push(...sides.map((line, i) => ({id: `vault_${i}`, line, material: "concrete" as const})));
    map.rooms.push({id: "vault", name: "Vault", rect: [12, -14, 18, -8], floor: "stone"});
    map.marks.push({id: "vault_floor", x: 15, y: -11});
}

test("a story without mistakes has no problems", () => {
    expect(problemsAfter(() => undefined)).toEqual([]);
});

describe("a name that leads nowhere", () => {

    test.each<Broken>([
        ["the start of a new game",
            story => story.start = "moon", ["A new game names the mark 'moon', which does not exist."]],
        ["the place for changing form",
            story => story.changingPlace = "moon", ["Changing form names the place 'moon', which does not exist."]],
        ["a place for accusing somebody",
            story => story.accusationPlaces.push("moon"), ["The accusation names the place 'moon', which does not exist."]],
        ["the culprit",
            story => story.culprit = "carl", ["The culprit names the suspect 'carl', which does not exist."]],
        ["the deciding clue",
            story => story.decidingClue = "echo", ["The deciding clue names the clue 'echo', which does not exist."]],
        ["the landmark of the bell",
            story => story.sounds.bellLandmark = "moon", ["The bell names the landmark 'moon', which does not exist."]],
        ["the mark by the bell rope", story => {
            story.map.marks = story.map.marks.filter(({id}) => id !== "church_rope");
            story.day.start.ben = "well";
            story.day.phases.forEach(({walks}) => walks.pop());
        }, ["The bell names the mark 'church_rope', which does not exist."]],
        ["where a villager starts the day",
            story => story.day.start.anna = "moon", ["The start of the day names the mark 'moon', which does not exist."]],
        ["a villager at the start of the day",
            story => story.day.start.carl = "well", ["The start of the day names the suspect 'carl', which does not exist."]],
        ["the goal of a walk",
            story => story.day.phases[0].walks[0].to = "moon", ["A walk in 'morning' names the mark 'moon', which does not exist."]],
        ["who walks",
            story => story.day.phases[1].walks[0].villager = "carl", ["A walk in 'evening' names the suspect 'carl', which does not exist."]],
        ["where somebody stands in a scene",
            story => whisper(story).cast.ben = "moon", ["The scene 'whisper' names the mark 'moon', which does not exist."]],
        ["who is in a scene",
            story => whisper(story).cast.carl = "well", ["The scene 'whisper' names the suspect 'carl', which does not exist."]],
        ["the clue of a scene",
            story => whisper(story).clue!.id = "echo", ["The scene 'whisper' names the clue 'echo', which does not exist."]],
        ["the key line of a scene",
            story => whisper(story).clue!.line = "whisper_9", ["The scene 'whisper' names the line 'whisper_9', which does not exist."]],
        ["the listening spot of a clue",
            story => story.clues[0].listenAt = "", ["The clue 'whisper' names the mark '', which does not exist."]],
        ["the place of a clue",
            story => story.clues[0].place = "moon", ["The clue 'whisper' names the place 'moon', which does not exist."]],
        ["the phase of a clue",
            story => story.clues[0].phase = "noon", ["The clue 'whisper' names the phase 'noon', which does not exist."]],
        ["the scene of a clue",
            story => story.clues[0].scene = "echo", ["The clue 'whisper' names the scene 'echo', which does not exist."]],
        ["who is asked a question",
            story => story.questions[0].suspect = "carl", ["The question 'ben_bell' names the suspect 'carl', which does not exist."]],
        ["the clue that a question needs",
            story => story.questions[0].clue = "echo", ["The question 'ben_bell' names the clue 'echo', which does not exist."]],
        ["the line before which the bell rings",
            story => story.endings.solved.bellBefore = "solved_9", ["The ending 'solved' names the line 'solved_9', which does not exist."]]
    ])("is found for %s", (_, change, problems) => {
        expect(problemsAfter(change)).toEqual(problems);
    });

    test("does not hide problems with the lines", () => {
        expect(problemsAfter(story => {
            story.start = "moon";
            story.accusation.text = "a".repeat(501);
        })).toEqual([
            "A new game names the mark 'moon', which does not exist.",
            "The line 'accusation' has 501 characters, and 500 is the most."
        ]);
    });
});

test("a villager who starts the day nowhere is named", () => {
    expect(problemsAfter(({day}) => delete day.start.anna)).toEqual(["The day does not say where 'anna' starts."]);
});

test("somebody who speaks in a scene without being in it is named", () => {
    expect(problemsAfter(story => delete whisper(story).cast.anna))
        .toEqual(["'anna' speaks in the scene 'whisper' without being in its cast."]);
});

describe("a line", () => {

    test("may have 500 characters", () => {
        expect(problemsAfter(story => story.accusation.text = "a".repeat(500))).toEqual([]);
    });

    test("may not have more", () => {
        expect(problemsAfter(story => story.accusation.text = "a".repeat(501)))
            .toEqual(["The line 'accusation' has 501 characters, and 500 is the most."]);
    });

    test("needs a word besides its tags", () => {
        expect(problemsAfter(story => story.accusation.text = "[gasps] [sighs]"))
            .toEqual(["The line 'accusation' has no words, and ElevenLabs refuses those."]);
        expect(problemsAfter(story => story.accusation.text = "[gasps] Oh!")).toEqual([]);
    });

    test("needs a speaker with a voice", () => {
        expect(problemsAfter(story => delete story.voices.narrator)).toEqual(["The speaker 'narrator' has no voice."]);
    });

    test("has an id of its own", () => {
        expect(problemsAfter(story => story.accusation.id = "ben_greeting"))
            .toEqual(["Two different lines have the id 'ben_greeting'."]);
    });

    test("can be used twice", () => {
        expect(problemsAfter(({endings}) => endings.notProven.lines.push(endings.wrong.anna.lines[0]))).toEqual([]);
    });
});

describe("two recordings whose names end alike", () => {

    test("are named with the lines they belong to", () => {
        expect(problemsAfter(story => story.accusation.recording = "voices/act2/ben_greeting.ogg"))
            .toEqual(["Two recordings are called 'ben_greeting.ogg': of the line 'ben_greeting' and of the line 'accusation'."]);
    });

    test("are found among the other sounds too", () => {
        expect(problemsAfter(story => story.extraSounds.push("boot/bell.ogg", "voices/extra/accusation.ogg"))).toEqual([
            "Two recordings are called 'bell.ogg': of the sound 'core/bell.ogg' and of the sound 'boot/bell.ogg'.",
            "Two recordings are called 'accusation.ogg': of the sound 'voices/extra/accusation.ogg' and of the line 'accusation'."
        ]);
    });
});

describe("the outline and the script", () => {

    function problemsWithOutline(from: string, to: string): string[] {
        expect(TEST_OUTLINE).toContain(from);
        return checkStory(testStory(), {outline: TEST_OUTLINE.replace(from, to), durations: allTheSame});
    }

    test.each<[what: string, from: string, to: string, problem: string]>([
        ["the number", "1. The whisper", "3. The whisper",
            "'Clue' of the clue 'The whisper' is 3. The whisper in the outline and 1. The whisper in the script."],
        ["whether it is a key clue", "Yes | Morning", "No | Morning",
            "'Key' of the clue 'The whisper' is No in the outline and Yes in the script."],
        ["the phase", "Morning", "Evening",
            "'Phase' of the clue 'The whisper' is Evening in the outline and Morning in the script."],
        ["the place", "House, by the door", "House",
            "'Place' of the clue 'The whisper' is House in the outline and House, by the door in the script."],
        ["who is there", "Anna, Ben", "Ben, alone",
            "'Who' of the clue 'The whisper' is Ben, alone in the outline and Anna, Ben in the script."],
        ["the key line", "I rang it late.", "I rang it early.",
            `'Key line' of the clue 'The whisper' is "Who rang it?" "I rang it early." in the outline ` +
            `and "Who rang it?" "I rang it late." in the script.`],
        ["the line before the key line", "Who rang it?", "Who?",
            `'Key line' of the clue 'The whisper' is "Who?" "I rang it late." in the outline ` +
            `and "Who rang it?" "I rang it late." in the script.`],
        ["a key line at all", `"It was me."`, "",
            `'Key line' of the clue 'The confession' is  in the outline and "Nobody is here. It was me." in the script.`]
    ])("have to agree on %s", (_, from, to, problem) => {
        expect(problemsWithOutline(from, to)).toEqual([problem]);
    });

    test("have to have the same clues", () => {
        expect(problemsWithOutline("2. The confession", "2. The rope")).toEqual([
            "The clue 'The rope' is in the outline and not in the script.",
            "The clue 'The confession' is in the script and not in the outline."
        ]);
    });

    test("may name the people in any order", () => {
        expect(problemsWithOutline("Anna, Ben", "Ben, Anna")).toEqual([]);
    });
});

describe("a clue", () => {

    const WITHOUT_WHISPER = "The ending 'solved' cannot be reached, because the player cannot get the clue 'whisper'.";

    test.each<Broken>([
        ["that its scene does not unlock", story => delete whisper(story).clue, [
            "The scene 'whisper' does not unlock the clue 'whisper'.", WITHOUT_WHISPER
        ]],
        ["whose scene is in another phase", story => story.clues[0].phase = "evening", [
            "The clue 'whisper' belongs to 'evening', but the scene 'whisper' plays in 'morning'."
        ]],
        ["whose key line is said somewhere else", story => story.clues[0].place = "square", [
            "The key line of the scene 'whisper' is said at 'chair', which is not in 'square'."
        ]],
        ["whose scene goes on in front of a Human", story => whisper(story).requiresHidden = false, [
            "The scene 'whisper' goes on in front of a visible player."
        ]],
        ["whose scene has no small talk", story => whisper(story).cover = [], [
            "The scene 'whisper' has no cover dialogue."
        ]],
        ["behind a closed door", story => story.map.doors[0].open = false, [
            "No way leads from 'clearing' to 'listen_house' for the clue 'whisper', because 'front_door' is closed.",
            WITHOUT_WHISPER
        ]],
        ["in a room without a door", story => {
            addVault(story);
            story.clues[0].listenAt = "vault_floor";
        }, [
            "No way leads from 'clearing' to 'vault_floor' for the clue 'whisper'.", WITHOUT_WHISPER
        ]],
        ["whose key line is too far away", story => story.map.marks.find(({id}) => id === "listen_well")!.x = -18, [
            "The key line of the scene 'confession' cannot be heard at 'listen_well': its loudness there is 0.01, and it takes 0.1.",
            "The ending 'not_proven' cannot be reached, because an accusation needs 1 key clues, and without 'whisper' there are 0."
        ]],
        ["whose key line is behind a thick wall", story => {
            story.map.walls.push({id: "screen", line: [3, 1, 3, 7], material: "concrete"});
        }, [
            "The key line of the scene 'whisper' cannot be heard at 'listen_house': its loudness there is 0.02, and it takes 0.1.",
            WITHOUT_WHISPER
        ]],
        ["whose key line begins before anybody can be there", story => story.tuning.walkSpeed = 0.9, [
            "The key line of the scene 'confession' begins 22.0 s after the bell, " +
            "but the walk from 'clearing' to 'listen_well' takes 23.3 s."
        ]]
    ])("%s is found", (_, change, problems) => {
        expect(problemsAfter(change)).toEqual(problems);
    });

    test("can have its key line later in the scene, which leaves more time for the walk", () => {
        expect(problemsAfter(({day, tuning}) => {
            tuning.walkSpeed = 0.9;
            day.phases[1].scenes[0].lines.unshift(line("confession_0", "ben", "Hm."));
        })).toEqual([]);
    });
});

describe("an ending", () => {

    test.each<Broken>([
        ["without a place to accuse somebody", story => {
            addVault(story);
            story.accusationPlaces = ["vault"];
        }, ["No ending can be reached, because no way leads from 'clearing' to a place for accusing somebody."]],
        ["without enough key clues", story => story.keyCluesNeeded = 3, [
            "No ending can be reached, because the player can get 2 key clues and needs 3."
        ]],
        ["that every accusation rules out", story => story.keyCluesNeeded = 2, [
            "The ending 'not_proven' cannot be reached, because an accusation needs 2 key clues, and without 'whisper' there are 1."
        ]],
        ["that is missing for a suspect", ({endings}) => delete endings.wrong.anna, [
            "Accusing 'anna' leads to no ending."
        ]],
        ["for wrongly accusing the culprit", ({endings}) => endings.wrong.ben = {...endings.wrong.anna, id: "wrong_ben"}, [
            "The ending 'wrong_ben' cannot be reached, because 'ben' is not an innocent suspect."
        ]]
    ])("%s is found", (_, change, problems) => {
        expect(problemsAfter(change)).toEqual(problems);
    });

    test("can be reached through a closed door, which a Human opens", () => {
        const problems = problemsAfter(story => {
            story.map.doors[0].open = false;
            story.accusationPlaces = ["house"];
        });
        expect(problems.filter(problem => problem.startsWith("No ending"))).toEqual([]);
    });
});

test("a new game that begins where the player cannot change form is found", () => {
    expect(problemsAfter(story => story.start = "well")).toEqual([
        "A new game begins at 'well', which is not in 'woods', where the player can change form."
    ]);
});

describe("a scene", () => {

    test("has to be over before its phase ends", () => {
        expect(problemsAfter(({day}) => day.phases[0].scenes.push(scene("humming", 59_000, {anna: "table"}))))
            .toEqual(["The scene 'humming' can last 1.0 s longer than 'morning'."]);
    });

    test("has to be over in time also when it is interrupted at the end", () => {
        const cover = [line("humming_cover", "anna", "Oh.")];
        expect(problemsAfter(({day}) => day.phases[0].scenes.push(scene("humming", 57_000, {anna: "table"}, {cover}))))
            .toEqual(["The scene 'humming' can last 1.0 s longer than 'morning'."]);
    });

    test("counts the pauses between its lines, and none after the last", () => {
        const lines = [1, 2, 3].map(i => line(`humming_${i}`, "anna", "Hm."));
        const problems = (pauseMs?: number) => problemsAfter(({day}) =>
            day.phases[0].scenes.push(scene("humming", 54_000, {anna: "table"}, {lines, pauseMs})));
        expect(problems(0)).toEqual([]);
        expect(problems()).toEqual(["The scene 'humming' can last 0.7 s longer than 'morning'."]);
        expect(problems(1_000)).toEqual(["The scene 'humming' can last 2.0 s longer than 'morning'."]);
    });
});

describe("a villager", () => {

    test.each<Broken>([
        ["who never comes to a scene", ({day}) => day.phases[0].walks.shift(), [
            "'ben' should be at 'chair' for the scene 'whisper', and not at 'church_rope'."
        ]],
        ["who walks away as a scene begins", ({day}) => day.phases[0].walks[1].at = 20_000, [
            "'ben' should be at 'chair' for the scene 'whisper', and not at 'church_rope'."
        ]],
        ["who comes too late", ({day}) => day.phases[0].walks[0].at = 12_000, [
            "'ben' reaches 'chair' 2.4 s after the scene 'whisper' begins."
        ]],
        ["who has to go before a scene can be over", ({day}) => day.phases[0].walks[1].at = 24_350, [
            "'ben' leaves 'chair' 2.0 s before the scene 'whisper' can be over."
        ]],
        ["who comes too late from the evening before", ({day: {phases: [morning, evening]}}) => {
            evening.walks.push({villager: "anna", at: 1_000, to: "well"}, {villager: "anna", at: 59_000, to: "table"});
            morning.scenes.push(scene("humming", 5_000, {anna: "table"}));
        }, [
            "'anna' reaches 'table' 3.4 s after the scene 'humming' begins."
        ]],
        ["who has to go in the morning before the evening's scene can be over", ({day: {phases: [morning, evening]}}) => {
            morning.walks.push({villager: "anna", at: 1_000, to: "chair"}, {villager: "anna", at: 5_000, to: "table"});
            evening.scenes.push(scene("humming", 59_500, {anna: "table"}));
        }, [
            "The scene 'humming' can last 1.5 s longer than 'evening'.",
            "'anna' leaves 'table' 0.5 s before the scene 'humming' can be over."
        ]],
        ["whose walks overlap", ({day}) => day.phases[0].walks[1].at = 55_000, [
            "'ben' sets off again 4.4 s before reaching 'church_rope'.",
            "'ben' is not at 'church_rope' when the bell rings for 'evening'."
        ]],
        ["whose last walk overlaps with the first of the next day", ({day}) => day.phases[1].walks[1].at = 55_000, [
            "'ben' sets off again 6.4 s before reaching 'church_rope'.",
            "'ben' is not at 'church_rope' when the bell rings for 'morning'."
        ]],
        ["who would set off after the phase", ({day}) => day.phases[0].walks.push({villager: "ben", at: 61_000, to: "church_rope"}), [
            "'ben' never sets off for 'church_rope', because 'morning' is over by then."
        ]],
        ["who cannot get somewhere", story => {
            addVault(story);
            story.day.phases[1].walks.push(
                {villager: "anna", at: 1_000, to: "vault_floor"}, {villager: "anna", at: 20_000, to: "table"});
        }, [
            "No way leads 'anna' from 'table' to 'vault_floor'.",
            "No way leads 'anna' from 'vault_floor' to 'table'."
        ]],
        ["who does not end the day where it starts", ({day}) => day.phases[1].walks.push({villager: "anna", at: 1_000, to: "chair"}), [
            "'anna' ends the day at 'chair' and starts it at 'table'.",
            "'anna' should be at 'table' for the scene 'whisper', and not at 'chair'."
        ]],
        ["who should ring the bell and is somewhere else", ({day}) => day.phases[0].walks.pop(), [
            "'ben' is not at 'church_rope' when the bell rings for 'evening'."
        ]],
        ["who should ring the bell and is still on the way", ({day: {phases: [morning, evening]}}) => {
            evening.walks[1].at = 50_000;
            morning.walks[0].at = 5_000;
        }, [
            "'ben' is not at 'church_rope' when the bell rings for 'morning'."
        ]]
    ])("%s is found", (_, change, problems) => {
        expect(problemsAfter(change)).toEqual(problems);
    });
});

describe("the sounds held at once", () => {

    function sizes(megabytes: { [recording: string]: number }): (recording: string) => number {
        return recording => (megabytes[recording] ?? 0) * 1e6 / 96;
    }

    const addNight: Change = ({day}) => day.phases.push({
        id: "night", name: "Night", durationMs: 600_000, walks: [], scenes: [scene("humming", 1_000, {anna: "table"})]
    });

    const giveEverybodyTime: Change = ({day}) => {
        for (const phase of day.phases) {
            phase.durationMs = 1_000_000;
            for (const walk of phase.walks)
                if (walk.to === "church_rope")
                    walk.at = 900_000;
        }
    };

    function problemsWithSizes(megabytes: { [recording: string]: number }): string[] {
        return problemsAfter(story => {
            addNight(story);
            giveEverybodyTime(story);
        }, sizes(megabytes));
    }

    test("may come to just under 48 MB", () => {
        expect(problemsWithSizes({
            "core/bell.ogg": 16, "voices/solved_1.ogg": 5, "voices/whisper_1.ogg": 13, "voices/confession_1.ogg": 13.9
        })).toEqual([]);
    });

    test("name both phases and the size of each part when they are too much", () => {
        expect(problemsWithSizes({
            "core/bell.ogg": 15, "core/hum.ogg": 1,
            "voices/solved_1.ogg": 5, "voices/anna_greeting.ogg": 4,
            "voices/whisper_1.ogg": 12, "voices/whisper_cover.ogg": 1, "voices/confession_1.ogg": 17
        })).toEqual([
            "'morning' and 'evening' can need 51.0 MB at once, and 48 MB is the most: 16.0 MB for the sounds that stay loaded, " +
            "13.0 MB for 'morning', 17.0 MB for 'evening' and 5.0 MB for the conversation 'ending:solved'."
        ]);
    });

    test("are added up from the last phase to the first too", () => {
        expect(problemsWithSizes({
            "core/bell.ogg": 16, "voices/ben_greeting.ogg": 2, "voices/ben_bell_1.ogg": 3,
            "voices/humming_anna.ogg": 20, "voices/whisper_1.ogg": 10
        })).toEqual([
            "'night' and 'morning' can need 51.0 MB at once, and 48 MB is the most: 16.0 MB for the sounds that stay loaded, " +
            "20.0 MB for 'night', 10.0 MB for 'morning' and 5.0 MB for the conversation 'talk:ben'."
        ]);
    });
});

test("Overheard has no problems", () => {
    const outline = readFileSync(new URL("story.md", import.meta.url), "utf8");
    const lengths = new Map(assets.map(({name, durationMs}) => [name, durationMs]));
    const durations = (recording: string) => {
        const ms = lengths.get(recording);
        if (ms === undefined)
            throw new Error(`'${recording}' is not in assets.lock.json`);
        return ms;
    };
    expect(checkStory(STORY, {outline, durations})).toEqual([]);
});
