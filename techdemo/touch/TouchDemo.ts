import {ScreenActivity} from "@voxmate/orc/ScreenActivity";
import {button, IPart, IPartOptions, IRow, IScreen, key, row, text} from "@voxmate/orc/screen";
import voxmate, {Sound} from "@voxmate/voxmate";
import {IDemoResult} from "../demo";
import {flat, Hunt} from "./Hunt";

const NAME_WAITS_MS = 300;
const GAP = 0.35;

const switches = {
    "Vibration": true,
    "Ticks": false,
    "Names wait": false,
    "Large keys": true
};

type Switch = keyof typeof switches;

export type PressBy = "lift" | "doubleTap";

export abstract class TouchDemo extends ScreenActivity<IDemoResult> {

    protected abstract body(): IRow[];

    protected abstract readonly title: string;

    protected get isSideways(): boolean {
        return false;
    }

    protected get takesSwipes(): boolean {
        return true;
    }

    protected isOn(name: Switch): boolean {
        return switches[name];
    }

    protected screen(): IScreen {
        return {
            title: this.title,
            sideways: this.isSideways,
            swipes: this.takesSwipes,
            speakAfterMs: switches["Names wait"] ? NAME_WAITS_MS : 0,
            rows: [...this.body(), row((Object.keys(switches) as Switch[]).map(name => this.switchFor(name)))]
        };
    }

    protected target(name: string, pressBy: PressBy, press: () => string | void | Promise<string | void>, options: IPartOptions = {}): IPart {
        const felt: IPartOptions = {
            feel: switches["Vibration"] ? undefined : "none",
            enter: switches["Ticks"] ? () => voxmate.audio.sound(Sound.TickFast) : undefined,
            ...options
        };
        return pressBy === "lift" ? key(name, press, felt) : button(name, press, felt);
    }

    protected keys(columns: number, parts: IPart[]): IRow[] {
        const rows: IRow[] = [];
        for (let start = 0; start < parts.length; start += columns) {
            const line = parts.slice(start, start + columns);
            if (switches["Large keys"])
                rows.push(row(line));
            else
                rows.push(row([gap()], GAP), row([gap(), ...flat(line.map(part => [part, gap()]))]));
        }
        return rows;
    }

    protected finish(facts: string[]) {
        const states: { [name: string]: string } = {};
        for (const name of Object.keys(switches) as Switch[])
            states[name] = switches[name] ? "on" : "off";
        this.end({facts, switches: states});
    }

    private switchFor(name: Switch): IPart {
        const isOn = switches[name];
        return button(`${name} ${isOn ? "on" : "off"}`, () => void (switches[name] = !isOn), {strong: isOn, shaded: true});
    }
}

export abstract class HuntDemo extends TouchDemo {

    protected abstract readonly hunt: Hunt;

    protected get title(): string {
        return this.hunt.lastQuestion;
    }

    protected override async onOpened() {
        this.hunt.begin();
    }

    protected question(): IRow {
        return row([text(this.hunt.lastQuestion)]);
    }

    protected answer(name: string): string | void {
        const isRight = this.hunt.press(name);
        this.sound(isRight ? Sound.Good : Sound.Bad);
        if (this.hunt.isDone)
            return this.finish(this.hunt.facts());
        if (!isRight)
            return `${name}. ${this.hunt.task!.ask ?? `Find ${this.hunt.task!.wanted}.`}`;
        return this.hunt.task!.ask ?? name;
    }
}

function gap(): IPart {
    return text("", {name: "Gap", quiet: true, feel: "none", disabled: true, wide: GAP});
}
