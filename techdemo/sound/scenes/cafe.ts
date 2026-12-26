import {IExperience} from "../experience";
import {around, IPlace, Point} from "../Stage";

const HERE = {x: 0, y: 0};
const TABLES = [1, 2, 3, 4, 5, 6].map((talk, i) => ({sound: `voices/talk_${talk}`, heading: 60 * i}));
const UNHEEDED = 0.22;

export const cafe: IExperience = {
    id: "cafe",
    name: "At the café",
    about: "Six conversations at once. Swipe left or right, or turn with your phone. Whoever you turn to gets clearer. Try to follow one of them.",
    seconds: 80,
    level: 1,
    isTurnable: true,
    rehearsedTurns: [[13, 60], [24, 60], [35, 60], [46, 60], [57, 60], [68, 60]],
    play(stage) {
        stage.you(0, 0);
        stage.room("cafe", {from: [-6, -5.5], to: [6, 6.5], walls: "curtain", ceiling: 3});
        const cups: [Point, number][] = [[[4, 4.5], 0], [[-4.5, 1], 7], [[1, -4.5], 13]];
        for (const [at, startsAt] of cups)
            stage.loop("loops/cups", {at, startsAt, volume: 0.4, near: 1.5});
        for (const second of [16, 49])
            stage.after(second, () => stage.once("calls/espresso", {at: [5, 5.5], near: 2, volume: 0.35}));

        const place = (heading: number): IPlace => ({at: around(HERE, 2, heading), near: 1.6});
        const talks = TABLES.map(({sound, heading}, i) => ({heading, source: stage.loop(sound, {...place(heading), volume: UNHEEDED, startsAt: 3 * i})}));
        stage.onTurn(facing => talks.forEach(({heading, source}) =>
            stage.volume(source, UNHEEDED + (1 - UNHEEDED) * attention(heading - facing))));
    }
};

function attention(degreesOff: number): number {
    const off = Math.abs((degreesOff + 540) % 360 - 180);
    return off >= 60 ? 0 : Math.cos(off * Math.PI / 120) ** 2;
}
