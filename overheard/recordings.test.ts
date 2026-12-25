import {expect, test} from "vitest";
import {lengthOf, prefetchOrder} from "./recordings";
import {STORY} from "./script";

test("a game that is opened again at Dusk or Night fetches the voices of the evening first", () => {
    const morningFirst = ["core/*", "voices/act1/*", "voices/act2/*"];
    const eveningFirst = ["core/*", "voices/act2/*", "voices/act1/*"];

    expect(STORY.day.phases.map((_, phase) => prefetchOrder(phase)))
        .toEqual([morningFirst, morningFirst, eveningFirst, eveningFirst]);
});

test("a recording without a length is reported by name", () => {
    expect(lengthOf(STORY.sounds.bell)).toBeGreaterThan(0);
    expect(() => lengthOf("voices/act1/nobody.ogg")).toThrow("'voices/act1/nobody.ogg' is not in assets.lock.json");
});
