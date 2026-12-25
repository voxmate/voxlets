import voxmate from "@voxmate/voxmate";

export async function fetchQuietly(inStoryOrder: string[], neededFirst: string[]): Promise<void> {
    voxmate.assets.prefetch(inStoryOrder).catch(reason => console.warn("Could not fetch sounds ahead of time:", reason));
    await Promise.all(neededFirst.map(name => voxmate.assets.ensure(name, {loadingSound: false})));
}
