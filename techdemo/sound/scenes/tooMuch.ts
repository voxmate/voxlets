import {IExperience} from "../experience";
import {around, YOU} from "../Stage";

const HERE = {x: 0, y: 0};
const CLOCKS = 48;
const KINDS = 8;
const EVERY = 1.1;
const ALL_THERE = CLOCKS * EVERY;
const TURN_TO_THE_NEXT = 137.5;

export const tooMuch: IExperience = {
    id: "too-much",
    name: "Too much",
    about: "A clock shop. One clock after another begins to tick, until there are 48. The engine plays the 32 loudest. Listen for whether anything stutters or suddenly goes missing.",
    seconds: 84,
    level: 1,
    facts: [`${CLOCKS} clocks ticked, and 12 more struck at the end.`, "The engine played the 32 loudest."],
    play(stage) {
        stage.you(0, 0);
        stage.room("shop", {from: [-8, -7], to: [8, 7], walls: "wood", ceiling: 3.5});
        const spots = Array.from({length: CLOCKS}, (_, i) => around(HERE, 1.4 + 4.8 * (i * 0.618 % 1), i * TURN_TO_THE_NEXT));
        spots.forEach((at, i) => stage.after(i * EVERY + 0.5, () =>
            stage.loop(`loops/clock_${i % KINDS + 1}`, {at, near: 1.4, volume: 0.8, startsAt: i * 0.37 % 1})));

        stage.after(ALL_THERE + 2, () => stage.walk(YOU, 1, [4, 0], [4, 4], [-4, 4], [-4, 0], [0, 0]));
        Array.from({length: 12}, (_, i) => stage.after(ALL_THERE + 17 + i * 0.35, () =>
            stage.once(`calls/strike_${i % 4 + 1}`, {at: spots[i * 4], near: 1.4, volume: 0.7})));
    }
};
