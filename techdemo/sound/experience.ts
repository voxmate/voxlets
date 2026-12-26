import {Stage} from "./Stage";

export interface IExperience {
    id: string;
    name: string;
    about: string;
    seconds: number;
    level: number;
    isTurnable?: boolean;
    rehearsedTurns?: [second: number, degrees: number][];
    facts?: string[];
    play(stage: Stage): void;
}
