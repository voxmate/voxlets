import voxmate from "@voxmate/voxmate";

export function prefetch(inStoryOrder: string[]): void {
    voxmate.assets.prefetch(inStoryOrder).catch(reason => console.warn("Could not fetch sounds ahead of time:", reason));
}

export async function fetchQuietly(names: string[]): Promise<void> {
    await Promise.all(names.map(name => voxmate.assets.ensure(name, {loadingSound: false})));
}
