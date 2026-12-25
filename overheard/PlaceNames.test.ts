import {ITimers, WorldClock} from "@voxmate/orc/spatial";
import {afterEach, beforeEach, expect, test, vi} from "vitest";
import {PlaceNames} from "./PlaceNames";
import {WorldTimer} from "./WorldTimer";

const timers: ITimers = {
    setTimeout(fn, ms) {
        const id = setTimeout(fn, ms);
        return () => clearTimeout(id);
    }
};

let clock: WorldClock;
let said: string[];
let places: PlaceNames;

beforeEach(() => {
    vi.useFakeTimers();
    clock = new WorldClock(() => Date.now());
    said = [];
    places = new PlaceNames(clock, timers, name => said.push(name));
});

afterEach(() => {
    vi.useRealTimers();
});

function pass(ms: number) {
    vi.advanceTimersByTime(ms);
}

test("a place is named when the player has been in it for a moment, and not if they only cut its corner", () => {
    places.entered("square", "Village Square");
    pass(400);
    places.left("square");
    pass(5000);
    expect(said).toEqual([]);

    places.entered("tavern", "Tavern");
    pass(1000);
    expect(said).toEqual(["Tavern"]);
});

test("somebody who goes from one place into the next hears only where they end up", () => {
    places.entered("hall", "Manor hall");
    pass(300);
    places.entered("garden", "Manor garden");
    places.left("hall");
    pass(1000);

    expect(said).toEqual(["Manor garden"]);
});

test("stepping out and in again is not worth a word, and coming back later is", () => {
    places.entered("tavern", "Tavern");
    pass(60_000);
    places.left("tavern");
    pass(3000);
    places.entered("tavern", "Tavern");
    pass(1000);
    expect(said).toEqual(["Tavern"]);

    places.left("tavern");
    pass(20_000);
    places.entered("tavern", "Tavern");
    pass(1000);
    expect(said).toEqual(["Tavern", "Tavern"]);
});

test("a place the player has been told of already is not named again", () => {
    places.knows("woods");
    places.entered("woods", "Whispering Woods");
    pass(1000);

    expect(said).toEqual([]);
});

test("nothing is said into an open menu, and the rest of the time passes after it", () => {
    places.entered("tavern", "Tavern");
    pass(300);
    const close = clock.hold();
    pass(5000);
    expect(said).toEqual([]);

    close();
    pass(300);
    expect(said).toEqual([]);
    pass(200);
    expect(said).toEqual(["Tavern"]);
});

test("what waiting for the bell jumps past is not said any more", () => {
    const done = vi.fn();
    new WorldTimer(clock, timers).set(15_000, done);
    pass(5000);

    clock.skipTo(90_000);
    pass(60_000);

    expect(done).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
});
