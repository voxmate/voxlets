import type {IRecipe} from "./soundFile.ts";
import type {Samples, Studio} from "./studio.ts";
import {between, dice, fading, swelling} from "./studio.ts";

export type Roll = () => number;
export type Level = (t: number) => number;

const RATE = 32_000;
const QUALITY = 3;
const QUALITY_OF_SMOOTH_SOUNDS = 8;

const gauss = (roll: Roll): number => Math.sqrt(-2 * Math.log(1 - roll())) * Math.cos(2 * Math.PI * roll());

export function drift(studio: Studio, roll: Roll, slowest: number, fastest: number): Level {
    const waves = Array.from({length: 7}, () => ({
        turns: Math.max(1, Math.round(studio.seconds / between(roll, fastest, slowest))), shift: roll(), weight: between(roll, 0.4, 1)
    }));
    const usual = Math.sqrt(waves.reduce((sum, {weight}) => sum + weight ** 2 / 2, 0));
    return t => {
        let sum = 0;
        for (const {turns, shift, weight} of waves) sum += weight * Math.cos(2 * Math.PI * (turns * t / studio.seconds + shift));
        return 0.5 + 0.5 * Math.tanh(0.85 * sum / usual);
    };
}

export function dust(studio: Studio, roll: Roll, seconds: number, perSecond: Level, rarity = 3): Samples {
    return studio.drawn(seconds, t => roll() * studio.rate < perSecond(t) ? (roll() < 0.5 ? -1 : 1) * roll() ** rarity : 0);
}

export function sung(studio: Studio, seconds: number, pitch: Level, overtones: number[], rise = 0.25, fall = 0.4): Samples {
    return studio.shaped(studio.voice(seconds, pitch, overtones), swelling(seconds * rise, seconds * (1 - rise - fall), seconds * fall));
}

export const curve = (seconds: number, ...pitches: number[]): Level => t => {
    const x = Math.min(0.9999, Math.max(0, t / seconds)) * (pitches.length - 1);
    const i = Math.floor(x);
    const smooth = (1 - Math.cos(Math.PI * (x - i))) / 2;
    return pitches[i] + (pitches[i + 1] - pitches[i]) * smooth;
};

export function bubble(studio: Studio, roll: Roll, hertz: number, rising = 1): Samples {
    const fade = Math.min(0.09, 26 / hertz * between(roll, 0.6, 1.7));
    const rise = between(roll, 0.5, 3) * rising;
    return studio.ring(hertz, [[1, 1, fade]], {attack: Math.min(0.004, 1.2 / hertz), bend: t => 1 + rise * t});
}

export function outdoors(studio: Studio, volume: number, seconds = 1.1): void {
    studio.room({seconds, volume, brightness: 3_600, size: 2});
}

function waves(studio: Studio): void {
    const roll = dice(701);
    const seconds = 13.5;
    [[0.4, 0.86], [8.7, 0.58], [15.9, 1], [27.1, 0.5], [34.6, 0.78]].forEach(([at, size], i) => {
        const seed = 710 + i * 10;
        const [breaks, rises, follows, echo] = [between(roll, 3.2, 4.2), between(roll, 0.7, 1.5), between(roll, 1.3, 2.9), between(roll, 0.3, 0.75)];
        const tumbling = Array.from({length: 6}, () => ({hertz: between(roll, 1.7, 9), shift: roll()}));
        const tumble: Level = t => 1 + 0.15 * tumbling.reduce((sum, {hertz, shift}) => sum + Math.sin(2 * Math.PI * (hertz * t + shift)), 0) * Math.exp(-Math.abs(t - breaks - 1) / 2);
        const before: Level = t => Math.min(1, Math.max(0, t / breaks)) ** 2.2;
        const falling = (since: number, rise: number, fast: number, slow: number): number =>
            since < 0 ? 0 : Math.sin(Math.PI / 2 * Math.min(1, since / rise)) ** 2 * (0.68 * Math.exp(-Math.max(0, since - rise) / fast) + 0.32 * Math.exp(-Math.max(0, since - rise) / slow));
        const crash: Level = t => falling(t - breaks, rises, 1.1, 2.9) + echo * falling(t - breaks - follows, rises * 1.3, 0.9, 2.4);
        const swell: Level = t => 0.17 * before(t) * Math.exp(-Math.max(0, t - breaks) / 1.5);
        const color: Level = t => 260 + 380 * before(t) + (0.45 + 0.55 * size) * 2_900 * Math.min(1, crash(t)) ** 0.8;
        const body = studio.shaped(studio.lowpass(studio.pinkNoise(seed, seconds), color, 0.6), t => (swell(t) + crash(t)) * tumble(t));
        const weight = studio.shaped(studio.lowpass(studio.noise(seed + 1, seconds), t => 100 + 90 * crash(t)), t => 1.3 * (swell(t) + crash(t)));
        const foaming: Level = t => falling(t - breaks - 0.25 * rises, rises * 1.2, 2.1, 3.4);
        const fizz = studio.bandpass(dust(studio, roll, seconds, t => 5_600 * foaming(t), 2), 5_000, 0.5);
        const hiss = studio.shaped(studio.bandpass(studio.noise(seed + 2, seconds), t => 4_700 - 280 * Math.max(0, t - breaks), 0.5), t => 0.1 * foaming(t));
        const turns = breaks + between(roll, 3, 4);
        const back = swelling(1.6, 0.5, 2.9);
        const backwash = studio.shaped(studio.bandpass(studio.pinkNoise(seed + 3, seconds), t => 2_000 - 1_250 * Math.min(1, Math.max(0, (t - turns) / 4.5)), 0.8), t => 0.24 * back(t - turns));
        const pebbles = studio.bandpass(dust(studio, roll, seconds, t => 300 * back(t - turns - 0.2), 4), 2_500, 1.1);
        const whole = studio.mixed([body, 1], [weight, 0.8], [fizz, 0.62], [hiss, 0.6], [backwash, 1], [pebbles, 1.4]);
        studio.place(studio.shaped(whole, swelling(0.5, seconds - 3, 2.5)), {at, volume: size});
    });
    const restless = drift(studio, roll, 16, 3);
    studio.place(studio.shaped(studio.lowpass(studio.pinkNoise(790), 420), t => 0.05 + 0.05 * restless(t)));
    studio.place(studio.shaped(studio.bandpass(studio.pinkNoise(791), 1_300, 0.5), t => 0.02 + 0.04 * restless(t) ** 2));
}

function sea(studio: Studio): void {
    const roll = dice(801);
    const [slow, other] = [drift(studio, roll, 19, 4), drift(studio, roll, 15, 3)];
    studio.place(studio.shaped(studio.lowpass(studio.pinkNoise(802), t => 230 + 170 * slow(t)), t => 0.55 + 0.45 * slow(t)));
    studio.place(studio.shaped(studio.bandpass(studio.pinkNoise(803), t => 480 + 260 * other(t), 0.7), t => 0.1 + 0.2 * other(t) ** 2));
}

