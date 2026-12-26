export type Samples = Float64Array;
export type Moving = number | ((t: number) => number);
export type Partial = [ratio: number, volume: number, secondsToFade: number];

export interface IStrike {
    attack?: number;
    seconds?: number;
    bend?: (t: number) => number;
}

export interface IPlacement {
    at?: number;
    volume?: number;
    pan?: number;
}

export interface IRoom {
    seconds: number;
    volume: number;
    brightness?: number;
    size?: number;
}

const SILENT = 1e-5;
const DELAYS_IN_SECONDS = [0.0297, 0.0371, 0.0411, 0.0437, 0.0533, 0.0617, 0.0683, 0.0797];

const valueAt = (moving: Moving, t: number): number => typeof moving === "number" ? moving : moving(t);

export function dice(seed: number): () => number {
    let state = seed * 0x9e3779b9 >>> 0;
    return () => {
        state = state + 0x6d2b79f5 >>> 0;
        let mixed = Math.imul(state ^ state >>> 15, state | 1);
        mixed ^= mixed + Math.imul(mixed ^ mixed >>> 7, mixed | 61);
        return ((mixed ^ mixed >>> 14) >>> 0) / 0x100000000;
    };
}

export function between(roll: () => number, low: number, high: number): number {
    return low + (high - low) * roll();
}

export const decibels = (db: number): number => 10 ** (db / 20);

export const fading = (secondsToFade: number) => (t: number): number => 10 ** (-t / secondsToFade);

export const swelling = (rise: number, hold: number, fall: number) => (t: number): number => {
    if (t < 0 || t > rise + hold + fall) return 0;
    if (t < rise) return Math.sin(Math.PI / 2 * t / rise) ** 2;
    if (t < rise + hold) return 1;
    return Math.cos(Math.PI / 2 * (t - rise - hold) / fall) ** 2;
};

export const through = (...points: [t: number, value: number][]) => (t: number): number => {
    const after = points.findIndex(([at]) => at > t);
    if (after === 0) return points[0][1];
    if (after === -1) return points[points.length - 1][1];
    const [from, start] = points[after - 1];
    const [to, end] = points[after];
    return start + (end - start) * (t - from) / (to - from);
};

export class Studio {
    readonly rate: number;
    readonly seconds: number;
    readonly isLoop: boolean;
    readonly left: Samples;
    readonly right: Samples;

    constructor(rate: number, seconds: number, isLoop = false) {
        this.rate = rate;
        this.seconds = seconds;
        this.isLoop = isLoop;
        this.left = this.silence();
        this.right = this.silence();
    }

    silence(seconds = this.seconds): Samples {
        return new Float64Array(Math.round(seconds * this.rate));
    }

    drawn(seconds: number, value: (t: number) => number): Samples {
        return this.silence(seconds).map((_, i) => value(i / this.rate));
    }

    noise(seed: number, seconds = this.seconds): Samples {
        const roll = dice(seed);
        return this.silence(seconds).map(() => roll() * 2 - 1);
    }

    pinkNoise(seed: number, seconds = this.seconds): Samples {
        const white = this.noise(seed, seconds);
        const poles = [[0.99765, 0.0990460], [0.96300, 0.2965164], [0.57000, 1.0526913]];
        const held = poles.map(() => 0);
        const pass = (): Samples => white.map(x => {
            poles.forEach(([keep, take], i) => held[i] = keep * held[i] + take * x);
            return (held[0] + held[1] + held[2] + x * 0.1848) * 0.25;
        });
        if (this.goesRound(white)) pass();
        return pass();
    }

    lowpass(sound: Samples, hertz: Moving, q = 0.707): Samples {
        return this.filtered(sound, hertz, q, low => low);
    }

    bandpass(sound: Samples, hertz: Moving, q = 1): Samples {
        return this.filtered(sound, hertz, q, (_, band) => band / q);
    }

    highpass(sound: Samples, hertz: Moving, q = 0.707): Samples {
        return this.filtered(sound, hertz, q, (low, band, input) => input - band / q - low);
    }

    shaped(sound: Samples, volume: (t: number) => number): Samples {
        return sound.map((x, i) => x * volume(i / this.rate));
    }

    mixed(...sounds: [sound: Samples, volume?: number, at?: number][]): Samples {
        const mix = new Float64Array(Math.max(...sounds.map(([sound, , at = 0]) => sound.length + Math.round(at * this.rate))));
        for (const [sound, volume = 1, at = 0] of sounds) {
            const start = Math.round(at * this.rate);
            sound.forEach((x, i) => mix[start + i] += x * volume);
        }
        return mix;
    }

