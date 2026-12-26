import {IExperience} from "../experience";
import {circle, Point, YOU} from "../Stage";

const HERE = {x: 0, y: 0};
const CHILDREN: [second: number, child: number, at: Point][] = [
    [4, 1, [17, 13]], [6.5, 2, [21, 16]], [20, 3, [15, 18]], [22.5, 4, [19, 14]], [39, 5, [16, 16]], [42, 1, [22, 13]], [59, 2, [24, 18]]
];
const RAIN: Point[] = [[0, 5], [4.5, 2.5], [4.5, -2.5], [0, -5], [-4.5, -2.5], [-4.5, 2.5]];

export const bench: IExperience = {
    id: "bench",
    name: "On a bench",
    about: "You sit still and the world moves around you. Listen for who comes from behind, and for what runs around you in circles.",
    seconds: 90,
    level: 1,
    play(stage) {
        stage.you(0, 0);
        stage.loop("loops/wind", {on: YOU, at: [-7, 3], volume: 0.18, near: 7});
        stage.loop("loops/leaves", {at: [-4, -5], volume: 0.35, near: 3});
        stage.loop("loops/leaves", {at: [5, -5], volume: 0.35, near: 3, startsAt: 13});
        for (const [second, sound, at] of [
            [1, "calls/sparrows_1", [-6, -4]], [11, "calls/blackbird_2", [8, -6]], [27, "calls/pigeon_1", [-9, 6]], [36, "calls/sparrows_2", [-6, -4]], [57, "calls/blackbird_2", [8, -6]]
        ] as [number, string, Point][])
            stage.after(second, () => stage.once(sound, {at, near: 3.5, volume: 0.6}));
        for (const [second, child, at] of CHILDREN)
            stage.after(second, () => stage.once(`voices/child_${child}`, {at, near: 5, far: 80}));

        stage.after(3, () => {
            stage.put("passer-by", -18, 2.2);
            stage.loop("loops/steps_cobbles", {on: "passer-by", near: 1.5, far: 26});
            stage.walk("passer-by", 1.35, [22, 2.2]);
        });
        stage.after(13.6, () => stage.once("voices/passer_by", {on: "passer-by", near: 1.8}));

        stage.after(26, () => {
            stage.put("bicycle", 2.5, -34);
            stage.loop("loops/bicycle", {on: "bicycle", near: 1.8, far: 40});
            stage.walk("bicycle", 5.2, [1.6, -4], [1.6, 4], [7, 44]);
        });
        stage.after(30.4, () => stage.once("calls/bicycle_bell", {on: "bicycle", near: 4}));

        stage.after(42, () => {
            stage.put("dog", 14, 12);
            stage.loop("loops/dog", {on: "dog", near: 1.5, far: 26});
            stage.walk("dog", 2.6, ...circle(HERE, 1.5, 45, 765), [-13, 12]);
        });
        stage.after(47, () => stage.once("calls/bark_1", {on: "dog", near: 2.2}));
        stage.after(52, () => stage.once("calls/bark_2", {on: "dog", near: 1.5, volume: 0.8}));
        stage.after(56.5, () => stage.once("voices/dog_owner", {at: [-15, 13], near: 6}));
        stage.after(61.5, () => stage.once("calls/bark_3", {on: "dog", near: 2.2}));

        stage.after(64, () => stage.once("calls/thunder_1", {at: [-60, 40], near: 60, far: 400}));
        stage.after(66, () => RAIN.forEach((at, i) => {
            const rain = stage.loop("loops/rain", {at, near: 4, volume: 0, startsAt: 3.1 * i});
            stage.swell(rain, 0, 0.4, 12);
        }));
    }
};
