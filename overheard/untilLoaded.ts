import {RollActivity} from "@voxmate/orc/RollActivity";
import {LoadingActivity} from "./LoadingActivity";

const PATIENCE_MS = 1_000;

type Loaded<T> = { value: T } | { problem: string };

export async function untilLoaded<T>(activity: RollActivity, load: () => Promise<T>,
                                     letGo: (tooLate: T) => void = () => undefined): Promise<{ value: T } | null> {
    while (true) {
        const loading: Promise<Loaded<T>> = load().then(value => ({value}), reason => {
            console.warn("Could not load the voices:", reason);
            return {problem: reason === "offline"
                ? "There is no internet connection to load the voices."
                : "The voices could not be loaded."};
        });
        const loaded = await waitFor(activity, loading);
        if (!loaded) {
            loading.then(late => "value" in late && letGo(late.value));
            return null;
        }
        if ("value" in loaded)
            return loaded;
        if (!await activity.confirm(`${loaded.problem} Do you want to try again?`, false, true, {canAnswerAtOnce: true}))
            return null;
    }
}

async function waitFor<T>(activity: RollActivity, loading: Promise<Loaded<T>>): Promise<Loaded<T> | undefined> {
    return await activity.race<Loaded<T> | undefined>(loading, activity.delay(PATIENCE_MS))
        ?? await activity.exec(new LoadingActivity(loading));
}
