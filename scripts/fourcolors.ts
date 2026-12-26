import type {IRecipe} from "./soundFile.ts";
import type {Partial, Studio} from "./studio.ts";
import {decibels, fading, swelling, through} from "./studio.ts";

interface IFlick {
    seconds: number;
    loudness: number;
    lift: number;
    slide: [from: number, to: number];
    landing: number;
    hertz: number;
    volume: number;
    thump: number;
}

function flick(seed: number, {seconds, loudness, lift, slide: [from, to], landing, hertz, volume, thump}: IFlick): IRecipe {
    return {
        seconds, loudness, isMono: true, make: studio => {
            const slip = (sound: Float64Array) => studio.shaped(sound, t => swelling((to - from) * 0.6, 0.01, (to - from) * 0.4)(t - from));
            studio.place(slip(studio.bandpass(studio.noise(seed), through([from, hertz * 0.35], [to, hertz * 0.95]), 0.8)), {volume: decibels(-11)});
            studio.place(slip(studio.highpass(studio.noise(seed + 1), 6_000)), {volume: decibels(-32)});
            studio.place(studio.shaped(studio.bandpass(studio.pinkNoise(seed + 2), 900, 0.4), t => swelling(0.03, seconds - 0.1, 0.07)(t)), {volume: decibels(-30)});
            studio.place(studio.tap(seed + 3, hertz * 0.7, 0.6, 0.009, 0.001), {at: lift, volume: 0.6});
            studio.place(studio.tap(seed + 4, hertz * 0.45, 0.5, 0.02, 0.002), {at: lift + 0.002, volume: 0.35});
            studio.place(studio.tap(seed + 5, hertz, 0.5, 0.008, 0.001), {at: landing, volume});
            studio.place(studio.tap(seed + 6, hertz * 0.35, 0.8, 0.022, 0.002), {at: landing + 0.001, volume: volume * 0.4});
            studio.place(studio.ring(thump, [[1, 1, 0.045]], {attack: 0.006}), {at: landing, volume: 0.13});
            studio.reshape(sound => studio.lowpass(sound, hertz * 2.1));
        }
    };
}

function pluck(studio: Studio, partials: Partial[], notes: [at: number, hertz: number, volume: number][], attack: number): void {
    for (const [at, hertz, volume] of notes)
        studio.place(studio.ring(hertz, partials, {attack, seconds: studio.seconds - at}), {at, volume});
}

export const FOUR_COLORS: { [file: string]: IRecipe } = {
    "assets/flicks/flick_1.mp3": flick(11, {seconds: 0.368, loudness: -32.5, lift: 0.029, slide: [0.06, 0.2], landing: 0.2255, hertz: 4_300, volume: 5, thump: 118}),
    "assets/flicks/flick_2.mp3": flick(21, {seconds: 0.356, loudness: -33.1, lift: 0.0665, slide: [0.075, 0.205], landing: 0.221, hertz: 3_900, volume: 1.1, thump: 98}),
    "assets/flicks/flick_3.mp3": flick(31, {seconds: 0.346, loudness: -32.4, lift: 0.0785, slide: [0.1, 0.2], landing: 0.112, hertz: 1_500, volume: 1.9, thump: 104}),
    "assets/flicks/flick_4.mp3": flick(41, {seconds: 0.38, loudness: -32.8, lift: 0.113, slide: [0.05, 0.24], landing: 0.281, hertz: 3_600, volume: 1.7, thump: 92}),
    "assets/flicks/flick_5.mp3": flick(51, {seconds: 0.368, loudness: -30.2, lift: 0.0945, slide: [0.12, 0.27], landing: 0.279, hertz: 3_700, volume: 1.5, thump: 88}),
    "assets/flicks/flick_6.mp3": flick(61, {seconds: 0.301, loudness: -32, lift: 0.0525, slide: [0.06, 0.21], landing: 0.241, hertz: 3_900, volume: 1.2, thump: 108}),
    "assets/game_start.mp3": {
        seconds: 4.037, loudness: -13.8, isMono: true, make: studio => {
            const warm: Partial[] = [[1, 1, 2.1], [2, 0.16, 1.3], [5, 0.012, 0.3]];
            pluck(studio, warm, [[0.012, 294, 0.72], [0.27, 440, 0.6], [0.52, 370, 0.6], [0.77, 494, 0.55], [1.02, 587, 0.85]], 0.004);
            studio.reshape(sound => studio.eased(studio.shaped(sound, t => t < 3.3 ? 1 : fading(0.5)(t - 3.3)), 0, 0.2));
        }
    },
    "assets/move.mp3": {
        seconds: 1.257, loudness: -12.2, isMono: true, make: studio => {
            const wood: Partial[] = [[1, 1, 0.52], [3.99, 0.09, 0.14], [2, 0.03, 0.3], [9.2, 0.015, 0.04]];
            pluck(studio, wood, [[0.0035, 247, 0.55], [0.15, 330, 0.5], [0.24, 415, 0.8]], 0.004);
            studio.reshape(sound => studio.eased(sound, 0, 0.05));
        }
    }
};