function wind(studio: Studio): void {
    const roll = dice(811);
    const [gust, eddy, breath] = [drift(studio, roll, 31, 5), drift(studio, roll, 12, 2.2), drift(studio, roll, 5, 1.1)];
    const strength: Level = t => (0.72 * gust(t) + 0.28 * eddy(t)) * (0.85 + 0.15 * breath(t));
    studio.place(studio.shaped(studio.lowpass(studio.pinkNoise(812), t => 150 + 330 * strength(t)), t => 0.35 + 0.75 * strength(t) ** 1.4));
    studio.place(studio.shaped(studio.bandpass(studio.pinkNoise(813), t => 420 + 380 * strength(t) + 90 * breath(t), 1.1), t => 0.05 + 0.5 * strength(t) ** 2.2));
    studio.place(studio.shaped(studio.bandpass(studio.pinkNoise(814), t => 1_600 + 900 * eddy(t), 0.5), t => 0.02 + 0.2 * strength(t) ** 3));
}

function grass(studio: Studio): void {
    const roll = dice(821);
    const [gust, eddy, flutter] = [drift(studio, roll, 23, 4), drift(studio, roll, 6, 1.2), drift(studio, roll, 0.35, 0.09)];
    const strength: Level = t => 0.7 * gust(t) + 0.3 * eddy(t);
    studio.place(studio.shaped(studio.bandpass(studio.noise(822), t => 3_000 + 1_900 * strength(t), 0.55), t => 0.03 + 0.4 * strength(t) ** 2.2 * (0.6 + 0.4 * flutter(t))));
    studio.place(studio.shaped(studio.bandpass(studio.pinkNoise(823), t => 900 + 700 * strength(t), 0.6), t => 0.03 + 0.2 * strength(t) ** 2));
    studio.place(studio.bandpass(dust(studio, roll, studio.seconds, t => 20 + 420 * strength(t) ** 2.5, 3), 4_200, 0.8), {volume: 1.1});
}

function leaves(studio: Studio): void {
    const roll = dice(831);
    const [gust, eddy, flutter, shiver] = [drift(studio, roll, 29, 5), drift(studio, roll, 7, 1.5), drift(studio, roll, 0.4, 0.11), drift(studio, roll, 0.12, 0.05)];
    const strength: Level = t => 0.75 * gust(t) + 0.25 * eddy(t);
    studio.place(studio.shaped(studio.bandpass(studio.pinkNoise(832), t => 2_300 + 1_700 * strength(t), 0.45), t => 0.05 + 0.8 * strength(t) ** 1.9 * (0.55 + 0.3 * flutter(t) + 0.15 * shiver(t))));
    studio.place(studio.bandpass(dust(studio, roll, studio.seconds, t => 60 + 2_400 * strength(t) ** 2, 3), 3_300, 0.6), {volume: 0.9});
    studio.place(studio.bandpass(dust(studio, roll, studio.seconds, t => 30 + 700 * strength(t) ** 2.4, 3), 6_200, 0.8), {volume: 0.9});
    studio.place(studio.shaped(studio.lowpass(studio.pinkNoise(833), t => 260 + 200 * strength(t)), t => 0.03 + 0.16 * strength(t) ** 1.6));
}

function brook(studio: Studio): void {
    const roll = dice(841);
    const rills = [[410, 9, 0.75], [650, 18, 0.8], [980, 28, 0.8], [1_480, 34, 0.75], [2_250, 34, 0.65], [3_400, 30, 0.5], [5_000, 22, 0.32]];
    for (const [hertz, perSecond, volume] of rills) {
        const [flow, hurry] = [drift(studio, roll, 9, 1.4), drift(studio, roll, 0.9, 0.16)];
        for (let n = 0; n < perSecond * studio.seconds * 2; n++) {
            const at = between(roll, 0, studio.seconds);
            if (roll() > (0.3 + 0.7 * flow(at)) * (0.15 + 0.85 * hurry(at))) continue;
            studio.place(bubble(studio, roll, hertz * Math.exp(0.24 * gauss(roll))), {at, volume: volume * (0.06 + 0.94 * roll() ** 2.6)});
        }
    }
    for (let n = 0; n < 26; n++) {
        const at = between(roll, 0, studio.seconds);
        const steps = Math.round(between(roll, 3, 9));
        const climbs = between(roll, 0.93, 1.12);
        let hertz = between(roll, 340, 820);
        let time = at;
        for (let i = 0; i < steps; i++) {
            studio.place(bubble(studio, roll, hertz, 1.6), {at: time, volume: 0.55 * Math.sin(Math.PI * (i + 1) / (steps + 1))});
            hertz *= climbs * between(roll, 0.95, 1.06);
            time += between(roll, 0.022, 0.06);
        }
    }
    const [flow, ripple] = [drift(studio, roll, 9, 1.8), drift(studio, roll, 0.5, 0.12)];
    studio.place(studio.shaped(studio.bandpass(studio.pinkNoise(842), t => 1_100 + 500 * flow(t), 0.45), t => 0.13 + 0.12 * flow(t) * ripple(t)));
    studio.place(studio.shaped(studio.bandpass(studio.noise(843), 4_200, 0.45), t => 0.03 + 0.035 * ripple(t)));
}

function fountain(studio: Studio): void {
    const roll = dice(851);
    const [sway, flutter] = [drift(studio, roll, 6, 1.1), drift(studio, roll, 0.3, 0.07)];
    studio.place(studio.shaped(studio.bandpass(studio.pinkNoise(852), t => 2_400 + 500 * sway(t), 0.4), t => 0.34 + 0.12 * sway(t) + 0.1 * flutter(t)));
    studio.place(studio.bandpass(dust(studio, roll, studio.seconds, t => 2_600 + 1_200 * sway(t), 3), 4_600, 0.6), {volume: 0.75});
    studio.place(studio.shaped(studio.lowpass(studio.pinkNoise(853), 330), t => 0.14 + 0.06 * flutter(t)));
    for (let n = 0; n < 75 * studio.seconds; n++)
        studio.place(bubble(studio, roll, Math.min(5_000, 980 * Math.exp(0.42 * gauss(roll)))), {at: between(roll, 0, studio.seconds), volume: 0.34 * roll() ** 2});
    studio.room({seconds: 0.7, volume: 0.22, brightness: 4_200, size: 1.2});
}

function rain(studio: Studio): void {
    const roll = dice(861);
    const [heavier, patter] = [drift(studio, roll, 19, 4), drift(studio, roll, 0.8, 0.2)];
    studio.place(studio.shaped(studio.highpass(studio.lowpass(studio.pinkNoise(862), 5_200), 420), t => 0.5 + 0.14 * heavier(t)));
    studio.place(studio.bandpass(dust(studio, roll, studio.seconds, t => 1_700 + 900 * heavier(t) + 500 * patter(t), 3), 4_100, 0.55), {volume: 0.75});
    studio.place(studio.bandpass(dust(studio, roll, studio.seconds, t => 150 + 90 * patter(t), 2), 1_700, 0.9), {volume: 0.75});
    for (let n = 0; n < 9 * studio.seconds; n++) studio.place(bubble(studio, roll, between(roll, 700, 2_400), 3), {at: between(roll, 0, studio.seconds), volume: 0.16 * roll() ** 2});
}

