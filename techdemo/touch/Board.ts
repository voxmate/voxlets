import {flat, Hunt, ITask} from "./Hunt";
import {HuntDemo} from "./TouchDemo";

const SQUARES: [number, number][] = [[4, 7], [8, 2], [2, 5], [6, 9]];
const FIRST = "Finding a square";
const AGAIN = "Finding it again";

function nameOf(row: number, column: number): string {
    return `Row ${row}, column ${column}`;
}

const TASKS: ITask[] = flat(SQUARES.map(([row, column], index) => [
    {
        wanted: nameOf(row, column), way: FIRST,
        ask: `${index === 0 ? "This is a board of 9 by 9 squares. Find a square, and double-tap it. " : ""}${nameOf(row, column)}.`
    },
    {wanted: nameOf(row, column), way: AGAIN, ask: index === 0 ? "Lift your finger, and find the same square again." : "The same again."}
]));

export class Board extends HuntDemo {

    protected readonly hunt = new Hunt(TASKS);

    protected body() {
        const squares = Array.from({length: 81}, (_, index) => {
            const row = Math.floor(index / 9) + 1;
            const column = index % 9 + 1;
            const name = nameOf(row, column);
            const isShaded = (Math.floor((row - 1) / 3) + Math.floor((column - 1) / 3)) % 2 === 0;
            return {...this.target(name, "doubleTap", () => this.judge(name), {name, shaded: isShaded}), text: ""};
        });
        return [this.question(), ...this.keys(9, squares)];
    }
}
