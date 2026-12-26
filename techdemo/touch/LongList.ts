import {IRow, row} from "@voxmate/orc/screen";
import {Hunt, ITask} from "./Hunt";
import {HuntDemo} from "./TouchDemo";

const DRAG = "Dragging";
const SWIPE = "Swiping";
const CITIES = [
    "Amsterdam", "Athens", "Barcelona", "Belgrade", "Berlin", "Bern", "Bratislava", "Brussels", "Bucharest", "Budapest",
    "Copenhagen", "Dublin", "Edinburgh", "Florence", "Geneva", "Hamburg", "Helsinki", "Istanbul", "Kyiv", "Lisbon",
    "Ljubljana", "London", "Madrid", "Marseille", "Milan", "Munich", "Naples", "Oslo", "Paris", "Prague",
    "Reykjavik", "Riga", "Rome", "Sarajevo", "Sofia", "Stockholm", "Tallinn", "Vienna", "Warsaw", "Zagreb"
];

function tasks(way: string, cities: string[], start: string): ITask[] {
    return cities.map((wanted, index) => ({wanted, way, ask: `${index === 0 ? start : ""}Find ${wanted}.`}));
}

export class LongList extends HuntDemo {

    protected readonly hunt = new Hunt([
        ...tasks(DRAG, ["Lisbon", "Dublin", "Stockholm"],
            "40 cities are on the screen, from A at the top to Z at the bottom. Slide your finger to one and lift it. "),
        ...tasks(SWIPE, ["Kyiv", "Bern", "Rome"],
            "Now the same list as a menu. Swipe down with one finger for the next city, with two for a jump, and right to choose. ")
    ]);

    protected body(): IRow[] {
        return [
            row([this.question().parts[0]], 3),
            ...CITIES.map(city => row([this.target(city, "lift", () => this.choose(city))]))
        ];
    }

    private async choose(city: string): Promise<string | void> {
        const answer = this.answer(city);
        if (this.hunt.task?.way !== SWIPE)
            return answer;
        this.setInterrupt(await this.sayDynamicInfo(this.hunt.lastQuestion));
        while (this.hunt.task) {
            const menu = this.roll();
            for (const name of CITIES)
                menu.add(name, async () => name);
            const chosen = await menu.run();
            if (chosen === undefined)
                break;
            const next = this.answer(chosen);
            if (next)
                this.setInterrupt(await this.sayDynamicInfo(next));
        }
        if (!this.hunt.isDone)
            this.finish(this.hunt.facts());
    }
}
