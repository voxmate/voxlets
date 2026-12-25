import {existsSync, mkdtempSync, readFileSync, rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {afterEach, beforeEach, expect, test, vi} from "vitest";
import {Budget} from "./budget.ts";
import {generate, priceOfSound, priceOfSpeech} from "./elevenLabs.ts";

const KEY = "sk_very_secret";
const REQUEST = {what: "core/bell.ogg", path: "sound-generation", body: {text: "a bell"}, dollars: 0.4};

let folder: string;
let file: string;
beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), "overheard-test-"));
    file = join(folder, "spent.json");
});
afterEach(() => rmSync(folder, {recursive: true}));

function service(fetch: () => Promise<Response>, limit = 1, apiKey = KEY) {
    return {fetch: vi.fn(fetch), wait: vi.fn(async () => {}), apiKey, budget: new Budget(file, limit)};
}

test("the real limit is ten dollars, over all runs", () => {
    new Budget(file).take(9.99, "a line");
    const budget = new Budget(file);
    expect(() => budget.take(0.02, "a line")).toThrow("a line was not asked for. It costs $0.02, and $9.99 of $10.00 are spent.");
    expect(`${budget}`).toBe("$9.99 of $10.00 are spent.");
});

test("a request that would pass the limit is never sent", async () => {
    const elevenLabs = service(async () => new Response("sound"));
    await generate(REQUEST, elevenLabs);
    await generate(REQUEST, elevenLabs);
    await expect(generate(REQUEST, elevenLabs)).rejects.toThrow("$0.80 of $1.00 are spent");
    expect(elevenLabs.fetch).toHaveBeenCalledTimes(2);
});

test("the cost is written down before the request is sent", async () => {
    let written = "";
    await generate(REQUEST, service(async () => {
        written = readFileSync(file, "utf8");
        return new Response("sound");
    }));
    expect(JSON.parse(written)).toEqual({dollars: 0.4});
});

test("a refusal costs nothing, and whatever may have been billed stays counted", async () => {
    const spentAfter = async (fetch: () => Promise<Response>) => {
        rmSync(file, {force: true});
        const elevenLabs = service(fetch);
        await expect(generate(REQUEST, elevenLabs)).rejects.toThrow();
        return elevenLabs.budget.spent;
    };
    expect(await spentAfter(async () => new Response("no credits", {status: 402}))).toBe(0);
    expect(await spentAfter(async () => new Response("busy", {status: 429}))).toBe(0);
    expect(await spentAfter(async () => new Response("broken", {status: 500}))).toBe(0.4);
    expect(await spentAfter(async () => { throw new TypeError("fetch failed"); })).toBe(0.4);
});

test("the key is in the request and in no message", async () => {
    const elevenLabs = service(async () => new Response(`invalid key ${KEY}`, {status: 401}));
    const problem = await generate(REQUEST, elevenLabs).catch(error => error);
    expect(problem.message).toBe("core/bell.ogg: ElevenLabs answered 401: invalid key (the key)");
    expect(elevenLabs.fetch.mock.calls[0]).toMatchObject([
        "https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128", {headers: {"xi-api-key": KEY}}
    ]);
});

test("a key that Node refuses to send is not quoted either", async () => {
    const elevenLabs = {...service(async () => new Response()), fetch, apiKey: `${KEY}\nsecond line`};
    const problem = await generate(REQUEST, elevenLabs).catch(error => error);
    expect(problem).toBeInstanceOf(Error);
    expect(`${problem.stack} ${problem.cause}`).not.toMatch(KEY);
});

test("speech is priced by its characters, and sound by its seconds but never as less than ten", () => {
    expect(priceOfSpeech("x".repeat(500), "eleven_v4")).toBeCloseTo(0.04);
    expect(priceOfSpeech("x".repeat(500), "eleven_v4_turbo")).toBeCloseTo(0.02);
    expect(() => priceOfSpeech("x", "eleven_v9")).toThrow("no price for 'eleven_v9'");
    expect(priceOfSound(30)).toBeCloseTo(0.06);
    expect(priceOfSound(1)).toBeCloseTo(0.02);
    expect(existsSync(file)).toBe(false);
});
