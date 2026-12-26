import {ITimers} from "@voxmate/orc/spatial";
import {DeregisterFunction} from "@voxmate/voxmate";
import {DESTINATIONS} from "./place";

const SETTLING_MS = 700;

const NOOP: DeregisterFunction = () => undefined;

export class PlaceNames {

    private readonly known = new Set<string>();
    private settlingIn: string | null = null;
    private cancel = NOOP;

    constructor(private readonly timers: ITimers, private readonly say: (name: string) => void) {
    }

    knows(place: string): boolean {
        return this.known.has(place);
    }

    learn(place: string): void {
        this.known.add(place);
    }

    entered(place: string): void {
        const destination = DESTINATIONS.find(({id}) => id === place);
        if (!destination || this.knows(place))
            return;
        this.cancel();
        this.settlingIn = place;
        this.cancel = this.timers.setTimeout(() => {
            this.learn(place);
            this.say(destination.name);
        }, SETTLING_MS);
    }

    left(place: string): void {
        if (this.settlingIn === place)
            this.cancel();
    }
}
