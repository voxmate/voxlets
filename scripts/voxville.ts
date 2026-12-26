import type {IRecipe} from "./soundFile.ts";
import type {Partial, Samples, Studio} from "./studio.ts";
import {between, dice, fading, swelling, through} from "./studio.ts";

type Roll = () => number;

const LOOP_RATE = 22_050;
const LOOP_QUALITY = 8;

function wave(studio: Studio, times: number, shift = 0): (t: number) => number {
    return t => 0.5 + 0.5 * Math.cos(2 * Math.PI * (times * t / studio.seconds + shift));
}

function since(studio: Studio, start: number): (t: number) => number {
    return t => (t - start + studio.seconds) % studio.seconds;
}

function glide(studio: Studio, seconds: number, [from, middle, to]: [number, number, number], overtones: number[] = [1]): Samples {
    const pitch = (t: number) => {
        const x = t / seconds;
        return (1 - x) ** 2 * from + 2 * x * (1 - x) * (2 * middle - (from + to) / 2) + x * x * to;
    };
    return studio.shaped(studio.voice(seconds, pitch, overtones), swelling(seconds * 0.3, seconds * 0.2, seconds * 0.5));
}

function warbler(studio: Studio, roll: Roll, at: number, volume: number, pan: number): void {
    const syllables = Math.round(between(roll, 6, 12));
    let time = at;
    for (let i = 0; i < syllables; i++) {
        const seconds = between(roll, 0.05, 0.13);
        const pitch = between(roll, 2_500, 4_100);
        studio.place(glide(studio, seconds, [pitch * between(roll, 0.85, 1.2), pitch * between(roll, 0.95, 1.12), pitch * between(roll, 0.8, 1.15)], [1, 0.06]), {at: time, volume: volume * between(roll, 0.5, 1), pan});
        time += seconds + between(roll, 0.015, 0.05);
    }
}

function thrush(studio: Studio, roll: Roll, at: number, volume: number, pan: number): void {
    const phrase = [between(roll, 2_100, 2_500), between(roll, 2_600, 3_000), between(roll, 2_200, 2_800)];
    for (let repeat = 0; repeat < 2; repeat++) phrase.forEach((pitch, i) =>
        studio.place(glide(studio, 0.17, [pitch * 0.94, pitch * 1.07, pitch * 0.98], [1, 0.12, 0.04]), {at: at + repeat * 0.72 + i * 0.2, volume, pan}));
}

function seesaw(studio: Studio, at: number, count: number, volume: number, pan: number): void {
    for (let i = 0; i < count; i++) {
        studio.place(glide(studio, 0.1, [4_350, 4_250, 4_050]), {at: at + i * 0.27, volume, pan});
        studio.place(glide(studio, 0.12, [3_250, 3_300, 3_200]), {at: at + 0.13 + i * 0.27, volume: volume * 0.85, pan});
    }
}

function trill(studio: Studio, at: number, seconds: number, hertz: number, volume: number, pan: number): void {
    const every = 0.062;
    const count = Math.floor(seconds / every);
    for (let i = 0; i < count; i++)
        studio.place(glide(studio, 0.05, [hertz * 1.16, hertz, hertz * 0.88]), {at: at + i * every, volume: volume * Math.sin(Math.PI * (i + 1) / (count + 1)) ** 0.7, pan});
}

function woodpecker(studio: Studio, seed: number, at: number, volume: number, pan: number): void {
    for (let i = 0; i < 13; i++) studio.place(studio.tap(seed + i % 3, 1_150, 2.2, 0.016, 0.001), {at: at + i * 0.052, volume: volume * (0.6 + 0.4 * Math.sin(Math.PI * i / 13)), pan});
}

