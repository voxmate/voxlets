import {IExperience} from "../experience";
import {circle, Point, Stage} from "../Stage";

const HERE = {x: 0, y: 0};
const GUIDE = "guide";
const WHILE_WALKING = "voices/guide_walking";

type Leg = { line: string, then: Point[], speed: number };

const WAY: Leg[] = [
    {line: "guide_front", then: circle(HERE, 1.5, 0, 90), speed: 0.8},
    {line: "guide_right", then: circle(HERE, 1.5, 90, 180), speed: 0.8},
    {line: "guide_behind", then: circle(HERE, 1.5, 180, 270), speed: 0.8},
    {line: "guide_left", then: [[-4.2, 4.6]], speed: 1.2},
    {line: "guide_far", then: [[1.5, 1.5], [0.32, 0]], speed: 1.8},
    {line: "guide_right_ear", then: circle(HERE, 0.32, 90, 270), speed: 0.28},
    {line: "guide_left_ear", then: [[-1.6, -1.6]], speed: 0.8},
    {line: "guide_behind_left", then: circle(HERE, 2.2, 225, 360), speed: 1.2},
    {line: "guide_end", then: [], speed: 1}
];

export const close: IExperience = {
    id: "close",
    name: "Somebody close to your ear",
    about: "A voice walks around you and says where it is. Listen for whether you can tell behind you from in front of you.",
    seconds: 64,
    play(stage) {
        stage.you(0, 0);
        stage.put(GUIDE, 0, 1.5);
        const steps = stage.loop("loops/steps_cobbles", {on: GUIDE, near: 1.5, volume: 0.7});
        stage.pause(steps);
        speakAndWalk(stage, steps, 1);
    }
};

function speakAndWalk(stage: Stage, steps: string, startsAt: number): void {
    let time = startsAt;
    let from: Point = [0, 1.5];
    for (const {line, then, speed} of WAY) {
        const sound = `voices/${line}`;
        stage.after(time, () => stage.once(sound, {on: GUIDE, near: 1.4}));
        time += stage.secondsOf(sound) + 0.3;
        if (then.length === 0)
            continue;
        const meters = [from, ...then].slice(1).reduce((sum, [x, y], i) => sum + Math.hypot(x - [from, ...then][i][0], y - [from, ...then][i][1]), 0);
        stage.after(time, () => {
            stage.resume(steps);
            stage.walk(GUIDE, speed, ...then);
            stage.once(WHILE_WALKING, {on: GUIDE, near: 1.4});
        });
        stage.after(time + meters / speed, () => stage.pause(steps));
        time += Math.max(meters / speed, stage.secondsOf(WHILE_WALKING)) + 0.4;
        from = then[then.length - 1];
    }
}
