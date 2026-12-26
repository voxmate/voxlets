import {ScreenActivity} from "@voxmate/orc/ScreenActivity";
import {button, grid, IScreen, key, text} from "@voxmate/orc/screen";
import {KeyKind, Sound, UserInput} from "@voxmate/voxmate";
import {SudokuGameManager} from "../SudokuGameManager";
import {describePlace, describeTile} from "../game/boardScreen";
import {ISudokuTile} from "../game/types";

const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

export class SudokuSpaceActivity extends ScreenActivity<void> {

    private readonly manager: SudokuGameManager;

    constructor(private readonly tile: ISudokuTile) {
        super();
    }

    protected screen(): IScreen {
        const {tile} = this;
        const place = `${describeTile(tile)}, ${describePlace(tile)}`;
        const taken = this.manager.sudoku.getTileSquare(tile).filter(other => other !== tile).map(({value}) => value);
        return {
            title: "Which number?",
            rows: [
                [text(place.replace(/(row|column) /g, "$1\u00a0"), {name: place})],
                grid(3, DIGITS.map(digit =>
                    key(`${digit}`, () => this.set(digit), {chosen: tile.value === digit, disabled: taken.includes(digit)}))),
                [
                    button("Clear", () => this.set(0), {disabled: tile.value === 0}),
                    button("Unsure", () => void (tile.unsure = !tile.unsure), {chosen: tile.unsure, disabled: tile.value === 0})
                ],
                [
                    button("Check Row", () => this.readLine(this.manager.sudoku.getRowTiles(tile.i), "Left Edge", "Right Edge")),
                    button("Check Column", () => this.readLine(this.manager.sudoku.getColumnTiles(tile.j), "Top Edge", "Bottom Edge"))
                ]
            ]
        };
    }

    protected override async run() {
        if (this.tile.provided)
            return this.sound(Sound.Separator);
        return super.run();
    }

    protected override async onOtherInput(ui: UserInput) {
        if (ui.kind === "keyPress" && this.tile.value !== 0 && (ui.char === "0" || ui.keyKind === KeyKind.Backspace))
            return this.set(0);
        return super.onOtherInput(ui);
    }

    private set(value: number) {
        this.tile.value = value;
        if (value === 0)
            this.tile.unsure = false;
        this.manager.sudoku.checkVictory();
        this.end();
    }

    private async readLine(tiles: ISudokuTile[], start: string, end: string) {
        const line = this.roll();
        let last: number | null = null;
        tiles.forEach((tile, index) => {
            const edge = index === 0 ? `${start} ` : index === tiles.length - 1 ? `${end} ` : "";
            const value = tile.value === 0 ? "not set" : `${describeTile(tile)}${tile.provided ? "" : " set"}`;
            line.add(async () => {
                if (tile === this.tile)
                    this.sound(Sound.Marker);
                else if (index === 0 && last === tiles.length - 1)
                    this.sound(Sound.Separator);
                last = index;
                return edge + value;
            });
        });
        await line.run();
    }
}