function forests(studio: Studio): void {
    const roll = dice(401);
    studio.placeWide(side => studio.shaped(studio.highpass(studio.lowpass(studio.pinkNoise(402 + side), 5_200), 900), t => 0.1 + 0.055 * wave(studio, 2, side * 0.3)(t) + 0.03 * wave(studio, 5, side * 0.2)(t)));
    studio.placeWide(side => studio.lowpass(studio.pinkNoise(404 + side), 240), {volume: 0.15});
    for (const at of [0.2, 2.6, 4.3, 6.9, 8.8, 11.2, 13.1, 15.4]) warbler(studio, roll, at + between(roll, -0.2, 0.2), between(roll, 0.32, 0.6), between(roll, -0.95, 0.95));
    for (const [at, pan] of [[1.5, -0.7], [7.7, 0.8], [12.2, -0.5]]) thrush(studio, roll, at, 0.5, pan);
    for (const [at, count, pan] of [[3.4, 4, 0.75], [10.1, 5, -0.85], [14.7, 3, 0.5]]) seesaw(studio, at, count, 0.3, pan);
    trill(studio, 5.7, 1, 3_650, 0.42, -0.6);
    trill(studio, 13.9, 0.85, 4_150, 0.34, 0.7);
    woodpecker(studio, 406, 9.35, 0.55, 0.35);
    studio.room({seconds: 1.3, volume: 0.35, brightness: 4_800, size: 1.6});
}

function cricket(studio: Studio, at: number, seconds: number, hertz: [number, number], pulses: number, volume: number, pan: number): void {
    const count = Math.round(seconds * pulses);
    for (let i = 0; i < count; i++) {
        const pitch = hertz[0] + (hertz[1] - hertz[0]) * i / count;
        const pulse = studio.shaped(studio.voice(0.62 / pulses, pitch, [1, 0.05]), swelling(0.12 / pulses, 0.22 / pulses, 0.28 / pulses));
        const swell = Math.sin(Math.PI * Math.min(1, (i + 1) / (count * 0.35)) / 2);
        studio.place(pulse, {at: at + i / pulses, volume: volume * swell, pan});
    }
}

function grasslands(studio: Studio): void {
    const roll = dice(421);
    cricket(studio, 1.7, 0.85, [2_850, 3_050], 27, 0.95, -0.12);
    cricket(studio, 5.2, 0.95, [2_950, 3_250], 25, 1.05, 0.12);
    cricket(studio, 9.3, 0.8, [2_800, 3_100], 29, 0.85, 0);
    for (let n = 0; n < 16; n++) cricket(studio, n * 0.75 + between(roll, 0, 0.3), between(roll, 0.1, 0.22), [4_300, 4_350], 38, between(roll, 0.012, 0.03), n % 2 ? 0.7 : -0.7);
    studio.placeWide(side => studio.shaped(studio.bandpass(studio.noise(422 + side), t => 2_200 + 900 * wave(studio, 4, side * 0.2)(t), 0.6), t => 0.03 + 0.05 * wave(studio, 3, 0.1 + side * 0.12)(t) ** 2 + 0.03 * wave(studio, 7, side * 0.3)(t) ** 3));
    for (let n = 0; n < 40; n++) studio.place(studio.tap(430 + n, between(roll, 1_200, 3_200), 0.7, between(roll, 0.01, 0.05), 0.006), {at: between(roll, 0, studio.seconds), volume: between(roll, 0.06, 0.3), pan: between(roll, -0.8, 0.8)});
}

function mountains(studio: Studio): void {
    const roll = dice(441);
    const [first, second] = [since(studio, 14.5), since(studio, 6.6)];
    const slide = (t: number) => swelling(3.4, 1, 6.2)(first(t)) + 0.42 * swelling(0.9, 0.3, 2.4)(second(t));
    studio.placeWide(side => studio.shaped(studio.lowpass(studio.noise(442 + side), t => 130 + 420 * slide(t) ** 2), t => 0.02 + 0.5 * slide(t) ** 1.5));
    studio.placeWide(side => studio.shaped(studio.bandpass(studio.noise(444 + side), t => 330 + 150 * wave(studio, 2, side * 0.1)(t), 6), t => 0.06 + 0.06 * wave(studio, 1, 0.35)(t)));
    for (let n = 0; n < 230; n++) {
        const at = between(roll, 0, studio.seconds);
        if (roll() > 0.12 + slide(at)) continue;
        const weight = roll() ** 2;
        const stone = studio.mixed(
            [studio.ring(between(roll, 75, 230), [[1, 1, 0.09 + 0.14 * weight], [1.7, 0.5, 0.06], [2.9, 0.25, 0.03]], {attack: 0.004}), 1],
            [studio.tap(450 + n, between(roll, 500, 1_500), 0.8, 0.018, 0.001), 0.5]);
        studio.place(stone, {at, volume: (0.06 + 0.5 * weight) * (0.12 + 0.88 * Math.min(1, slide(at))), pan: between(roll, -0.6, 0.6)});
    }
    studio.room({seconds: 2.8, volume: 0.5, brightness: 1_100, size: 2.2});
}

