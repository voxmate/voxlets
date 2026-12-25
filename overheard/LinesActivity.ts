import {Activity} from "@voxmate/orc/orc";
import {IConversation, ILineSpec} from "@voxmate/orc/spatial";

export interface IInterlude {
    before: string;
    lengthMs: number;
    play(): void;
}

export class LinesActivity extends Activity<void> {

    private skip: () => void = () => undefined;

    constructor(private readonly voices: IConversation,
                private readonly lines: ILineSpec[],
                private readonly interlude?: IInterlude) {
        super({isSubordinate: true});
    }

    protected override async run(): Promise<void> {
        this.onEnd(() => this.voices.hush());
        this.tapInput(() => true, () => this.skip());

        for (const line of this.lines) {
            if (this.interlude?.before === line.id)
                await this.untilSkipped(this.playInterlude(this.interlude));
            await this.untilSkipped(this.voices.say(line));
        }
    }

    private async playInterlude({play, lengthMs}: IInterlude): Promise<void> {
        play();
        await this.delay(lengthMs);
    }

    private async untilSkipped(sound: Promise<unknown>): Promise<void> {
        await this.race(sound, new Promise<void>(resolve => this.skip = resolve));
    }
}
