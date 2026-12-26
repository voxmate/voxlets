import {IExperience} from "./experience";
import {IStageTools, IStageWorld, Stage} from "./Stage";

export type Call = [ms: number, name: string, args: unknown[]];

export interface IRehearsal {
    sounds: string[];
    calls: Call[];
}

const UNKNOWN_LENGTH_MS = 3_000;

export function rehearse({play, level, rehearsedTurns = []}: IExperience, lengthOf: (sound: string) => number = () => UNKNOWN_LENGTH_MS): IRehearsal {
    const sounds: string[] = [];
    const calls: Call[] = [];
    const waiting: { ms: number, action: () => void }[] = [];
    let now = 0;

    const tools: IStageTools = {
        world: new Proxy({} as IStageWorld, {
            get: (_, name) => (...args: unknown[]) => {
                calls.push([now, String(name), args]);
                return new Promise(() => undefined);
            }
        }),
        clip(sound) {
            if (!sounds.includes(sound))
                sounds.push(sound);
            return {clipId: sounds.indexOf(sound) + 1, durationMs: lengthOf(sound)};
        },
        after(seconds, action) {
            const ms = now + seconds * 1000;
            const later = waiting.findIndex(other => other.ms > ms);
            waiting.splice(later < 0 ? waiting.length : later, 0, {ms, action});
        }
    };

    const stage = new Stage(tools);
    stage.level(level);
    play(stage);
    for (const [second, degrees] of rehearsedTurns)
        stage.after(second, () => stage.turn(degrees));
    for (let next = waiting.shift(); next; next = waiting.shift()) {
        now = next.ms;
        next.action();
    }
    return {sounds, calls};
}
