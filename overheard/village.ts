import {ITimers, SpatialWorld} from "@voxmate/orc/spatial";
import {lengthOf, prefetchOrder} from "./recordings";
import {IGame} from "./SavedGame";
import {STORY} from "./script";

export function createVillage({player, wisp, openDoors}: IGame, timers: ITimers): SpatialWorld {
    const {map, suspects, voices, things, day, sounds, tuning, extraSounds} = STORY;
    return new SpatialWorld({
        map: {...map, doors: map.doors.map(door => ({...door, open: openDoors.includes(door.id)}))},
        villagers: suspects,
        voices, things, day, sounds, tuning, extraSounds,
        durations: lengthOf,
        prefetch: prefetchOrder,
        player: {...player, visible: !wisp},
        timers
    });
}