    ring(hertz: number, partials: Partial[], {attack = 0.001, seconds, bend}: IStrike = {}): Samples {
        const longest = Math.max(...partials.map(([, , fade]) => fade));
        const ringing = this.silence(seconds ?? attack + longest * -Math.log10(SILENT) / 2);
        for (const [ratio, volume, fade] of partials) {
            if (hertz * ratio > this.rate * 0.47) continue;
            const step = 2 * Math.PI * hertz * ratio / this.rate;
            const keep = 10 ** (-1 / (fade * this.rate));
            let level = volume;
            let phase = 0;
            for (let i = 0; i < ringing.length; i++) {
                ringing[i] += level * Math.sin(phase);
                phase += bend ? step * bend(i / this.rate) : step;
                level *= keep;
            }
        }
        return this.eased(ringing, attack, 0.004);
    }

    voice(seconds: number, hertz: Moving, overtones: number[]): Samples {
        const sound = this.silence(seconds);
        let phase = 0;
        for (let i = 0; i < sound.length; i++) {
            const pitch = valueAt(hertz, i / this.rate);
            phase += 2 * Math.PI * pitch / this.rate;
            for (let n = 0; n < overtones.length && pitch * (n + 1) < this.rate * 0.47; n++) sound[i] += overtones[n] * Math.sin(phase * (n + 1));
        }
        return sound;
    }

    tap(seed: number, hertz: number, q: number, fade: number, attack = 0.0005): Samples {
        const seconds = attack + fade * 3;
        const burst = this.shaped(this.noise(seed, seconds), fading(fade));
        return this.eased(this.bandpass(this.bandpass(burst, hertz, q), hertz, q), attack, fade / 2);
    }

    eased(sound: Samples, fadeIn: number, fadeOut: number): Samples {
        const last = (sound.length - 1) / this.rate;
        return this.shaped(sound, t =>
            Math.sin(Math.PI / 2 * Math.min(1, fadeIn > 0 ? t / fadeIn : 1)) ** 2 * Math.sin(Math.PI / 2 * Math.min(1, fadeOut > 0 ? (last - t) / fadeOut : 1)) ** 2);
    }

    place(sound: Samples, {at = 0, volume = 1, pan = 0}: IPlacement = {}): this {
        const start = Math.round(at * this.rate);
        const toLeft = volume * Math.min(1, 1 - pan);
        const toRight = volume * Math.min(1, 1 + pan);
        for (let i = 0; i < sound.length; i++) {
            const slot = this.isLoop ? (start + i) % this.left.length : start + i;
            if (slot >= this.left.length) break;
            this.left[slot] += sound[i] * toLeft;
            this.right[slot] += sound[i] * toRight;
        }
        return this;
    }

    placeWide(sound: (side: number) => Samples, {at = 0, volume = 1}: IPlacement = {}): this {
        return this.place(sound(0), {at, volume, pan: -1}).place(sound(1), {at, volume, pan: 1});
    }

    room({seconds, volume, brightness = 5_000, size = 1}: IRoom): this {
        const lengths = DELAYS_IN_SECONDS.map(delay => Math.round(delay * size * this.rate));
        const lines = lengths.map(length => new Float64Array(length));
        const keeps = lengths.map(length => 10 ** (-3 * length / this.rate / seconds));
        const soften = 1 - Math.exp(-2 * Math.PI * brightness / this.rate);
        const soft = lengths.map(() => 0);
        const [left, right] = [this.left.slice(), this.right.slice()];
        for (let pass = this.isLoop ? 0 : 1; pass < 2; pass++) {
            for (let i = 0; i < left.length; i++) {
                const clock = i + (pass + 1) * left.length;
                let sum = 0;
                const heard = lines.map((line, n) => {
                    soft[n] += soften * (line[clock % lengths[n]] - soft[n]);
                    sum += soft[n];
                    return soft[n];
                });
                lines.forEach((line, n) => line[clock % lengths[n]] = (n % 2 ? right[i] : left[i]) + (heard[n] - sum * 2 / lines.length) * keeps[n]);
                if (pass === 1) {
                    this.left[i] = left[i] + volume * (heard[0] - heard[2] + heard[4] - heard[6] + 0.4 * (heard[1] + heard[5])) / 2;
                    this.right[i] = right[i] + volume * (heard[1] - heard[3] + heard[5] - heard[7] + 0.4 * (heard[0] + heard[4])) / 2;
                }
            }
        }
        return this;
    }

    reshape(change: (sound: Samples) => Samples): this {
        this.left.set(change(this.left));
        this.right.set(change(this.right));
        return this;
    }

    private goesRound(sound: Samples): boolean {
        return this.isLoop && sound.length === this.left.length;
    }

    private filtered(sound: Samples, hertz: Moving, q: number, pick: (low: number, band: number, input: number) => number): Samples {
        let first = 0;
        let second = 0;
        const pass = (): Samples => sound.map((x, i) => {
            const g = Math.tan(Math.PI * Math.min(valueAt(hertz, i / this.rate), this.rate * 0.49) / this.rate);
            const band = (first + g * (x - second)) / (1 + g * (g + 1 / q));
            const low = second + g * band;
            first = 2 * band - first;
            second = 2 * low - second;
            return pick(low, band, x);
        });
        if (this.goesRound(sound)) pass();
        return pass();
    }
}
