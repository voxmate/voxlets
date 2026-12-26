import {expect, test} from "vitest";
import {Deck} from "./chance";

test("nothing is heard twice in a row while there is something else", () => {
    const deck = new Deck(["one", "two", "three"]);
    const drawn = Array.from({length: 200}, () => deck.draw());
    drawn.slice(1).forEach((card, i) => expect(card).not.toBe(drawn[i]));
    expect(new Set(drawn)).toEqual(new Set(["one", "two", "three"]));
});

test("a deck gives only what is wanted, the last card again if there is no other, and nothing if there is none", () => {
    const deck = new Deck(["one", "two"]);
    expect(deck.draw(card => card === "two")).toBe("two");
    expect(deck.draw(card => card === "two")).toBe("two");
    expect(deck.draw(() => false)).toBeNull();
});