function roof(studio: Studio): void {
    const roll = dice(871);
    const [heavier, patter] = [drift(studio, roll, 21, 4), drift(studio, roll, 0.9, 0.22)];
    studio.place(studio.shaped(studio.bandpass(studio.pinkNoise(872), 620, 0.45), t => 0.3 + 0.1 * heavier(t)));
    studio.place(studio.bandpass(dust(studio, roll, studio.seconds, t => 900 + 500 * heavier(t) + 300 * patter(t), 3), 1_250, 0.6), {volume: 1.2});
    for (let n = 0; n < 62 * studio.seconds; n++) {
        const at = between(roll, 0, studio.seconds);
        if (roll() > 0.4 + 0.6 * patter(at)) continue;
        const [weight, hertz] = [roll() ** 2.6, between(roll, 170, 460)];
        studio.place(studio.ring(hertz, [[1, 1, between(roll, 0.022, 0.05)], [2.6, 0.4, 0.016], [4.7, 0.2, 0.009]], {attack: 0.0012}), {at, volume: 0.05 + 0.85 * weight});
        studio.place(studio.tap(900 + n % 41, between(roll, 1_100, 2_800), 0.8, 0.005), {at, volume: 0.05 + 0.6 * weight});
    }
    studio.room({seconds: 0.55, volume: 0.35, brightness: 2_200, size: 0.9});
}

function crickets(studio: Studio): void {
    const roll = dice(881);
    let time = 0.4;
    for (const hertz of [4_180, 4_640, 3_920, 4_410, 4_860]) {
        const until = time + between(roll, 3.3, 4.3);
        const [pulses, everyPulse, everyChirp] = [roll() < 0.5 ? 3 : 4, between(roll, 0.031, 0.038), between(roll, 0.42, 0.62)];
        let first = true;
        while (time < until) {
            for (let i = 0; i < pulses; i++) {
                const pitch = hertz * (1 + 0.006 * gauss(roll));
                studio.place(sung(studio, 0.021, t => pitch * (1.012 - 1.1 * t), [1, 0.03], 0.3, 0.45), {at: time + i * everyPulse, volume: (first ? 0.4 : 1) * (0.55 + 0.45 * (i + 1) / pulses) * between(roll, 0.85, 1)});
            }
            first = false;
            time += everyChirp * between(roll, 0.94, 1.08);
        }
        time += between(roll, 0.7, 1.4);
    }
}

function grasshoppers(studio: Studio): void {
    const roll = dice(891);
    let time = 0.5;
    while (time < studio.seconds - 3) {
        const [syllables, every, hertz] = [Math.round(between(roll, 12, 44)), between(roll, 0.036, 0.05), between(roll, 6_400, 8_600)];
        for (let i = 0; i < syllables; i++) {
            const growing = Math.sin(Math.PI / 2 * Math.min(1, (i + 2) / (syllables * 0.5)));
            const scrape = studio.shaped(studio.bandpass(studio.noise(1_000 + i % 13, every), hertz, 1.6), swelling(every * 0.35, every * 0.15, every * 0.45));
            studio.place(scrape, {at: time + i * every * between(roll, 0.98, 1.02), volume: growing * between(roll, 0.75, 1)});
        }
        time += syllables * every + between(roll, 0.9, 3.8);
    }
}

function bee(studio: Studio): void {
    const roll = dice(901);
    const [mood, hurry, flutter] = [drift(studio, roll, 5, 0.9), drift(studio, roll, 0.7, 0.18), drift(studio, roll, 0.08, 0.03)];
    const pitch: Level = t => 178 + 46 * mood(t) + 15 * hurry(t) + 5 * flutter(t);
    const wings = studio.voice(studio.seconds, pitch, Array.from({length: 18}, (_, n) => 1 / (n + 1) ** 0.7 * (n % 2 ? 0.8 : 1)));
    const hum = studio.mixed([studio.lowpass(wings, 420), 1], [studio.bandpass(wings, t => 760 + 260 * hurry(t), 1.4), 0.55], [studio.bandpass(wings, 2_300, 1), 0.14]);
    const [landing, visits] = [swelling(0.5, studio.seconds - 1.4, 0.6), swelling(0.16, 0.5, 0.22)];
    studio.place(studio.shaped(hum, t => landing(t - 0.1) * (0.62 + 0.38 * flutter(t)) * (0.55 + 0.45 * mood(t)) * (1 - 0.92 * visits(t - 4.6))));
}

function lark(studio: Studio): void {
    const roll = dice(911);
    let time = 0.35;
    while (time < studio.seconds - 1.1) {
        const [repeats, seconds, hertz] = [Math.round(between(roll, 2, 9)), between(roll, 0.045, 0.12), between(roll, 2_700, 5_300)];
        const shape = [between(roll, 0.8, 1.25), between(roll, 0.92, 1.12), between(roll, 0.78, 1.22)].map(ratio => ratio * hertz);
        const [gap, volume, buzz] = [between(roll, 0.014, 0.05), between(roll, 0.45, 1), roll() < 0.2 ? 90 : 0];
        for (let i = 0; i < repeats && time < studio.seconds - 0.9; i++) {
            const pitch = curve(seconds, ...shape.map(x => x * between(roll, 0.985, 1.015)));
            studio.place(sung(studio, seconds, t => pitch(t) * (1 + (buzz ? 0.03 * Math.sin(2 * Math.PI * buzz * t) : 0)), [1, 0.05]), {at: time, volume: volume * between(roll, 0.8, 1)});
            time += seconds + gap;
        }
        time += between(roll, 0, 0.09);
    }
    outdoors(studio, 0.12, 0.8);
}

const robin = (seed: number) => (studio: Studio): void => {
    const roll = dice(seed);
    let time = 0.05;
    for (let i = 0; i < Math.round(between(roll, 2, 4)); i++) {
        const [seconds, hertz] = [between(roll, 0.12, 0.24), between(roll, 5_200, 6_900)];
        studio.place(sung(studio, seconds, curve(seconds, hertz * between(roll, 0.95, 1.06), hertz, hertz * between(roll, 0.9, 1.05)), [1, 0.02]), {at: time, volume: between(roll, 0.35, 0.6)});
        time += seconds + between(roll, 0.03, 0.1);
    }
    const falls = between(roll, 0.955, 0.985);
    let hertz = between(roll, 4_600, 5_400);
    while (time < studio.seconds - 1) {
        const seconds = between(roll, 0.04, 0.12);
        studio.place(sung(studio, seconds, curve(seconds, hertz * between(roll, 0.8, 1.2), hertz * between(roll, 0.94, 1.08), hertz * between(roll, 0.78, 1.15)), [1, 0.05]), {at: time, volume: between(roll, 0.4, 1)});
        hertz = Math.max(2_700, hertz * falls * between(roll, 0.95, 1.05));
        time += seconds + between(roll, 0.012, 0.055);
    }
    outdoors(studio, 0.35);
};

