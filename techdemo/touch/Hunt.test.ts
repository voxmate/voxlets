import {afterEach, beforeEach, expect, test, vi} from "vitest";
import {Hunt} from "./Hunt";

beforeEach(() => void vi.useFakeTimers({now: 0}));
afterEach(() => void vi.useRealTimers());

function pressAfter(hunt: Hunt, ms: number, answer: string): boolean {
    vi.advanceTimersByTime(ms);
    return hunt.press(answer);
}

test("right, wrong and time are counted for each way apart, without the first of each", () => {
    const hunt = new Hunt([
        {wanted: "7", way: "Lifting", ask: "Press 7."}, {wanted: "2", way: "Lifting"}, {wanted: "9", way: "Lifting"},
        {wanted: "1", way: "Tapping", ask: "Press 1."}, {wanted: "3", way: "Tapping"}
    ]);
    expect(pressAfter(hunt, 9000, "7")).toBe(true);
    expect(pressAfter(hunt, 500, "3")).toBe(false);
    expect(hunt.lastQuestion).toBe("Press 7.");
    expect(pressAfter(hunt, 500, "2")).toBe(true);
    expect(pressAfter(hunt, 2000, "9")).toBe(true);
    expect(pressAfter(hunt, 5000, "1")).toBe(true);
    expect(hunt.isDone).toBe(false);
    expect(pressAfter(hunt, 800, "3")).toBe(true);
    expect(hunt.isDone).toBe(true);
    expect(hunt.press("3")).toBe(false);
    expect(hunt.facts()).toEqual([
        "Lifting: 3 right, 1 wrong, 1.5 seconds each.",
        "Tapping: 2 right, 0 wrong, 0.8 seconds each."
    ]);
});
