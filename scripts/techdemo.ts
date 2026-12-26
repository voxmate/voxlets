import type {Level} from "./quietwalk.ts";
import {creak, curve, drift, dust, grains, loop, once, outdoors, QUIET_WALK, STEP_SECONDS, sung, takes, thud, walking} from "./quietwalk.ts";
import type {IRecipe} from "./soundFile.ts";
import type {Partial, Studio} from "./studio.ts";
import {between, dice, fading, swelling} from "./studio.ts";

const FROM_THE_QUIET_WALK = [
    "loops/brook", "loops/leaves", "loops/wind", "loops/rain", "loops/lark", "loops/grasshoppers", "loops/steps_cobbles", "loops/steps_planks",
    "calls/blackbird_1", "calls/blackbird_2", "calls/blackbird_3", "calls/robin_1", "calls/robin_2", "calls/tit_1", "calls/cuckoo_1",
    "calls/pigeon_1", "calls/woodpecker_1", "calls/sparrows_1", "calls/sparrows_2", "calls/thunder_1"
];

const hertzOf = (note: number): number => 440 * 2 ** ((note - 69) / 12);

function gravel(studio: Studio): void {
    walking(studio, 2_001, (roll, at, strength) => {
        const [press, push] = [swelling(0.012, 0.05, 0.1), swelling(0.06, 0.05, 0.13)];
        studio.place(thud(studio, between(roll, 64, 78), 0.05), {at, volume: 0.45 * strength});
        studio.place(grains(studio, roll, 0.17, 900, between(roll, 1_500, 2_200), 0.7, press, 5), {at, volume: 3.4 * strength});
        studio.place(grains(studio, roll, 0.17, 1_500, between(roll, 3_200, 4_600), 0.7, press, 4), {at, volume: 2.2 * strength});
        studio.place(grains(studio, roll, 0.25, 700, between(roll, 1_900, 2_900), 0.7, push, 5), {at: at + 0.14, volume: 3.6 * strength});
        studio.place(grains(studio, roll, 0.25, 1_300, between(roll, 4_000, 5_600), 0.7, push, 4), {at: at + 0.14, volume: 2 * strength});
    });
}

function bicycle(studio: Studio): void {
    const roll = dice(2_011);
    const ticks = Math.round(studio.seconds * 19);
    for (let i = 0; i < ticks; i++) {
        const [at, volume] = [i * studio.seconds / ticks, between(roll, 0.6, 1)];
        studio.place(studio.ring(3_350 * between(roll, 0.98, 1.02), [[1, 1, 0.008], [1.71, 0.6, 0.005]], {attack: 0.0003}), {at, volume: 0.5 * volume});
        studio.place(studio.tap(2_012 + i % 11, 5_200, 0.9, 0.002), {at, volume: 0.5 * volume});
    }
    const wheel: Level = t => 0.75 + 0.25 * Math.sin(2 * Math.PI * 2 * t);
    studio.place(studio.shaped(studio.bandpass(studio.pinkNoise(2_013), 900, 0.5), t => 0.35 * wheel(t)));
    studio.place(studio.bandpass(dust(studio, roll, studio.seconds, t => 420 * wheel(t), 4), 2_300, 0.7), {volume: 1.7});
}

function bicycleBell(studio: Studio): void {
    const roll = dice(2_021);
    for (const start of [0.02, 0.62])
        for (let i = 0; i < 9; i++)
            studio.place(studio.ring(i % 2 ? 2_310 : 2_352, [[1, 1, 0.4], [2.03, 0.5, 0.22], [2.74, 0.55, 0.2], [4.1, 0.25, 0.1]], {attack: 0.0006, seconds: 0.9}), {at: start + i * 0.042, volume: between(roll, 0.6, 1)});
    studio.reshape(sound => studio.eased(sound, 0, 0.4));
}

