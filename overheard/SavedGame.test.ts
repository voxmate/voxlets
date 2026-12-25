import {beforeEach, expect, test, vi} from "vitest";
import {SavedGame} from "./SavedGame";
import {STORY} from "./script";

beforeEach(() => {
    const stored = new Map<string, string>();
    vi.stubGlobal("localStorage", {
        getItem: (key: string) => stored.get(key) ?? null,
        setItem: (key: string, value: string) => void stored.set(key, value)
    });
});

function reopened(): SavedGame {
    return new SavedGame(STORY);
}

test("a new game begins in the clearing, on the first Morning, with the doors as on the map", () => {
    const {game, preferences} = reopened();

    expect(game).toMatchObject({
        phase: 0, day: 1, wisp: false, clues: [], player: {x: -28, y: 30, facing: 135},
        openDoors: ["garden_doors", "garden_gate", "cottage_door"]
    });
    expect(preferences).toEqual({knowsControls: false, driver: "swipe", voices: "recorded"});
});

test("what has been saved is there when the game is opened again", () => {
    const saved = reopened();
    Object.assign(saved.game, {phase: 2, clues: ["one_cup"], player: {x: 1, y: 2, facing: 90}, wisp: true});
    saved.preferences.driver = "touch";
    saved.save();

    expect(reopened().game).toEqual(saved.game);
    expect(reopened().preferences.driver).toBe("touch");
});

test("after a failed accusation it is the next Morning, and only what the player knows is left", () => {
    const saved = reopened();
    Object.assign(saved.game, {
        introduced: true, hasBeenWisp: true, phase: 3, day: 2, player: {x: 1, y: 2, facing: 90}, openDoors: [],
        clues: ["one_cup"], met: ["marta"], asked: ["marta_stand"]
    });

    saved.wakeAgain();

    const morning = new SavedGame(STORY).game;
    expect(morning).toMatchObject({
        introduced: true, hasBeenWisp: true, clues: ["one_cup"], met: ["marta"], asked: ["marta_stand"],
        phase: 0, day: 3, wisp: false, player: {x: -28, y: 30, facing: 135}, solved: false
    });
    expect(morning.openDoors).toHaveLength(3);
});

test("a new game forgets the old one, but not how the player likes to play", () => {
    const saved = reopened();
    saved.game.clues.push("one_cup");
    Object.assign(saved.preferences, {knowsControls: true, driver: "compass"});
    saved.solve();
    expect(reopened().game.solved).toBe(true);

    saved.startOver();

    expect(reopened().game).toMatchObject({clues: [], solved: false, introduced: false});
    expect(reopened().preferences).toEqual({knowsControls: true, driver: "compass", voices: "recorded"});
});

test("starting over is like the very first launch, except for the chosen controls and voices", () => {
    const first = reopened();
    const saved = reopened();
    Object.assign(saved.game, {
        introduced: true, hasBeenWisp: true, wisp: true, phase: 2, day: 3, player: {x: 1, y: 2, facing: 90},
        openDoors: ["tavern_door"], clues: ["one_cup"], met: ["marta"], asked: ["marta_stand"]
    });
    Object.assign(saved.preferences, {knowsControls: true, driver: "compass", voices: "live"});
    saved.save();

    saved.forgetEverything();

    expect(reopened().game).toEqual(first.game);
    expect(reopened().preferences).toEqual({...first.preferences, driver: "compass", voices: "live"});
});
