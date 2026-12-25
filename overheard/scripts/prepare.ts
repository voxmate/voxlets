import {setTimeout as wait} from "node:timers/promises";
import {Budget} from "./budget.ts";
import type {IElevenLabs} from "./elevenLabs.ts";
import {ffmpeg} from "./ffmpeg.ts";
import {checkRelease} from "./lockFile.ts";
import {SPENT} from "./recordings.ts";

export async function prepare(release: string | undefined): Promise<IElevenLabs> {
    if (!release)
        throw new Error("Say in which new release the recordings will be published, with --release overheard-v1.0.1");
    checkRelease(release);
    const apiKey = process.env.ELEVENLABS_API_KEY;
    if (!apiKey)
        throw new Error("ELEVENLABS_API_KEY is not set");
    await ffmpeg(["-f", "lavfi", "-i", "anullsrc=d=0.1", "-c:a", "libvorbis", "-f", "null", "-"]);
    return {fetch, wait, apiKey, budget: new Budget(SPENT)};
}
