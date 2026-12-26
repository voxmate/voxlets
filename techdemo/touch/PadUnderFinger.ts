import {IPart, IRow, IScreenPoint, row, UNITS} from "@voxmate/orc/screen";
import {Hunt} from "./Hunt";
import {padAround} from "./padAround";
import {HuntDemo} from "./TouchDemo";

const NOTHING = "Nothing";
const PAD = [["1", "2", "3"], ["4", "5", "6"], ["7", "8", "9"], [NOTHING, "0", NOTHING]];
const SHARE_OF_PAD = 10;
const SHARES = SHARE_OF_PAD + 2;
const TOP = UNITS / SHARES;
const HEIGHT = UNITS * SHARE_OF_PAD / SHARES;

export class PadUnderFinger extends HuntDemo {

    private landing: IScreenPoint | null = null;

    protected readonly hunt = new Hunt([..."5286413907"].map((wanted, index) => ({
        wanted, way: "The pad under the finger",
        ask: index === 0
            ? "Put a finger down anywhere: that is the 5. The other numbers lie around it, with the 0 below the 8. " +
            "Slide to a number, and lift your finger. To leave, swipe left with two fingers. Press 5."
            : `${wanted}.`
    })));

    protected override get takesSwipes() {
        return false;
    }

    protected body(): IRow[] {
        if (!this.landing)
            return [this.question(), row([this.anywhere()], SHARE_OF_PAD)];

        const {columns, rows} = padAround(this.landing.x, this.landing.y - TOP, UNITS, HEIGHT);
        return [this.question(), ...PAD.map((line, index) => row(
            line.map((digit, column) => this.digit(digit, columns[column])),
            SHARE_OF_PAD * rows[index] / HEIGHT
        ))];
    }

    private anywhere(): IPart {
        return this.target("Touch anywhere", "lift", () => this.press("5"), {
            quiet: true, enter: at => {
                this.landing = at;
                this.redraw();
            }
        });
    }

    private digit(digit: string, wide: number): IPart {
        return digit === NOTHING
            ? this.target(digit, "lift", () => this.press(null), {quiet: true, wide})
            : this.target(digit, "lift", () => this.press(digit), {wide});
    }

    private press(digit: string | null): string | void {
        this.landing = null;
        if (digit)
            return this.answer(digit);
    }
}
