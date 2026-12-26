import {Activity} from "@voxmate/orc/orc";
import voxmate, {Gesture, Sound, UserInput} from "@voxmate/voxmate";
import {IDemoResult} from "../demo";
import {Clips} from "./Clips";
import {listenAsUsual, listenThrough, SPOKEN} from "./ears";
import {Renderer, Stage} from "./Stage";
import {allSpots, Side, SOUND, SPOT_NEAR, spotAt, SPOTS} from "./where";

const RENDERERS: Renderer[] = ["full", "simple"];
const BEFORE_THE_NEXT_MS = 700;

type Round = { heading: number, side: Side, renderer: Renderer };

export class WhereActivity extends Activity<IDemoResult> {

    private readonly clips = new Clips([SOUND]);

    constructor() {
        super();
        this.onEnd(() => {
            voxmate.world.clearScene();
            listenAsUsual();
            this.clips.free();
        });
    }

    protected override async run(): Promise<IDemoResult | undefined> {
        if (!await this.freeze(this.clips.loaded.then(() => true), "The sound is loading."))
            return;
        const stage = new Stage({world: voxmate.world, clip: sound => this.clips.get(sound), after: (seconds, action) => void this.setTimeout(action, seconds * 1000)});
        stage.you(0, 0);

        const right = {full: 0, simple: 0};
        for (const {heading, side, renderer} of this.rounds()) {
            listenThrough(renderer, allSpots.id);
            await this.delay(BEFORE_THE_NEXT_MS);
            this.forgetEarlyAnswers();
            const rattle = () => stage.once(SOUND, {at: spotAt(heading), near: SPOT_NEAR});
            rattle();
            if (await this.answer(rattle) === side)
                right[renderer]++;
            this.sound(Sound.Tick);
        }
        return {facts: RENDERERS.map(renderer => `${SPOKEN[renderer]}: ${right[renderer]} of ${SPOTS.length} right.`)};
    }

    private rounds(): Round[] {
        const rounds = RENDERERS.flatMap(renderer => SPOTS.map(spot => ({...spot, renderer, order: Math.random()})));
        return rounds.sort((a, b) => a.order - b.order);
    }

    private forgetEarlyAnswers(): void {
        while (this.takeWaitingInput()) ;
    }

    private async answer(again: () => void): Promise<Side> {
        for (;;) {
            const input: UserInput = await this.get();
            const gesture = input.kind === "gesture" ? input.gesture : null;
            if (gesture === Gesture.Up)
                return "front";
            if (gesture === Gesture.Down)
                return "behind";
            if (gesture === Gesture.DoubleTap)
                again();
        }
    }
}