const blackbird = (seed: number) => (studio: Studio): void => {
    const roll = dice(seed);
    const flute = [1, 0.13, 0.05];
    let time = 0.05;
    let hertz = between(roll, 1_750, 2_250);
    const notes = Math.round(between(roll, 4, 7));
    for (let i = 0; i < notes; i++) {
        const seconds = between(roll, 0.13, 0.36);
        const next = Math.min(2_750, Math.max(1_500, hertz * [0.75, 0.84, 0.89, 1.12, 1.19, 1.33][Math.floor(roll() * 6)]));
        const pitch = curve(seconds, hertz * between(roll, 0.93, 1.02), hertz, hertz * between(roll, 0.96, 1.05), next * between(roll, 0.92, 1.02));
        const shake = roll() < 0.3 ? 0.018 : 0.003;
        studio.place(sung(studio, seconds, t => pitch(t) * (1 + shake * Math.sin(2 * Math.PI * 24 * t)), flute, 0.18, 0.35), {at: time, volume: between(roll, 0.7, 1)});
        hertz = next;
        time += seconds + between(roll, 0.02, 0.09);
    }
    time += 0.03;
    for (let i = 0; i < Math.round(between(roll, 3, 9)); i++) {
        const [seconds, high] = [between(roll, 0.03, 0.075), between(roll, 3_800, 6_600)];
        studio.place(sung(studio, seconds, curve(seconds, high * between(roll, 0.8, 1.2), high, high * between(roll, 0.75, 1.1)), [1, 0.2]), {at: time, volume: between(roll, 0.08, 0.24)});
        time += seconds + between(roll, 0.01, 0.04);
    }
    outdoors(studio, 0.4, 1.3);
};

const tit = (high: number, low: number, count: number) => (studio: Studio): void => {
    for (let i = 0; i < count; i++) {
        const strength = 0.75 + 0.25 * Math.sin(Math.PI * (i + 1) / (count + 1));
        studio.place(sung(studio, 0.1, curve(0.1, high * 1.03, high, high * 0.95), [1, 0.06]), {at: 0.03 + i * 0.29, volume: strength});
        studio.place(sung(studio, 0.12, curve(0.12, low * 0.98, low * 1.02, low * 0.97), [1, 0.1]), {at: 0.165 + i * 0.29, volume: 0.85 * strength});
    }
    outdoors(studio, 0.33);
};

function cuckoo(studio: Studio): void {
    const breathy = [1, 0.05, 0.09, 0.01];
    for (let i = 0; i < 5; i++) {
        const strength = [0.8, 1, 1, 0.95, 0.85][i];
        const place = (seconds: number, at: number, ...pitches: number[]) => {
            studio.place(sung(studio, seconds, curve(seconds, ...pitches), breathy, 0.22, 0.4), {at: 0.1 + i * 1.32 + at, volume: strength});
            studio.place(studio.shaped(studio.bandpass(studio.noise(951 + i, seconds), pitches[1], 9), swelling(seconds * 0.3, seconds * 0.3, seconds * 0.4)), {at: 0.1 + i * 1.32 + at, volume: 0.09 * strength});
        };
        place(0.2, 0, 640, 668, 655);
        place(0.32, 0.37, 540, 548, 538);
    }
    studio.reshape(sound => studio.lowpass(sound, 2_200));
    outdoors(studio, 0.65, 1.7);
}

const pigeon = (hertz: number, verses: number) => (studio: Studio): void => {
    const verse: [at: number, seconds: number, pitch: number, volume: number][] = [[0, 0.3, 0.95, 0.6], [0.4, 0.62, 1.04, 1], [1.12, 0.42, 0.94, 0.75], [1.72, 0.24, 1, 0.7], [2.02, 0.32, 0.95, 0.6]];
    for (let n = 0; n < verses; n++)
        verse.forEach(([at, seconds, pitch, volume], i) => {
            const note = sung(studio, seconds, curve(seconds, hertz * pitch * 0.94, hertz * pitch, hertz * pitch * 0.97, hertz * pitch * 0.92), [1, 0.16, 0.06], 0.3, 0.35);
            const throat = studio.shaped(note, t => 0.84 + 0.16 * Math.sin(2 * Math.PI * 27 * t));
            const breath = studio.shaped(studio.bandpass(studio.noise(961 + i, seconds), hertz * pitch, 5), swelling(seconds * 0.35, seconds * 0.25, seconds * 0.4));
            studio.place(throat, {at: 0.05 + n * 2.62 + at, volume}).place(breath, {at: 0.05 + n * 2.62 + at, volume: 0.2 * volume});
        });
    studio.reshape(sound => studio.lowpass(sound, 1_500));
    outdoors(studio, 0.3, 0.9);
};

const woodpecker = (seed: number, hertz: number, knocks: number) => (studio: Studio): void => {
    const roll = dice(seed);
    let time = 0.02;
    for (let i = 0; i < knocks; i++) {
        const volume = Math.sin(Math.PI * (i + 2) / (knocks + 3)) ** 0.7 * between(roll, 0.85, 1);
        studio.place(studio.ring(hertz * between(roll, 0.985, 1.015), [[1, 1, 0.026], [1.62, 0.55, 0.018], [2.71, 0.35, 0.011], [0.43, 0.5, 0.03]], {attack: 0.0006}), {at: time, volume});
        studio.place(studio.tap(seed + i % 5, hertz * 2.4, 0.8, 0.004), {at: time, volume: 0.8 * volume});
        time += 0.056 - 0.0007 * i + 0.0015 * roll();
    }
    outdoors(studio, 0.6, 1.4);
};

const nightingale = (seed: number, kind: "sighs" | "bubbling" | "rattle") => (studio: Studio): void => {
    const roll = dice(seed);
    let time = 0.05;
    const notes = (count: number, seconds: number, gap: number, louder: boolean, shape: (i: number) => number[], overtones: number[]) => {
        for (let i = 0; i < count; i++) {
            const strength = louder ? 0.18 + 0.82 * ((i + 1) / count) ** 1.6 : between(roll, 0.8, 1);
            studio.place(sung(studio, seconds, curve(seconds, ...shape(i)), overtones, 0.25, 0.4), {at: time, volume: strength});
            time += seconds + gap;
        }
    };
    const [high, low] = [between(roll, 2_700, 3_300), between(roll, 1_250, 1_750)];
    if (kind === "sighs") notes(6, 0.24, 0.13, true, () => [high * 1.02, high, high * 0.9, high * 0.72], [1, 0.05]);
    if (kind === "bubbling") notes(11, 0.055, 0.03, true, () => [low * 0.9, low * 1.35, low], [1, 0.22, 0.08]);
    if (kind === "rattle") notes(16, 0.034, 0.024, false, i => [high * 1.25, high * (1 - 0.008 * i), high * 0.8], [1, 0.12]);
    time += 0.05;
    const [last, ends] = [between(roll, 1_900, 2_600), between(roll, 0.8, 1.35)];
    notes(Math.round(between(roll, 1, 3)), 0.16, 0.05, false, () => [last * 0.9, last * 1.08, last * ends], [1, 0.12]);
    outdoors(studio, 0.45, 1.5);
};

