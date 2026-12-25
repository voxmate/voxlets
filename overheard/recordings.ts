import lock from "./assets.lock.json";

const LENGTHS = new Map(lock.assets.map(({name, durationMs}): [string, number] => [name, durationMs]));

const MORNING_AND_NOON = "voices/act1/*";
const DUSK_AND_NIGHT = "voices/act2/*";
const DUSK = 2;

export function lengthOf(recording: string): number {
    const length = LENGTHS.get(recording);
    if (length === undefined)
        throw new Error(`'${recording}' is not in assets.lock.json`);
    return length;
}

export function prefetchOrder(phase: number): string[] {
    return phase < DUSK
        ? ["core/*", MORNING_AND_NOON, DUSK_AND_NIGHT]
        : ["core/*", DUSK_AND_NIGHT, MORNING_AND_NOON];
}

export const VILLAGE_SOUNDS = [...LENGTHS.keys()].filter(name => name.startsWith("core/"));
