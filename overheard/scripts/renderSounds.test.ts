import {expect, test} from "vitest";
import {PLACEHOLDER_SOUNDS} from "./placeholderSounds.ts";
import {summary} from "./renderSounds.ts";
import {SOUND_EFFECTS} from "./soundEffects.ts";

test("every sound with a placeholder can be made, and no other", () => {
    expect(Object.keys(SOUND_EFFECTS).sort()).toEqual(Object.keys(PLACEHOLDER_SOUNDS).sort());
    for (const {takeSeconds} of Object.values(SOUND_EFFECTS)) {
        expect(takeSeconds).toBeGreaterThanOrEqual(0.5);
        expect(takeSeconds).toBeLessThanOrEqual(30);
    }
});

test("the summary counts what is asked for, for each sound and in total", () => {
    expect(summary(["core/bell.ogg", "boot/steps_dirt.ogg"], name => name === "core/bell.ogg" ? 1 : 4).split("\n").map(row => row.split(/\s+/))).toEqual([
        ["core/bell.ogg", "8", "seconds", "$0.02"],
        ["boot/steps_dirt.ogg", "4", "seconds", "$0.08"],
        ["total", "12", "seconds", "$0.10"]
    ]);
});