const owl = (hertz: number, answers: boolean) => (studio: Studio): void => {
    const hoot = (at: number, seconds: number, volume: number, quavers: number, ...pitches: number[]) => {
        const pitch = curve(seconds, ...pitches.map(x => x * hertz));
        const tone = sung(studio, seconds, t => pitch(t) * (1 + 0.006 * Math.sin(2 * Math.PI * 5.5 * t)), [1, 0.11, 0.05], 0.2, 0.5);
        const quaver = studio.shaped(tone, t => 1 - quavers * (0.5 + 0.5 * Math.sin(2 * Math.PI * 11 * t)) * Math.exp(-t * 1.1));
        const breath = studio.shaped(studio.bandpass(studio.noise(971, seconds), hertz, 7), swelling(seconds * 0.25, seconds * 0.25, seconds * 0.5));
        studio.place(quaver, {at, volume}).place(breath, {at, volume: 0.12 * volume});
    };
    hoot(0.1, 0.75, 0.85, 0, 0.92, 1.02, 1, 0.93);
    if (answers) {
        hoot(2.5, 0.13, 0.35, 0, 0.95, 0.98, 0.94);
        hoot(2.95, 1.7, 1, 0.75, 0.94, 1, 1.03, 1, 0.92);
    }
    studio.reshape(sound => studio.lowpass(sound, 2_600));
    outdoors(studio, 0.6, 2.1);
};

const gull = (seed: number, calls: number) => (studio: Studio): void => {
    const roll = dice(seed);
    let time = 0.04;
    for (let i = 0; i < calls; i++) {
        const [seconds, hertz] = [i === 0 ? between(roll, 0.42, 0.62) : between(roll, 0.2, 0.32), between(roll, 760, 900)];
        const pitch = curve(seconds, hertz * 0.82, hertz * 1.18, hertz * 1.1, hertz * 0.92, hertz * 0.7);
        const throat = studio.voice(seconds, t => pitch(t) * (1 + 0.012 * Math.sin(2 * Math.PI * 43 * t)), Array.from({length: 11}, (_, n) => 1 / (n + 1) ** 0.6));
        const cry = studio.mixed([studio.bandpass(throat, t => 1_350 + 500 * Math.sin(Math.PI * t / seconds), 2.2), 1], [studio.bandpass(throat, 2_900, 2.5), 0.5], [throat, 0.1]);
        studio.place(studio.shaped(cry, swelling(seconds * 0.14, seconds * 0.36, seconds * 0.5)), {at: time, volume: (1 - 0.09 * i) * between(roll, 0.8, 1)});
        time += seconds + between(roll, 0.05, 0.16);
    }
    studio.reshape(sound => studio.lowpass(sound, 5_200));
    outdoors(studio, 0.35, 1.2);
};

function boat(studio: Studio): void {
    const roll = dice(981);
    const strokes = 37;
    for (let i = 0; i < strokes; i++) {
        const at = (i + 0.5 + 0.03 * gauss(roll)) * studio.seconds / strokes;
        const volume = between(roll, 0.8, 1) * (i % 2 ? 0.86 : 1);
        studio.place(studio.ring(82 * between(roll, 0.97, 1.03), [[1, 1, 0.09], [2.1, 0.6, 0.06], [3.4, 0.35, 0.035]], {attack: 0.004, bend: t => 1 + 0.5 * Math.exp(-t * 45)}), {at, volume});
        studio.place(studio.tap(982 + i % 7, between(roll, 330, 460), 1.1, 0.03, 0.004), {at, volume: 1.3 * volume});
    }
    const lapping = drift(studio, roll, 2.4, 0.5);
    studio.place(studio.shaped(studio.bandpass(studio.pinkNoise(990), 700, 0.6), t => 0.03 + 0.12 * lapping(t) ** 2));
    studio.reshape(sound => studio.lowpass(sound, 1_500));
    studio.room({seconds: 1, volume: 0.25, brightness: 900, size: 2});
}

const sparrows = (seed: number) => (studio: Studio): void => {
    const roll = dice(seed);
    let time = 0.03;
    while (time < studio.seconds - 0.7) {
        const [seconds, hertz] = [between(roll, 0.06, 0.13), between(roll, 3_300, 4_700)];
        const shape = roll() < 0.6 ? [hertz * 1.25, hertz * 0.85, hertz * 1.1] : [hertz * 0.85, hertz * 1.2, hertz * 0.9];
        studio.place(sung(studio, seconds, curve(seconds, ...shape), [1, 0.3, 0.1], 0.15, 0.4), {at: time, volume: between(roll, 0.35, 1)});
        time += seconds + between(roll, 0.05, 0.34);
    }
    studio.room({seconds: 0.6, volume: 0.2, brightness: 5_000, size: 1.1});
};

const ROD: [number, number, number][] = [[1, 1, 3.4], [2.756, 0.42, 1.7], [5.404, 0.16, 0.7], [8.933, 0.05, 0.3]];
const RODS = [523.3, 587.3, 698.5, 784, 880, 1_046.5];

const chime = (seed: number, strikes: number) => (studio: Studio): void => {
    const roll = dice(seed);
    let time = 0.02;
    let last = -1;
    for (let i = 0; i < strikes; i++) {
        let rod = Math.floor(roll() * RODS.length);
        if (rod === last) rod = (rod + 1) % RODS.length;
        last = rod;
        const volume = between(roll, 0.25, 1) * (1 - 0.5 * i / strikes);
        const seconds = Math.max(0.5, studio.seconds - time);
        for (const beat of [0.9992, 1.0011])
            studio.place(studio.ring(RODS[rod] * beat, ROD, {attack: 0.0015, seconds}), {at: time, volume: 0.5 * volume});
        studio.place(studio.tap(seed + i, 2_100, 0.9, 0.006), {at: time, volume: 0.25 * volume});
        time += between(roll, 0.09, 0.75) * (1 + i / strikes);
    }
    studio.reshape(sound => studio.eased(studio.lowpass(sound, 7_000), 0, 1.4));
    studio.room({seconds: 0.8, volume: 0.12, brightness: 4_000, size: 1.4});
    studio.reshape(sound => studio.eased(sound, 0, 0.3));
};

function bell(studio: Studio): void {
    const prime = 220;
    const partials: [ratio: number, volume: number, fade: number][] = [[0.5, 0.55, 9], [1, 0.8, 5.5], [1.196, 0.75, 4.6], [1.503, 0.3, 3.2], [2, 1, 3.4], [2.52, 0.25, 1.8], [2.67, 0.2, 1.6], [3.01, 0.3, 1.5], [4.16, 0.2, 0.9], [5.43, 0.12, 0.6], [6.8, 0.06, 0.4]];
    const stroke = (at: number, volume: number) => {
        const seconds = studio.seconds - at;
        for (const beat of [0.9994, 1.0007])
            studio.place(studio.ring(prime * beat, partials, {attack: 0.003, seconds}), {at, volume: 0.5 * volume});
        studio.place(studio.tap(995, 1_300, 0.7, 0.018, 0.002), {at, volume: 0.35 * volume});
    };
    stroke(0.02, 0.9);
    stroke(3.1, 1);
    stroke(6.2, 0.88);
    studio.reshape(sound => studio.lowpass(sound, 2_600));
    studio.room({seconds: 2.8, volume: 0.3, brightness: 1_500, size: 2.6});
    studio.reshape(sound => studio.eased(sound, 0, 4.5));
}

