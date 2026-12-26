import {readFileSync} from "node:fs";
import {describe, expect, test} from "vitest";
import {IExperience} from "./experience";
import levels from "./levels.json";
import {Call, IRehearsal, rehearse} from "./rehearse";
import {EXPERIENCES} from "./scenes";
import {allSpots, SPOTS} from "./where";

const CLIP_BYTES = 64 << 20;
const MOST_SOURCES = 256;
const ALL: readonly IExperience[] = [...EXPERIENCES, allSpots];

function lengthOf(sound: string): number {
    const file = readFileSync(new URL(`../assets/${sound}.ogg`, import.meta.url));
    const header = file.indexOf("\x01vorbis", 0, "latin1");
    return Number(file.readBigInt64LE(file.lastIndexOf("OggS") + 6)) / file.readUInt32LE(header + 12) * 1000;
}

const played = new Map<string, IRehearsal>(ALL.map(experience => [experience.id, rehearse(experience, lengthOf)]));
const callsOf = (id: string, name: string): Call[] => played.get(id)!.calls.filter(call => call[1] === name);

describe.each(ALL)("$id", ({id, seconds, about, name}) => {
    test("has all its sounds, and they fit into the memory of one voxlet", () => {
        const {sounds} = played.get(id)!;
        const bytes = sounds.reduce((sum, sound) => sum + lengthOf(sound) * 48 * 2, 0);
        expect(bytes).toBeGreaterThan(0);
        expect(bytes).toBeLessThan(CLIP_BYTES);
    });

    test("needs the same sounds whether or not their length is known", () => {
        expect(rehearse(ALL.find(other => other.id === id)!).sounds).toEqual(played.get(id)!.sounds);
    });

    test("is over when it says so", () => {
        const lastCall = Math.max(...played.get(id)!.calls.map(([ms]) => ms));
        expect(lastCall).toBeLessThan(seconds * 1000);
        for (const [ms, , [, clipId, options]] of callsOf(id, "createSource"))
            if (!(options as { loop: boolean }).loop)
                expect(ms + lengthOf(played.get(id)!.sounds[clipId as number - 1])).toBeLessThan(seconds * 1000 + 1_500);
    });

    test("keeps to what the engine allows", () => {
        for (const level of Object.values((levels as { [id: string]: { [renderer: string]: number } })[id])) {
            expect(level).toBeGreaterThan(0);
            expect(level).toBeLessThanOrEqual(1);
        }
        expect(callsOf(id, "createSource").length).toBeLessThanOrEqual(MOST_SOURCES);
        for (const [, , [, , {volume, refDistance, maxDistance}]] of callsOf(id, "createSource") as [number, string, [string, number, { volume: number, refDistance: number, maxDistance: number }]][]) {
            expect(volume).toBeLessThanOrEqual(1);
            expect(maxDistance).toBeGreaterThan(refDistance);
        }
        for (const [, , [, path]] of callsOf(id, "moveObject"))
            expect((path as unknown[]).length).toBeLessThanOrEqual(64);
    });

    test("is introduced in short sentences", () => {
        expect(name.length).toBeGreaterThan(3);
        for (const sentence of about.split(/(?<=[.?])\s/))
            expect(sentence.split(" ").length).toBeLessThan(32);
    });
});

test("whoever you turn to in the café is louder than the other five", () => {
    const volumes = new Map<string, number>();
    const talks = () => [...volumes].filter(([source]) => source.startsWith("voices/talk")).map(([, volume]) => volume);
    for (const [, , [source, volume]] of callsOf("cafe", "setSourceVolume"))
        volumes.set(source as string, volume as number);
    expect(talks().filter(volume => volume > 0.9)).toHaveLength(1);
    expect(talks().filter(volume => volume < 0.3)).toHaveLength(5);
});

test("a turn is a movement and ends where it should", () => {
    const turns = callsOf("turn", "setObject").map(([ms, , [, {facing}]]: any) => ({ms, facing}));
    const first = turns.filter(({ms}) => ms < 9_000);
    expect(first.length).toBeGreaterThan(5);
    expect(first[first.length - 1].facing).toBeCloseTo(45);
    first.slice(1).forEach(({facing}, i) => expect(facing - first[i].facing).toBeLessThan(5));
});

test("every spot in front has a twin behind that is as far to the side", () => {
    const sideways = (heading: number) => Math.sin(heading * Math.PI / 180);
    const front = SPOTS.filter(({side}) => side === "front").map(({heading}) => sideways(heading)).sort();
    const behind = SPOTS.filter(({side}) => side === "behind").map(({heading}) => sideways(heading)).sort();
    expect(front).toHaveLength(behind.length);
    front.forEach((side, i) => expect(side).toBeCloseTo(behind[i]));
});
