import {button, grid, IPart, IScreen, text} from "@voxmate/orc/screen";
import {Sudoku} from "./sudoku";
import {ISudokuTile} from "./types";

export function describeTile({value, provided, unsure}: ISudokuTile): string {
    if (value === 0)
        return "Empty";
    return `${value}${provided ? " given" : ""}${unsure ? " unsure" : ""}`;
}

export function describePlace({i, j}: ISudokuTile): string {
    return `row ${i + 1}, column ${j + 1}`;
}

export function nameOfSpace(tile: ISudokuTile): string {
    return `${describeTile(tile)}, ${describePlace(tile)}`;
}

function space(tile: ISudokuTile, open: (tile: ISudokuTile) => Promise<void>): IPart {
    const options = {
        name: nameOfSpace(tile),
        shaded: (Math.floor(tile.i / 3) + Math.floor(tile.j / 3)) % 2 === 0
    };
    const shown = tile.value === 0 ? "" : `${tile.value}${tile.unsure ? " ?" : ""}`;
    return tile.provided
        ? text(shown, {...options, framed: true})
        : button(shown, () => open(tile), options);
}

export function boardScreen(sudoku: Sudoku, open: (tile: ISudokuTile) => Promise<void>): IScreen {
    const empty = sudoku.tiles.filter(({value}) => value === 0).length;
    return {
        rows: [
            [text(`Sudoku, ${empty} empty`)],
            grid(9, sudoku.tiles.map(tile => space(tile, open)))
        ]
    };
}
