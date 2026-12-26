import {spawnSync} from "node:child_process";
import {mkdirSync, writeFileSync} from "node:fs";
import {basename, dirname, extname, join} from "node:path";
import {loudestMoment, peak} from "./loudness.ts";
import type {Samples} from "./studio.ts";
import {decibels, Studio} from "./studio.ts";

export interface IRecipe {
    seconds: number;
    loudness: number;
    make: (studio: Studio) => void;
    rate?: number;
    isLoop?: boolean;
    isMono?: boolean;
    quality?: number;
}

export interface IRecording {
    rate: number;
    channels: Samples[];
}

const RATE = 48_000;
const HIGHEST_PEAK = decibels(-0.3);
const ENCODERS: { [ending: string]: string[] } = {
    ".mp3": ["-c:a", "libmp3lame", "-q:a", "2", "-id3v2_version", "0", "-write_id3v1", "0"],
    ".ogg": ["-c:a", "libvorbis", "-q:a", "5"]
};

export function record({seconds, loudness, make, rate = RATE, isLoop = false, isMono = false}: IRecipe): IRecording {
    const studio = new Studio(rate, seconds, isLoop);
    make(studio);
    const heard = [studio.left, isMono ? studio.left : studio.right];
    const gain = decibels(loudness - loudestMoment(heard, rate));
    const channels = (isMono ? [studio.left] : heard).map(channel => channel.map(x => softened(x * gain)));
    return {rate, channels};
}

function softened(x: number): number {
    const bend = HIGHEST_PEAK * 0.8;
    const size = Math.abs(x);
    if (size <= bend) return x;
    return Math.sign(x) * (bend + (HIGHEST_PEAK - bend) * Math.tanh((size - bend) / (HIGHEST_PEAK - bend)));
}

export function wav({rate, channels}: IRecording): Buffer {
    const frames = channels[0].length;
    const bytesPerFrame = channels.length * 2;
    const file = Buffer.alloc(44 + frames * bytesPerFrame);
    file.write("RIFF", 0);
    file.writeUInt32LE(file.length - 8, 4);
    file.write("WAVEfmt ", 8);
    file.writeUInt32LE(16, 16);
    file.writeUInt16LE(1, 20);
    file.writeUInt16LE(channels.length, 22);
    file.writeUInt32LE(rate, 24);
    file.writeUInt32LE(rate * bytesPerFrame, 28);
    file.writeUInt16LE(bytesPerFrame, 32);
    file.writeUInt16LE(16, 34);
    file.write("data", 36);
    file.writeUInt32LE(frames * bytesPerFrame, 40);
    channels.forEach((channel, c) => channel.forEach((x, i) => file.writeInt16LE(Math.round(x * 32767), 44 + i * bytesPerFrame + c * 2)));
    return file;
}

export function save(recording: IRecording, path: string, quality?: number): void {
    const ending = extname(path);
    if (ending === ".wav") return writeFileSync(path, wav(recording));
    const args = ["-y", "-loglevel", "error", "-i", "pipe:0", "-map_metadata", "-1", "-fflags", "+bitexact", "-flags:a", "+bitexact", ...ENCODERS[ending], ...(quality === undefined ? [] : ["-q:a", String(quality)]), path];
    const {stderr, status, error} = spawnSync("ffmpeg", args, {input: wav(recording)});
    if (error) throw error;
    if (status !== 0) throw new Error(`ffmpeg failed: ${stderr}`);
}

export function makeSounds(folder: string, recipes: { [file: string]: IRecipe }, wanted: string[]): void {
    for (const [file, recipe] of Object.entries(recipes)) {
        if (wanted.length > 0 && !wanted.some(word => join(basename(folder), file).includes(word))) continue;
        const recording = record(recipe);
        const path = join(folder, file);
        mkdirSync(dirname(path), {recursive: true});
        save(recording, path, recipe.quality);
        console.log(`${file}: ${(20 * Math.log10(peak(recording.channels))).toFixed(1)} dB at most`);
    }
}
