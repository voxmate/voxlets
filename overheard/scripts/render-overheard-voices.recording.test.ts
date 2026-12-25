import {execFile} from "node:child_process";
import {existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {promisify} from "node:util";
import {afterEach, beforeEach, expect, test} from "vitest";
import {STORY} from "../script";
import {allLines} from "../story";
import {PLACEHOLDER_SOUNDS} from "./placeholderSounds.ts";
import {ROOT} from "./recordings.ts";

const run = promisify(execFile);
const LOCK_FILE = join(ROOT, "assets.lock.json");

let folder: string;
let cast: string;
beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), "overheard-test-"));
    cast = join(folder, "cast.json");
    const voices = [...STORY.suspects.map(({voice}) => voice), STORY.voices.narrator];
    writeFileSync(cast, JSON.stringify(Object.fromEntries(voices.map(name => [name, {elevenLabs: `${name}-id`, stability: 0.5}]))));
});
afterEach(() => rmSync(folder, {recursive: true}));

function start(script: string, ...args: string[]) {
    const {ELEVENLABS_API_KEY, ...env} = process.env;
    return run(process.execPath, [script, ...args], {env});
}

const render = (...args: string[]) => start(join(ROOT, "scripts/render-overheard-voices.ts"), "--cast", cast, ...args);

test("a dry run in plain Node needs no key, says what it would render and writes nothing", async () => {
    const before = existsSync(LOCK_FILE) && readFileSync(LOCK_FILE, "utf8");
    const {stdout} = await render("--dry-run", "--model", "eleven_v4");
    expect(stdout).toMatch("To render with eleven_v4:");
    expect(stdout).toMatch(/cast:narrator +\d+ lines +\d+ characters/);
    expect(stdout).toMatch(/total +\d+ lines +\d+ characters/);
    expect(existsSync(LOCK_FILE) && readFileSync(LOCK_FILE, "utf8")).toBe(before);
});

test("without a release or a key it stops before anything is paid for", async () => {
    await expect(render("--model", "eleven_v4")).rejects.toThrow("--release");
    await expect(render("--model", "eleven_v4", "--release", "latest")).rejects.toThrow("'latest'");
    await expect(render("--model", "eleven_v4", "--release", "overheard-v9.0.0")).rejects.toThrow("ELEVENLABS_API_KEY is not set");
});

test("lines can be rendered once more by a part of their names", async () => {
    const {stdout} = await render("--dry-run", "--again", "act2/solved_");
    expect(stdout).toMatch(/total +9 lines/);
});

test("the sounds have a dry run too", async () => {
    const {stdout} = await start(join(ROOT, "scripts/render-overheard-sounds.ts"), "--dry-run", "--again", "core/bell");
    expect(stdout).toMatch(/^To make:\ncore\/bell.ogg +8 seconds +\$0.02\ntotal +8 seconds/);
});

test("a packed folder works with nothing but Node, and never replaces an older one", async () => {
    const packed = join(folder, "packed");
    await start(join(ROOT, "scripts/pack-for-recording.ts"), packed);
    const voices = await start(join(packed, "scripts/render-overheard-voices.ts"), "--dry-run", "--cast", cast);
    expect(voices.stdout).toMatch(`total ${String(new Set(allLines(STORY).map(({recording}) => recording)).size).padStart(19)} lines`);
    const sounds = await start(join(packed, "scripts/render-overheard-sounds.ts"), "--dry-run");
    expect(sounds.stdout.match(/\.ogg/g)).toHaveLength(Object.keys(PLACEHOLDER_SOUNDS).length);
    await expect(start(join(ROOT, "scripts/pack-for-recording.ts"), packed)).rejects.toThrow("EEXIST");
});
