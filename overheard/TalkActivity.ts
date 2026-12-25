import {RollActivity} from "@voxmate/orc/RollActivity";
import {IConversation} from "@voxmate/orc/spatial";
import {LinesActivity} from "./LinesActivity";
import {IQuestion, ISuspect} from "./story";

export interface ITalk {
    suspect: ISuspect;
    questions: IQuestion[];
    voices: IConversation;
    canAccuse: boolean;
    isAsked(question: string): boolean;
    onAsk(question: string): void;
}

export class TalkActivity extends RollActivity<boolean> {

    constructor(private readonly talk: ITalk) {
        super({isSubordinate: true});
    }

    protected override async run(): Promise<boolean> {
        const {suspect: {name, description, greeting}, questions, voices, canAccuse, isAsked, onAsk} = this.talk;
        await this.sayDynamicInfo(`${name}, ${description}.`);
        await this.exec(new LinesActivity(voices, [greeting]));

        const topics = this.roll();
        for (const {id, question, answer} of questions)
            topics.add(async () => {
                await this.sayDynamicContent(isAsked(id) ? `${question} Asked.` : question);
            }, async () => {
                onAsk(id);
                await this.exec(new LinesActivity(voices, answer));
            });
        if (canAccuse)
            topics.add("Accuse somebody", async () => true);
        return topics.run();
    }
}
