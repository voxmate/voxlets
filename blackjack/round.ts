import {shuffleArray} from "@voxmate/voxmate/utility/random";

const SUITS = ["spades", "diamonds", "hearts", "clubs"];
const NAMES = ["Ace", "2", "3", "4", "5", "6", "7", "8", "9", "10", "Jack", "Queen", "King"];
const HIGHEST = 21;
const DEALER_STOPS_AT = 17;

export interface Card {
    name: string;
    suit: string;
}

export type Winner = "player" | "dealer" | "nobody";

const deck = (): Card[] => SUITS.flatMap((suit) => NAMES.map((name) => ({name, suit})));

export function totalOf(cards: Card[]): number {
    const lowest = cards.reduce((sum, {name}) => sum + Math.min(NAMES.indexOf(name) + 1, 10), 0);
    const hasAce = cards.some(({name}) => name === "Ace");
    return hasAce && lowest + 10 <= HIGHEST ? lowest + 10 : lowest;
}

export const isBlackjack = (cards: Card[]): boolean => cards.length === 2 && totalOf(cards) === HIGHEST;
export const isBusted = (cards: Card[]): boolean => totalOf(cards) > HIGHEST;

export class Round {
    readonly player: Card[];
    readonly dealer: Card[];
    isOver = false;
    private readonly hidden: Card;

    constructor(private readonly cards: Card[] = shuffleArray(deck())) {
        this.player = [this.draw(), this.draw()];
        this.dealer = [this.draw()];
        this.hidden = this.draw();
        if (isBlackjack(this.player) || isBlackjack([...this.dealer, this.hidden])) this.showHidden();
    }

    hit(): void {
        this.player.push(this.draw());
        if (isBusted(this.player)) this.showHidden();
        else if (totalOf(this.player) === HIGHEST) this.stand();
    }

    stand(): void {
        this.showHidden();
        while (totalOf(this.dealer) < DEALER_STOPS_AT) this.dealer.push(this.draw());
    }

    get winner(): Winner {
        if (isBusted(this.player)) return "dealer";
        if (isBusted(this.dealer)) return "player";
        if (isBlackjack(this.player) !== isBlackjack(this.dealer)) return isBlackjack(this.player) ? "player" : "dealer";
        const lead = totalOf(this.player) - totalOf(this.dealer);
        return lead === 0 ? "nobody" : lead > 0 ? "player" : "dealer";
    }

    private showHidden(): void {
        this.dealer.push(this.hidden);
        this.isOver = true;
    }

    private draw(): Card {
        return this.cards.pop()!;
    }
}
