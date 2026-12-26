import {describe, expect, it} from "vitest";
import {isBlackjack, isBusted, Round, totalOf} from "./round";

const cards = (names: string) => names.split(" ").map((name) => ({name, suit: "hearts"}));
const round = (player: string, dealer: string, rest = "") => new Round(cards([player, dealer, rest].join(" ").trim()).reverse());
const names = (hand: {name: string}[]) => hand.map(({name}) => name).join(" ");

describe("a hand", () => {
    it("counts an ace as eleven until that is too much", () => {
        expect(["Ace 6", "Ace 6 King", "Ace Ace", "Ace King", "King Queen 2"].map((hand) => totalOf(cards(hand)))).toEqual([17, 17, 12, 21, 22]);
    });

    it("is a blackjack only with two cards", () => {
        expect(["Ace Jack", "10 Ace", "7 7 7", "Ace 5 5"].map((hand) => isBlackjack(cards(hand)))).toEqual([true, true, false, false]);
    });
});

describe("a round", () => {
    it("hides the dealer's second card until the player stands", () => {
        const game = round("10 9", "10 7");
        expect([names(game.player), names(game.dealer), game.isOver]).toEqual(["10 9", "10", false]);
        game.stand();
        expect([names(game.dealer), game.isOver, game.winner]).toEqual(["10 7", true, "player"]);
    });

    it("lets the dealer draw up to seventeen", () => {
        const game = round("10 8", "2 3", "4 5 6 7");
        game.stand();
        expect([names(game.dealer), game.winner]).toEqual(["2 3 4 5 6", "dealer"]);
    });

    it("is lost when the player has too much, and the dealer draws nothing more", () => {
        const game = round("10 6", "2 3", "King 4");
        game.hit();
        expect([isBusted(game.player), names(game.dealer), game.isOver, game.winner]).toEqual([true, "2 3", true, "dealer"]);
    });

    it("is won when the dealer has too much", () => {
        const game = round("10 2", "10 6", "King");
        game.stand();
        expect([names(game.dealer), game.winner]).toEqual(["10 6 King", "player"]);
    });

    it("goes to the dealer by itself once the player has twenty-one", () => {
        const game = round("5 6", "10 5", "King 2");
        game.hit();
        expect([game.isOver, names(game.dealer), game.winner]).toEqual([true, "10 5 2", "player"]);
    });

    it("ends at once with a blackjack, which beats any other twenty-one", () => {
        expect([["Ace King", "10 5"], ["10 9", "Ace King"], ["Ace King", "Queen Ace"]].map(([player, dealer]) => {
            const game = round(player, dealer);
            return [game.isOver, names(game.dealer), game.winner];
        })).toEqual([[true, "10 5", "player"], [true, "Ace King", "dealer"], [true, "Queen Ace", "nobody"]]);
        const late = round("5 6", "Ace 5", "King 5");
        late.hit();
        expect([totalOf(late.player), totalOf(late.dealer), late.winner]).toEqual([21, 21, "nobody"]);
    });

    it("is dealt from a whole deck without a card twice", () => {
        const game = new Round();
        while (!game.isOver) game.hit();
        const dealt = [...game.player, ...game.dealer].map(({name, suit}) => `${name} of ${suit}`);
        expect(new Set(dealt).size).toBe(dealt.length);
    });
});
