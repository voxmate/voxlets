import {existsSync, mkdirSync, readFileSync, renameSync, writeFileSync} from "node:fs";
import {dirname, join} from "node:path";
import {fileURLToPath} from "node:url";
import type {ILineSpec} from "@voxmate/orc/spatial";
import type {IStory} from "../story";
import {PLACEHOLDER_MARK} from "./ffmpeg.ts";

export const ROOT = fileURLToPath(new URL("..", import.meta.url));
export const RECORDINGS = join(ROOT, "release-assets");
export const TAKES = join(ROOT, "takes");
export const SPENT = join(ROOT, "scripts/spent.json");
export const NEEDED = "needed.json";

export interface ISpokenLine {
    recording: string;
    speaker: string;
    cast: string;
    text: string;
}

export interface INeeded {
    lines: ISpokenLine[];
    sounds: string[];
}

export function neededBy(story: IStory, said: ILineSpec[], voiceOf: (story: IStory, speaker: string) => string): INeeded {
    const {map, sounds: {footsteps, doorOpen, doorClose, bump, bell}, extraSounds} = story;
    const lines = new Map(said.map(({recording, speaker, text}) =>
        [recording, {recording, speaker, cast: voiceOf(story, speaker), text}]));
    return {
        lines: [...lines.values()],
        sounds: [...new Set([
            ...Object.values(footsteps), doorOpen, doorClose, bump, bell,
            ...map.landmarks.map(({sound}) => sound), ...extraSounds
        ])]
    };
}

export async function loadNeeded(): Promise<INeeded> {
    const packed = readJson<INeeded | null>(join(ROOT, NEEDED), null);
    if (packed)
        return packed;

    const {runnerImport} = await import("vite");
    const load = async <T>(file: string) =>
        (await runnerImport<T>(join(ROOT, file), {configFile: false, root: ROOT, logLevel: "error"})).module;
    const {STORY} = await load<typeof import("../script")>("script.ts");
    const {allLines, voiceOf} = await load<typeof import("../story")>("story.ts");
    return neededBy(STORY, allLines(STORY), voiceOf);
}

export function isRecorded(name: string, folder = RECORDINGS): boolean {
    const path = join(folder, name);
    return existsSync(path) && !readFileSync(path).includes(PLACEHOLDER_MARK);
}

export function readJson<T>(path: string, otherwise: T): T {
    return existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : otherwise;
}

export function save(path: string, content: string | Uint8Array): void {
    mkdirSync(dirname(path), {recursive: true});
    const unfinished = join(dirname(path), `.unfinished-${process.pid}`);
    writeFileSync(unfinished, content);
    renameSync(unfinished, path);
}
