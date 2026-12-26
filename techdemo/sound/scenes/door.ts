import {IExperience} from "../experience";
import {Point, YOU} from "../Stage";

const PEOPLE: Point[] = [[-2.6, 3], [2.7, 3.4], [-2.2, 6.8], [1.2, 8]];

export const door: IExperience = {
    id: "door",
    name: "Through the door",
    about: "There is a party behind a wall. Listen for how it opens up when you go in, and what is left of it when the door is shut again.",
    seconds: 66,
    play(stage) {
        stage.you(0, -4);
        stage.room("house", {from: [-4, 0], to: [4, 9], walls: "brick", ceiling: 2.7, door: {wall: "south", from: -0.6, to: 0.6, material: "wood"}});
        stage.loop("loops/wind", {at: [-6, -8], near: 7, volume: 0.35});
        stage.loop("loops/party_music", {at: [2.6, 7.6], near: 2.4, volume: 0.9});
        PEOPLE.forEach((at, i) => stage.loop("voices/crowd", {at, near: 1.4, volume: 0.7, startsAt: 6.4 * i}));
        stage.loop("voices/talk_2", {at: [-1.7, 4.6], near: 1.2, volume: 0.8});
        for (const [second, sound, at] of [[25, "calls/glasses_1", [1.6, 5]], [31, "calls/glasses_2", [-2, 3.2]], [39, "calls/glasses_1", [2, 3.4]]] as [number, string, Point][])
            stage.after(second, () => stage.once(sound, {at, volume: 0.8}));

        const outside = stage.loop("loops/steps_cobbles", {on: YOU, volume: 0.5});
        const inside = stage.loop("loops/steps_planks", {on: YOU, volume: 0.4});
        stage.pause(outside);
        stage.pause(inside);
        const go = (second: number, until: number, steps: string, to: Point) => {
            stage.after(second, () => {
                stage.resume(steps);
                stage.walk(YOU, 1.1, to);
            });
            stage.after(until, () => stage.pause(steps));
        };
        const opens = (second: number) => {
            stage.after(second, () => stage.once("calls/door_opens", {at: [0.5, 0], volume: 0.8}));
            stage.after(second + 0.35, () => stage.door("house", true));
        };
        const shuts = (second: number) => {
            stage.after(second, () => stage.once("calls/door_shuts", {at: [0, 0], volume: 0.7}));
            stage.after(second + 0.05, () => stage.door("house", false));
        };

        go(9, 11.7, outside, [0, -1]);
        opens(12.5);
        go(15.5, 20.5, inside, [0, 4.5]);
        shuts(18.6);
        stage.after(43, () => stage.turn(180));
        go(44.5, 47.7, inside, [0, 1]);
        opens(48.5);
        go(51, 56.4, outside, [0, -5]);
        shuts(54);
    }
};
