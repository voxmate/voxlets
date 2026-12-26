import {IPart, IRow, key, row} from "@voxmate/orc/screen";
import voxmate, {HapticSignal, Sound} from "@voxmate/voxmate";
import {Hunt, ITask} from "./Hunt";
import {HuntDemo} from "./TouchDemo";

const TOWN = [
    "............",
    ".S########..",
    ".#.......#..",
    ".#.......#..",
    ".#.......M..",
    ".#.......#..",
    ".#.......#..",
    ".####C####..",
    ".....#......",
    ".....#......",
    ".....#......",
    "..R###......",
    "..#.........",
    "..#.........",
    "..######P...",
    "............"
];
const PLACES: { [letter: string]: string } = {S: "Station", M: "Market", C: "Church", R: "River", P: "Park"};
const TICKS = "Ticks that lead the way";
const STREETS = "Only the streets";
const LONGEST_PAUSE_MS = 900;
const SHORTEST_PAUSE_MS = 90;
const FARTHEST = Math.hypot(TOWN[0].length, TOWN.length);

function tasks(way: string, places: string[], start: string): ITask[] {
    return places.map((wanted, index) => ({
        wanted, way, ask: `${index === 0 ? start : ""}Find the ${wanted.toLowerCase()}.`
    }));
}

export class TownMap extends HuntDemo {

    private ticking: ReturnType<typeof setInterval> | null = null;

    protected readonly hunt = new Hunt([
        ...tasks(TICKS, ["Church", "Station", "Park", "Market"],
            "This is a map of a small town. Streets are felt under the finger. The ticks get faster as you come closer, and you hear a ping when you are there. Then lift your finger. "),
        ...tasks(STREETS, ["River", "Church", "Market", "Station"],
            "Now without ticks. A place is a long swell under your finger. ")
    ]);

    protected override get takesSwipes() {
        return false;
    }

    protected body(): IRow[] {
        return [this.question(), ...TOWN.map((line, y) => row([...line].map((sign, x) => this.cell(sign, x, y))))];
    }

    protected override async run() {
        this.onEnd(() => this.stopTicking());
        return super.run();
    }

    private cell(sign: string, x: number, y: number): IPart {
        const place = PLACES[sign];
        return key(place ? place[0] : "", () => this.lift(place), {
            name: place ?? (sign === "#" ? "Street" : "Nothing"), types: undefined, quiet: true,
            shaded: sign === "#", ...(!place && sign !== "#" && {framed: false}),
            feel: !this.isOn("Vibration") ? "none" : place ? HapticSignal.Pulse : sign === "#" ? HapticSignal.Footstep : "none",
            enter: () => this.lead(x, y)
        });
    }

    private lift(place: string | undefined): string | void {
        this.stopTicking();
        if (place)
            return this.answer(place);
    }

    private lead(x: number, y: number) {
        this.stopTicking();
        const task = this.hunt.task;
        if (task?.way !== TICKS)
            return;
        const [toX, toY] = this.placeOf(task.wanted);
        const distance = Math.hypot(toX - x, toY - y);
        if (distance === 0)
            return voxmate.audio.sound(Sound.Ping);
        const tick = () => voxmate.audio.sound(Sound.TickFast);
        tick();
        this.ticking = setInterval(tick, SHORTEST_PAUSE_MS + (LONGEST_PAUSE_MS - SHORTEST_PAUSE_MS) * distance / FARTHEST);
    }

    private stopTicking() {
        if (this.ticking)
            clearInterval(this.ticking);
        this.ticking = null;
    }

    private placeOf(name: string): [number, number] {
        const y = TOWN.findIndex(line => [...line].some(sign => PLACES[sign] === name));
        return [[...TOWN[y]].findIndex(sign => PLACES[sign] === name), y];
    }
}
