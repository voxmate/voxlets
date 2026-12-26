import voxmate, {IVoxmatePromise} from "@voxmate/voxmate";

export function prefetch(inStoryOrder: string[]): void {
    voxmate.assets.prefetch(inStoryOrder).catch(reason => console.warn("Could not fetch sounds ahead of time:", reason));
}

export function refusalOf(fetching: Promise<void>): Promise<never> {
    return new Promise<never>((_, reject) => fetching.catch(reject));
}

export class Fetcher {

    private readonly underWay = new Set<IVoxmatePromise<void>>();

    async fetch(names: string[], {loadingSound}: { loadingSound: boolean }): Promise<void> {
        const files = names.map(name => voxmate.assets.ensure(name, {loadingSound}));
        files.forEach(file => this.underWay.add(file));
        try {
            await Promise.all(files);
        } finally {
            files.forEach(file => this.underWay.delete(file));
        }
    }

    stop(): void {
        this.underWay.forEach(file => file.cancel());
        this.underWay.clear();
    }
}
