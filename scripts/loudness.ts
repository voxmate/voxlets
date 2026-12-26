import type {Samples} from "./studio.ts";

type Curve = [b0: number, b1: number, b2: number, a1: number, a2: number];

const WINDOW_SECONDS = 0.4;
const STEP_SECONDS = 0.01;

function headCurve(rate: number): Curve {
    const k = Math.tan(Math.PI * 1681.974450955533 / rate);
    const q = 0.7071752369554196;
    const high = 10 ** (3.999843853973347 / 20);
    const middle = high ** 0.4996667741545416;
    const scale = 1 + k / q + k * k;
    return [(high + middle * k / q + k * k) / scale, 2 * (k * k - high) / scale, (high - middle * k / q + k * k) / scale, 2 * (k * k - 1) / scale, (1 - k / q + k * k) / scale];
}

function bassCurve(rate: number): Curve {
    const k = Math.tan(Math.PI * 38.13547087602444 / rate);
    const q = 0.5003270373238773;
    const scale = 1 + k / q + k * k;
    return [1, -2, 1, 2 * (k * k - 1) / scale, (1 - k / q + k * k) / scale];
}

function curved(sound: Samples, [b0, b1, b2, a1, a2]: Curve): Samples {
    let [x1, x2, y1, y2] = [0, 0, 0, 0];
    return sound.map(x => {
        const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
        [x2, x1, y2, y1] = [x1, x, y1, y];
        return y;
    });
}

export function loudestMoment(channels: Samples[], rate: number): number {
    const window = Math.round(WINDOW_SECONDS * rate);
    const step = Math.round(STEP_SECONDS * rate);
    const length = channels[0].length + 2 * window;
    const power = new Float64Array(length + 1);
    for (const channel of channels) {
        const padded = new Float64Array(length);
        padded.set(channel, window);
        curved(curved(padded, headCurve(rate)), bassCurve(rate)).forEach((x, i) => power[i + 1] += x * x);
    }
    for (let i = 0; i < length; i++) power[i + 1] += power[i];
    let loudest = 0;
    for (let i = window; i <= length; i += step) loudest = Math.max(loudest, power[i] - power[i - window]);
    return -0.691 + 10 * Math.log10(loudest / window);
}

export function peak(channels: Samples[]): number {
    return channels.reduce((highest, channel) => channel.reduce((high, x) => Math.max(high, Math.abs(x)), highest), 0);
}

export function secondsBeforeItStarts(channels: Samples[], rate: number): number {
    const audible = peak(channels) / 10;
    return Math.min(...channels.map(channel => channel.findIndex(x => Math.abs(x) >= audible)).filter(i => i >= 0)) / rate;
}
