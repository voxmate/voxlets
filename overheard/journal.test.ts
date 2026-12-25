import {beforeEach, expect, test, vi} from "vitest";
import {journalPages} from "./journal";
import {IGame, SavedGame} from "./SavedGame";
import {STORY} from "./script";

let game: IGame;

beforeEach(() => {
    vi.stubGlobal("localStorage", {getItem: () => null, setItem: () => undefined});
    game = new SavedGame(STORY).game;
});

test("a clue is written down with when and where it was heard", () => {
    game.clues = ["empty_shelf", "one_cup"];

    const [, shelf, cup] = journalPages(STORY, game);

    expect(shelf).toMatch(/^The empty shelf\. Morning\. Herbalist Cottage\. Sorrel has sold/);
    expect(cup).toMatch(/^One cup\. A key clue\. Morning\. Tavern, by the back window\. Marta says/);
});

test("the first page counts the clues and says when it is time to accuse somebody", () => {
    game.clues = ["empty_shelf", "one_cup"];
    expect(journalPages(STORY, game)[0])
        .toBe("You have found 2 of 8 clues, and 1 of 4 key clues. You need 3 key clues to accuse somebody.");

    game.clues = ["one_cup", "grey_mare", "lords_son"];
    expect(journalPages(STORY, game)[0])
        .toBe("You have found 3 of 8 clues, and 3 of 4 key clues. " +
            "You can accuse somebody. Talk to anybody at the Manor or beside the Fountain.");
});

test("nothing gives away a clue that has not been found", () => {
    const found = ["one_cup"];
    game.clues = found;

    const text = journalPages(STORY, game).join(" ");

    for (const {name, note} of STORY.clues.filter(({id}) => !found.includes(id))) {
        expect(text).not.toContain(name);
        expect(text).not.toContain(note);
    }
    expect(text).not.toContain("Ambrose");
});

test("the last page lists the people the player knows of", () => {
    expect(journalPages(STORY, game).pop()).toBe("You do not know anybody here yet.");

    game.met = ["isolde"];
    expect(journalPages(STORY, game).pop()).toBe("People you know of: Lady Isolde, of the Manor.");
});
