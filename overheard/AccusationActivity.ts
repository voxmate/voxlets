import {RollActivity} from "@voxmate/orc/RollActivity";
import {IConversation, ILineSpec} from "@voxmate/orc/spatial";
import {LinesActivity} from "./LinesActivity";
import {ISuspect} from "./story";

export class AccusationActivity extends RollActivity<string | undefined> {

    constructor(private readonly voices: IConversation,
                private readonly opening: ILineSpec,
                private readonly suspects: ISuspect[]) {
        super({isSubordinate: true});
    }

    protected override async run(): Promise<string | undefined> {
        await this.exec(new LinesActivity(this.voices, [this.opening]));

        const names = this.roll().setTitle("Who did it?");
        for (const {id, name, description} of this.suspects)
            names.add(`${name}, ${description}`, async () =>
                await this.confirm(`Do you accuse ${name}?`, true) ? id : undefined);
        return names.run();
    }
}
