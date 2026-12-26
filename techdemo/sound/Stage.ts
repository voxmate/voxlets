import {IVoxmateStatic, IWorldPoint, WorldMaterial} from "@voxmate/voxmate";
import {wrapHeading} from "@voxmate/orc/spatial/bearings";

export type Renderer = "full" | "simple";
export type IStageWorld = Pick<IVoxmateStatic["world"],
    | "addWall" | "setWallEnabled" | "setRoomZone" | "createObject" | "setObject" | "moveObject" | "attachListener"
    | "createSource" | "playSource" | "pauseSource" | "setSourceVolume" | "setSceneDucking" | "getObjects">;

export type Point = [x: number, y: number];

export interface IPlace {
    at?: Point;
    on?: string;
    volume?: number;
    near?: number;
    far?: number;
    startsAt?: number;
}

export interface IRoom {
    from: Point;
    to: Point;
    walls: WorldMaterial;
    ceiling: number;
    door?: { wall: "south", from: number, to: number, material: WorldMaterial };
}

export interface IStageTools {
    world: IStageWorld;
    clip(sound: string): { clipId: number, durationMs: number };
    after(seconds: number, action: () => void): void;
}

export const YOU = "you";

const TURN_STEPS = 10;
const TURN_SECONDS = 0.35;

export class Stage {

    private sounds = 0;
    private heading = 0;
    private readonly turned: ((heading: number) => void)[] = [];

    constructor(private readonly tools: IStageTools) {
    }

    you(x: number, y: number, facing = 0): void {
        this.heading = facing;
        this.put(YOU, x, y, facing);
        this.tools.world.attachListener(YOU);
    }

    put(id: string, x: number, y: number, facing = 0): void {
        this.tools.world.createObject(id, {x, y, facing, solid: false});
    }

    jump(id: string, x: number, y: number): void {
        this.tools.world.setObject(id, {x, y});
    }

    walk(id: string, speed: number, ...path: Point[]): void {
        void this.tools.world.moveObject(id, path.map(([x, y]) => ({x, y})), {speed, keepFacing: id === YOU});
    }

    room(id: string, {from, to, walls, ceiling, door}: IRoom): void {
        const [[left, low], [right, high]] = [from, to];
        const {world} = this.tools;
        world.addWall(`${id}.west`, left, low, left, high, walls);
        world.addWall(`${id}.north`, left, high, right, high, walls);
        world.addWall(`${id}.east`, right, high, right, low, walls);
        if (door) {
            world.addWall(`${id}.south1`, left, low, door.from, low, walls);
            world.addWall(`${id}.south2`, door.to, low, right, low, walls);
            world.addWall(`${id}.door`, door.from, low, door.to, low, door.material);
        } else {
            world.addWall(`${id}.south`, right, low, left, low, walls);
        }
        world.setRoomZone(id, left, low, right, high, {ceilingHeight: ceiling});
    }

    door(room: string, isOpen: boolean): void {
        this.tools.world.setWallEnabled(`${room}.door`, !isOpen);
    }

    loop(sound: string, place: IPlace): string {
        return this.start(sound, place, true);
    }

    once(sound: string, place: IPlace): number {
        this.start(sound, place, false);
        return this.secondsOf(sound);
    }

    secondsOf(sound: string): number {
        return this.tools.clip(sound).durationMs / 1000;
    }

    pause(source: string): void {
        this.tools.world.pauseSource(source);
    }

    resume(source: string): void {
        void this.tools.world.playSource(source);
    }

    volume(source: string, volume: number): void {
        this.tools.world.setSourceVolume(source, volume);
    }

    swell(source: string, from: number, to: number, seconds: number): void {
        const steps = Math.ceil(seconds * 5);
        for (let step = 1; step <= steps; step++)
            this.after(step * seconds / steps, () => this.volume(source, from + (to - from) * step / steps));
    }

    level(gain: number): void {
        this.tools.world.setSceneDucking(gain);
    }

    after(seconds: number, action: () => void): void {
        this.tools.after(seconds, action);
    }

    get facing(): number {
        return this.heading;
    }

    face(heading: number): void {
        this.heading = wrapHeading(heading);
        this.tools.world.setObject(YOU, {facing: this.heading});
        this.tellWhereYouFace();
    }

    turn(degrees: number): void {
        const from = this.heading;
        this.heading = wrapHeading(from + degrees);
        for (let step = 1; step <= TURN_STEPS; step++)
            this.after(step * TURN_SECONDS / TURN_STEPS, () =>
                this.tools.world.setObject(YOU, {facing: wrapHeading(from + degrees * step / TURN_STEPS)}));
        this.tellWhereYouFace();
    }

    onTurn(handler: (heading: number) => void): void {
        this.turned.push(handler);
        handler(this.heading);
    }

    private tellWhereYouFace(): void {
        this.turned.forEach(handler => handler(this.heading));
    }

    private start(sound: string, {at = [0, 0], on, volume = 1, near = 1, far = 60, startsAt = 0}: IPlace, loop: boolean): string {
        const {world, clip} = this.tools;
        const {clipId, durationMs} = clip(sound);
        const source = `${sound}#${++this.sounds}`;
        const [x, y] = at;
        world.createSource(source, clipId, {
            ...(on ? {object: on} : {}), x, y, loop, volume, refDistance: near, maxDistance: far,
            startOffsetMs: startsAt * 1000 % durationMs
        });
        void world.playSource(source);
        return source;
    }
}

export function around(center: IWorldPoint, distance: number, heading: number): Point {
    const angle = heading * Math.PI / 180;
    return [center.x + distance * Math.sin(angle), center.y + distance * Math.cos(angle)];
}

export function circle(center: IWorldPoint, distance: number, from: number, to: number, step = 15): Point[] {
    const count = Math.max(1, Math.round(Math.abs(to - from) / step));
    return Array.from({length: count + 1}, (_, i) => around(center, distance, from + (to - from) * i / count));
}
