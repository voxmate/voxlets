import {IPart, IRow, key, row} from "@voxmate/orc/screen";
import voxmate, {Sound} from "@voxmate/voxmate";
import {average, seconds} from "./Hunt";
import {TouchDemo} from "./TouchDemo";

const STEPS = 20;
const MIDDLE = 10;
const EXAMPLE_MS = 3000;
const SLOWEST_BEAT_MS = 900;
const FASTER_PER_STEP_MS = 38;

const DRAG = "Dragging";
const BUTTONS = "Slower and Faster";

const ROUNDS = [
    {way: DRAG, wanted: 14}, {way: DRAG, wanted: 6}, {way: DRAG, wanted: 11},
    {way: BUTTONS, wanted: 5}, {way: BUTTONS, wanted: 13}, {way: BUTTONS, wanted: 8}
];

export class Slider extends TouchDemo {

    private readonly settings: { way: string, off: number, ms: number }[] = [];
    private round = 0;
    private step = MIDDLE;
    private since = Date.now();
    private beat: ReturnType<typeof setInterval> | undefined;
    private example: ReturnType<typeof setTimeout> | undefined;

    protected readonly title = "The whole screen is a slider for a beat, slow at the bottom and fast at the top. " +
        "Listen to the example, then slide until you hear the same, and lift your finger.";

    protected override get takesSwipes() {
        return this.way === BUTTONS;
    }

    private get way(): string {
        return ROUNDS[Math.min(this.round, ROUNDS.length - 1)].way;
    }

    protected body(): IRow[] {
        const hearAgain = key("Hear the example", () => this.playExample());
        if (this.way === BUTTONS)
            return [
                row([hearAgain], 2),
                row([this.target("Slower", "lift", () => this.change(-1)), this.target("Faster", "lift", () => this.change(1))], 4),
                row([this.target("That is it", "lift", () => this.set(this.step))], 3)
            ];
        const steps = Array.from({length: STEPS + 1}, (_, index) => STEPS - index);
        return [row([hearAgain], 3), ...steps.map(step => row([this.strip(step)]))];
    }

    protected override async run() {
        this.onEnd(() => this.silence());
        return super.run();
    }

    protected override async onOpened() {
        this.playExample();
    }

    private strip(step: number): IPart {
        const isMarked = step % 5 === 0;
        return key(isMarked ? `${step}` : "", () => this.set(step), {
            name: `${step}`, types: undefined, quiet: true, shaded: isMarked,
            feel: this.isOn("Vibration") ? undefined : "none",
            enter: () => this.play(step)
        });
    }

    private play(step: number) {
        this.silence();
        const tick = () => voxmate.audio.sound(Sound.TickFast);
        tick();
        this.beat = setInterval(tick, SLOWEST_BEAT_MS - step * FASTER_PER_STEP_MS);
    }

    private playExample() {
        this.play(ROUNDS[this.round].wanted);
        this.since = Date.now() + EXAMPLE_MS;
        this.example = setTimeout(() => {
            this.silence();
            if (this.way === BUTTONS)
                this.example = setTimeout(() => this.play(this.step), 700);
        }, EXAMPLE_MS);
    }

    private silence() {
        clearInterval(this.beat);
        clearTimeout(this.example);
    }

    private change(by: 1 | -1) {
        this.step = Math.min(STEPS, Math.max(0, this.step + by));
        this.play(this.step);
    }

    private async set(step: number): Promise<string | void> {
        this.silence();
        const {way, wanted} = ROUNDS[this.round];
        this.settings.push({way, off: Math.abs(step - wanted), ms: Math.max(0, Date.now() - this.since)});
        this.sound(Sound.Good);
        this.step = MIDDLE;
        if (++this.round === ROUNDS.length)
            return this.finish([DRAG, BUTTONS].map(each => this.factFor(each)));
        this.redraw();
        if (this.way !== way)
            this.setInterrupt(await this.sayDynamicInfo("Now the beat goes on by itself. Make it slower or faster with two buttons."));
        this.example = setTimeout(() => this.playExample(), 700);
    }

    private factFor(way: string): string {
        const set = this.settings.filter(setting => setting.way === way);
        return `${way}: ${average(set.map(({off}) => off)).toFixed(1)} of ${STEPS} steps off, ${seconds(average(set.map(({ms}) => ms)))} each.`;
    }
}
