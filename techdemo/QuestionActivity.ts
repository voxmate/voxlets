import {RollActivity} from "@voxmate/orc/RollActivity";
import {Actor} from "@voxmate/voxmate";

export type Verdict = "good" | "not good";

export interface IAnswer {
    verdict?: Verdict;
    words?: string;
}

export class QuestionActivity extends RollActivity<IAnswer | "again"> {

    constructor(private readonly facts: string[]) {
        super({isSubordinate: true});
    }

    protected override async run(): Promise<IAnswer | "again"> {
        const menu = this.roll().setTitle([...this.facts, "How was it?"].join(" "), Actor.DynamicInformational);
        menu.add("Good", async () => ({verdict: "good"}));
        menu.add("Not good", async () => ({verdict: "not good"}));
        menu.add("Say why", () => this.askWhy());
        for (const fact of this.facts)
            menu.add(fact);
        menu.add("Try it again", async () => "again");
        return menu.run();
    }

    private async askWhy(): Promise<IAnswer | undefined> {
        const words = await this.editField(undefined, {}, "What do you think of it?");
        return words ? {words} : undefined;
    }
}
