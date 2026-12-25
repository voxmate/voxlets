import {IPose, VoiceMode} from "@voxmate/orc/spatial";
import {IStory} from "./story";

export interface IGame {
    introduced: boolean;
    phase: number;
    day: number;
    clues: string[];
    met: string[];
    asked: string[];
    wisp: boolean;
    hasBeenWisp: boolean;
    player: IPose;
    openDoors: string[];
    solved: boolean;
}

export interface IPreferences {
    knowsControls: boolean;
    driver: string;
    voices: VoiceMode;
}

const GAME = "game";
const PREFERENCES = "preferences";

const FIRST_LAUNCH: IPreferences = {knowsControls: false, driver: "swipe", voices: "recorded"};

export class SavedGame {

    game: IGame;
    readonly preferences: IPreferences;

    constructor(private readonly story: IStory) {
        this.game = read(GAME) ?? newGame(story);
        this.preferences = read(PREFERENCES) ?? {...FIRST_LAUNCH};
    }

    save(): void {
        localStorage.setItem(GAME, JSON.stringify(this.game));
        localStorage.setItem(PREFERENCES, JSON.stringify(this.preferences));
    }

    startOver(): void {
        this.game = newGame(this.story);
        this.save();
    }

    forgetEverything(): void {
        this.preferences.knowsControls = false;
        this.startOver();
    }

    solve(): void {
        this.game.solved = true;
        this.save();
    }

    wakeAgain(): void {
        const {introduced, day, clues, met, asked, hasBeenWisp} = this.game;
        this.game = {...newGame(this.story), introduced, day: day + 1, clues, met, asked, hasBeenWisp};
        this.save();
    }
}

function read<T>(key: string): T | null {
    return JSON.parse(localStorage.getItem(key) ?? "null");
}

function newGame({map, start}: IStory): IGame {
    const {x, y, facing = 0} = map.marks.find(({id}) => id === start)!;
    return {
        introduced: false,
        phase: 0, day: 1,
        clues: [], met: [], asked: [],
        wisp: false, hasBeenWisp: false,
        player: {x, y, facing},
        openDoors: map.doors.filter(({open}) => open).map(({id}) => id),
        solved: false
    };
}
