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

        const landing = this.landing;
        const {columns, rows} = padAround(landing.x, landing.y - TOP, UNITS, HEIGHT);
        return [this.question(), ...PAD.map((line, index) => row(
            line.map((digit, column) => this.digit(digit, columns[column], landing)),
            SHARE_OF_PAD * rows[index] / HEIGHT
        ))];
    }

    private anywhere(): IPart {
        let landing: IScreenPoint | null = null;
        return this.target("Touch anywhere", "lift", () => this.press("5", landing), {
            quiet: true, enter: at => {
                this.landing = landing = at;
                this.redraw();
            }
        });
    }

    private digit(digit: string, wide: number, landing: IScreenPoint): IPart {
        const isNothing = digit === NOTHING;
        return {...this.target(digit, "lift", () => this.press(digit, landing), {quiet: isNothing, wide}), types: undefined};
    }

    private press(digit: string, landing: IScreenPoint | null): string | void {
        if (this.landing === landing)
            this.landing = null;
        if (digit !== NOTHING)
            return this.judge(digit);
    }
}
