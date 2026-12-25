import {mkdtempSync, readFileSync, rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {afterEach, beforeEach, expect, test, vi} from "vitest";
import {Budget} from "./budget.ts";
import {durationMs, ffmpeg, loudness} from "./ffmpeg.ts";
import {readLock} from "./lockFile.ts";
import {PLACEHOLDER_SOUNDS} from "./placeholderSounds.ts";
import {ROOT, save} from "./recordings.ts";
import {missingTakes, renderSounds, takesOf} from "./renderSounds.ts";
import {SOUND_EFFECTS} from "./soundEffects.ts";

const RATE = 48_000;

let folder: string;
beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), "overheard-test-"));
});
afterEach(() => rmSync(folder, {recursive: true}));

function service(sound: (seconds: number) => string) {
    const fetch = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
        const {duration_seconds} = JSON.parse(init!.body as string);
        return new Response(new Uint8Array(
            await ffmpeg(["-f", "lavfi", "-i", sound(duration_seconds), "-ac", "2", "-b:a", "128k", "-f", "mp3", "pipe:1"])));
    });
    return {fetch, wait: async () => {}, apiKey: "secret", budget: new Budget(join(folder, "spent.json"))};
}

const lateBeep = (seconds: number) => `aevalsrc='0.3*between(t,0.3,0.4)*sin(2*PI*1000*t)':s=44100:d=${seconds}`;
const steady = (seconds: number) => `aevalsrc='0.1*sin(2*PI*300*t)':s=44100:d=${seconds}`;

async function made(names: string[], elevenLabs: ReturnType<typeof service>): Promise<string[]> {
    await renderSounds(names, elevenLabs, join(folder, "takes"), async (name, sound) => save(join(folder, name), sound));
    return names.map(name => join(folder, name));
}

async function samples(path: string): Promise<Float32Array> {
    const raw = await ffmpeg(["-i", path, "-ac", "1", "-ar", `${RATE}`, "-f", "f32le", "pipe:1"]);
    return new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
}

async function onsets(path: string): Promise<number[]> {
    const sound = await samples(path);
    const peak = sound.reduce((most, value) => Math.max(most, Math.abs(value)), 0);
    const loud = [...sound.keys()].filter(i => Math.abs(sound[i]) > peak / 4);
    return loud.filter((at, i) => i === 0 || at - loud[i - 1] > RATE / 10).map(at => at / RATE);
}

function expectTimes(actual: number[], expected: number[]): void {
    expect(actual).toHaveLength(expected.length);
    expected.forEach((time, i) => expect(Math.abs(actual[i] - time)).toBeLessThan(0.03));
}

test("every sound is as loud as its placeholder, and as long as the one the game was tested with", async () => {
    const names = Object.keys(SOUND_EFFECTS);
    const paths = await made(names, service(steady));
    const tested = new Map(readLock(join(ROOT, "assets.lock.json")).map(({name, durationMs}) => [name, durationMs]));
    for (const [i, name] of names.entries()) {
        expect(Math.abs(await durationMs(paths[i]) - tested.get(name)!), name).toBeLessThan(30);
        expect(Math.abs(await loudness(readFileSync(paths[i])) - PLACEHOLDER_SOUNDS[name].loudness), name).toBeLessThan(1.5);
    }
}, 60_000);

test("the last stroke of the bell keeps the village waiting", async () => {
    const elevenLabs = service(lateBeep);
    const [bell] = await made(["core/bell.ogg"], elevenLabs);
    expectTimes(await onsets(bell), [0.05, 2.05, 4.05, 6.05, 9.45]);
    expect(elevenLabs.fetch).toHaveBeenCalledTimes(1);
});

test("footsteps and the hammer keep their rhythm across the seam of the loop", async () => {
    const [steps, hammer] = await made(["boot/steps_grass.ogg", "core/hammer.ogg"], service(lateBeep));
    expectTimes(await onsets(hammer), [0.55, 1.55, 2.55, 3.55, 4.55, 5.55, 6.55, 7.55]);
    expectTimes(await onsets(steps), [0, 0.5, 1, 1.5, 2, 2.5]);
});

test("a background sound has no gap and no click at the seam of its loop", async () => {
    const [fountain] = await made(["core/fountain.ogg"], service(seconds => `${steady(seconds)},afade=in:d=0.5,afade=out:st=${seconds - 0.5}:d=0.5`));
    const sound = await samples(fountain);
    const loudestOf = (part: Float32Array) => part.reduce((most, value) => Math.max(most, Math.abs(value)), 0);
    const middle = loudestOf(sound.subarray(RATE * 5, RATE * 6));
    expect(loudestOf(sound.subarray(0, RATE / 20))).toBeGreaterThan(middle / 2);
    expect(loudestOf(sound.subarray(-RATE / 20))).toBeGreaterThan(middle / 2);
    expect(Math.abs(sound[0] - sound.at(-1)!)).toBeLessThan(middle / 4);
});

test("takes that are there are used again, and only the missing ones are paid for", async () => {
    const elevenLabs = service(lateBeep);
    const takes = join(folder, "takes");
    const [steps] = await made(["boot/steps_dirt.ogg"], elevenLabs);
    const first = readFileSync(steps);
    expect(elevenLabs.fetch).toHaveBeenCalledTimes(4);

    await made(["boot/steps_dirt.ogg"], elevenLabs);
    expect(elevenLabs.fetch).toHaveBeenCalledTimes(4);
    expect(readFileSync(steps).equals(first)).toBe(true);

    rmSync(takesOf("boot/steps_dirt.ogg", takes)[2]);
    expect(missingTakes("boot/steps_dirt.ogg", takes)).toHaveLength(1);
    await made(["boot/steps_dirt.ogg"], elevenLabs);
    expect(elevenLabs.fetch).toHaveBeenCalledTimes(5);
});

test("silence is refused by name", async () => {
    await expect(made(["core/bell.ogg"], service(seconds => `anullsrc=d=${seconds}`))).rejects.toThrow("--again core/bell.ogg");
});