function plains(studio: Studio): void {
    const gust = (t: number) => swelling(1.9, 0.5, 5)(t - 0.2);
    const whisper = wave(studio, 1, 0.08);
    studio.placeWide(side => studio.shaped(studio.lowpass(studio.pinkNoise(461 + side), t => 210 + 180 * gust(t)), t => 0.12 + 0.26 * gust(t) + 0.04 * wave(studio, 5, side * 0.3)(t)));
    studio.placeWide(side => studio.shaped(studio.highpass(studio.pinkNoise(463 + side), 1_500), t => 0.017 + 0.46 * gust(t) ** 1.4 * (0.75 + 0.25 * wave(studio, 23, side * 0.4)(t)) + 0.012 * whisper(t)));
    studio.placeWide(side => studio.shaped(studio.bandpass(studio.noise(465 + side), t => 420 + 380 * gust(t) + 60 * wave(studio, 9, side * 0.2)(t), 7), t => 0.04 + 0.2 * gust(t) ** 1.5));
}

function gull(studio: Studio, roll: Roll, at: number, calls: number, volume: number, pan: number): void {
    let time = at;
    for (let i = 0; i < calls; i++) {
        const pitch = between(roll, 1_330, 1_520);
        const seconds = i === 0 ? between(roll, 0.3, 0.42) : between(roll, 0.16, 0.24);
        studio.place(glide(studio, seconds, [pitch * 0.9, pitch * 1.03, pitch * 0.7], [1, 0.3, 0.22, 0.11, 0.04]), {at: time, volume: volume * (1 - 0.1 * i), pan});
        time += seconds + between(roll, 0.03, 0.09);
    }
}

function waters(studio: Studio): void {
    const roll = dice(481);
    studio.placeWide(side => studio.shaped(studio.bandpass(studio.pinkNoise(482 + side), 620, 0.9), t => 0.09 + 0.24 * wave(studio, 5, side * 0.15)(t) ** 2));
    studio.placeWide(side => studio.shaped(studio.bandpass(studio.noise(484 + side), t => 550 + 700 * wave(studio, 6, 0.1 + side * 0.08)(t), 0.8), t => 0.2 * wave(studio, 6, side * 0.1)(t) ** 3));
    for (let n = 0; n < 34; n++) {
        const hertz = between(roll, 380, 900);
        studio.place(studio.ring(hertz, [[1, 1, 0.05]], {attack: 0.006, bend: t => 1 + 5 * t}), {at: between(roll, 0, studio.seconds), volume: between(roll, 0.03, 0.1), pan: between(roll, -0.8, 0.8)});
    }
    for (const [at, calls, volume, pan] of [[0.7, 4, 0.5, -0.5], [2.9, 3, 0.36, 0.65], [5.1, 6, 0.46, -0.15], [8.3, 2, 0.4, 0.8], [9.6, 5, 0.5, -0.75], [15.9, 4, 0.36, 0.3], [18.1, 3, 0.4, -0.4]]) gull(studio, roll, at, calls, volume, pan);
    const horn = studio.voice(3.3, t => 146.8 * (1 - 0.03 * Math.exp(-t * 7)), [0.25, 0.8, 1, 0.55, 0.4, 0.22, 0.2, 0.12, 0.08]);
    studio.place(studio.shaped(studio.lowpass(horn, 1_300), t => swelling(0.16, 2.6, 0.5)(t) * (1 + 0.04 * Math.sin(2 * Math.PI * 5 * t))), {at: 11.6, volume: 0.21, pan: 0.2});
    studio.room({seconds: 1.6, volume: 0.25, brightness: 2_600, size: 2});
}

function rain(studio: Studio): void {
    const roll = dice(501);
    studio.placeWide(side => studio.shaped(studio.highpass(studio.lowpass(studio.pinkNoise(502 + side), 4_600), 240), t => 0.9 + 0.1 * wave(studio, 3, side * 0.4)(t)), {volume: 0.8});
    studio.placeWide(side => studio.bandpass(studio.noise(504 + side), 4_200, 0.6), {volume: 0.1});
    for (let n = 0; n < 420; n++) studio.place(studio.tap(510 + n % 29, between(roll, 900, 4_800), 1.4, between(roll, 0.003, 0.009), 0.0008), {at: between(roll, 0, studio.seconds), volume: between(roll, 0.03, 0.4), pan: between(roll, -1, 1)});
    for (let n = 0; n < 24; n++) studio.place(studio.ring(between(roll, 280, 620), [[1, 1, 0.045]], {attack: 0.003, bend: t => 1 + 4 * t}), {at: between(roll, 0, studio.seconds), volume: between(roll, 0.1, 0.32), pan: between(roll, -0.8, 0.8)});
}