const pebble = (seed: number, isEchoing: boolean) => (studio: Studio): void => {
    const roll = dice(seed);
    studio.place(studio.shaped(studio.bandpass(studio.noise(seed, 0.16), 2_400, 0.6), swelling(0.004, 0.01, 0.13)), {at: 0.02, volume: 0.5});
    studio.place(studio.ring(between(roll, 310, 380), [[1, 1, 0.11]], {attack: 0.004, bend: t => 1 + 4.5 * t}), {at: 0.055, volume: 1.4});
    for (let i = 0; i < 9; i++) studio.place(bubble(studio, roll, between(roll, 800, 2_600), 3), {at: between(roll, 0.12, 0.5), volume: 0.35 * roll() + 0.05});
    if (isEchoing) studio.room({seconds: 2.4, volume: 0.6, brightness: 3_200, size: 1.9});
    else studio.room({seconds: 0.6, volume: 0.15, brightness: 4_000, size: 1.1});
};

const drip = (seed: number) => (studio: Studio): void => {
    const roll = dice(seed);
    const hertz = between(roll, 780, 1_750);
    studio.place(studio.tap(seed, 4_200, 0.8, 0.0025), {at: 0.01, volume: 0.35});
    studio.place(studio.ring(hertz, [[1, 1, between(roll, 0.05, 0.1)], [2.02, 0.12, 0.03]], {attack: 0.002, bend: t => 1 + between(dice(seed + 1), 1.2, 3.2) * t}), {at: 0.022, volume: 1});
    if (roll() < 0.6) studio.place(studio.ring(hertz * between(roll, 1.3, 1.9), [[1, 1, 0.035]], {attack: 0.002, bend: t => 1 + 4 * t}), {at: between(roll, 0.07, 0.13), volume: 0.35});
    studio.room({seconds: 1.9, volume: 0.55, brightness: 4_200, size: 1.8});
    studio.reshape(sound => studio.eased(sound, 0, 0.3));
};

const bucket = (seed: number) => (studio: Studio): void => {
    const roll = dice(seed);
    studio.place(studio.ring(between(roll, 610, 650), [[1, 0.5, 0.2], [1.58, 0.45, 0.16], [2.43, 0.4, 0.12], [3.62, 0.25, 0.08], [5.1, 0.12, 0.05]], {attack: 0.0008}), {at: 0.01, volume: between(roll, 0.35, 0.7)});
    studio.place(studio.ring(between(roll, 900, 1_500), [[1, 1, 0.05]], {attack: 0.002, bend: t => 1 + 4 * t}), {at: 0.03, volume: 0.9});
    studio.place(studio.tap(seed, 3_000, 0.8, 0.003), {at: 0.01, volume: 0.4});
    studio.room({seconds: 0.5, volume: 0.25, brightness: 3_500});
};

export const creak = (seed: number) => (studio: Studio): void => {
    const roll = dice(seed);
    const seconds = studio.seconds - 0.4;
    const rate = curve(seconds, between(roll, 16, 26), between(roll, 34, 62), between(roll, 24, 44), between(roll, 12, 20));
    const sticks = studio.silence(seconds);
    let phase = 0;
    for (let i = 0; i < sticks.length; i++) {
        phase += rate(i / studio.rate) / studio.rate;
        if (phase >= 1) {
            phase -= 1 + 0.12 * (roll() - 0.5);
            sticks[i] = between(roll, 0.5, 1);
        }
    }
    const beam = studio.mixed([studio.bandpass(sticks, 310, 9), 1], [studio.bandpass(sticks, 540, 11), 0.8], [studio.bandpass(sticks, 890, 9), 0.6], [studio.bandpass(sticks, 1_620, 7), 0.4]);
    studio.place(studio.shaped(beam, swelling(seconds * 0.35, seconds * 0.2, seconds * 0.45)), {at: 0.02});
    studio.room({seconds: 0.5, volume: 0.3, brightness: 2_500});
};

function purr(studio: Studio): void {
    const roll = dice(1_001);
    let time = 0;
    const breath = (seconds: number, pulses: number, volume: number, hertz: number) => {
        const swell = swelling(seconds * 0.22, seconds * 0.5, seconds * 0.28);
        let at = 0.02;
        while (at < seconds - 0.03) {
            const strength = volume * swell(at) * between(roll, 0.8, 1);
            studio.place(studio.tap(1_010 + Math.floor(roll() * 17), hertz * between(roll, 0.92, 1.08), 0.9, 0.011, 0.002), {at: time + at, volume: strength});
            studio.place(studio.ring(hertz * 0.42, [[1, 1, 0.022], [2.2, 0.4, 0.012]], {attack: 0.003}), {at: time + at, volume: 0.7 * strength});
            at += between(roll, 0.95, 1.05) / pulses;
        }
        studio.place(studio.shaped(studio.bandpass(studio.noise(1_030, seconds), hertz * 5, 0.6), t => 0.035 * volume * swell(t)), {at: time});
        time += seconds;
    };
    for (let i = 0; i < 5; i++) {
        breath(1.18, 26.5, 1, 270);
        time += 0.05;
        breath(1.12, 24, 0.72, 215);
        time += 0.05;
    }
}

const thunder = (seed: number, seconds: number) => (studio: Studio): void => {
    const roll = dice(seed);
    const rolls = Array.from({length: 9}, () => ({at: between(roll, 0.2, seconds * 0.55), size: between(roll, 0.35, 1), long: between(roll, 0.9, 2.6)}));
    const rumble: Level = t => rolls.reduce((sum, {at, size, long}) => t < at ? sum : sum + size * Math.min(1, (t - at) / 0.35) * Math.exp(-(t - at) / long), 0) / 2.4;
    studio.place(studio.shaped(studio.lowpass(studio.lowpass(studio.pinkNoise(seed + 1), t => 90 + 170 * Math.exp(-t / 3.2)), 420), rumble));
    studio.place(studio.shaped(studio.lowpass(studio.noise(seed + 2), 75), t => 1.6 * rumble(t)));
    studio.room({seconds: 3.4, volume: 0.45, brightness: 380, size: 3});
    studio.reshape(sound => studio.eased(sound, 0.25, seconds * 0.35));
};

export const STEP_SECONDS = 0.54;

export function walking(studio: Studio, seed: number, step: (roll: Roll, at: number, strength: number, n: number) => void): void {
    const roll = dice(seed);
    for (let n = 0; n < Math.round(studio.seconds / STEP_SECONDS); n++)
        step(roll, n * STEP_SECONDS + 0.01 + 0.03 * roll(), (n % 2 ? 0.88 : 1) * between(roll, 0.68, 1), n);
}

export const grains = (studio: Studio, roll: Roll, seconds: number, perSecond: number, hertz: number, q: number, shape: Level, rarity = 2): Samples =>
    studio.bandpass(dust(studio, roll, seconds, t => perSecond * shape(t), rarity), hertz, q);

