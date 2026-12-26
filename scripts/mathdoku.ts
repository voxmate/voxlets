import type {IRecipe} from "./soundFile.ts";
import type {Partial, Studio} from "./studio.ts";
import {between, dice, swelling, through} from "./studio.ts";

const SECONDS = 20.062;

type Chord = number[];

function pad(studio: Studio, chord: Chord, at: number, seconds: number, volume: number, overtones: number[], blend = 1.2): void {
    const envelope = swelling(blend, seconds - blend, blend);
    chord.forEach((hertz, i) => studio.placeWide(side => {
        const drift = (t: number) => hertz * (1 + 0.0016 * Math.sin(2 * Math.PI * (0.13 + 0.04 * i) * t + i * 2 + side * 1.9) + (side - 0.5) * 0.0022);
        return studio.shaped(studio.voice(seconds + blend, drift, overtones), envelope);
    }, {at, volume: volume / Math.sqrt(chord.length)}));
}

function faded(studio: Studio, rise: number, fall: number): void {
    studio.reshape(sound => studio.shaped(sound, t => swelling(rise, SECONDS - rise - fall, fall)(t)));
}

function heartbeat(studio: Studio): void {
    const beat = 60 / 80;
    const roots = [55, 55, 65.4, 49];
    const plucks: Partial[] = [[1, 1, 0.8], [2, 0.3, 0.4], [3, 0.12, 0.2], [4, 0.05, 0.1]];
    const roll = dice(301);
    for (let n = 0; n * beat < SECONDS - 0.6; n++) {
        const at = 0.045 + n * beat;
        const root = roots[Math.floor(n / 6) % 4];
        const bent = (t: number) => 1 + 0.8 * Math.exp(-t * 40);
        if (n % 2 === 0) studio.place(studio.ring(root, [[1, 1, 0.75], [2, 0.3, 0.4]], {attack: 0.004, seconds: 1.4, bend: bent}), {at, volume: 0.62});
        else studio.place(studio.ring(root * 1.5, [[1, 1, 0.55], [2, 0.2, 0.3]], {attack: 0.006, seconds: 1}), {at, volume: 0.32});
        if (n % 4 === 2) studio.place(studio.tap(302 + n, 6_500, 0.6, 0.03), {at, volume: 0.05, pan: 0.3});
        const upper = [4, 6, 4.8, 8][Math.floor(between(roll, 0, 4))];
        if (n % 3 !== 1) studio.place(studio.ring(root * upper, plucks, {attack: 0.005, seconds: 1.8}), {at: at + beat / 2, volume: 0.2, pan: between(roll, -0.7, 0.7)});
    }
    [[110, 164.8, 220], [130.8, 196, 246.9], [98, 146.8, 220]].forEach((chord, i) => pad(studio, chord, i * 6.4, 6.6, 0.2, [0.6, 0.35, 0.15, 0.08], 1));
    studio.room({seconds: 1.2, volume: 0.18, brightness: 3_000});
    faded(studio, 0.02, 3.6);
}

function strings(studio: Studio): void {
    const bow = [1, 0.62, 0.45, 0.3, 0.2, 0.14, 0.09, 0.06, 0.04];
    const chords: [at: number, seconds: number, chord: Chord, volume: number][] = [
        [0, 4.4, [311, 466], 0.16], [0.8, 3.6, [155.6, 233, 311, 392], 0.3], [4.6, 3.9, [103.8, 155.6, 261.6, 311, 415], 0.42],
        [8.4, 4.1, [116.5, 174.6, 233, 349, 466], 0.42], [12.4, 7.4, [87.3, 174.6, 261.6, 349, 415], 0.52]
    ];
    for (const [at, seconds, chord, volume] of chords) pad(studio, chord, at, seconds, volume, bow, 1.1);
    const open = through([0, 1_200], [5, 2_600], [9, 1_700], [15, 3_400], [SECONDS, 700]);
    studio.reshape(sound => studio.lowpass(sound, open, 0.8));
    studio.room({seconds: 2.6, volume: 0.35, brightness: 4_000, size: 1.3});
    faded(studio, 1.2, 3.8);
}

function organ(studio: Studio): void {
    const pipes = [1, 0.5, 0.3, 0.22, 0.05, 0.1, 0, 0.05];
    const chords: Chord[] = [[43.7, 87.3, 130.8, 174.6, 261.6], [49, 98, 146.8, 196, 293.7], [55, 110, 164.8, 220, 261.6], [49, 98, 130.8, 196, 261.6]];
    chords.forEach((chord, i) => pad(studio, chord, 0.1 + i * 4.9, 4.9, 0.6, pipes, 0.5));
    const top = [523, 440, 392, 440, 587, 523, 440, 392];
    top.forEach((hertz, i) => studio.place(studio.shaped(studio.voice(2.4, hertz, [1, 0.2, 0.1]), swelling(0.35, 1.2, 0.8)), {at: 0.8 + i * 2.35, volume: 0.045, pan: i % 2 ? 0.4 : -0.4}));
    studio.reshape(sound => studio.shaped(studio.lowpass(sound, 750), t => 0.86 + 0.14 * Math.sin(2 * Math.PI * 0.95 * t)));
    studio.room({seconds: 3, volume: 0.3, brightness: 2_200, size: 1.4});
    faded(studio, 0.7, 3.4);
}

function space(studio: Studio): void {
    const roll = dice(331);
    pad(studio, [138.6, 207.7, 277.2, 369.9], 0, 10.2, 0.3, [1, 0.25, 0.1, 0.06], 3);
    pad(studio, [123.5, 185, 246.9, 415.3], 9.6, 10.4, 0.3, [1, 0.25, 0.1, 0.06], 3);
    [[0.9, 69.3], [5.1, 92.5], [9.3, 61.7], [13.5, 82.4]].forEach(([at, hertz]) =>
        studio.place(studio.shaped(studio.voice(4.4, hertz, [1, 0.22, 0.06]), swelling(0.4, 1.4, 2.6)), {at, volume: 0.1}));
    for (let n = 0; n < 15; n++) {
        const hertz = [1_109, 1_245, 1_480, 1_661, 831][Math.floor(between(roll, 0, 5))];
        studio.place(studio.ring(hertz, [[1, 1, 1.1], [2.01, 0.2, 0.5]], {attack: 0.02, seconds: 2.4}), {at: between(roll, 1, 17.6), volume: between(roll, 0.03, 0.085), pan: between(roll, -0.9, 0.9)});
    }
    studio.placeWide(side => studio.shaped(studio.bandpass(studio.noise(333 + side), t => 900 + 700 * Math.sin(2 * Math.PI * t / 9 + side), 1.6), t => 0.1 * (0.6 + 0.4 * Math.sin(2 * Math.PI * t / 7 + side * 2))));
    studio.room({seconds: 3.4, volume: 0.4, brightness: 4_500, size: 1.5});
    faded(studio, 2.6, 3.6);
}

export const MATHDOKU: { [file: string]: IRecipe } = {
    "assets/color_1.mp3": {seconds: SECONDS, loudness: -14.2, rate: 44_100, make: heartbeat},
    "assets/color_2.mp3": {seconds: SECONDS, loudness: -19.4, rate: 44_100, make: strings},
    "assets/color_3.mp3": {seconds: SECONDS, loudness: -18.1, rate: 44_100, make: organ},
    "assets/color_4.mp3": {seconds: SECONDS, loudness: -18.4, rate: 44_100, make: space}
};
