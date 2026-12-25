import {describe, expect, test} from "vitest";
import {endingFor, hasEnoughToAccuse, peopleKnown, questionsFor} from "./mystery";
import {IGame} from "./SavedGame";
import {STORY} from "./script";

function gameWith(known: Partial<Pick<IGame, "clues" | "met" | "asked">>): IGame {
    return {
        introduced: true, phase: 0, day: 1, clues: [], met: [], asked: [], wisp: false, hasBeenWisp: false,
        player: {x: 0, y: 0, facing: 0}, openDoors: [], solved: false,
        ...known
    };
}

const idsOf = (things: { id: string }[]) => things.map(({id}) => id);

describe("questions", () => {

    test("a question about a clue can be asked once the clue is found, and only the suspect it is for", () => {
        expect(idsOf(questionsFor(STORY, gameWith({}), "marta"))).toEqual(["marta_tobias", "marta_midnight"]);
        expect(idsOf(questionsFor(STORY, gameWith({clues: ["one_cup"]}), "marta")))
            .toEqual(["marta_tobias", "marta_midnight", "marta_stand"]);
        expect(idsOf(questionsFor(STORY, gameWith({clues: ["one_cup"]}), "isolde")))
            .toEqual(["isolde_tobias", "isolde_midnight"]);
    });

    test("those asked before stay, after the new ones", () => {
        const game = gameWith({clues: ["one_cup"], asked: ["marta_tobias"]});

        expect(idsOf(questionsFor(STORY, game, "marta"))).toEqual(["marta_midnight", "marta_stand", "marta_tobias"]);
    });
});

describe("an accusation", () => {

    test("takes three key clues, and no number of others makes up for one", () => {
        const others = ["empty_shelf", "burned_page", "garden_gate", "hammer"];

        expect(hasEnoughToAccuse(STORY, gameWith({clues: ["one_cup", "grey_mare", ...others]}))).toBe(false);
        expect(hasEnoughToAccuse(STORY, gameWith({clues: ["one_cup", "grey_mare", "lords_son"]}))).toBe(true);
    });

    test("of Ambrose solves the mystery only with the late stroke", () => {
        const withoutIt = ["one_cup", "grey_mare", "lords_son"];

        expect(endingFor(STORY, gameWith({clues: withoutIt}), "ambrose").id).toBe("not_proven");
        expect(endingFor(STORY, gameWith({clues: [...withoutIt, "late_stroke"]}), "ambrose").id).toBe("solved");
    });

    test("of anybody else goes wrong in its own way, whatever the player knows", () => {
        const everything = gameWith({clues: idsOf(STORY.clues)});

        for (const suspect of ["marta", "garrick", "isolde", "sorrel"])
            expect(endingFor(STORY, everything, suspect)).toMatchObject({id: `wrong_${suspect}`, solved: false});
    });
});

test("the player knows of those they have talked to and those named in a clue", () => {
    expect(idsOf(peopleKnown(STORY, gameWith({})))).toEqual([]);
    expect(idsOf(peopleKnown(STORY, gameWith({met: ["sorrel"], clues: ["garden_gate"]}))))
        .toEqual(["isolde", "sorrel", "ambrose"]);
});
