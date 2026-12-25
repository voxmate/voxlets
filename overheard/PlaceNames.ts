import {ITimers, WorldClock} from "@voxmate/orc/spatial";
import {WorldTimer} from "./WorldTimer";

const SETTLING_MS = 700;

const REMEMBERED_MS = 10_000;

export class PlaceNames {

    private readonly settling: WorldTimer;
    private settlingIn: string | null = null;
    private known: { place: string, at: number } | null = null;

    constructor(private readonly clock: WorldClock, timers: ITimers, private readonly say: (name: string) => void) {
        this.settling = new WorldTimer(clock, timers);
    }

    knows(place: string): void {
        this.known = {place, at: this.clock.now()};
    }

    entered(place: string, name: string): void {
        this.settlingIn = place;
        this.settling.set(SETTLING_MS, () => {
            if (!this.remembers(place))
                this.say(name);
            this.knows(place);
        });
    }

    left(place: string): void {
        if (this.settlingIn === place)
            this.settling.cancel();
        if (this.known?.place === place)
            this.knows(place);
    }

    private remembers(place: string): boolean {
        return this.known?.place === place && this.clock.now() - this.known.at < REMEMBERED_MS;
    }
}
