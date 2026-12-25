import {RollActivity} from "@voxmate/orc/RollActivity";
import {SavedGame} from "./SavedGame";
import {STORY} from "./script";
import {IEnding} from "./story";
import {VillageActivity} from "./VillageActivity";

export class OverheardActivity extends RollActivity<void> {

    private readonly saved = new SavedGame(STORY);

    protected override async run(): Promise<void> {
        let bellHasRung = false;
        while (!this.saved.game.solved || await this.beginsNewGame()) {
            const ending: IEnding | undefined = await this.exec(new VillageActivity(this.saved, bellHasRung));
            if (!ending)
                return;
            bellHasRung = !ending.solved;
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
