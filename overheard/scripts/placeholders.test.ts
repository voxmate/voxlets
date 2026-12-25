import {expect, test} from "vitest";
import {STORY} from "../script";
import {allLines, voiceOf} from "../story";
import {PLACEHOLDER_SOUNDS, speech, withoutTags} from "./placeholderSounds.ts";
import {neededBy} from "./recordings.ts";

const NEEDED = neededBy(STORY, allLines(STORY), voiceOf);

test("everything the story plays is needed once", () => {
    const {lines, sounds} = NEEDED;
    const recordings = lines.map(({recording}) => recording);
    expect(new Set(recordings).size).toBe(recordings.length);
    expect(recordings.filter(name => name.endsWith("/ending_again_1.ogg"))).toHaveLength(1);
    expect(sounds).toEqual(expect.arrayContaining(
        ["boot/steps_water.ogg", "core/door_open.ogg", "core/bell.ogg", "core/fountain.ogg", "core/hammer.ogg"]));
    expect(new Set(sounds).size).toBe(sounds.length);
});

test("every sound and every voice of the story has a placeholder, and no other", () => {
    expect(Object.keys(PLACEHOLDER_SOUNDS).sort()).toEqual([...NEEDED.sounds].sort());
    const voices = new Set(NEEDED.lines.map(({cast}) => speech(cast, "line.txt").graph));
    expect(voices.size).toBe(6);
});

test("performance tags are not spoken", () => {
    expect(withoutTags("[sighs] One cup. [uneasy] One cup, Garrick.")).toBe("One cup. One cup, Garrick.");
    expect(NEEDED.lines.filter(({text}) => /[[\]]/.test(withoutTags(text)) || withoutTags(text) === "")).toEqual([]);
});
