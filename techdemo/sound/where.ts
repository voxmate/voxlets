import {IExperience} from "./experience";
import {around, Point} from "./Stage";

export type Side = "front" | "behind";

export const SPOTS: readonly { heading: number, side: Side }[] = [20, 160, -45, -135, 0, 180, 45, 135, -20, -160]
    .map(heading => ({heading, side: Math.abs(heading) < 90 ? "front" : "behind"}));

export const SOUND = "calls/rattle";
export const SPOT_NEAR = 1.3;
export const SECONDS_BETWEEN_SPOTS = 1.5;

export function spotAt(heading: number): Point {
    return around({x: 0, y: 0}, 1.5, heading);
}

export const allSpots: IExperience = {
    id: "front-or-behind",
    name: "Front or behind?",
    about: "",
    seconds: SPOTS.length * SECONDS_BETWEEN_SPOTS,
    play(stage) {
        stage.you(0, 0);
        SPOTS.forEach(({heading}, i) => stage.after(i * SECONDS_BETWEEN_SPOTS + 0.1, () => stage.once(SOUND, {at: spotAt(heading), near: SPOT_NEAR})));
    }
};
