import {IPart, IRow, IScreenPoint, key, row, UNITS} from "@voxmate/orc/screen";
import {Hunt} from "./Hunt";
import {HuntDemo} from "./TouchDemo";

const KEY_WIDTH = 170;
const KEY_HEIGHT = 85;
const THINNEST = 5;

const PAD = [["1", "2", "3"], ["4", "5", "6"], ["7", "8", "9"], ["Nothing", "0", "Nothing"]];

function between(least: number, value: number, most: number): number {
    return Math.min(most, Math.max(least, value));
}

export class PadUnderFinger extends HuntDemo {

    private centre: IScreenPoint | null = null;

    protected readonly hunt = new Hunt([..."5286413907"].map((wanted, index) => ({
        wanted, way: "The pad under the finger",
        ask: index === 0
            ? "Put a finger down anywhere: that is the 5. The other numbers lie around it, with the 0 below the 8. Slide to a number, and lift your finger. To leave, swipe left with two fingers. Press 5."
            : `${wanted}.`
    })));

    protected override get takesSwipes() {
        return false;
    }

    protected body(): IRow[] {
        const question = this.question();
        const others = 10;
        if (!this.centre)
            return [question, row([this.anywhere()], others)];

        const {x, y} = this.centre;
        const left = between(THINNEST, x - KEY_WIDTH / 2, UNITS - KEY_WIDTH - THINNEST);
        const columns = [left, KEY_WIDTH, UNITS - KEY_WIDTH - left];
        const height = UNITS * others / (others + 2);
        const top = between(THINNEST, y - UNITS / (others + 2) - KEY_HEIGHT / 2, height - 2 * KEY_HEIGHT - THINNEST);
        const rows = [top, KEY_HEIGHT, KEY_HEIGHT, height - 2 * KEY_HEIGHT - top];
        return [question, ...PAD.map((line, index) =>
            row(line.map((digit, column) => this.digit(digit, columns[column])), others * rows[index] / height))];
    }

    private anywhere(): IPart {
        return key("Touch anywhere", () => this.press("5"), {
            quiet: true, feel: "none", types: undefined, enter: at => {
                this.centre = at;
                this.redraw();
            }
        });
    }

    private digit(digit: string, wide: number): IPart {
        return digit === "Nothing"
            ? this.target(digit, "lift", () => this.press(null), {quiet: true, wide})
            : this.target(digit, "lift", () => this.press(digit), {wide});
    }

    private press(digit: string | null): string | void {
        this.centre = null;
        if (digit)
            return this.answer(digit);
    }
}