const bark = (seed: number, hertz: number, times: number) => (studio: Studio): void => {
    const roll = dice(seed);
    for (let i = 0; i < times; i++) {
        const [seconds, high] = [between(roll, 0.15, 0.2), hertz * between(roll, 0.93, 1.07)];
        const pitch = curve(seconds, high * 0.7, high * 1.3, high, high * 0.55);
        const throat = studio.voice(seconds, t => pitch(t) * (1 + 0.04 * Math.sin(2 * Math.PI * 71 * t)), Array.from({length: 16}, (_, n) => 1 / (n + 1) ** 0.5));
        const breath = studio.bandpass(studio.noise(seed + i, seconds), 1_700, 0.7);
        const mouth: Level = t => 750 + 650 * Math.sin(Math.PI * Math.min(1, t / seconds * 1.4));
        const voice = studio.mixed([studio.bandpass(throat, mouth, 1.8), 1], [studio.bandpass(throat, 2_300, 2.5), 0.45], [throat, 0.08], [breath, 0.45]);
        studio.place(studio.shaped(voice, swelling(0.012, 0.045, seconds - 0.06)), {at: 0.02 + i * between(roll, 0.33, 0.4), volume: between(roll, 0.8, 1)});
    }
    outdoors(studio, 0.12, 0.5);
};

function dog(studio: Studio): void {
    const roll = dice(2_041);
    const beats = Math.round(studio.seconds / 0.18);
    for (let i = 0; i < beats; i++) {
        const [at, volume] = [i * 0.18 + 0.015 * roll(), between(roll, 0.6, 1)];
        studio.place(thud(studio, between(roll, 105, 135), 0.022), {at, volume: 0.4 * volume});
        studio.place(grains(studio, roll, 0.09, 900, between(roll, 2_200, 3_400), 0.7, swelling(0.008, 0.02, 0.055), 4), {at, volume: 2.4 * volume});
    }
    const breaths = Math.round(studio.seconds / 0.24);
    for (let i = 0; i < breaths; i++) {
        const isOut = i % 2 === 0;
        const puff = studio.shaped(studio.bandpass(studio.noise(2_050 + i, 0.2), isOut ? 1_500 : 2_300, 1.1), swelling(0.05, 0.04, 0.1));
        studio.place(puff, {at: i * 0.24, volume: isOut ? 0.5 : 0.3});
    }
}

const METAL: Partial[] = [[1, 1, 0.22], [2.32, 0.7, 0.16], [3.87, 0.5, 0.1], [6.13, 0.3, 0.05]];

const latch = (studio: Studio, seed: number, at: number, volume: number): void => {
    studio.place(studio.tap(seed, 2_600, 0.8, 0.004), {at, volume});
    studio.place(studio.ring(1_180, [[1, 1, 0.03], [2.4, 0.5, 0.02]], {attack: 0.0004}), {at, volume: 0.6 * volume});
};

function gateOpens(studio: Studio): void {
    creak(2_061)(studio);
    studio.reshape(sound => studio.mixed([studio.silence(0.35), 1], [sound.slice(0, sound.length - Math.round(0.35 * studio.rate)), 1, 0.35]).slice(0, sound.length));
    latch(studio, 2_062, 0.03, 1.1);
    latch(studio, 2_063, 0.17, 0.8);
}

function gateShuts(studio: Studio): void {
    for (const [at, volume] of [[0.03, 1], [0.21, 0.35], [0.31, 0.15]]) {
        studio.place(studio.ring(384, METAL, {attack: 0.0008}), {at, volume: 0.6 * volume});
        studio.place(studio.tap(2_071, 1_500, 0.7, 0.012), {at, volume});
    }
    latch(studio, 2_072, 0.42, 0.5);
}

function doorOpens(studio: Studio): void {
    creak(2_081)(studio);
    studio.reshape(sound => sound.map(x => 0.45 * x));
    latch(studio, 2_082, 0.02, 0.9);
    studio.place(studio.tap(2_083, 700, 0.8, 0.02), {at: 0.1, volume: 0.8});
}

