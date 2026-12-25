import {Activity} from "@voxmate/orc/orc";

const SLOW_AFTER_MS = 10_000;

export class LoadingActivity<T> extends Activity<T> {

    constructor(private readonly loading: Promise<T>) {
        super({isSubordinate: true});
    }

    protected override async run(): Promise<T> {
        return this.race(this.loading, this.explain());
    }

    private async explain(): Promise<never> {
        await this.sayDynamicInfo("The voices are loading. Swipe left if you do not want to wait.");
        await this.delay(SLOW_AFTER_MS);
        await this.sayDynamicInfo("Your internet connection is slow. The voices are still loading.");
        return new Promise<never>(() => undefined);
    }
}
