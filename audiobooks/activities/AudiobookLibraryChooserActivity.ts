import {LibriVoxMainActivity} from "./providers/librivox/LibriVoxActivities";
import {RollActivity} from "@voxmate/orc/RollActivity";

export class AudiobookLibraryChooserActivity extends RollActivity {

    async help() {
        return [
            "The audiobooks come from LibriVox, where volunteers read books that belong to everybody. They are free.",
            "Swipe right to open the library."
        ];
    }

    protected async run() {
        const dex = this.roll();
        dex.add("Librivox Audiobooks", async () => {
            voxmate.system.telemetry.inc("visit_librivox_audiobooks");
            await this.exec(new LibriVoxMainActivity());
        });
        await dex.run();
    }
}