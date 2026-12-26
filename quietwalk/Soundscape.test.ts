import {FakeWorld} from "@voxmate/orc/spatial/fakeWorld";
import {afterEach, beforeEach, expect, test, vi} from "vitest";

const engine = vi.hoisted(() => ({world: null as any, assets: {ensure: vi.fn()}}));
vi.mock("@voxmate/voxmate", () => ({default: engine}));

import {Part, START} from "./place";
import {ALL_SOUNDS} from "./scenery";
import {IWalker, Soundscape} from "./Soundscape";

const BARN = {x: -33, y: 230};

let world: FakeWorld;
let walker: IWalker;
let soundscape: Soundscape;
let missing: Set<string>;

let wakes: number;

const timers = {
    setTimeout: (fn: () => void, ms: number) => {
        const timer = setTimeout(() => {
            ++wakes;
            fn();
        }, ms);
        return () => clearTimeout(timer);
    }
};

const volumeOf = (bed: string) => world.sources.get(`bed:${bed}:0`)?.volume;
const played = () => world.called("createSource").filter(([id]) => id.startsWith("life:")).map(([, clip]) => world.clips.get(clip)!.asset.slice(1));

async function begin(part: Part, at: { x: number, y: number } = START) {
    walker = {x: at.x, y: at.y, isWalking: false};
    soundscape = new Soundscape(timers, () => walker);
    void soundscape.begin(part);
    await vi.advanceTimersByTimeAsync(100);
}

beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    world = new FakeWorld();
    world.durationOf = asset => asset.startsWith("~loops/") ? 30_000 : 2_000;
    engine.world = world;
    missing = new Set();
    wakes = 0;
    engine.assets.ensure.mockReset().mockImplementation(async (sound: string) => {
        if (missing.has(sound))
            throw "offline";
    });
});

afterEach(() => {
    soundscape.stop();
    world.clearScene();
    vi.useRealTimers();
    vi.restoreAllMocks();
});

test("the sea swells up from silence, and nothing of the night is heard in the morning", async () => {
    await begin("morning");
    expect(volumeOf("waves")).toBeLessThan(0.1);
    await vi.advanceTimersByTimeAsync(6_000);
    expect(volumeOf("waves")).toBe(1);
    expect(volumeOf("crickets")).toBe(0);
    expect(volumeOf("rain")).toBe(0);
    expect(world.loaded.map(asset => asset.slice(1)).sort()).toEqual([...ALL_SOUNDS].sort());
});

test("the sea swells up just as fast when the part of the day begins that it already is", async () => {
    await begin("morning");
    soundscape.turnTo("morning");
    await vi.advanceTimersByTimeAsync(6_000);
    expect(volumeOf("waves")).toBe(1);
});

test("a wave runs along the beach instead of breaking everywhere at once", async () => {
    await begin("morning");
    const starts = [0, 1, 2, 3].map(i => world.sources.get(`bed:waves:${i}`)!.options.startOffsetMs);
    expect(starts).toEqual([0, 28_700, 27_400, 26_100]);
});

test("night falls slowly, and other animals call", async () => {
    await begin("morning", {x: -30, y: 140});
    await vi.advanceTimersByTimeAsync(60_000);
    expect(played().some(sound => /robin|blackbird/.test(sound))).toBe(true);
    expect(played().some(sound => /owl|nightingale/.test(sound))).toBe(false);

    soundscape.turnTo("night");
    await vi.advanceTimersByTimeAsync(2_000);
    expect(volumeOf("crickets")).toBeLessThan(0.15);
    await vi.advanceTimersByTimeAsync(20_000);
    expect(volumeOf("crickets")).toBeCloseTo(0.6);

    const before = played().length;
    await vi.advanceTimersByTimeAsync(90_000);
    const atNight = played().slice(before);
    expect(atNight.some(sound => sound.includes("nightingale"))).toBe(true);
    expect(atNight.some(sound => /robin|blackbird|cuckoo|sparrows/.test(sound))).toBe(false);
});

test("the rain comes when somebody comes to the barn, and the birds wait for its end", async () => {
    await begin("morning", BARN);
    await vi.advanceTimersByTimeAsync(20_000);
    expect(volumeOf("rain")).toBeCloseTo(0.45);
    expect(volumeOf("roof")).toBeCloseTo(0.7);
    expect(volumeOf("grasshoppers")).toBeCloseTo(0);

    const before = played().length;
    await vi.advanceTimersByTimeAsync(60_000);
    const inTheRain = played().slice(before);
    expect(inTheRain.some(sound => sound.includes("thunder"))).toBe(true);
    expect(inTheRain.some(sound => sound.includes("bucket"))).toBe(true);
    expect(inTheRain.some(sound => /robin|blackbird|sparrows/.test(sound))).toBe(false);

    walker = {...START, isWalking: false};
    await vi.advanceTimersByTimeAsync(260_000);
    expect(volumeOf("rain")).toBe(0);
});

test("wind and rain stay around somebody who walks, and do not turn with them", async () => {
    await begin("morning");
    walker = {x: -30, y: 100, isWalking: true};
    await vi.advanceTimersByTimeAsync(2_000);
    expect(world.getObjects().find(({id}) => id === "air")).toMatchObject({x: -30, y: 100, facing: 0});
    expect(world.sources.get("bed:wind:0")!.options.object).toBe("air");
});

test("a cat that is stroked purrs louder for a while", async () => {
    await begin("morning", BARN);
    await vi.advanceTimersByTimeAsync(6_000);
    const usual = volumeOf("cat")!;
    soundscape.handle("cat", BARN);
    expect(volumeOf("cat")).toBeGreaterThan(usual);
    await vi.advanceTimersByTimeAsync(40_000);
    expect(volumeOf("cat")).toBeCloseTo(usual);
});

test("what could not be loaded is asked for again, and is heard when it is there", async () => {
    missing.add("loops/brook.ogg");
    await begin("morning");
    expect(volumeOf("brook")).toBeUndefined();
    missing.clear();
    await vi.advanceTimersByTimeAsync(22_000);
    expect(volumeOf("brook")).toBe(1);
});

test("an hour leaves nothing behind but what is sounding, and does not wake the phone too often", async () => {
    await begin("morning");
    await vi.advanceTimersByTimeAsync(60_000);
    wakes = 0;
    await vi.advanceTimersByTimeAsync(60 * 60_000);
    expect(world.sources.size).toBeLessThan(80);
    expect(world.objects.size).toBeLessThan(8);
    expect(wakes / 3_600).toBeLessThan(1.5);
});

test("after the end nothing begins any more", async () => {
    await begin("morning");
    await vi.advanceTimersByTimeAsync(10_000);
    soundscape.stop();
    world.clearScene();
    world.forget();
    await vi.advanceTimersByTimeAsync(120_000);
    expect(world.calls).toEqual([]);
});
