import {Range} from "./scenery";

export const between = ([from, to]: Range): number => from + (to - from) * Math.random();

export const oneOf = <T>(choices: readonly T[]): T => choices[Math.floor(Math.random() * choices.length)];

export class Deck<T> {

    private last: T | null = null;

    constructor(private readonly cards: readonly T[]) {
    }

    draw(isWanted: (card: T) => boolean = () => true): T | null {
        const wanted = this.cards.filter(isWanted);
        const fresh = wanted.filter(card => card !== this.last);
        if (wanted.length === 0)
            return null;
        return this.last = oneOf(fresh.length > 0 ? fresh : wanted);
    }
}