export const thud = (studio: Studio, hertz: number, fade: number): Samples =>
    studio.ring(hertz, [[1, 1, fade], [1.9, 0.35, fade * 0.6]], {attack: 0.006, bend: t => 1 + 0.35 * Math.exp(-t * 40)});

const stepsOn: { [floor: string]: (studio: Studio) => void } = {
    sand: studio => walking(studio, 1_101, (roll, at, strength, n) => {
        const [heel, toe] = [swelling(0.012, 0.03, 0.09), swelling(0.05, 0.04, 0.13)];
        studio.place(thud(studio, between(roll, 62, 74), 0.05), {at, volume: 0.5 * strength});
        studio.place(studio.shaped(studio.lowpass(studio.pinkNoise(1_110 + n, 0.16), 1_500), heel), {at, volume: 1.5 * strength});
        studio.place(grains(studio, roll, 0.18, 5_000, between(roll, 1_700, 2_500), 0.6, heel), {at, volume: 0.9 * strength});
        studio.place(studio.shaped(studio.bandpass(studio.pinkNoise(1_130 + n, 0.26), between(roll, 1_000, 1_500), 0.6), toe), {at: at + 0.15, volume: 1.1 * strength});
        studio.place(grains(studio, roll, 0.26, 4_200, between(roll, 2_600, 3_600), 0.6, toe), {at: at + 0.15, volume: 0.7 * strength});
    }),
    grass: studio => walking(studio, 1_201, (roll, at, strength, n) => {
        const [press, brush] = [swelling(0.02, 0.03, 0.1), swelling(0.07, 0.03, 0.15)];
        studio.place(thud(studio, between(roll, 68, 82), 0.06), {at, volume: 0.9 * strength});
        studio.place(studio.shaped(studio.bandpass(studio.noise(1_210 + n, 0.16), between(roll, 2_200, 3_000), 0.6), press), {at, volume: 0.28 * strength});
        studio.place(studio.shaped(studio.bandpass(studio.noise(1_230 + n, 0.27), between(roll, 3_600, 5_000), 0.6), brush), {at: at + 0.13, volume: 0.3 * strength});
        studio.place(grains(studio, roll, 0.27, 900, 4_600, 0.7, brush), {at: at + 0.13, volume: 0.8 * strength});
    }),
    water: studio => walking(studio, 1_301, (roll, at, strength, n) => {
        const [splash, trail] = [swelling(0.02, 0.03, 0.2), swelling(0.08, 0.06, 0.24)];
        studio.place(thud(studio, between(roll, 90, 120), 0.07), {at, volume: 0.8 * strength});
        studio.place(studio.shaped(studio.bandpass(studio.pinkNoise(1_310 + n, 0.26), t => 1_100 + 1_800 * Math.exp(-t * 14), 0.6), splash), {at, volume: 1.5 * strength});
        studio.place(studio.shaped(studio.bandpass(studio.pinkNoise(1_330 + n, 0.4), 1_300, 0.6), trail), {at: at + 0.12, volume: 0.5 * strength});
        for (let i = 0; i < 26; i++) studio.place(bubble(studio, roll, 900 * Math.exp(0.5 * gauss(roll)), 2.5), {at: at + 0.03 + 0.38 * roll() ** 1.4, volume: 0.42 * strength * roll() ** 1.6});
    }),
    planks: studio => walking(studio, 1_401, (roll, at, strength, n) => {
        const pitch = [1, 1.09, 0.94, 1.16, 1.03, 0.9][n % 6] * between(roll, 0.98, 1.02);
        const hollow: [number, number, number][] = [[1, 1, 0.13], [1.83, 0.75, 0.1], [2.94, 0.5, 0.07], [4.6, 0.28, 0.045], [7.1, 0.12, 0.025]];
        studio.place(studio.ring(118 * pitch, hollow, {attack: 0.0025}), {at, volume: strength});
        studio.place(studio.tap(1_410 + n, 1_250, 0.7, 0.009), {at, volume: 0.55 * strength});
        studio.place(studio.ring(141 * pitch, hollow, {attack: 0.004}), {at: at + 0.15 + 0.01 * roll(), volume: 0.42 * strength});
        studio.place(studio.shaped(studio.bandpass(studio.noise(1_430 + n, 0.12), 2_400, 0.7), swelling(0.04, 0.01, 0.06)), {at: at + 0.12, volume: 0.09 * strength});
    }),
    leaves: studio => walking(studio, 1_501, (roll, at, strength) => {
        const [press, drag] = [swelling(0.015, 0.05, 0.13), swelling(0.07, 0.06, 0.16)];
        studio.place(thud(studio, between(roll, 66, 80), 0.055), {at, volume: 0.7 * strength});
        studio.place(grains(studio, roll, 0.21, 620, between(roll, 1_900, 2_700), 0.7, press, 4), {at, volume: 3.4 * strength});
        studio.place(grains(studio, roll, 0.21, 300, between(roll, 4_200, 5_600), 0.8, press, 4), {at, volume: 2.8 * strength});
        studio.place(grains(studio, roll, 0.3, 430, between(roll, 2_600, 3_600), 0.7, drag, 4), {at: at + 0.13, volume: 3 * strength});
        if (roll() < 0.3) studio.place(studio.ring(between(roll, 900, 1_500), [[1, 1, 0.012], [2.3, 0.6, 0.007]], {attack: 0.0004}), {at: at + between(roll, 0.02, 0.09), volume: 0.8 * strength});
    }),
    cobbles: studio => walking(studio, 1_601, (roll, at, strength, n) => {
        const pitch = between(roll, 0.9, 1.12);
        studio.place(studio.ring(205 * pitch, [[1, 0.8, 0.03], [2.7, 0.4, 0.014]], {attack: 0.0015}), {at, volume: 0.8 * strength});
        studio.place(studio.tap(1_610 + n, 1_900 * pitch, 0.9, 0.007), {at, volume: 1.3 * strength});
        studio.place(studio.tap(1_630 + n, 2_700 * pitch, 0.8, 0.008), {at: at + 0.13 + 0.015 * roll(), volume: 0.5 * strength});
        studio.place(studio.shaped(studio.bandpass(studio.noise(1_650 + n, 0.09), 3_300, 0.7), swelling(0.02, 0.01, 0.055)), {at: at + 0.08, volume: 0.09 * strength});
    }),
    straw: studio => walking(studio, 1_701, (roll, at, strength) => {
        const [press, drag] = [swelling(0.02, 0.04, 0.12), swelling(0.07, 0.04, 0.17)];
        studio.place(thud(studio, between(roll, 84, 98), 0.085), {at, volume: strength});
        studio.place(grains(studio, roll, 0.19, 1_300, between(roll, 2_400, 3_200), 0.6, press, 4), {at, volume: 1.9 * strength});
        studio.place(grains(studio, roll, 0.29, 1_000, between(roll, 3_400, 4_800), 0.6, drag, 4), {at: at + 0.12, volume: 1.6 * strength});
    }),
    rock: studio => walking(studio, 1_801, (roll, at, strength, n) => {
        const pitch = between(roll, 0.92, 1.08);
        studio.place(studio.ring(168 * pitch, [[1, 0.9, 0.04], [2.4, 0.45, 0.02]], {attack: 0.0015}), {at, volume: 0.9 * strength});
        studio.place(studio.tap(1_810 + n, 1_500 * pitch, 0.8, 0.009), {at, volume: 1.2 * strength});
        studio.place(studio.shaped(studio.bandpass(studio.noise(1_830 + n, 0.14), 2_600, 0.6), swelling(0.03, 0.02, 0.08)), {at: at + 0.1, volume: 0.16 * strength});
        for (let i = 0; i < 4; i++) studio.place(bubble(studio, roll, between(roll, 1_100, 2_600), 3), {at: at + between(roll, 0.03, 0.24), volume: 0.14 * strength * roll()});
    })
};

