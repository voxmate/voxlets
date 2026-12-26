import {IExperience} from "../experience";
import {Point, YOU} from "../Stage";

const SPEED = 1.3;
const GATE = 64;
const REACHED = (GATE - 1) / SPEED;

const STREAM: Point[] = [[-22, 16], [-14, 27], [-7, 37], [-3.5, 45], [-6, 53], [-13, 60]];
const TREES: Point[] = [[5, 12], [-6, 22], [6, 34], [7, 58]];

const BIRDS: { sound: string, at: Point, seconds: number[], near?: number }[] = [
    {sound: "calls/blackbird_1", at: [5, 12], seconds: [1.5, 7.5, 13.5]},
    {sound: "calls/robin_1", at: [-6, 22], seconds: [10.5, 15.5, 20.5]},
    {sound: "calls/tit_1", at: [6, 34], seconds: [21, 26, 31]},
    {sound: "calls/cuckoo_1", at: [-40, 80], seconds: [27, 62], near: 14},
    {sound: "calls/woodpecker_1", at: [13, 48], seconds: [33, 38, 43]},
    {sound: "calls/blackbird_3", at: [7, 58], seconds: [40, 46, 54]}
];

export const path: IExperience = {
    id: "path",
    name: "Down a path",
    about: "You walk by yourself. Listen for the stream. It comes closer on your left and falls behind you. Then there is a gate.",
    seconds: 78,
    level: 1,
    play(stage) {
        stage.you(0, 0);
        const steps = stage.loop("loops/steps_gravel", {on: YOU, volume: 0.5});
        stage.loop("loops/wind", {on: YOU, at: [-7, 3], volume: 0.2, near: 7});
        stage.loop("loops/wind", {on: YOU, at: [7, -3], volume: 0.2, near: 7, startsAt: 14});
        STREAM.forEach((at, i) => stage.loop("loops/brook", {at, near: 2.2, far: 36, volume: 0.9, startsAt: 4.3 * i}));
        TREES.forEach((at, i) => stage.loop("loops/leaves", {at, near: 2.2, far: 28, volume: 0.7, startsAt: 7 * i}));
        for (const {sound, at, seconds, near = 4} of BIRDS)
            for (const second of seconds)
                stage.after(second, () => stage.once(sound, {at, near, far: 110, volume: 0.8}));

        stage.walk(YOU, SPEED, [0, GATE - 1]);
        stage.after(REACHED, () => stage.pause(steps));
        stage.after(REACHED + 0.5, () => stage.once("calls/gate_opens", {at: [0.7, GATE], near: 1.2}));
        stage.after(REACHED + 2.9, () => {
            stage.resume(steps);
            stage.walk(YOU, SPEED, [0, GATE + 40]);
        });
        stage.after(REACHED + 5.3, () => stage.once("calls/gate_shuts", {at: [0.7, GATE], near: 1.6}));

        stage.loop("loops/grasshoppers", {at: [-5, GATE + 12], near: 2, far: 22, volume: 0.6});
        stage.loop("loops/grasshoppers", {at: [6, GATE + 21], near: 2, far: 22, volume: 0.6, startsAt: 9});
        stage.loop("loops/lark", {at: [9, GATE + 28], near: 7, far: 45, volume: 0.6});
    }
};
