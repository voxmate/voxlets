import {IGame} from "./SavedGame";
import {IClue, IEnding, IQuestion, IStory, ISuspect} from "./story";

export function cluesFound({clues}: IStory, game: IGame): IClue[] {
    return game.clues.map(found => clues.find(({id}) => id === found)!);
}

export function keyCluesFound(story: IStory, game: IGame): number {
    return cluesFound(story, game).filter(({key}) => key).length;
}

export function hasEnoughToAccuse(story: IStory, game: IGame): boolean {
    return keyCluesFound(story, game) >= story.keyCluesNeeded;
}

export function questionsFor({questions}: IStory, game: IGame, suspect: string): IQuestion[] {
    const possible = questions.filter(question =>
        question.suspect === suspect && (question.clue === undefined || game.clues.includes(question.clue)));
    return [
        ...possible.filter(({id}) => !game.asked.includes(id)),
        ...possible.filter(({id}) => game.asked.includes(id))
    ];
}

export function endingFor({culprit, decidingClue, endings}: IStory, game: IGame, accused: string): IEnding {
    if (accused !== culprit)
        return endings.wrong[accused];
    return game.clues.includes(decidingClue) ? endings.solved : endings.notProven;
}

export function peopleKnown(story: IStory, game: IGame): ISuspect[] {
    const notes = cluesFound(story, game).map(({note}) => note);
    return story.suspects.filter(({id, name}) => game.met.includes(id) || notes.some(note => note.includes(name)));
}