function treeHouse(studio: Studio): void {
    const roll = dice(531);
    studio.placeWide(side => studio.shaped(studio.bandpass(studio.pinkNoise(532 + side), 1_500, 0.4), t => 0.085 + 0.03 * Math.sin(2 * Math.PI * t / 6 + side)));
    const call = (at: number, seconds: number, [from, hold, to]: [number, number, number], volume: number, pan: number) => {
        const pitch = through([0, from], [seconds * 0.28, hold], [seconds * 0.7, hold * 0.99], [seconds, to]);
        studio.place(studio.shaped(studio.voice(seconds, t => pitch(t) * (1 + 0.004 * Math.sin(2 * Math.PI * 5.5 * t)), [1, 0.1, 0.05]), swelling(seconds * 0.3, seconds * 0.25, seconds * 0.45)), {at, volume, pan});
    };
    call(4.4, 1.5, [780, 1_240, 1_180], 0.32, -0.3);
    call(6.1, 1.05, [1_150, 1_760, 1_600], 0.62, -0.2);
    call(7.4, 0.9, [1_250, 1_830, 1_640], 0.5, 0.5);
    call(8.2, 1.7, [1_100, 1_690, 1_310], 0.62, -0.25);
    call(9.9, 1.2, [1_200, 1_720, 1_450], 0.26, 0.55);
    for (const at of [0.8, 2.4, 5.4, 7.1, 8.9, 11.4, 13]) {
        const pan = between(roll, -0.9, 0.9);
        for (let i = 0; i < 6; i++) studio.place(glide(studio, 0.09, [3_800, 4_500, 5_100]), {at: at + i * 0.15, volume: at > 5 && at < 9 ? 0.1 : 0.022, pan});
    }
    cricket(studio, 1.3, 1.2, [4_050, 4_080], 32, 0.02, 0.8);
    cricket(studio, 11.9, 1.4, [4_050, 4_080], 32, 0.02, -0.8);
    studio.room({seconds: 2.6, volume: 0.55, brightness: 4_000, size: 2});
    studio.reshape(sound => studio.eased(studio.highpass(sound, 300), 0.01, 0.15));
}

function hovel(studio: Studio): void {
    const roll = dice(551);
    const vowels = [[730, 1_090, 2_440], [530, 1_840, 2_480], [390, 1_990, 2_550], [570, 840, 2_410], [440, 1_020, 2_240]];
    for (let person = 0; person < 6; person++) {
        const pitch = person % 2 ? between(roll, 190, 250) : between(roll, 100, 145);
        const pan = between(roll, -0.9, 0.9);
        const volume = between(roll, 0.3, 0.6);
        let time = between(roll, 0, 1.2);
        while (time < studio.seconds - 0.4) {
            const syllables = Math.round(between(roll, 3, 9));
            for (let i = 0; i < syllables && time < studio.seconds - 0.3; i++) {
                const seconds = between(roll, 0.11, 0.24);
                const tune = pitch * between(roll, 0.88, 1.22) * (1 - 0.12 * i / syllables);
                const throat = studio.voice(seconds, t => tune * (1 - 0.25 * t), Array.from({length: 24}, (_, n) => 1 / (n + 1) ** 0.8));
                const [first, second, third] = vowels[Math.floor(roll() * vowels.length)];
                const vowel = studio.mixed([studio.bandpass(throat, first, 5), 1], [studio.bandpass(throat, second, 7), 1.7], [studio.bandpass(throat, third, 7), 0.9]);
                studio.place(studio.shaped(vowel, swelling(0.03, seconds - 0.09, 0.055)), {at: time, volume, pan});
                if (roll() < 0.35) studio.place(studio.tap(560 + i, between(roll, 2_500, 4_200), 0.8, 0.03, 0.008), {at: Math.max(0, time - 0.04), volume: volume * 0.12, pan});
                time += seconds + between(roll, 0.005, 0.05);
            }
            time += between(roll, 0.5, 1.6);
        }
    }
    studio.placeWide(side => studio.highpass(studio.lowpass(studio.pinkNoise(570 + side), 1_900), 110), {volume: 0.3});
    studio.placeWide(side => studio.bandpass(studio.noise(572 + side), 3_000, 0.4), {volume: 0.012});
    const latch = (at: number, volume: number) => {
        studio.place(studio.tap(575, 1_900, 0.7, 0.012), {at, volume, pan: 0.15});
        studio.place(studio.ring(205, [[1, 1, 0.05], [2.4, 0.5, 0.03]], {attack: 0.002}), {at, volume: volume * 0.45, pan: 0.15});
    };
    latch(6.55, 2.2);
    latch(6.9, 6.5);
    studio.room({seconds: 0.9, volume: 0.5, brightness: 2_400});
    studio.reshape(sound => studio.eased(sound, 0.002, 0.03));
}