const echoing = (make: (studio: Studio) => void, seconds: number, volume: number, brightness: number) => (studio: Studio): void => {
    make(studio);
    studio.room({seconds, volume, brightness, size: 1.4});
};

function bump(studio: Studio): void {
    const roll = dice(1_901);
    const rustle = swelling(0.03, 0.05, 0.3);
    studio.place(thud(studio, 84, 0.09), {at: 0.01, volume: 1.2});
    studio.place(grains(studio, roll, 0.4, 1_700, 2_900, 0.6, rustle, 3), {at: 0.01, volume: 1.4});
    studio.place(studio.shaped(studio.bandpass(studio.pinkNoise(1_902, 0.4), 1_200, 0.6), rustle), {at: 0.01, volume: 0.4});
}

export const loop = (seconds: number, loudness: number, make: (studio: Studio) => void): IRecipe =>
    ({seconds, loudness, make, rate: RATE, quality: QUALITY, isLoop: true, isMono: true});

export const once = (seconds: number, loudness: number, make: (studio: Studio) => void): IRecipe =>
    ({seconds, loudness, make, rate: RATE, quality: QUALITY, isMono: true});

const steps = (loudness: number, make: (studio: Studio) => void): IRecipe => loop(12 * STEP_SECONDS, loudness, make);

export const takes = (name: string, recipes: IRecipe[]): { [file: string]: IRecipe } =>
    Object.fromEntries(recipes.map((recipe, i) => [`assets/${name}_${i + 1}.ogg`, recipe]));

export const QUIET_WALK: { [file: string]: IRecipe } = {
    "assets/loops/waves.ogg": loop(47, -15, waves),
    "assets/loops/sea.ogg": loop(19, -22, sea),
    "assets/loops/boat.ogg": {...loop(8, -20, boat), quality: QUALITY_OF_SMOOTH_SOUNDS},
    ...takes("calls/gull", [once(3.2, -20, gull(1_041, 4)), once(2.4, -20, gull(1_042, 2)), once(3.8, -20, gull(1_043, 6)), once(2.1, -20, gull(1_044, 1))]),
    "assets/loops/wind.ogg": loop(31, -20, wind),
    "assets/loops/grass.ogg": loop(23, -21, grass),
    "assets/loops/crickets.ogg": loop(25, -20, crickets),
    "assets/loops/grasshoppers.ogg": loop(21, -22, grasshoppers),
    "assets/loops/bee.ogg": loop(10, -20, bee),
    "assets/loops/lark.ogg": loop(16, -20, lark),
    "assets/loops/brook.ogg": loop(27, -20, brook),
    "assets/loops/leaves.ogg": loop(29, -19, leaves),
    ...takes("calls/robin", [921, 922, 923, 924, 925, 926].map((seed, i) => once(2.6 + 0.4 * (i % 3), -20, robin(seed)))),
    ...takes("calls/blackbird", [931, 932, 933, 934, 935, 936, 937].map((seed, i) => once(3.1 + 0.3 * (i % 3), -19, blackbird(seed)))),
    ...takes("calls/tit", [once(2.3, -21, tit(4_350, 3_250, 5)), once(2, -21, tit(4_050, 3_350, 4))]),
    ...takes("calls/cuckoo", [once(8, -19, cuckoo)]),
    ...takes("calls/pigeon", [once(5.8, -20, pigeon(455, 2)), once(3.2, -20, pigeon(430, 1))]),
    ...takes("calls/woodpecker", [once(1.9, -19, woodpecker(1_051, 980, 14)), once(2.2, -19, woodpecker(1_061, 1_220, 19))]),
    ...takes("calls/nightingale", [once(4, -19, nightingale(1_071, "sighs")), once(3, -19, nightingale(1_072, "bubbling")), once(3, -19, nightingale(1_073, "rattle")), once(4, -19, nightingale(1_074, "sighs")), once(3, -19, nightingale(1_075, "bubbling"))]),
    ...takes("calls/owl", [once(6.4, -19, owl(790, true)), once(2.8, -20, owl(840, false))]),
    "assets/loops/fountain.ogg": loop(23, -18, fountain),
    "assets/calls/bell.ogg": once(14, -17, bell),
    ...takes("calls/sparrows", [1_081, 1_082, 1_083].map(seed => once(2.4, -21, sparrows(seed)))),
    ...takes("calls/chime", [[1_091, 3], [1_092, 5], [1_093, 2], [1_094, 6], [1_095, 4]].map(([seed, strikes]) => once(5.4, -20, chime(seed, strikes)))),
    ...takes("calls/pebble", [once(1.2, -17, pebble(1_096, false)), once(1.2, -17, pebble(1_097, false))]),
    ...takes("calls/bucket", [1_141, 1_142, 1_143, 1_144].map(seed => once(0.9, -21, bucket(seed)))),
    ...takes("calls/creak", [once(1.7, -23, creak(1_151)), once(2.3, -23, creak(1_152)), once(1.4, -23, creak(1_153))]),
    "assets/loops/purr.ogg": loop(12, -18, purr),
    "assets/loops/rain.ogg": loop(19, -19, rain),
    "assets/loops/roof.ogg": loop(21, -18, roof),
    ...takes("calls/thunder", [once(10, -18, thunder(1_161, 10)), once(8, -19, thunder(1_164, 8))]),
    ...takes("calls/drip", [1_171, 1_172, 1_173, 1_174, 1_175].map(seed => once(2.2, -20, drip(seed)))),
    ...takes("calls/cave_pebble", [once(2.8, -17, pebble(1_181, true)), once(2.8, -17, pebble(1_182, true))]),
    "assets/loops/steps_sand.ogg": steps(-30, stepsOn.sand),
    "assets/loops/steps_grass.ogg": steps(-31, stepsOn.grass),
    "assets/loops/steps_water.ogg": steps(-28, stepsOn.water),
    "assets/loops/steps_planks.ogg": steps(-27, stepsOn.planks),
    "assets/loops/steps_leaves.ogg": steps(-29, stepsOn.leaves),
    "assets/loops/steps_cobbles.ogg": steps(-29, echoing(stepsOn.cobbles, 0.5, 0.16, 3_500)),
    "assets/loops/steps_straw.ogg": steps(-30, stepsOn.straw),
    "assets/loops/steps_rock.ogg": steps(-29, echoing(stepsOn.rock, 1.6, 0.35, 2_800)),
    "assets/calls/bump.ogg": once(0.6, -22, bump)
};