function doorShuts(studio: Studio): void {
    studio.place(thud(studio, 74, 0.1), {at: 0.02, volume: 1.4});
    studio.place(studio.ring(172, [[1, 1, 0.07], [2.1, 0.6, 0.05], [3.6, 0.35, 0.03]], {attack: 0.001}), {at: 0.02, volume: 0.8});
    studio.place(studio.tap(2_091, 900, 0.6, 0.02), {at: 0.02, volume: 1.2});
    latch(studio, 2_092, 0.07, 0.7);
}

function clap(studio: Studio): void {
    for (const [at, volume] of [[0.01, 0.6], [0.0155, 0.8], [0.021, 1]]) {
        studio.place(studio.tap(2_101 + at * 1_000, 1_250, 0.7, 0.012), {at, volume: 1.4 * volume});
        studio.place(studio.shaped(studio.highpass(studio.noise(2_102 + at * 1_000, 0.05), 1_800), fading(0.012)), {at, volume: 0.55 * volume});
    }
}

function rattle(studio: Studio): void {
    const roll = dice(2_111);
    for (const at of [0.01, 0.24, 0.47]) {
        const shake = swelling(0.02, 0.03, 0.1);
        for (const [hertz, volume] of [[900, 1.4], [2_600, 1.5], [6_200, 1.8], [10_500, 2]])
            studio.place(grains(studio, roll, 0.15, 2_600, hertz, 0.7, shake, 3), {at, volume});
        studio.place(studio.ring(410, [[1, 1, 0.02], [2.7, 0.5, 0.012]], {attack: 0.0008}), {at: at + 0.03, volume: 0.7});
    }
}

const CLINK: Partial[] = [[1, 1, 0.42], [2.32, 0.6, 0.3], [4.25, 0.35, 0.18], [6.63, 0.2, 0.1]];

const glasses = (hertz: number) => (studio: Studio): void => {
    studio.place(studio.ring(hertz, CLINK, {attack: 0.0004, seconds: 1.1}), {at: 0.01});
    studio.place(studio.ring(hertz * 1.117, CLINK, {attack: 0.0004, seconds: 1.1}), {at: 0.012, volume: 0.8});
    studio.place(studio.tap(2_121, 5_000, 0.8, 0.002), {at: 0.01, volume: 0.6});
    studio.reshape(sound => studio.eased(sound, 0, 0.3));
};

function cups(studio: Studio): void {
    const roll = dice(2_131);
    let time = 0.6;
    while (time < studio.seconds - 1.6) {
        const kind = roll();
        if (kind < 0.35) {
            const hertz = between(roll, 2_300, 3_600);
            for (let i = 0; i < Math.round(between(roll, 4, 8)); i++)
                studio.place(studio.ring(hertz * between(roll, 0.97, 1.03), [[1, 1, 0.035], [2.6, 0.4, 0.02]], {attack: 0.0005}), {at: time + i * between(roll, 0.17, 0.2), volume: between(roll, 0.25, 0.5)});
            time += 1.5;
        } else {
            const hertz = kind < 0.7 ? between(roll, 1_500, 2_300) : between(roll, 780, 1_150);
            for (const [at, volume] of [[0, 1], [between(roll, 0.06, 0.13), 0.45]])
                studio.place(studio.ring(hertz, [[1, 1, 0.09], [2.71, 0.6, 0.06], [5.1, 0.3, 0.03]], {attack: 0.0005}), {at: time + at, volume: volume * between(roll, 0.5, 1)});
        }
        time += between(roll, 0.5, 2.1);
    }
}

function espresso(studio: Studio): void {
    const roll = dice(2_141);
    const [sputter, steam] = [drift(studio, roll, 0.4, 0.08), swelling(0.25, studio.seconds - 1.1, 0.8)];
    studio.place(studio.shaped(studio.bandpass(studio.noise(2_142), t => 3_300 + 900 * sputter(t), 0.6), t => steam(t) * (0.5 + 0.4 * sputter(t))));
    studio.place(studio.shaped(studio.bandpass(studio.pinkNoise(2_143), 480, 1.2), t => steam(t) * (0.3 + 0.7 * sputter(t))));
}

const PARTY_BEAT = 60 / 112;
const PARTY_CHORDS = [[57, 60, 64], [53, 57, 60], [48, 55, 64], [55, 59, 62]];

