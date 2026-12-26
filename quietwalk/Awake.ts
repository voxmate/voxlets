import {ITimers} from "@voxmate/orc/spatial";
import voxmate from "@voxmate/voxmate";

const LISTENS_ON_MS = 30 * 60_000;
const AWAKE_MS = 5 * 60_000;
const RENEWED_MS = 4 * 60_000;

export class Awake {

    private touchedAt = 0;
    private lasts = false;

    constructor(private readonly timers: ITimers) {
    }

    touch(): void {
        this.touchedAt = voxmate.world.getSceneTime();
        if (!this.lasts)
            this.renew();
    }

    private renew(): void {
        this.lasts = voxmate.world.getSceneTime() - this.touchedAt < LISTENS_ON_MS;
        if (!this.lasts)
            return;
        voxmate.system.stayAwake(AWAKE_MS);
        this.timers.setTimeout(() => this.renew(), RENEWED_MS);
    }
}
