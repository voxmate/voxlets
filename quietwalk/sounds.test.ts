import {readdirSync, readFileSync, statSync} from "node:fs";
import {expect, test} from "vitest";
import {soundsFrom} from "./loadingOrder";
import {MAP, PARTS, SOUNDS, START} from "./place";
import {ALL_SOUNDS, BEDS, TRAVELLERS} from "./scenery";
import manifest from "./voxlet.json";

const ASSETS = new URL("./assets/", import.meta.url);
const STEPS_AND_BELL = [...Object.values(SOUNDS.footsteps), SOUNDS.bump, SOUNDS.bell];
const MEGABYTE = 1_000_000;

const MOST_AT_ONCE = 20;
const CLIP_MEMORY = 64 * 1024 * 1024;
const BYTES_PER_SECOND = 48_000 * 2;

const files = readdirSync(ASSETS, {recursive: true, encoding: "utf8"}).filter(file => file.endsWith(".ogg"));
const bytesOf = (sounds: string[]) => sounds.reduce((sum, sound) => sum + statSync(new URL(sound, ASSETS)).size, 0);

function secondsOf(sound: string): number {
    const ogg = readFileSync(new URL(sound, ASSETS));
    const rate = ogg.readUInt32LE(ogg.indexOf("\x01vorbis") + 12);
    return Number(ogg.readBigInt64LE(ogg.lastIndexOf("OggS") + 6)) / rate;
}

test("every file is used, and every sound has its file", () => {
    expect([...ALL_SOUNDS, ...STEPS_AND_BELL].sort()).toEqual(files.sort());
});

test("less than 3 MB have to arrive before somebody can walk along the shore and hear it", () => {
    const firstHeard = soundsFrom(START, "morning").slice(0, 12);
    expect(manifest.bootAssets).toEqual([]);
    expect(firstHeard).toEqual(expect.arrayContaining(["loops/waves.ogg", "loops/sea.ogg", "loops/wind.ogg", "loops/brook.ogg"]));
    expect(bytesOf([...STEPS_AND_BELL, ...firstHeard])).toBeLessThan(3 * MEGABYTE);
});

test("all of it is less than 6 MB", () => {
    expect(bytesOf(files)).toBeLessThan(6 * MEGABYTE);
});

test("all sounds fit into the memory that the engine gives one voxlet, with room to spare", () => {
    const seconds = files.reduce((sum, file) => sum + secondsOf(file), 0);
    expect(seconds * BYTES_PER_SECOND).toBeLessThan(0.9 * CLIP_MEMORY);
});

test("wherever the walk begins, what is near arrives before what is far, and night sounds wait by day", () => {
    const inTheBarn = soundsFrom({x: -33, y: 248}, "morning");
    expect(inTheBarn.indexOf("loops/purr.ogg")).toBeLessThan(inTheBarn.indexOf("loops/waves.ogg"));
    const onTheShore = soundsFrom(START, "morning");
    expect(onTheShore.indexOf("loops/waves.ogg")).toBeLessThan(onTheShore.indexOf("loops/fountain.ogg"));
    expect(onTheShore.indexOf("calls/owl_1.ogg")).toBeGreaterThan(onTheShore.indexOf("calls/drip_1.ogg"));
    const atNight = soundsFrom(START, "night");
    expect(atNight.indexOf("loops/crickets.ogg")).toBeLessThan(atNight.indexOf("loops/grasshoppers.ogg"));
});

function everywhere(visit: (x: number, y: number) => void) {
    const [west, south, east, north] = MAP.bounds;
    for (let x = west + 5; x < east; x += 5)
        for (let y = south + 5; y < north; y += 5)
            visit(x, y);
}

const isHeard = (spots: { x: number, y: number }[], x: number, y: number, far: number) =>
    spots.filter(spot => Math.hypot(spot.x - x, spot.y - y) < far);

test("nowhere are more than twenty things in earshot at once, in any part of the day and any weather", () => {
    everywhere((x, y) => {
        for (const part of PARTS)
            for (const isRaining of [false, true]) {
                const loops = BEDS
                    .filter(({by, inTheDry, inRain}) => by?.[part] !== 0 && (isRaining ? inRain : inTheDry) !== 0)
                    .reduce((sum, {follows, spots, far}) => sum + (follows ? spots : isHeard(spots, x, y, far)).length, 0);
                const travellers = TRAVELLERS.filter(({parts, weather, way, far}) =>
                    parts.includes(part) && !(weather && isRaining) && isHeard(way, x, y, far).length > 0).length;
                expect(loops + travellers, `${x}, ${y} at ${part}${isRaining ? ", in the rain" : ""}`).toBeLessThanOrEqual(MOST_AT_ONCE);
            }
    });
});

test("there is something to hear everywhere besides the wind, also for somebody who stands still", () => {
    everywhere((x, y) => {
        for (const part of PARTS)
            expect(BEDS.some(({follows, by, inTheDry, spots, far}) =>
                !follows && by?.[part] !== 0 && inTheDry !== 0 && isHeard(spots, x, y, far).length > 0), `${x}, ${y} at ${part}`).toBe(true);
    });
});
