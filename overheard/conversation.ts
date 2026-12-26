import {RollActivity} from "@voxmate/orc/RollActivity";
import {IConversation, ILineSpec, SpatialAudioDirector} from "@voxmate/orc/spatial";
import {IWorldPoint} from "@voxmate/voxmate";
import {untilLoaded} from "./untilLoaded";

export async function withVoices<T>(activity: RollActivity, director: SpatialAudioDirector, lines: ILineSpec[],
                                    at: IWorldPoint, fn: (voices: IConversation) => Promise<T>): Promise<T | null> {
    const loaded = await untilLoaded(activity, () => director.openConversation(lines, at), voices => voices.close());
    if (!loaded)
        return null;
    try {
        return await fn(loaded.value);
    } finally {
        loaded.value.close();
    }
}