function partyMusic(studio: Studio): void {
    const roll = dice(2_151);
    const reed = Array.from({length: 9}, (_, n) => 1 / (n + 1) ** 1.1);
    for (let beat = 0; beat < 32; beat++) {
        const [at, chord] = [beat * PARTY_BEAT, PARTY_CHORDS[Math.floor(beat / 4) % 4]];
        studio.place(studio.ring(50, [[1, 1, 0.16], [2, 0.3, 0.07]], {attack: 0.002, bend: t => 1 + 1.9 * Math.exp(-t * 38)}), {at, volume: 1.5});
        if (beat % 2) studio.place(studio.shaped(studio.bandpass(studio.noise(2_152 + beat % 5, 0.16), 1_900, 0.5), fading(0.07)), {at, volume: 0.55});
        studio.place(studio.shaped(studio.highpass(studio.noise(2_160 + beat % 7, 0.06), 6_500), fading(0.03)), {at: at + PARTY_BEAT / 2, volume: between(roll, 0.22, 0.3)});
        for (const [half, up] of [[0, 0], [0.5, beat % 4 === 3 ? 7 : 12]]) {
            const string = studio.voice(PARTY_BEAT * 0.45, hertzOf(chord[0] - 24 + up), reed);
            studio.place(studio.eased(studio.lowpass(string, 420), 0.006, 0.05), {at: at + half * PARTY_BEAT, volume: 0.55});
        }
        for (const note of chord)
            studio.place(studio.eased(studio.voice(0.2, hertzOf(note + 12), reed), 0.004, 0.11), {at: at + PARTY_BEAT / 2, volume: 0.1});
    }
}

const BEAT = 60 / 92;
const BARS: { root: number, chord: number[] }[] = [
    {root: 38, chord: [62, 65, 69]}, {root: 43, chord: [62, 67, 71]}, {root: 38, chord: [62, 65, 69]}, {root: 36, chord: [60, 64, 67]},
    {root: 41, chord: [60, 65, 69]}, {root: 36, chord: [60, 64, 67]}, {root: 43, chord: [58, 62, 67]}, {root: 45, chord: [57, 61, 64]}
];
const BAND_SECONDS = BARS.length * 4 * BEAT;

function guitar(studio: Studio): void {
    const roll = dice(2_171);
    BARS.forEach(({root, chord}, bar) => [root + 12, chord[0], chord[1], chord[2], chord[1], chord[2], chord[0], chord[1]].forEach((note, eighth) => {
        const string: Partial[] = Array.from({length: 12}, (_, n) => [n + 1, Math.abs(Math.sin(Math.PI * (n + 1) * 0.19)) / (n + 1) ** 0.8, 1.3 / (1 + 0.45 * n)]);
        const at = (bar * 4 + eighth / 2) * BEAT + 0.008 * roll();
        studio.place(studio.ring(hertzOf(note), string, {attack: 0.0015, seconds: 1.6}), {at, volume: between(roll, 0.55, 0.8) * (eighth % 4 ? 0.8 : 1)});
        studio.place(studio.tap(2_172 + eighth, 2_600, 0.8, 0.004), {at, volume: 0.14});
    }));
}

function doubleBass(studio: Studio): void {
    const roll = dice(2_181);
    BARS.forEach(({root}, bar) => [[0, 0, 1], [1.5, 7, 0.65], [2, 0, 0.9], [3, bar % 2 ? 5 : 7, 0.75]].forEach(([beat, up, volume], n) => {
        const string: Partial[] = [[1, 1, 0.9], [2, 0.75, 0.55], [3, 0.45, 0.35], [4, 0.25, 0.24], [5, 0.15, 0.16]];
        const at = (bar * 4 + beat) * BEAT;
        studio.place(studio.ring(hertzOf(root + up), string, {attack: 0.009, seconds: 1.1, bend: t => 1 + 0.012 * Math.exp(-t * 20)}), {at, volume});
        studio.place(studio.tap(2_182 + n, 900 * between(roll, 0.9, 1.1), 0.8, 0.012), {at, volume: 0.3 * volume});
    }));
}

