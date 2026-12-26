import {Activity} from "@voxmate/orc/orc";
import voxmate, {Gesture, HapticSignal, UserInput} from "@voxmate/voxmate";
import {IDemoResult} from "../demo";
import {Clips} from "./Clips";
import {Compass} from "./Compass";
import {listenAsUsual, listenThrough, SPOKEN} from "./ears";
import {IExperience} from "./experience";
import {rehearse} from "./rehearse";
import {SceneTimers} from "./SceneTimers";
import {Renderer, Stage} from "./Stage";

const SWIPED_TURN = 45;
const AWAKE_BEYOND_MS = 30_000;

type Ending = Pick<IDemoResult, "goesTo" | "isUnfinished">;

export class ExperienceActivity extends Activity<IDemoResult> {

    private readonly clips: Clips;
    private readonly timers = new SceneTimers(this);
    private readonly heard: Renderer[] = ["full"];
    private swipes = 0;

    constructor(private readonly experience: IExperience) {
        super();
        this.clips = new Clips(rehearse(experience).sounds);
        this.onEnd(() => this.tidyUp());
    }

    override async hint(): Promise<string[]> {
        const {isTurnable} = this.experience;
        return [
            "Double-tap to switch between 3D and simple sound.",
            isTurnable ? "Swipe down for the next one. Swipe left with two fingers to leave." : "Swipe down for the next one. Swipe left to leave."
        ];
    }

    protected override async run(): Promise<IDemoResult | undefined> {
        if (await this.freeze(this.clips.loaded.then(() => true), "The sounds are loading."))
            return this.execOutsideNavigationalScope(() => this.playThrough());
    }

    private async playThrough(): Promise<IDemoResult> {
        const {id, play, seconds, isTurnable, facts = []} = this.experience;
        const endsAt = voxmate.world.getSceneTime() + seconds * 1000;
        voxmate.system.stayAwake(seconds * 1000 + AWAKE_BEYOND_MS);

        const stage = new Stage({world: voxmate.world, clip: sound => this.clips.get(sound), after: (later, action) => this.timers.after(later, action)});
        listenThrough("full", id);
        play(stage);
        const compass = isTurnable ? new Compass(stage) : null;
        if (compass)
            this.onEnd(() => compass.stop());

        const ending = await this.listenUntil(endsAt, stage);
        const renderer = this.heard[this.heard.length - 1];
        const switches: { [name: string]: string } = {renderer, renderersHeard: Array.from(new Set(this.heard)).sort().join(" and ")};
        if (compass)
            switches.turnedBy = [this.swipes > 0 && "swipes", compass.hasTurned && "phone"].filter(Boolean).join(" and ") || "nothing";
        return {facts: ending.isUnfinished ? [] : facts, switches, ...ending};
    }

    private async listenUntil(endsAt: number, stage: Stage): Promise<Ending> {
        let input: UserInput | null = null;
        for (;;) {
            const left = endsAt - voxmate.world.getSceneTime();
            if (left <= 0)
                return {};
            input ??= await this.getWithTimeout(left);
            const gesture = input?.kind === "gesture" ? input.gesture : null;
            input = null;
            switch (gesture) {
                case Gesture.DoubleTap:
                    input = await this.switchRenderer();
                    break;
                case Gesture.Down:
                    return {goesTo: "next"};
                case Gesture.Up:
                    return {goesTo: "previous"};
                case Gesture.Left:
                    if (!this.experience.isTurnable)
                        return {isUnfinished: true};
                    this.swipeToTurn(stage, -SWIPED_TURN);
                    break;
                case Gesture.Right:
                    if (this.experience.isTurnable)
                        this.swipeToTurn(stage, SWIPED_TURN);
                    break;
                case Gesture.DoubleLeft:
                    return {isUnfinished: true};
            }
        }
    }

    private swipeToTurn(stage: Stage, degrees: number): void {
        stage.turn(degrees);
        this.swipes++;
        this.haptic(HapticSignal.Tick);
    }

    private switchRenderer(): Promise<UserInput | null> {
        const renderer: Renderer = this.heard[this.heard.length - 1] === "full" ? "simple" : "full";
        this.heard.push(renderer);
        listenThrough(renderer, this.experience.id);
        return this.sayDynamicInfo(SPOKEN[renderer]);
    }

    private tidyUp(): void {
        voxmate.world.clearScene();
        listenAsUsual();
        this.clips.free();
    }
}
