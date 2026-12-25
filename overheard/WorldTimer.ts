import {ITimers, WorldClock} from "@voxmate/orc/spatial";
import {DeregisterFunction} from "@voxmate/voxmate";

const NOOP: DeregisterFunction = () => undefined;

export class WorldTimer {

    private forget = NOOP;

    constructor(private readonly clock: WorldClock, private readonly timers: ITimers) {
    }

    set(ms: number, fn: () => void): void {
        this.cancel();
        const due = this.clock.now() + ms;
        let clearTimer = NOOP;

        const wait = () => {
            clearTimer = this.timers.setTimeout(() => {
                if (this.clock.now() < due)
                    return wait();
                this.cancel();
                fn();
            }, Math.ceil(due - this.clock.now()));
        };
        const unwatch = this.clock.onChange(() => {
            clearTimer();
            if (this.clock.now() > due)
                this.cancel();
            else if (!this.clock.held)
                wait();
        });
        this.forget = () => {
            clearTimer();
            unwatch();
        };
        if (!this.clock.held)
            wait();
    }

    cancel(): void {
        this.forget();
        this.forget = NOOP;
    }
}
