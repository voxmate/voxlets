import {expect, test} from "vitest";
import {Weather} from "./Weather";

const TICK_MS = 250;

function pass(weather: Weather, from: number, ms: number): number {
    for (let now = from + TICK_MS; now <= from + ms; now += TICK_MS)
        weather.pass(now, TICK_MS);
    return from + ms;
}

test("rain comes slowly, stays for a few minutes, goes slowly, and leaves everything dripping", () => {
    const weather = new Weather();
    expect(weather.rain).toBe(0);
    weather.invite(0);
    let now = pass(weather, 0, 5_000);
    expect(weather.rain).toBeCloseTo(1 / 3, 1);
    expect(weather.isRaining).toBe(true);
    expect(weather.isChanging).toBe(true);

    now = pass(weather, now, 15_000);
    expect(weather.rain).toBe(1);
    expect(weather.isChanging).toBe(false);

    while (weather.rain > 0)
        now = pass(weather, now, TICK_MS);
    expect(now).toBeGreaterThan(180_000);
    expect(now).toBeLessThan(240_000);
    expect(weather.isRaining).toBe(false);
    expect(weather.isDry).toBe(true);
    expect(weather.isDripping(now)).toBe(true);
    now = pass(weather, now, 80_000);
    expect(weather.isDripping(now)).toBe(false);
});

test("after a shower it stays dry for a while, whoever asks for rain", () => {
    const weather = new Weather();
    weather.invite(0);
    let now = pass(weather, 0, 240_000);
    weather.invite(now);
    now = pass(weather, now, 60_000);
    expect(weather.rain).toBe(0);

    now = pass(weather, now, 200_000);
    weather.invite(now);
    pass(weather, now, 60_000);
    expect(weather.rain).toBe(1);
});

test("asking twice does not make it rain any longer", () => {
    const weather = new Weather();
    weather.invite(0);
    let now = pass(weather, 0, 160_000);
    weather.invite(now);
    now = pass(weather, now, 80_000);
    expect(weather.rain).toBe(0);
});
