import {row} from "@voxmate/orc/screen";
import {Hunt} from "./Hunt";
import {HuntDemo} from "./TouchDemo";

const DRINKS = ["Tea", "Coffee", "Water"];
const ORDER = ["Coffee", "Tea", "Water", "Tea", "Coffee", "Water", "Coffee", "Tea"];

export class ThreeButtons extends HuntDemo {

    protected readonly hunt = new Hunt(ORDER.map((wanted, index) => ({
        wanted, way: "Three buttons",
        ask: index === 0 ? `Three buttons are side by side. Find ${wanted}, and double-tap it.` : `Find ${wanted}.`
    })));

    protected body() {
        return [this.question(), ...this.keys(3, DRINKS.map(name => this.target(name, "doubleTap", () => this.answer(name)))).map(line => row(line.parts, line.tall * 5))];
    }
}
