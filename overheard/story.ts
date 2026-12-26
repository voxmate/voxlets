import {IDaySpec, ILineSpec, ITuning, IThingSpec, IVillagerSpec, IWorldMapSpec, ISoundSpec} from "@voxmate/orc/spatial";
import {CastVoice} from "@voxmate/voxmate";

export interface IClue {
    id: string;
    name: string;
    note: string;
    key: boolean;
    phase: string;
    scene: string;
    where: string;
    place: string;
    listenAt: string;
}

export interface IQuestion {
    id: string;
    suspect: string;
    clue?: string;
    question: string;
    answer: ILineSpec[];
}

export interface ISuspect extends IVillagerSpec {
    description: string;
    greeting: ILineSpec;
}

export interface IInspection extends IThingSpec {
    lines: ILineSpec[];
}

export interface IEnding {
    id: string;
    solved: boolean;
    lines: ILineSpec[];
    bellBefore: string;
}

export interface IStory {
    map: IWorldMapSpec;
    day: IDaySpec;
    sounds: ISoundSpec & Required<Pick<ISoundSpec, "doorOpen" | "doorClose">>;
    extraSounds: string[];
    tuning: Partial<ITuning>;
    voices: { [speaker: string]: CastVoice };
    suspects: ISuspect[];
    things: IInspection[];
    clues: IClue[];
    questions: IQuestion[];

    culprit: string;
    decidingClue: string;
    keyCluesNeeded: number;
    accusationPlaces: string[];
    changingPlace: string;

    start: string;
    introduction: ILineSpec[];
    firstChange: ILineSpec[];
    accusation: ILineSpec;
    endings: {
        solved: IEnding;
        notProven: IEnding;
        wrong: { [suspect: string]: IEnding };
    };
}

export interface ILineGroup {
    id: string;
    lines: ILineSpec[];
}

export function conversations(story: IStory): ILineGroup[] {
    const {suspects, questions, things, introduction, firstChange, accusation, endings} = story;
    const {solved, notProven, wrong} = endings;
    return [
        ...suspects.map(({id, greeting}) => ({id: `talk:${id}`, lines: [
            greeting,
            ...questions.filter(({suspect}) => suspect === id).reduce<ILineSpec[]>((all, {answer}) => [...all, ...answer], [])
        ]})),
        ...things.map(({id, lines}) => ({id: `thing:${id}`, lines})),
        {id: "introduction", lines: introduction},
        {id: "first_change", lines: firstChange},
        {id: "accusation", lines: [accusation]},
        ...[solved, notProven, ...Object.keys(wrong).map(suspect => wrong[suspect])]
            .map(({id, lines}) => ({id: `ending:${id}`, lines}))
    ];
}

export function phaseLines(story: IStory, phase: number): ILineSpec[] {
    return story.day.phases[phase].scenes
        .reduce<ILineSpec[]>((all, {lines, cover = []}) => [...all, ...lines, ...cover], []);
}

export function allLines(story: IStory): ILineSpec[] {
    const groups = [
        ...story.day.phases.map((_, phase) => phaseLines(story, phase)),
        ...conversations(story).map(({lines}) => lines)
    ];
    return groups.reduce<ILineSpec[]>((all, lines) => [...all, ...lines], []);
}

export function voiceOf(story: IStory, speaker: string): CastVoice {
    const suspect = story.suspects.find(({id}) => id === speaker);
    return suspect ? suspect.voice : story.voices[speaker];
}