const MELODY: [beats: number, note: number][] = [
    [1.5, 74], [0.5, 76], [1, 77], [1, 74], [2, 79], [1, 77], [1, 76], [1.5, 74], [0.5, 72], [1, 74], [1, 69], [3, 72], [1, 0],
    [1, 77], [1, 79], [1.5, 81], [0.5, 79], [2, 76], [1, 72], [1, 74], [1.5, 74], [0.5, 77], [1, 79], [1, 77], [3, 73], [1, 0]
];

function flute(studio: Studio): void {
    let beat = 0;
    MELODY.forEach(([beats, note], n) => {
        const seconds = beats * BEAT * 0.96;
        if (note) {
            const pitch = hertzOf(note);
            const trembles: Level = t => pitch * (1 + 0.006 * Math.min(1, t * 2) * Math.sin(2 * Math.PI * 5.1 * t)) * (1 - 0.02 * Math.exp(-t * 40));
            const envelope = swelling(0.05, seconds - 0.17, 0.12);
            studio.place(studio.shaped(studio.voice(seconds, trembles, [1, 0.28, 0.12, 0.04, 0.015]), envelope), {at: beat * BEAT, volume: 0.8});
            studio.place(studio.shaped(studio.bandpass(studio.noise(2_191 + n, seconds), pitch * 2, 1.4), t => envelope(t) * (0.06 + 0.25 * Math.exp(-t * 30))), {at: beat * BEAT});
        }
        beat += beats;
    });
}

function handDrum(studio: Studio): void {
    const roll = dice(2_201);
    const [low, high] = [(at: number, volume: number) => {
        studio.place(studio.ring(88, [[1, 1, 0.24], [1.59, 0.5, 0.12], [2.14, 0.3, 0.08]], {attack: 0.0015, bend: t => 1 + 0.35 * Math.exp(-t * 30)}), {at, volume});
        studio.place(studio.tap(2_202, 420, 0.7, 0.015), {at, volume: 0.6 * volume});
    }, (at: number, volume: number) => {
        studio.place(studio.ring(390, [[1, 0.6, 0.05], [1.8, 0.5, 0.035], [2.9, 0.4, 0.02]], {attack: 0.0006}), {at, volume});
        studio.place(studio.tap(2_203 + Math.floor(roll() * 5), 2_400, 0.6, 0.009), {at, volume: 1.1 * volume});
    }];
    for (let bar = 0; bar < BARS.length; bar++) {
        const at = (beat: number) => (bar * 4 + beat) * BEAT;
        for (const beat of [0, 1.5, 2.5]) low(at(beat), between(roll, 0.8, 1));
        for (const beat of [1, 2, 3, 3.5]) high(at(beat), between(roll, 0.55, 0.75));
        for (const beat of [0.5, 0.75, 1.75, 2.75, 3.25, 3.75]) high(at(beat), between(roll, 0.1, 0.22));
    }
}

const ticking = (seed: number, hertz: number, q: number, every: number, isWood = false) => (studio: Studio): void => {
    const roll = dice(seed);
    for (let n = 0; n < Math.round(studio.seconds / every); n++) {
        const [at, pitch, volume] = [n * every + 0.004, n % 2 ? hertz * 0.83 : hertz, (n % 2 ? 0.8 : 1) * between(roll, 0.94, 1)];
        studio.place(studio.tap(seed + n % 2, pitch * 1.7, q, 0.003), {at, volume});
        studio.place(studio.ring(pitch, isWood ? [[1, 1, 0.028], [2.4, 0.5, 0.014]] : [[1, 0.8, 0.012], [2.76, 0.6, 0.008], [5.4, 0.3, 0.004]], {attack: 0.0004}), {at, volume: 0.7 * volume});
    }
};

