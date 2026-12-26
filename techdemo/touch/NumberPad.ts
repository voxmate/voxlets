import {Hunt, ITask} from "./Hunt";
import {HuntDemo, PressBy} from "./TouchDemo";

const LIFT = "Lifting the finger";
const DOUBLE_TAP = "Double-tapping";
const DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0"];

function tasks(way: string, order: string, start: string): ITask[] {
    return [...order].map((wanted, index) => ({wanted, way, ask: `${index === 0 ? start : ""}${wanted}.`}));
}

export class NumberPad extends HuntDemo {

    protected readonly hunt = new Hunt([
        ...tasks(LIFT, "72941638", "Lift your finger from a number to press it. Press "),
        ...tasks(DOUBLE_TAP, "38517492", "Now lifting does nothing. Double-tap a number to press it. Press ")
    ]);

    protected body() {
        const pressBy: PressBy = this.hunt.task?.way === DOUBLE_TAP ? "doubleTap" : "lift";
        return [this.question(), ...this.keys(3, DIGITS.map(digit => digit
            ? this.target(digit, pressBy, () => this.answer(digit))
            : this.target("Nothing", pressBy, () => undefined, {disabled: true, quiet: true, feel: "none"})))];
    }
}
