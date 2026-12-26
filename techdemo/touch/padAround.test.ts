import {expect, test} from "vitest";
import {padAround} from "./padAround";

const WIDTH = 1000;
const HEIGHT = 833;
const sum = (numbers: number[]) => numbers.reduce((total, number) => total + number, 0);

test("wherever the finger lands is the 5, and every other number has room", () => {
    for (let x = 5; x < WIDTH; x += 15)
        for (let y = 5; y < HEIGHT; y += 14) {
            const {columns, rows} = padAround(x, y, WIDTH, HEIGHT);
            expect(sum(columns)).toBeCloseTo(WIDTH);
            expect(sum(rows)).toBeCloseTo(HEIGHT);
            expect([...columns, ...rows].every(size => size > 0), `${x} ${y}: ${columns} ${rows}`).toBe(true);
            expect(x).toBeGreaterThanOrEqual(columns[0]);
            expect(x).toBeLessThan(columns[0] + columns[1]);
            expect(y).toBeGreaterThanOrEqual(rows[0]);
            expect(y).toBeLessThan(rows[0] + rows[1]);
        }
});

test("in the middle of the screen the next number is always the same step away", () => {
    for (const [x, y] of [[300, 300], [500, 400], [700, 500]]) {
        const {columns, rows} = padAround(x, y, WIDTH, HEIGHT);
        expect(x - columns[0]).toBeCloseTo(85);
        expect(columns[1]).toBeCloseTo(170);
        expect(y - rows[0]).toBeCloseTo(42.5);
        expect([rows[1], rows[2]]).toEqual([85, 85].map(size => expect.closeTo(size)));
    }
});
