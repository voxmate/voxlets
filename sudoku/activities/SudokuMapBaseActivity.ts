import {SudokuUIBaseActivity} from "./SudokuUIBaseActivity";
import {SudokuSpaceActivity} from "./SudokuSpaceActivity";
import {Activity} from "@voxmate/orc/orc";
import {Screen} from "@voxmate/orc/screen";
import voxmate, {Gesture, Sound} from "@voxmate/voxmate";
import {boardScreen} from "../game/boardScreen";
import {ISudokuTile} from "../game/types";
import {INavGridLocation, NavGrid} from "@voxmate/orc/navigation/NavGrid";

const positions = ["North Western", "Northern", "North Eastern", "Western",
    "Central", "Eastern", "South Western", "Southern", "South Eastern"];

export abstract class SudokuMapBaseActivity extends SudokuUIBaseActivity<any> {
    private ng = new NavGrid(3, 3).stepToCenter();
    private touched: ISudokuTile | null = null;
    private readonly board = new Screen(this, () => boardScreen(this.sudoku, async tile => {
        this.touched = tile;
        await this.exec(new SudokuSpaceActivity(tile));
    }));

    abstract describeMapTile(i: number, j: number);

    abstract descend(i: number, j: number): Activity;

    protected abstract placeOf(tile: ISudokuTile): INavGridLocation | null;

    private async descendInternal() {
        await this.exec(this.descend(this.ng.i, this.ng.j));
    }

    protected async run(): Promise<void | undefined> {

        const ng = this.ng;
        this.board.show();

        await this.execOutsideNavigationalScope(async () => {

                let bump: INavGridLocation = null;
                let isRead = false;

                while (this.isActive) {

                    let ui = this.getInterrupt();
                    if (ui === null && !isRead) {
                        this.board.moveAway();
                        ui = await this.asSayGroup(async () => await this.describeMapTile(ng.i, ng.j));
                    }
                    isRead = false;

                    if (!ui) {
                        ui = await this.get();
                    }

                    if (await this.board.takes(ui)) {
                        const place = this.touched && this.placeOf(this.touched);
                        if (place)
                            ng.jump(place);
                        isRead = true;
                        continue;
                    }

                    if (ui.kind != "gesture") {
                        continue;
                    }

                    if (ng.isSteppingGesture(ui.gesture)) {
                        ng.step(ui.gesture);
                        if (ng.isOutsideBounds) {
                            if (!bump || !ng.matches(bump)) {
                                voxmate.audio.sound(Sound.Separator);
                                bump = ng.loc;
                                ng.stepBackToGrid();
                            } else {
                                return;
                            }
                        } else {
                            bump = null;
                        }

                    } else if (ui.gesture === Gesture.DoubleTap) {
                        await this.descendInternal();
                        this.board.show();
                    }

                    if (ng.isOutsideBounds)
                        ng.stepBackToGrid();
                }
            }
        );
    }
}

function multi(text: string, n: number) {
    if (n === 0)
        return text + "s";

    if (n > 1)
        return text + "s";

    return text;
}

export class SudokuBoardActivity extends SudokuMapBaseActivity {

    descend(k: number, l: number): Activity {
        return new SudokuSquareActivity(k, l);
    }

    protected placeOf(tile: ISudokuTile): INavGridLocation {
        return {i: Math.floor(tile.j / 3), j: Math.floor(tile.i / 3)};
    }

    async describeMapTile(k: number, l: number): Promise<any> {
        const tiles = this.sudoku.getSquareTiles(k, l);
        const totalProvided = tiles.filter((t) => t.provided).length;
        const countMissing = tiles.filter((t) => t.value === 0).length;
        const set = tiles.filter((t) => t.value > 0 && !t.provided).length;
        const unsure = tiles.filter((t) => t.value > 0 && !t.provided && t.unsure).length;
        const pd = positions[k + 3 * l];

        await this.sayDynamicInfo(`${countMissing} ${multi("number", countMissing)} missing in ${pd} square`);
        if (totalProvided < 9)
            await this.sayDynamicInfo(`${set} ${multi("number", set)} set`);
        if (unsure > 0)
            await this.sayDynamicInfo(`${unsure} ${multi("number", unsure)} unsure`);
    }
}

export class SudokuSquareActivity extends SudokuMapBaseActivity {

    constructor(private k: number, private l: number) {
        super();
    }

    descend(i: number, j: number): Activity {
        const tiles = this.sudoku.getSquareTiles(this.k, this.l);
        return new SudokuSpaceActivity(tiles[i + 3 * j]);
    }

    protected placeOf(tile: ISudokuTile): INavGridLocation | null {
        const index = this.sudoku.getSquareTiles(this.k, this.l).indexOf(tile);
        return index < 0 ? null : {i: index % 3, j: Math.floor(index / 3)};
    }

    async describeMapTile(i: number, j: number): Promise<any> {
        const tiles = this.sudoku.getSquareTiles(this.k, this.l);
        const tile: ISudokuTile = tiles[i + 3 * j];
        const pd = positions[i + 3 * j];

        if (tile.provided) {
            await this.sayDynamicInfo(`${tile.value} given in ${pd} space`);
        } else {
            if (tile.value === 0) {
                await this.sayDynamicContent(`no number in ${pd} space`);
            } else {
                const unsure = tile.unsure ? " unsure" : "";
                await this.sayDynamicContent(`${tile.value}${unsure} set in ${pd} space`);
            }
        }
    }
}
