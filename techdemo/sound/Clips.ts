import voxmate, {IWorldClip} from "@voxmate/voxmate";

export class Clips {

    private readonly clips = new Map<string, IWorldClip>();
    private isFreed = false;
    readonly loaded: Promise<void>;

    constructor(sounds: string[]) {
        this.loaded = this.load(sounds);
        this.loaded.catch(() => undefined);
    }

    get(sound: string): IWorldClip {
        const clip = this.clips.get(sound);
        if (!clip)
            throw new Error(`${sound} is not loaded`);
        return clip;
    }

    free(): void {
        this.isFreed = true;
        for (const {clipId} of this.clips.values())
            voxmate.world.unloadClip(clipId);
        this.clips.clear();
    }

    private async load(sounds: string[]): Promise<void> {
        for (const sound of sounds) {
            if (this.isFreed)
                return;
            const clip = await voxmate.world.loadClip(`~${sound}.ogg`);
            if (this.isFreed)
                voxmate.world.unloadClip(clip.clipId);
            else
                this.clips.set(sound, clip);
        }
    }
}
