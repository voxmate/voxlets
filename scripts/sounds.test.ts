import {readdirSync, readFileSync} from "node:fs";
import {expect, test} from "vitest";
import {FOUR_COLORS} from "./fourcolors.ts";
import {loudestMoment, peak} from "./loudness.ts";
import {MATHDOKU} from "./mathdoku.ts";
import type {IRecipe, IRecording} from "./soundFile.ts";
import {record, wav} from "./soundFile.ts";
import {Studio} from "./studio.ts";
import {VOXVILLE} from "./voxville.ts";

const VOXLETS = new URL("../", import.meta.url);
const RECIPES: { [file: string]: IRecipe } = Object.fromEntries(
    Object.entries({fourcolors: FOUR_COLORS, mathdoku: MATHDOKU, voxville: VOXVILLE})
        .flatMap(([voxlet, sounds]) => Object.entries(sounds).map(([file, recipe]) => [`${voxlet}/${file}`, recipe])));
const RECORDINGS = Object.entries(RECIPES).map(([file, recipe]) => ({file, recipe, recording: record(recipe)}));
const LANDSCAPES = RECORDINGS.filter(({recipe}) => recipe.isLoop);

const together = (channels: Float64Array[]) => channels[0].map((_, i) => channels.reduce((sum, channel) => sum + channel[i], 0) / channels.length);
const level = (sound: Float64Array) => 10 * Math.log10(sound.reduce((sum, x) => sum + x * x, 0) / sound.length + 1e-12);

test("every sound in this repository is made by a recipe, and every recipe has its file", () => {
    const sounds = readdirSync(VOXLETS, {recursive: true, encoding: "utf8"})
        .filter(file => /\.(mp3|wav|ogg|opus|m4a|aac|flac)$/.test(file) && !/(^|\/)(node_modules|release-assets|takes)\//.test(file));
    expect(sounds.sort()).toEqual(Object.keys(RECIPES).sort());
});

test.each(RECORDINGS)("$file has its length and loudness and is not cut off at the top", ({recipe, recording: {rate, channels}}) => {
    expect(channels[0].length).toBe(Math.round(recipe.seconds * rate));
    expect(Math.abs(loudestMoment(channels.length === 1 ? [channels[0], channels[0]] : channels, rate) - recipe.loudness)).toBeLessThan(0.5);
    expect(peak(channels)).toBeLessThan(0.97);
});

test.each(LANDSCAPES)("$file is what the script makes", ({file, recording}) => {
    const [made, kept] = [wav(recording), readFileSync(new URL(file, VOXLETS))];
    expect(made.length).toBe(kept.length);
    let furthest = 0;
    for (let at = 44; at < made.length; at += 2) furthest = Math.max(furthest, Math.abs(made.readInt16LE(at) - kept.readInt16LE(at)));
    expect(furthest).toBeLessThanOrEqual(1);
});

test.each(LANDSCAPES)("$file goes round without a click or a gap", ({recording: {rate, channels}}) => {
    for (const channel of channels) {
        const steps = channel.slice(1).map((x, i) => Math.abs(x - channel[i])).sort();
        expect(Math.abs(channel[0] - channel[channel.length - 1])).toBeLessThan(steps[Math.floor(steps.length * 0.999)]);
        const moment = Math.round(rate * 0.05);
        expect(Math.abs(level(channel.slice(0, moment)) - level(channel.slice(-moment)))).toBeLessThan(6);
    }
});

test("each landscape is known from its first two seconds", () => {
    const heard = LANDSCAPES.map(({file, recording}) => ({file, ...colors(recording)}));
    for (const {file, start} of heard) {
        const distances = heard.map(({file: other, whole}) => ({other, far: Math.hypot(...whole.map((x, i) => x - start[i]))}));
        expect(distances.reduce((nearest, other) => other.far < nearest.far ? other : nearest).other).toBe(file);
    }
});

test("any two landscapes sound different", () => {
    const heard = LANDSCAPES.map(({recording}) => colors(recording).whole);
    const distances = heard.flatMap((one, i) => heard.slice(i + 1).map(two => Math.hypot(...one.map((x, band) => x - two[band])) / Math.sqrt(one.length)));
    expect(Math.min(...distances)).toBeGreaterThan(4);
});

function restlessness(sound: Float64Array, rate: number): number {
    const moment = Math.round(rate * 0.05);
    const levels = Array.from({length: Math.floor(sound.length / moment)}, (_, i) => level(sound.slice(i * moment, (i + 1) * moment)));
    const mean = levels.reduce((sum, x) => sum + x, 0) / levels.length;
    return Math.sqrt(levels.reduce((sum, x) => sum + (x - mean) ** 2, 0) / levels.length);
}

function colors({rate, channels}: IRecording): { start: number[], whole: number[] } {
    const sound = together(channels);
    const studio = new Studio(rate, sound.length / rate, true);
    const bands = Array.from({length: 14}, (_, i) => studio.bandpass(sound, 90 * 2 ** (i / 2), 3));
    const relative = (until: number) => {
        const levels = bands.map(band => level(band.slice(0, until)));
        const loudest = Math.max(...levels);
        return [...levels.map(x => Math.max(x - loudest, -40)), ...bands.map(band => restlessness(band.slice(0, until), rate))];
    };
    return {start: relative(rate * 2), whole: relative(sound.length)};
}
