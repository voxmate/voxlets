import {cluesFound, hasEnoughToAccuse, keyCluesFound, peopleKnown} from "./mystery";
import {IGame} from "./SavedGame";
import {IClue, IStory} from "./story";

export function journalPages(story: IStory, game: IGame): string[] {
    return [
        overview(story, game),
        ...cluesFound(story, game).map(clue => clueNote(story, clue)),
        people(story, game)
    ];
}

function overview(story: IStory, game: IGame): string {
    const {clues, keyCluesNeeded} = story;
    if (game.clues.length === 0)
        return "You have not found any clues yet. Become a Wisp in the Whispering Woods, " +
            "and listen to people who think that they are alone.";

    const keyClues = clues.filter(({key}) => key).length;
    return `You have found ${game.clues.length} of ${clues.length} clues, ` +
        `and ${keyCluesFound(story, game)} of ${keyClues} key clues. ` +
        (hasEnoughToAccuse(story, game)
            ? "You can accuse somebody. Talk to anybody at the Manor or beside the Fountain."
            : `You need ${keyCluesNeeded} key clues to accuse somebody.`);
}

function clueNote({day}: IStory, {name, key, phase, where, note}: IClue): string {
    const heardAt = day.phases.find(({id}) => id === phase)!.name;
    return `${name}. ${key ? "A key clue. " : ""}${heardAt}. ${where}. ${note}`;
}

function people(story: IStory, game: IGame): string {
    const known = peopleKnown(story, game).map(({name, description}) => `${name}, ${description}.`);
    return known.length > 0 ? `People you know of: ${known.join(" ")}` : "You do not know anybody here yet.";
}
