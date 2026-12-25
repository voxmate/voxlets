import {readJson, save} from "./recordings.ts";

const LIMIT_DOLLARS = 10;

const inDollars = (amount: number) => `$${amount.toFixed(2)}`;

export class Budget {
    private readonly file: string;
    private readonly limit: number;

    constructor(file: string, limit = LIMIT_DOLLARS) {
        this.file = file;
        this.limit = limit;
    }

    get spent(): number {
        return readJson(this.file, {dollars: 0}).dollars;
    }

    take(dollars: number, what: string): void {
        const {spent} = this;
        if (spent + dollars > this.limit)
            throw new Error(`${what} was not asked for. It costs ${inDollars(dollars)}, and ${inDollars(spent)} of ${inDollars(this.limit)} are spent.`);
        this.write(spent + dollars);
    }

    giveBack(dollars: number): void {
        this.write(Math.max(0, this.spent - dollars));
    }

    toString(): string {
        return `${inDollars(this.spent)} of ${inDollars(this.limit)} are spent.`;
    }

    private write(dollars: number): void {
        save(this.file, `${JSON.stringify({dollars: Number(dollars.toFixed(6))})}\n`);
    }
}
