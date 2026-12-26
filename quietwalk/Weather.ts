import {between} from "./chance";
import {Range} from "./scenery";

const COMING_AND_GOING_MS = 15_000;
const SHOWER_MS: Range = [170_000, 220_000];
const DRY_SPELL_MS = 240_000;
const DRIPPING_MS = 80_000;

export class Weather {

    private strength = 0;
    private raining = false;
    private changesAt = 0;
    private dripsUntil = 0;

    get rain(): number {
        return this.strength;
    }

    get isDry(): boolean {
        return this.strength < 0.15;
    }

    get isRaining(): boolean {
        return this.raining && !this.isDry;
    }

    isDripping(now: number): boolean {
        return !this.isDry || now < this.dripsUntil;
    }

    get isChanging(): boolean {
        return this.strength !== (this.raining ? 1 : 0);
    }

    invite(now: number): void {
        if (!this.raining && now >= this.changesAt)
            this.startRaining(now);
    }

    pass(now: number, elapsedMs: number): void {
        if (this.raining && now >= this.changesAt) {
            this.raining = false;
            this.changesAt = now + DRY_SPELL_MS;
            this.dripsUntil = now + DRIPPING_MS;
        }
        const step = elapsedMs / COMING_AND_GOING_MS;
        this.strength = this.raining ? Math.min(this.strength + step, 1) : Math.max(this.strength - step, 0);
    }

    private startRaining(now: number) {
        this.raining = true;
        this.changesAt = now + between(SHOWER_MS);
    }
}
