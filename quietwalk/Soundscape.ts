import {ITimers} from "@voxmate/orc/spatial";
import voxmate, {IWorldPoint, IWorldSourceOptions} from "@voxmate/voxmate";
import {Bed} from "./Bed";
import {between, Deck, oneOf} from "./chance";
import {Clips} from "./Clips";
import {soundsFrom} from "./loadingOrder";
import {BARN, Part} from "./place";
import {BEDS, CALLERS, HANDLING, ICaller, ILoudness, ITraveller, TRAVELLERS} from "./scenery";
import {Weather} from "./Weather";

const AIR = "air";
const CAT = "cat";

const CHANGING_MS = 250;
const WALKING_MS = 500;
const CALM_MS = 1_000;
const SWELL_MS = 4_000;
const NIGHTFALL_MS = 20_000;

const SHELTER_IN_SIGHT = 24;
const STAYS_ON_THE_BOUGH = 0.7;
const LISTEN_AGAIN_MS = 2_000;
const BETWEEN_CALLS_MS: [number, number] = [1_600, 4_200];
const STROKED_MS = 25_000;

export interface IWalker extends IWorldPoint {
    isWalking: boolean;
}

export class Soundscape {

    readonly weather = new Weather();

    private readonly clips: Clips;
    private readonly beds = BEDS.map(bed => new Bed(bed));
    private part: Part = "morning";
    private changing = SWELL_MS;
    private lastTick = 0;
    private sources = 0;
    private strokedUntil = 0;
    private stopped = false;

    constructor(private readonly timers: ITimers, private readonly walker: () => IWalker) {
        this.clips = new Clips(timers, sound => this.onArrival(sound));
    }

    begin(part: Part): Promise<void> {
        this.part = part;
        this.lastTick = voxmate.world.getSceneTime();
        const {x, y} = this.walker();
        voxmate.world.createObject(AIR, {x, y, solid: false});

        this.tick();
        CALLERS.forEach(caller => this.keepCalling(caller));
        TRAVELLERS.forEach(traveller => this.keepTravelling(traveller));
        return this.clips.load(soundsFrom({x, y}, part));
    }

    turnTo(part: Part): void {
        this.part = part;
        this.changing = NIGHTFALL_MS;
    }

    stop(): void {
        this.stopped = true;
        this.clips.stop();
    }

    letItRain(): void {
        this.weather.invite(this.now);
    }

    handle(thing: string, at: IWorldPoint): void {
        if (thing === CAT) {
            this.strokedUntil = this.now + STROKED_MS;
            return;
        }
        const {sounds, volume} = HANDLING[thing];
        this.playOnce(oneOf(sounds), {...at, volume, refDistance: 2, maxDistance: 60});
    }

    private get now(): number {
        return voxmate.world.getSceneTime();
    }

    private onArrival(sound: string) {
        const clip = this.clips.get(sound)!;
        for (const bed of this.beds)
            if (bed.sound === sound)
                bed.start(clip, AIR);
    }

    private tick() {
        const {now} = this;
        const elapsed = now - this.lastTick;
        this.lastTick = now;

        const walker = this.walker();
        voxmate.world.setObject(AIR, {x: walker.x, y: walker.y});
        if (distanceTo(BARN, walker) < SHELTER_IN_SIGHT)
            this.weather.invite(now);
        this.weather.pass(now, elapsed);

        const isSettled = this.beds
            .map(bed => bed.approach(this.levelOf(bed), elapsed / this.changing))
            .every(Boolean);
        if (isSettled)
            this.changing = SWELL_MS;

        const isChanging = !isSettled || this.weather.isChanging;
        this.after(isChanging ? CHANGING_MS : walker.isWalking ? WALKING_MS : CALM_MS, () => this.tick());
    }

    private levelOf(bed: Bed): number {
        const level = bed.levelAt(this.part, this.weather.rain);
        return bed.id === CAT && this.now < this.strokedUntil ? 1 : level;
    }

