import {readdirSync, readFileSync} from "node:fs";
import {expect, test} from "vitest";
import {FOUR_COLORS} from "./fourcolors.ts";
import {loudestMoment, peak} from "./loudness.ts";
import {MATHDOKU} from "./mathdoku.ts";
import {QUIET_WALK} from "./quietwalk.ts";
import type {IRecipe, IRecording} from "./soundFile.ts";
import {record} from "./soundFile.ts";
import {Studio} from "./studio.ts";
import {TECH_DEMO} from "./techdemo.ts";
import {VOXVILLE} from "./voxville.ts";

const VOXLETS = new URL("../", import.meta.url);
const RECIPES: { [file: string]: IRecipe } = Object.fromEntries(
    Object.entries({fourcolors: FOUR_COLORS, mathdoku: MATHDOKU, quietwalk: QUIET_WALK, techdemo: TECH_DEMO, voxville: VOXVILLE})
        .flatMap(([voxlet, sounds]) => Object.entries(sounds).map(([file, recipe]) => [`${voxlet}/${file}`, recipe])));
const RECORDINGS = Object.entries(RECIPES).map(([file, recipe]) => ({file, recipe, recording: record(recipe)}));
const LOOPS = RECORDINGS.filter(({recipe}) => recipe.isLoop);
const LANDSCAPES = LOOPS.filter(({file}) => file.startsWith("voxville/"));
const CONTINUOUS = ["waves", "sea", "wind", "grass", "leaves", "brook", "fountain", "rain", "roof"].map(name => `quietwalk/assets/loops/${name}.ogg`);

const together = (channels: Float64Array[]) => channels[0].map((_, i) => channels.reduce((sum, channel) => sum + channel[i], 0) / channels.length);
const level = (sound: Float64Array) => 10 * Math.log10(sound.reduce((sum, x) => sum + x * x, 0) / sound.length + 1e-12);

test("every sound in this repository is made by a recipe, and every recipe has its file", () => {
    const sounds = readdirSync(VOXLETS, {recursive: true, encoding: "utf8"})
        .filter(file => /\.(mp3|wav|ogg|opus|m4a|aac|flac)$/.test(file) && !/(^|\/)(node_modules|release-assets|takes)\//.test(file));
    const spoken = Object.keys(JSON.parse(readFileSync(new URL("techdemo/voices.json", VOXLETS), "utf8"))).map(name => `techdemo/assets/voices/${name}.ogg`);
    expect(sounds.sort()).toEqual([...Object.keys(RECIPES), ...spoken].sort());
});

test.each(RECORDINGS)("$file has its length and loudness and is not cut off at the top", ({recipe, recording: {rate, channels}}) => {
    expect(channels[0].length).toBe(Math.round(recipe.seconds * rate));
    expect(Math.abs(loudestMoment(channels.length === 1 ? [channels[0], channels[0]] : channels, rate) - recipe.loudness)).toBeLessThan(0.5);
    expect(peak(channels)).toBeLessThan(0.97);
});

test.each(LOOPS)("$file has as many samples as the script makes, so that it can go round without a gap", ({file, recording}) => {
    const ogg = readFileSync(new URL(file, VOXLETS));
    const samplesUntilItsLastPage = ogg.readBigInt64LE(ogg.lastIndexOf("OggS") + 6);
    expect(samplesUntilItsLastPage).toBe(BigInt(recording.channels[0].length));
});

test.each(LOOPS)("$file goes round without a click or a gap", ({file, recording: {rate, channels}}) => {
    for (const channel of channels) {
        const steps = channel.slice(1).map((x, i) => Math.abs(x - channel[i])).sort();
        expect(Math.abs(channel[0] - channel[channel.length - 1])).toBeLessThan(steps[Math.floor(steps.length * 0.999)]);
        const moment = Math.round(rate * 0.05);
        if (file.startsWith("voxville/") || CONTINUOUS.includes(file)) expect(Math.abs(level(channel.slice(0, moment)) - level(channel.slice(-moment)))).toBeLessThan(6);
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

test.each(LOOPS.filter(({file}) => CONTINUOUS.includes(file)))("$file never repeats itself within its length, and is neither a tone nor a hiss", ({recording: {rate, channels: [sound]}}) => {
    const levels = moments(sound, Math.round(rate * 0.25)).map(level);
    const mean = levels.reduce((sum, x) => sum + x, 0) / levels.length;
    const alike = (shift: number) => levels.reduce((sum, x, i) => sum + (x - mean) * (levels[(i + shift) % levels.length] - mean), 0);
    const itself = alike(0);
    for (let shift = 16; shift <= levels.length / 2; shift++) expect(alike(shift) / itself).toBeLessThan(0.75);

    const studio = new Studio(rate, sound.length / rate, true);
    const powers = Array.from({length: 24}, (_, i) => 10 ** (level(studio.bandpass(sound, 100 * 2 ** (i / 4), 6)) / 10));
    const all = powers.reduce((sum, x) => sum + x, 0);
    expect(Math.max(...powers) / all).toBeLessThan(0.3);
});

test("no sound of the quiet walk is much louder than its neighbors", () => {
    const loudness = Object.entries(QUIET_WALK).map(([, recipe]) => recipe.loudness);
    expect(Math.max(...loudness)).toBeLessThanOrEqual(-15);
    expect(Math.min(...loudness)).toBeGreaterThanOrEqual(-31);
});

function moments(sound: Float64Array, length: number): Float64Array[] {
    return Array.from({length: Math.floor(sound.length / length)}, (_, i) => sound.slice(i * length, (i + 1) * length));
}

function restlessness(sound: Float64Array, rate: number): number {
    const levels = moments(sound, Math.round(rate * 0.05)).map(level);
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
