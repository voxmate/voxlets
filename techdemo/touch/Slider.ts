import {IPart, IRow, key, row, text} from "@voxmate/orc/screen";
import voxmate, {Sound} from "@voxmate/voxmate";
import {average, seconds} from "./Hunt";
import {TouchDemo} from "./TouchDemo";

const STEPS = 20;
const TONE = "~touch-tone.wav";
const EXAMPLE_MS = 3000;

type Heard = "Beat" | "Loudness";

interface IRound {
    heard: Heard;
    wanted: number;
}

const ROUNDS: IRound[] = [
    {heard: "Beat", wanted: 14}, {heard: "Beat", wanted: 6}, {heard: "Beat", wanted: 11},
    {heard: "Loudness", wanted: 15}, {heard: "Loudness", wanted: 5}, {heard: "Loudness", wanted: 10}
];

export class Slider extends TouchDemo {

    private readonly settings: { heard: Heard, off: number, ms: number }[] = [];
    private round = 0;
    private since = Date.now();
    private beat: ReturnType<typeof setInterval> | null = null;
    private quiet: ReturnType<typeof setTimeout> | null = null;
    private tone: string | null = null;

    protected readonly title = "The whole screen is a slider, slow and quiet at the bottom, fast and loud at the top. " +
        "Listen to the example, then slide until you hear the same, and lift your finger.";

    protected override get takesSwipes() {
        return false;
    }

    protected body(): IRow[] {
        const steps = Array.from({length: STEPS + 1}, (_, index) => STEPS - index);
        return [
            row([key("Hear the example", () => this.playExample())], 3),
            ...steps.map(step => row([this.step(step)]))
        ];
    }

    protected override async run() {
        this.onEnd(() => this.silence());
        const tone = await this.wrap(voxmate.audio.player.init(TONE, false, true, true));
        this.onEnd(() => voxmate.audio.player.dispose(tone));
        if (await this.wrap(voxmate.audio.player.prep(tone))) {
            await this.wrap(voxmate.audio.player.setVolume(tone, 0));
            this.wrap(voxmate.audio.player.play(tone)).catch(() => undefined);
            this.tone = tone;
        }
        return super.run();
    }

    protected override async onOpened() {
        this.playExample();
    }

    private step(step: number): IPart {
        return {
            ...this.target(`${step}`, "lift", () => this.set(step), {
                quiet: true, shaded: step % 5 === 0, enter: () => this.play(step)
            }), text: step % 5 === 0 ? `${step}` : "", types: undefined
        };
    }

    private play(step: number) {
        this.silence();
        if (ROUNDS[this.round].heard === "Beat") {
            const tick = () => voxmate.audio.sound(Sound.TickFast);
            tick();
            this.beat = setInterval(tick, 900 - step * 38);
        } else if (this.tone)
            voxmate.audio.player.setVolume(this.tone, step * 100 / STEPS);
    }

    private playExample() {
        this.play(ROUNDS[this.round].wanted);
        this.quiet = setTimeout(() => this.silence(), EXAMPLE_MS);
        this.since = Date.now() + EXAMPLE_MS;
    }

    private silence() {
        if (this.beat)
            clearInterval(this.beat);
        if (this.quiet)
            clearTimeout(this.quiet);
        this.beat = this.quiet = null;
        if (this.tone)
            voxmate.audio.player.setVolume(this.tone, 0);
    }

    private set(step: number) {
        this.silence();
        const {heard, wanted} = ROUNDS[this.round];
        this.settings.push({heard, off: Math.abs(step - wanted), ms: Math.max(0, Date.now() - this.since)});
        this.sound(Sound.Good);
        if (++this.round === ROUNDS.length)
            return this.finish((["Beat", "Loudness"] as Heard[]).map(way => this.factFor(way)));
        this.setTimeout(() => this.playExample(), 700);
    }

    private factFor(way: Heard): string {
        const set = this.settings.filter(({heard}) => heard === way);
        return `${way}: ${average(set.map(({off}) => off)).toFixed(1)} of ${STEPS} steps off, ${seconds(average(set.map(({ms}) => ms)))} each.`;
    }
}