function woodcutter(studio: Studio): void {
    const roll = dice(581);
    for (let stroke = 0; stroke < 7; stroke++) {
        const isPush = stroke % 2 === 0;
        const at = 0.062 + stroke * 0.425;
        const seconds = 0.35;
        const speed = swelling(0.16, 0.05, 0.14);
        studio.placeWide(side => {
            const teeth = studio.drawn(seconds, t => 0.55 + 0.45 * Math.sin(2 * Math.PI * (isPush ? 95 : 78) * t * (1 + 0.4 * t)));
            const rasp = studio.noise(582 + stroke * 2 + side, seconds).map((x, i) => x * teeth[i]);
            const body = studio.mixed([studio.bandpass(rasp, isPush ? 1_250 : 1_050, 0.8), 1], [studio.bandpass(rasp, 4_600, 0.6), isPush ? 0.65 : 0.5], [studio.bandpass(rasp, 480, 2), 0.35]);
            return studio.shaped(body, speed);
        }, {at, volume: isPush ? 1 : 0.62});
    }
    const plank = (at: number, volume: number) => {
        const pitch = between(roll, 0.94, 1.06);
        studio.place(studio.ring(190 * pitch, [[1, 1, 0.055], [2.3, 0.8, 0.045], [4.1, 0.5, 0.03], [7.2, 0.35, 0.02]], {attack: 0.0015}), {at, volume, pan: 0.15});
        studio.place(studio.tap(599, 1_500, 0.7, 0.012), {at, volume: volume * 0.9, pan: 0.15});
    };
    plank(3.3, 0.5);
    plank(3.41, 0.22);
    plank(3.48, 0.1);
    studio.room({seconds: 0.5, volume: 0.16, brightness: 6_000});
    studio.reshape(sound => studio.eased(sound, 0.005, 0.1));
}

function constructionComplete(studio: Studio): void {
    [[0.0605, 0.42, 0.25], [0.122, 0.5, -0.25], [0.188, 0.95, 0]].forEach(([at, volume, pan], i) => {
        studio.place(studio.tap(601 + i, 4_600, 0.45, 0.02, 0.002), {at, volume: volume * 0.8, pan});
        studio.place(studio.ring(390 - i * 45, [[1, 1, 0.05], [2.6, 0.4, 0.03]], {attack: 0.002}), {at, volume: volume * 0.45, pan});
    });
    studio.place(studio.ring(52, [[1, 1, 1.5], [1.51, 0.4, 0.8], [2.2, 0.28, 0.4]], {attack: 0.012, seconds: 2.36, bend: t => 1 + 0.5 * Math.exp(-t * 22)}), {at: 0.187, volume: 0.55});
    studio.placeWide(side => studio.shaped(studio.lowpass(studio.pinkNoise(605 + side, 2.3), 520), fading(1.3)), {at: 0.19, volume: 0.3});
    studio.placeWide(side => studio.shaped(studio.bandpass(studio.noise(607 + side, 1.2), t => 1_400 + 3_600 * Math.exp(-t * 6), 0.5), t => swelling(0.012, 0, 1.18)(t) * fading(0.42)(t)), {at: 0.176, volume: 0.95});
    const bright: Partial[] = [[1, 1, 1.1], [2, 0.28, 0.6], [3, 0.2, 0.5], [5.2, 0.08, 0.35]];
    [[0.2, 196, -0.4], [0.33, 294, 0.4], [0.46, 494, 0]].forEach(([at, hertz, pan]) => studio.place(studio.ring(hertz, bright, {attack: 0.005, seconds: 2}), {at, volume: 0.3, pan}));
    studio.room({seconds: 1.8, volume: 0.3, brightness: 5_000, size: 1.3});
    studio.reshape(sound => studio.eased(studio.lowpass(sound, 7_500), 0, 0.03));
}

