import {DeregisterFunction} from "@voxmate/voxmate";

export class Loop {

    private stop: DeregisterFunction | null = null;

    constructor(private readonly start: () => DeregisterFunction) {
    }

    set playing(playing: boolean) {
        if (playing === (this.stop !== null))
            return;
        this.stop?.();
        this.stop = playing ? this.start() : null;
    }
}