    private keepCalling(caller: ICaller) {
        const sounds = new Deck(caller.sounds);
        const spots = new Deck(caller.spots);
        let spot: IWorldPoint | null = null;

        const call = () => {
            const walker = this.walker();
            const isHeard = (from: IWorldPoint) => distance(from, walker) < caller.far;
            if (!this.isTimeFor(caller))
                return this.after(LISTEN_AGAIN_MS, call);
            if (!spot || !isHeard(spot) || Math.random() > STAYS_ON_THE_BOUGH)
                spot = spots.draw(isHeard);
            const sound = spot && sounds.draw(name => this.clips.get(name) !== null);
            if (!spot || !sound)
                return this.after(LISTEN_AGAIN_MS, call);

            this.playOnce(sound, {x: spot.x, y: spot.y, ...loudnessOf(caller)});
            this.after(this.clips.get(sound)!.durationMs + between(caller.every) * 1_000, call);
        };
        this.after(between(caller.every) * 500, call);
    }

    private isTimeFor({parts, weather}: Pick<ICaller, "parts" | "weather">): boolean {
        if (parts && !parts.includes(this.part))
            return false;
        switch (weather) {
            case "dry":
                return this.weather.isDry;
            case "rain":
                return this.weather.isRaining;
            case "dripping":
                return this.weather.isDripping(this.now);
            default:
                return true;
        }
    }

    private keepTravelling(traveller: ITraveller) {
        const setOff = () => {
            const isReady = this.isTimeFor(traveller) && this.soundsOf(traveller).some(name => this.clips.get(name));
            if (!isReady)
                return this.after(LISTEN_AGAIN_MS, setOff);
            this.travel(traveller).then(
                () => this.after(between(traveller.rests) * 1_000, setOff),
                reason => console.warn(`${traveller.id} got lost:`, reason));
        };
        this.after(between(traveller.rests) * 300, setOff);
    }

    private soundsOf({hums, calls = []}: ITraveller): string[] {
        return hums ? [hums] : calls;
    }

    private async travel(traveller: ITraveller): Promise<void> {
        const {id, hums, calls = [], way: [start, ...rest], speed} = traveller;
        voxmate.world.createObject(id, {...start, solid: false});
        const journey = voxmate.world.moveObject(id, rest, {speed});
        let isUnderWay = true;

        if (hums) {
            this.play(hums, {object: id, loop: true, ...loudnessOf(traveller)});
        } else {
            const deck = new Deck(calls);
            const call = () => {
                const sound = isUnderWay && deck.draw(name => this.clips.get(name) !== null);
                if (!sound)
                    return;
                this.playOnce(sound, {object: id, ...loudnessOf(traveller)});
                this.after(this.clips.get(sound)!.durationMs + between(BETWEEN_CALLS_MS), call);
            };
            this.after(between(BETWEEN_CALLS_MS) / 2, call);
        }

        await journey;
        isUnderWay = false;
        if (!this.stopped)
            voxmate.world.removeObject(id);
    }

    private playOnce(sound: string, options: IWorldSourceOptions) {
        const source = this.play(sound, options);
        if (source)
            source.over.then(() => {
                if (!this.stopped)
                    voxmate.world.disposeSource(source.id);
            }, reason => console.warn(`Could not play ${sound}:`, reason));
    }

    private play(sound: string, options: IWorldSourceOptions): { id: string, over: Promise<unknown> } | null {
        const clip = this.clips.get(sound);
        if (!clip || this.stopped)
            return null;
        const id = `life:${++this.sources}`;
        voxmate.world.createSource(id, clip.clipId, options);
        return {id, over: voxmate.world.playSource(id)};
    }

    private after(ms: number, fn: () => void) {
        this.timers.setTimeout(() => {
            if (!this.stopped)
                fn();
        }, ms);
    }
}

function loudnessOf({volume, near, far}: ILoudness): IWorldSourceOptions {
    return {volume, refDistance: near, maxDistance: far};
}

export function distance(a: IWorldPoint, b: IWorldPoint): number {
    return Math.hypot(a.x - b.x, a.y - b.y);
}

function distanceTo([west, south, east, north]: typeof BARN, {x, y}: IWorldPoint): number {
    return Math.hypot(Math.max(west - x, 0, x - east), Math.max(south - y, 0, y - north));
}