function levelUp(studio: Studio): void {
    const brass = [1, 0.85, 0.7, 0.5, 0.36, 0.26, 0.17, 0.11, 0.07, 0.04];
    const horn = (at: number, seconds: number, hertz: number, volume: number, pan: number) => {
        const tone = studio.voice(seconds + 0.12, t => hertz * (1 + 0.0035 * Math.sin(2 * Math.PI * 5.2 * t) * Math.min(1, t * 2)), brass);
        const opening = (t: number) => 500 + 2_600 * Math.min(1, t / 0.09) * (0.6 + 0.4 * Math.exp(-t * 2));
        studio.place(studio.shaped(studio.lowpass(tone, opening), swelling(0.035, seconds - 0.05, 0.13)), {at, volume, pan});
    };
    studio.placeWide(side => studio.shaped(studio.lowpass(studio.pinkNoise(621 + side, 0.75), 700), t => (t / 0.75) ** 2.2 * (0.7 + 0.3 * Math.sin(2 * Math.PI * 21 * t))), {volume: 0.6});
    const drum = (at: number, volume: number) => studio.place(studio.ring(73.4, [[1, 1, 0.75], [1.5, 0.5, 0.4], [1.98, 0.3, 0.25]], {attack: 0.004, bend: t => 1 + 0.12 * Math.exp(-t * 18)}), {at, volume});
    [0.69, 2.07, 3.45, 4.83].forEach(at => drum(at, 0.85));
    [2.76, 4.14, 4.485].forEach(at => drum(at, 0.45));
    const tune: [at: number, seconds: number, hertz: number][] = [[0.69, 0.66, 370], [1.38, 0.32, 440], [1.725, 0.32, 494], [2.07, 1.32, 587], [3.45, 0.66, 494], [4.14, 0.32, 659], [4.485, 0.32, 554], [4.83, 1.6, 740]];
    for (const [at, seconds, hertz] of tune) {
        horn(at, seconds, hertz, 0.3, -0.3);
        horn(at + 0.006, seconds, hertz * 0.503, 0.24, 0.35);
    }
    const chords: [at: number, seconds: number, notes: number[]][] = [[0.69, 1.36, [146.8, 220, 293.7]], [2.07, 1.36, [98, 246.9, 293.7]], [3.45, 1.36, [110, 277.2, 329.6]], [4.83, 1.7, [146.8, 220, 293.7, 440]]];
    for (const [at, seconds, notes] of chords) notes.forEach((hertz, i) => horn(at, seconds, hertz, 0.2, (i - 1) * 0.5));
    chords.forEach(([at, seconds, [root]]) => studio.place(studio.shaped(studio.voice(seconds + 0.2, root / 2 < 60 ? root : root / 2, [1, 0.6, 0.3, 0.15]), swelling(0.03, seconds, 0.17)), {at, volume: 0.4}));
    [[4.83, 1_480], [4.95, 1_760], [5.07, 2_217], [5.19, 2_960]].forEach(([at, hertz], i) => studio.place(studio.ring(hertz, [[1, 1, 1.3], [2.7, 0.2, 0.4]], {attack: 0.004}), {at, volume: 0.09, pan: i % 2 ? 0.6 : -0.6}));
    studio.room({seconds: 2.4, volume: 0.42, brightness: 5_000, size: 1.5});
    studio.reshape(sound => studio.eased(studio.lowpass(sound, 7_500), 0, 1.3));
}

