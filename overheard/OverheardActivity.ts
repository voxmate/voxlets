import {RollActivity} from "@voxmate/orc/RollActivity";
import {SavedGame} from "./SavedGame";
import {STORY} from "./script";
import {START_OVER, VillageActivity, VillageOutcome} from "./VillageActivity";

export class OverheardActivity extends RollActivity<void> {

    private readonly saved = new SavedGame(STORY);

    protected override async run(): Promise<void> {
        let bellHasRung = false;
        while (!this.saved.game.solved || await this.beginsNewGame()) {
            const outcome: VillageOutcome = await this.exec(new VillageActivity(this.saved, bellHasRung));
            if (!outcome)
                return;
            if (outcome === START_OVER)
                this.saved.forgetEverything();
            bellHasRung = outcome !== START_OVER && !outcome.solved;
        }
    }

    private async beginsNewGame(): Promise<boolean> {
        const menu = this.roll().setTitle("You have solved the mystery.");
        menu.add("Begin a new game", async () => {
            this.saved.startOver();
            return true;
        });
        menu.add("Leave", async () => false);
        return menu.run();
    }
}
