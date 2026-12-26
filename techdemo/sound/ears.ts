import voxmate from "@voxmate/voxmate";
import levels from "./levels.json";
import {Renderer} from "./Stage";

const LEVELS: { [experience: string]: { [renderer in Renderer]: number } } = levels;

export const SPOKEN: { [renderer in Renderer]: string } = {full: "3D", simple: "Simple"};

export function listenThrough(renderer: Renderer, experience: string): void {
    voxmate.world.setRenderer(renderer);
    voxmate.world.setSceneDucking(LEVELS[experience][renderer]);
}

export function listenAsUsual(): void {
    voxmate.world.setRenderer("full");
    voxmate.world.setSceneDucking(1);
}
