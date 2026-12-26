import {IRow} from "@voxmate/orc/screen";
import {flat, Hunt, ITask} from "./Hunt";
import {HuntDemo} from "./TouchDemo";

const COMPUTER = "Computer keyboard";
const ALPHABET = "Alphabet in rows of five";
const COMPUTER_ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];

function tasks(way: string, words: string[], start: string): ITask[] {
    return flat(words.map((word, index) => [...word].map((wanted, place) => ({
        wanted, way, ...(place === 0 && {ask: `${index === 0 ? start : ""}Type ${word}.`})
    }))));
}

export class Letters extends HuntDemo {

    protected readonly hunt = new Hunt([
        ...tasks(COMPUTER, ["home", "bread"], "Turn the phone on its side, with its top to the left. The letters are as on a computer. Lift your finger to type. "),
        ...tasks(ALPHABET, ["milk", "river"], "Now hold the phone upright. The letters go from A to Z, five in a row. ")
    ]);

    protected override get isSideways() {
        return this.hunt.task?.way === COMPUTER;
    }

    protected body(): IRow[] {
        const letters = (row: string) => [...row].map(letter => this.target(letter, "lift", () => this.answer(letter)));
        const rows = this.isSideways
            ? flat(COMPUTER_ROWS.map(line => this.keys(line.length, letters(line))))
            : this.keys(5, letters("abcdefghijklmnopqrstuvwxyz"));
        return [this.question(), ...rows];
    }
}