const CLOCKS: { hertz: number, every: number, isWood?: boolean }[] = [
    {hertz: 720, every: 1, isWood: true}, {hertz: 2_300, every: 0.25}, {hertz: 1_350, every: 0.5, isWood: true}, {hertz: 3_400, every: 0.2},
    {hertz: 980, every: 0.75, isWood: true}, {hertz: 2_750, every: 0.3}, {hertz: 480, every: 1.2, isWood: true}, {hertz: 1_800, every: 0.4}
];

const strike = (hertz: number, times: number, every: number, fade: number) => (studio: Studio): void => {
    for (let i = 0; i < times; i++)
        for (const beat of [0.9985, 1.0012])
            studio.place(studio.ring(hertz * beat, [[0.5, 0.3, fade * 1.2], [1, 1, fade], [2, 0.6, fade * 0.6], [2.98, 0.35, fade * 0.4], [4.2, 0.2, fade * 0.25]], {attack: 0.0015, seconds: studio.seconds - i * every - 0.02}), {at: 0.02 + i * every, volume: 0.5});
    studio.reshape(sound => studio.eased(sound, 0, 0.8));
};

function cuckooClock(studio: Studio): void {
    const pipe = [1, 0.1, 0.22, 0.04];
    for (let i = 0; i < 4; i++) {
        studio.place(sung(studio, 0.22, curve(0.22, 655, 660, 655), pipe, 0.12, 0.3), {at: 0.03 + i * 1.05});
        studio.place(sung(studio, 0.34, curve(0.34, 520, 524, 518), pipe, 0.1, 0.35), {at: 0.33 + i * 1.05});
    }
}

export const TECH_DEMO: { [file: string]: IRecipe } = {
    ...Object.fromEntries(FROM_THE_QUIET_WALK.map(name => [`assets/${name}.ogg`, QUIET_WALK[`assets/${name}.ogg`]])),
    "assets/loops/steps_gravel.ogg": loop(12 * STEP_SECONDS, -26, gravel),
    "assets/loops/bicycle.ogg": loop(5, -22, bicycle),
    "assets/calls/bicycle_bell.ogg": once(1.9, -20, bicycleBell),
    "assets/loops/dog.ogg": loop(8.64, -24, dog),
    ...takes("calls/bark", [once(0.9, -17, bark(2_031, 420, 2)), once(0.5, -17, bark(2_033, 460, 1)), once(1.4, -17, bark(2_035, 440, 3))]),
    "assets/calls/gate_opens.ogg": once(2.2, -21, gateOpens),
    "assets/calls/gate_shuts.ogg": once(1.4, -19, gateShuts),
    "assets/calls/door_opens.ogg": once(1.5, -20, doorOpens),
    "assets/calls/door_shuts.ogg": once(0.8, -17, doorShuts),
    "assets/calls/clap.ogg": once(0.25, -20, clap),
    "assets/calls/rattle.ogg": {...once(0.75, -19, rattle), rate: 48_000},
    ...takes("calls/glasses", [once(1.2, -22, glasses(2_180)), once(1.2, -22, glasses(2_570))]),
    "assets/loops/cups.ogg": loop(19, -21, cups),
    "assets/calls/espresso.ogg": once(5, -21, espresso),
    "assets/loops/party_music.ogg": loop(32 * PARTY_BEAT, -17, partyMusic),
    "assets/loops/guitar.ogg": loop(BAND_SECONDS, -18, guitar),
    "assets/loops/bass.ogg": loop(BAND_SECONDS, -18, doubleBass),
    "assets/loops/flute.ogg": loop(BAND_SECONDS, -19, flute),
    "assets/loops/drum.ogg": loop(BAND_SECONDS, -18, handDrum),
    ...Object.fromEntries(CLOCKS.map(({hertz, every, isWood}, i) => [`assets/loops/clock_${i + 1}.ogg`, loop(6, -25, ticking(2_211 + 10 * i, hertz, 1.1, every, isWood))])),
    ...takes("calls/strike", [once(5, -20, strike(620, 3, 1.1, 1.4)), once(6, -19, strike(311, 3, 1.5, 2.4)), once(4.6, -20, cuckooClock), once(4.5, -21, strike(1_244, 5, 0.6, 0.9))])
};
