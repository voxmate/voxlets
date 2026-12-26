import {RollActivity} from "@voxmate/orc/RollActivity";
import {Gesture, Sound, UserInput} from "@voxmate/voxmate";
import {Direction, IDemo} from "./demo";
import {QuestionActivity} from "./QuestionActivity";
import {Remarks} from "./Remarks";

type Ending = Direction | "again" | "answered" | "left";

export class DemoListActivity extends RollActivity<void> {

    constructor(private readonly demos: readonly IDemo[], private readonly remarks: Remarks) {
        super({isSubordinate: true});
    }

    protected override async run(): Promise<void> {
        if (this.demos.length === 0) {
            await this.sayDynamicInfo("There is nothing here yet.");
            return;
        }
        const menu = this.roll();
        this.demos.forEach((demo, index) => menu.add(demo.name, async () => menu.goto(await this.tryFrom(index))));
        await menu.run();
    }

    private async tryFrom(first: number): Promise<number> {
        const {length} = this.demos;
        for (let index = first; ;) {
            const ending = await this.tryOut(this.demos[index]);
            if (ending === "left")
                return index;
            if (ending === "answered")
                return (index + 1) % length;
            if (ending !== "again")
                index = (index + (ending === "next" ? 1 : length - 1)) % length;
        }
    }

    private async tryOut(demo: IDemo): Promise<Ending> {
        const activity = demo.open();
        const skips = directionOf(await this.sayDynamicInfo(`${demo.name}. ${demo.about}`));
        if (skips) {
            activity.cancel();
            return skips;
        }

        const result = await this.exec(activity);
        if (result?.goesTo)
            return result.goesTo;

        const facts = result?.facts ?? [];
        const answer = await this.exec(new QuestionActivity(facts));
        if (!answer)
            return "left";
        if (answer === "again")
            return "again";

        this.remarks.keep({
            demo: demo.id,
            verdict: answer.verdict ?? null,
            words: answer.words ?? null,
            facts,
            switches: result?.switches ?? {},
            wasLeftEarly: result?.isUnfinished ?? !result
        });
        this.sound(Sound.Good);
        return "answered";
    }
}

function directionOf(input: UserInput | null): Direction | null {
    if (input?.kind !== "gesture")
        return null;
    switch (input.gesture) {
        case Gesture.Down:
            return "next";
        case Gesture.Up:
            return "previous";
        default:
            return null;
    }
}
