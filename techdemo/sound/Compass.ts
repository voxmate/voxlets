import voxmate, {DeregisterFunction} from "@voxmate/voxmate";
import {Stage} from "./Stage";

const JITTER = 2;

export class Compass {

    private azimuth: number | null = null;
    private readonly stopWatching: DeregisterFunction;
    hasTurned = false;

    constructor(stage: Stage) {
        this.stopWatching = voxmate.compass.watch(({azimuth}) => {
            const turned = this.azimuth === null ? 0 : (azimuth - this.azimuth + 540) % 360 - 180;
            if (this.azimuth !== null && Math.abs(turned) < JITTER)
                return;
            this.azimuth = azimuth;
            if (turned === 0)
                return;
            this.hasTurned = true;
            stage.face(stage.facing + turned);
        });
    }

    stop(): void {
        this.stopWatching();
    }
}
