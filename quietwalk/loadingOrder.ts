import {IWorldPoint} from "@voxmate/voxmate";
import {Part} from "./place";
import {ALL_SOUNDS, BEDS, CALLERS, HANDLING, TRAVELLERS} from "./scenery";

const ANOTHER_PART = 500;
const ANOTHER_WEATHER = 150;
const BIRDS_CAN_WAIT = 20;
const HANDLED_LATER = 400;

interface IUse {
    sounds: string[];
    metersAway: number;
}

export function soundsFrom(walker: IWorldPoint, part: Part): string[] {
    const uses: IUse[] = [
        ...BEDS.map(({sound, spots, follows, by, inTheDry}) => ({
            sounds: [sound],
            metersAway: (follows ? 0 : nearest(spots, walker)) + (by?.[part] === 0 ? ANOTHER_PART : 0) + (inTheDry === 0 ? ANOTHER_WEATHER : 0)
        })),
        ...CALLERS.map(({sounds, spots, parts, weather}) => ({
            sounds,
            metersAway: nearest(spots, walker) + BIRDS_CAN_WAIT + (parts?.includes(part) === false ? ANOTHER_PART : 0)
                + (weather === "rain" || weather === "dripping" ? ANOTHER_WEATHER : 0)
        })),
        ...TRAVELLERS.map(({hums, calls = [], way, parts}) => ({
            sounds: hums ? [hums] : calls,
            metersAway: nearest(way, walker) + BIRDS_CAN_WAIT + (parts.includes(part) ? 0 : ANOTHER_PART)
        })),
        ...Object.values(HANDLING).map(({sounds}) => ({sounds, metersAway: HANDLED_LATER}))
    ];
    const metersTo = (sound: string) => Math.min(...uses.filter(({sounds}) => sounds.includes(sound)).map(({metersAway}) => metersAway));
    return ALL_SOUNDS.map(sound => ({sound, meters: metersTo(sound)})).sort((a, b) => a.meters - b.meters).map(({sound}) => sound);
}

function nearest(spots: IWorldPoint[], {x, y}: IWorldPoint): number {
    return Math.min(...spots.map(spot => Math.hypot(spot.x - x, spot.y - y)));
}
