import {IPose} from "@voxmate/orc/spatial";
import {DAY, START} from "./place";

export interface IWalk {
    phase: number;
    day: number;
    walker: IPose;
}

export interface IPreferences {
    knowsControls: boolean;
    driver: string;
}

const WALK = "walk";
const PREFERENCES = "preferences";

export class SavedWalk {

    walk: IWalk = read(WALK) ?? {phase: 0, day: 1, walker: {...START}};
    readonly preferences: IPreferences = read(PREFERENCES) ?? {knowsControls: false, driver: "swipe"};

    get partName(): string {
        return DAY.phases[this.walk.phase].name;
    }

    save(): void {
        localStorage.setItem(WALK, JSON.stringify(this.walk));
        localStorage.setItem(PREFERENCES, JSON.stringify(this.preferences));
    }
}

function read<T>(key: string): T | null {
    return JSON.parse(localStorage.getItem(key) ?? "null");
}
