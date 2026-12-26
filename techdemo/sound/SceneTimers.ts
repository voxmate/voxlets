import {Activity} from "@voxmate/orc/orc";
import voxmate, {DeregisterFunction} from "@voxmate/voxmate";

export class SceneTimers {

    private readonly waiting: { ms: number, action: () => void }[] = [];
    private stopTimer: DeregisterFunction | null = null;

    constructor(private readonly activity: Activity) {
    }

    after(seconds: number, action: () => void): void {
        const ms = voxmate.world.getSceneTime() + seconds * 1000;
        const later = this.waiting.findIndex(other => other.ms > ms);
        this.waiting.splice(later < 0 ? this.waiting.length : later, 0, {ms, action});
        this.wait();
    }

    private wait(): void {
        this.stopTimer?.();
        this.stopTimer = null;
        const [next] = this.waiting;
        if (next)
            this.stopTimer = this.activity.setTimeout(() => this.runDue(), Math.max(1, Math.ceil(next.ms - voxmate.world.getSceneTime())));
    }

    private runDue(): void {
        while (this.waiting.length > 0 && this.waiting[0].ms <= voxmate.world.getSceneTime())
            this.waiting.shift()!.action();
        this.wait();
    }
}
