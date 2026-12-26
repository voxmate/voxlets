import voxmate, {IWorldClip} from "@voxmate/voxmate";
import {Part} from "./place";
import {IBed, ISpot} from "./scenery";

const CLOSE_ENOUGH = 0.004;

export class Bed {

    private level = 0;
    private readonly sources: string[] = [];

    constructor(private readonly bed: IBed) {
    }

    get id(): string {
        return this.bed.id;
    }

    get sound(): string {
        return this.bed.sound;
    }

    levelAt(part: Part, rain: number): number {
        const {volume, by = {}, inRain = 1, inTheDry = 1} = this.bed;
        return volume * (by[part] ?? 1) * (inTheDry + (inRain - inTheDry) * rain);
    }

    start({clipId, durationMs}: IWorldClip, air: string): void {
        const {id, spots, follows, near, far} = this.bed;
        spots.forEach((spot, i) => {
            const source = `bed:${id}:${i}`;
            voxmate.world.createSource(source, clipId, {
                ...(follows ? {object: air} : {}),
                x: spot.x, y: spot.y,
                loop: true, volume: 0,
                refDistance: near, maxDistance: far,
                startOffsetMs: beginningOf(spot, durationMs)
            });
            voxmate.world.playSource(source).catch(reason => console.warn(`${source} fell silent:`, reason));
            this.sources.push(source);
        });
        this.level = 0;
    }

    approach(goal: number, share: number): boolean {
        if (this.sources.length === 0 || this.level === goal)
            return true;
        const step = share * this.bed.volume;
        const next = Math.abs(goal - this.level) <= Math.max(step, CLOSE_ENOUGH)
            ? goal
            : this.level + Math.sign(goal - this.level) * step;
        this.level = next;
        for (const source of this.sources)
            voxmate.world.setSourceVolume(source, next);
        return next === goal;
    }
}

function beginningOf({share = 0, lateMs = 0}: ISpot, durationMs: number): number {
    return (share * durationMs + durationMs - lateMs % durationMs) % durationMs;
}
