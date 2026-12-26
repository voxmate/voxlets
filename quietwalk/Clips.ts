import {ITimers} from "@voxmate/orc/spatial";
import voxmate, {IWorldClip} from "@voxmate/voxmate";

const AT_ONCE = 3;
const TRY_AGAIN_MS = 15_000;

export class Clips {

    private readonly clips = new Map<string, IWorldClip>();
    private stopped = false;

    constructor(private readonly timers: ITimers, private readonly onArrival: (sound: string) => void) {
    }

    get(sound: string): IWorldClip | null {
        return this.clips.get(sound) ?? null;
    }

    async load(inOrder: string[]): Promise<void> {
        const waiting = [...inOrder];
        const refused: string[] = [];
        const bringOneAfterTheOther = async () => {
            while (waiting.length > 0 && !this.stopped) {
                const sound = waiting.shift()!;
                if (!await this.bring(sound))
                    refused.push(sound);
            }
        };
        await Promise.all(Array.from({length: AT_ONCE}, bringOneAfterTheOther));
        if (refused.length > 0 && !this.stopped)
            this.timers.setTimeout(() => void this.load(refused), TRY_AGAIN_MS);
    }

    stop(): void {
        this.stopped = true;
    }

    private async bring(sound: string): Promise<boolean> {
        try {
            await voxmate.assets.ensure(sound, {loadingSound: false});
            if (this.stopped)
                return true;
            const clip = await voxmate.world.loadClip(`~${sound}`);
            if (!this.stopped) {
                this.clips.set(sound, clip);
                this.onArrival(sound);
            }
            return true;
        } catch (reason) {
            console.warn(`Could not load ${sound}:`, reason);
            return this.stopped;
        }
    }
}
