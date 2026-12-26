const KEY_WIDTH = 170;
const KEY_HEIGHT = 85;
const NARROWEST = 40;

export interface IPadPlace {
    columns: [number, number, number];
    rows: [number, number, number, number];
}

function around(at: number, size: number, end: number, roomAfter: number): [number, number] {
    const start = Math.max(Math.min(at - size / 2, end - size - roomAfter), Math.min(at - 1, NARROWEST));
    return [start, Math.min(end, Math.max(start + size, at + 1))];
}

export function padAround(x: number, y: number, width: number, height: number): IPadPlace {
    const [left, right] = around(x, KEY_WIDTH, width, NARROWEST);
    const [top, bottom] = around(y, KEY_HEIGHT, height, 2 * NARROWEST);
    const below = Math.min(KEY_HEIGHT, (height - bottom) / 2);
    return {
        columns: [left, right - left, width - right],
        rows: [top, bottom - top, below, height - bottom - below]
    };
}
