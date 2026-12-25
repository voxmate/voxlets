import {mkdtempSync, rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {afterEach, beforeEach, expect, test, vi} from "vitest";
import {Budget} from "./budget.ts";
import type {ICast, ILineToRender, IRenderedLines} from "./renderVoices.ts";
import {castLines, linesToRender, renderLines, summary, withRendered} from "./renderVoices.ts";

const CAST: ICast = {
    "cast:woman_warm": {elevenLabs: "marta-id", stability: 0.5},
    "cast:man_gruff": {elevenLabs: "garrick-id", stability: 0.4}
};

function line(name: string, cast = "cast:woman_warm", text = `[sighs] ${name}`) {
    return {recording: `voices/act1/${name}.ogg`, speaker: "somebody", cast, text};
}

const STORY = castLines([
    line("a"), line("b"), line("c"), line("d"), line("e"), line("f", "cast:man_gruff"), line("g", "cast:man_gruff")
], CAST, "eleven_v4_turbo");

function rendered(lines: ILineToRender[]): IRenderedLines {
    return lines.reduce<IRenderedLines>((all, next) => withRendered(all, next, lines), {});
}

let folder: string;
beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), "overheard-test-"));
});
afterEach(() => rmSync(folder, {recursive: true}));

const always = () => true;
const names = (lines: ILineToRender[]) => lines.map(({recording}) => recording.slice("voices/act1/".length, -".ogg".length));

const audio = (text = "sound") => new Response(text);
const refusal = (status: number, code: string) => new Response(JSON.stringify({detail: {code}}), {status});

function service(answer: (text: string, attempt: number) => Response) {
    const said: string[] = [];
    const speaking = new Set<string>();
    const overlaps: string[][] = [];
    const wait = vi.fn(async () => {});
    const fetch = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
        const {text} = JSON.parse(init!.body as string);
        said.push(text);
        speaking.add(text);
        overlaps.push([...speaking]);
        await new Promise(resolve => setTimeout(resolve, 1));
        speaking.delete(text);
        return answer(text, said.filter(other => other === text).length);
    });
    return {fetch, wait, apiKey: "secret", budget: new Budget(join(folder, "spent.json")), said, overlaps};
}

test("a line is rendered again only when its text, voice, stability or model has changed", () => {
    const record = rendered(STORY);
    expect(linesToRender(STORY, record, always)).toEqual([]);

    const changed = STORY.map((next, i) => [
        {...next, text: "[laughs] a"}, {...next, voice: "other-id"}, {...next, stability: 0.9}, {...next, model: "eleven_v4"}
    ][i] ?? next);
    expect(names(linesToRender(changed, record, always))).toEqual(["a", "b", "c", "d"]);
});

test("a line whose recording is neither here nor in a release is rendered again", () => {
    expect(names(linesToRender(STORY, rendered(STORY), name => !name.endsWith("/b.ogg")))).toEqual(["b"]);
});

test("the record follows the order of the story and forgets lines that are gone", () => {
    const [a, b, c] = STORY;
    const record = withRendered(rendered([b, c]), a, [a, c]);
    expect(Object.keys(record)).toEqual([a.recording, c.recording]);
    expect(record[a.recording]).toEqual({text: "[sighs] a", voice: "marta-id", stability: 0.5, model: "eleven_v4_turbo"});
});

test("a voice that is not in the cast list is refused by name", () => {
    expect(() => castLines([line("a", "cast:nobody")], CAST, "eleven_v4_turbo")).toThrow("cast:nobody");
});

test("the summary counts lines and characters with their tags, for each voice and in total", () => {
    expect(summary(STORY).split("\n").map(row => row.split(/\s+/))).toEqual([
        ["cast:man_gruff", "2", "lines", "18", "characters", "$0.00"],
        ["cast:woman_warm", "5", "lines", "45", "characters", "$0.00"],
        ["total", "7", "lines", "63", "characters", "$0.00"]
    ]);
});

test("a line is asked for with its voice, stability, model and tags", async () => {
    const elevenLabs = service(() => audio());
    const kept: string[] = [];
    await renderLines(STORY.slice(5, 6), elevenLabs, async ({recording}, sound) => {
        kept.push(recording, Buffer.from(sound).toString());
    });

    expect(kept).toEqual(["voices/act1/f.ogg", "sound"]);
    const [url, init] = elevenLabs.fetch.mock.calls[0];
    expect(url).toMatch("https://api.elevenlabs.io/v1/text-to-speech/garrick-id/stream?");
    expect(init).toMatchObject({method: "POST", headers: {"xi-api-key": "secret"}});
    expect(JSON.parse(init!.body as string)).toEqual({
        text: "[sighs] f", model_id: "eleven_v4_turbo", voice_settings: {stability: 0.4}
    });
});

test("every voice says one line by itself before a few are asked for at once", async () => {
    const elevenLabs = service(() => audio());
    await renderLines(STORY, elevenLabs, async () => {});

    expect(elevenLabs.said).toHaveLength(STORY.length);
    expect(elevenLabs.overlaps.slice(0, 2)).toEqual([["[sighs] a"], ["[sighs] f"]]);
    expect(Math.max(...elevenLabs.overlaps.map(({length}) => length))).toBe(3);
});

test("a voice that is still being added and a full queue are waited for, longer each time", async () => {
    const elevenLabs = service((_, attempt) =>
        [refusal(409, "already_running"), refusal(429, "concurrent_limit_exceeded")][attempt - 1] ?? audio());
    const keep = vi.fn(async () => {});
    await renderLines(STORY.slice(0, 1), elevenLabs, keep);

    expect(keep).toHaveBeenCalledTimes(1);
    expect(elevenLabs.wait.mock.calls).toEqual([[2_000], [4_000]]);
});

test("a service that stays busy is given up in the end", async () => {
    const elevenLabs = service(() => refusal(429, "system_busy"));
    await expect(renderLines(STORY, elevenLabs, async () => {})).rejects.toThrow("voices/act1/a.ogg: ElevenLabs answered 429");
    expect(new Set(elevenLabs.said)).toEqual(new Set(["[sighs] a"]));
});

test("after a refusal nothing new is asked for, and what is under way is still kept", async () => {
    const elevenLabs = service(text => text === "[sighs] b" ? refusal(402, "insufficient_credits") : audio());
    const kept: string[] = [];
    const work = renderLines(STORY, elevenLabs, async next => {
        await new Promise(resolve => setTimeout(resolve, 5));
        kept.push(...names([next]));
    });

    await expect(work).rejects.toThrow("insufficient_credits");
    expect(kept).toEqual(["a", "f", "c", "d"]);
    expect(elevenLabs.wait).not.toHaveBeenCalled();
    expect(elevenLabs.fetch.mock.calls.every(([, init]) => init!.signal === undefined)).toBe(true);
});