function ping(studio: Studio): void {
    const breath = (rise: number, hold: number, fall: number) => swelling(rise, hold, fall);
    const tones: [hertz: number, volume: number, envelope: (t: number) => number][] = [
        [554, 0.72, breath(0.34, 0.25, 0.95)], [1_480, 0.78, breath(0.3, 0.2, 0.85)], [2_217, 0.26, breath(0.38, 0.2, 0.7)], [4_710, 0.42, breath(0.2, 0.3, 0.7)], [4_990, 0.36, breath(0.35, 0.2, 0.7)]
    ];
    for (const [hertz, volume, envelope] of tones)
        for (const detune of [0.9985, 1.0015]) studio.place(studio.shaped(studio.voice(1.6, hertz * detune, [0.5]), t => 0.32 * swelling(0.006, 0.1, 0.3)(t) + envelope(t)), {at: 0.0068, volume});
    studio.reshape(sound => studio.lowpass(sound, 7_500));
}

function regionGridIn(studio: Studio): void {
    [[0.0135, 2_400, 0.5], [0.033, 2_900, 0.75], [0.094, 2_500, 0.75]].forEach(([at, hertz, volume], i) => studio.place(studio.tap(641 + i, hertz, 0.45, 0.019, 0.006), {at, volume}));
    studio.place(studio.shaped(studio.bandpass(studio.noise(645, 0.12), through([0, 600], [0.09, 1_350]), 0.9), swelling(0.055, 0.02, 0.045)), {at: 0.132, volume: 0.95});
    studio.place(studio.tap(646, 1_150, 0.6, 0.06, 0.004), {at: 0.182, volume: 1.05});
    studio.place(studio.ring(118, [[1, 1, 0.14], [2.3, 0.4, 0.07], [5.1, 0.2, 0.035]], {attack: 0.004}), {at: 0.182, volume: 0.15});
    studio.place(studio.tap(647, 700, 0.6, 0.24, 0.01), {at: 0.2, volume: 0.36});
    studio.reshape(sound => studio.eased(studio.lowpass(sound, 3_400), 0, 0.02));
}

function tileGridIn(studio: Studio): void {
    studio.place(studio.shaped(studio.bandpass(studio.noise(661), through([0, 1_900], [0.14, 1_700], [0.24, 1_100]), 0.6), t => 0.05 * swelling(0.04, 0.12, 0.06)(t)), {});
    [[0.042, 0.42], [0.078, 0.5], [0.113, 0.36], [0.142, 0.4]].forEach(([at, volume], i) => studio.place(studio.tap(662 + i, 2_800 - i * 200, 0.7, 0.012, 0.004), {at, volume}));
    studio.place(studio.tap(667, 1_250, 0.7, 0.026, 0.004), {at: 0.1755, volume: 1.7});
    studio.place(studio.ring(560, [[1, 1, 0.022]], {attack: 0.003}), {at: 0.1755, volume: 0.22});
    studio.reshape(sound => studio.eased(studio.lowpass(sound, 7_500), 0, 0.01));
}

const landscape = (seconds: number, loudness: number, make: (studio: Studio) => void): IRecipe => ({seconds, loudness, make, rate: LOOP_RATE, quality: LOOP_QUALITY, isLoop: true});

export const VOXVILLE: { [file: string]: IRecipe } = {
    "assets/loops/forests.ogg": landscape(16.8, -15.6, forests),
    "assets/loops/grasslands.ogg": landscape(12, -10.2, grasslands),
    "assets/loops/mountains.ogg": landscape(15.5, -10.9, mountains),
    "assets/loops/plains.ogg": landscape(15.6, -20.6, plains),
    "assets/loops/waters.ogg": landscape(19.2, -7.6, waters),
    "assets/loops/rain.ogg": landscape(4.418, -43.2, rain),
    "assets/buildings/cabin.mp3": {seconds: 14.369, loudness: -17.6, rate: 44_100, make: treeHouse},
    "assets/buildings/huts.mp3": {seconds: 7.876, loudness: -40.8, rate: 44_100, make: hovel},
    "assets/buildings/woodhut.mp3": {seconds: 4.02, loudness: -15.6, make: woodcutter},
    "assets/effects/constructionComplete.mp3": {seconds: 2.548, loudness: -19.8, make: constructionComplete},
    "assets/effects/levelup.mp3": {seconds: 7.988, loudness: -8.1, make: levelUp},
    "assets/effects/ping.mp3": {seconds: 1.637, loudness: -33, isMono: true, make: ping},
    "assets/effects/regionGridIn.mp3": {seconds: 0.539, loudness: -18.2, isMono: true, make: regionGridIn},
    "assets/effects/tileGridIn.mp3": {seconds: 0.24, loudness: -30.8, isMono: true, make: tileGridIn}
};
