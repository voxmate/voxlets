import {RollActivity} from "@voxmate/orc/RollActivity";
import {IConversation, ILineSpec, SpatialAudioDirector} from "@voxmate/orc/spatial";
import {IWorldPoint} from "@voxmate/voxmate";
import {LoadingActivity} from "./LoadingActivity";

const PATIENCE_MS = 1_000;

type Loaded = IConversation | { problem: string };

export async function withVoices<T>(activity: RollActivity, director: SpatialAudioDirector, lines: ILineSpec[],
                                    at: IWorldPoint, fn: (voices: IConversation) => Promise<T>): Promise<T | null> {
    const voices = await loadVoices(activity, director, lines, at);
    if (!voices)
        return null;
    try {
        return await fn(voices);
    } finally {
        voices.close();
    }
}

async function loadVoices(activity: RollActivity, director: SpatialAudioDirector, lines: ILineSpec[],
                          at: IWorldPoint): Promise<IConversation | null> {
    while (true) {
        const loading: Promise<Loaded> = director.openConversation(lines, at).catch(reason => {
            console.warn("Could not load a conversation:", reason);
            return {problem: reason === "offline"
                ? "There is no internet connection to load the voices."
                : "The voices could not be loaded."};
        });
        const loaded = await waitFor(activity, loading);
        if (!loaded)
            return null;
        if (!("problem" in loaded))
            return loaded;
        if (!await activity.confirm(`${loaded.problem} Do you want to try again?`, false, true))
            return null;
    }
}

async function waitFor(activity: RollActivity, loading: Promise<Loaded>): Promise<Loaded | undefined> {
    const early = await activity.race<Loaded | undefined>(loading, activity.delay(PATIENCE_MS));
    if (early)
        return early;

    const late: Loaded | undefined = await activity.exec(new LoadingActivity(loading));
    if (!late)
        loading.then(unwanted => "close" in unwanted && unwanted.close());
    return late;
}
