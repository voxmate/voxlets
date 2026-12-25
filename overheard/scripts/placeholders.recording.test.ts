import {existsSync, mkdtempSync, readFileSync, rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {afterEach, beforeEach, expect, test} from "vitest";
import {STORY} from "../script";
import {allLines, voiceOf} from "../story";
import {durationMs, PLACEHOLDER_MARK} from "./ffmpeg.ts";
import {makePlaceholders} from "./placeholders.ts";
import {neededBy, save} from "./recordings.ts";

const NEEDED = neededBy(STORY, allLines(STORY), voiceOf);

let folder: string;
beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), "overheard-test-"));
});
afterEach(() => rmSync(folder, {recursive: true}));

test("placeholders are made for what is missing, and recordings are never touched", async () => {
    const [spoken, recorded, released] = NEEDED.lines;
    const needed = {lines: [spoken, recorded, released], sounds: ["boot/bump.ogg", "core/bell.ogg"]};
    save(join(folder, recorded.recording), "a recording");
    save(join(folder, "core/bell.ogg"), "a recording");
    const rendered = {[released.recording]: {text: released.text, voice: "id", stability: 0.5, model: "eleven_v4"}};

    const made = await makePlaceholders(needed, rendered, folder);
    expect(made).toEqual([spoken.recording, "boot/bump.ogg"]);
    expect(readFileSync(join(folder, recorded.recording), "utf8")).toBe("a recording");
    expect(readFileSync(join(folder, "core/bell.ogg"), "utf8")).toBe("a recording");
    expect(existsSync(join(folder, released.recording))).toBe(false);
    expect(await durationMs(join(folder, spoken.recording))).toBeGreaterThan(2_000);
});

test("a placeholder is known as one, and making it again gives the same file", async () => {
    const needed = {lines: NEEDED.lines.slice(0, 1), sounds: ["boot/steps_stone.ogg"]};
    const files = [NEEDED.lines[0].recording, "boot/steps_stone.ogg"].map(name => join(folder, name));
    await makePlaceholders(needed, {}, folder);
    const first = files.map(path => readFileSync(path));
    expect(first.every(content => content.includes(PLACEHOLDER_MARK))).toBe(true);

    expect(await makePlaceholders(needed, {}, folder)).toHaveLength(2);
    expect(files.every((path, i) => readFileSync(path).equals(first[i]))).toBe(true);
});
