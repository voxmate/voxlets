import {Activity} from "@voxmate/orc/orc";

export type Direction = "next" | "previous";

export interface IDemoResult {
    facts: string[];
    switches?: { [name: string]: string };
    goesTo?: Direction;
}

export interface IDemo {
    id: string;
    name: string;
    about: string;
    open(): Activity<IDemoResult>;
}
