import {RichActivity} from "@voxmate/orc/RichActivity";
import {IStationDescriptor} from "../common/common.radio";
import {searchStations, TUNEIN_IS_SILENT} from "../common/tunein";
import {RadioBrowseStationsActivity} from "./RadioBrowseStationsActivity";
import {Sound} from "@voxmate/voxmate";

const MAX_SEARCH_QUERY_LENGTH = 500;

export class RadioSearchActivity extends RichActivity {

    protected async run() {
        const rawQuery = await this.getSearchQuery();
        if (typeof rawQuery !== "string")
            return;

        const query = rawQuery.trim().slice(0, MAX_SEARCH_QUERY_LENGTH);
        if (!query) {
            await this.sayDynamicInfo("Please enter a search query");
            this.sound(Sound.EndContent);
            return;
        }

        let stations: IStationDescriptor[] | null;
        try {
            stations = await this.freeze(() => searchStations(this, query), "Searching...");
        } catch (e) {
            if (this.isFlowControl(e))
                throw e;
            console.error("Radio search failed", e);
            await this.sayDynamicInfo(TUNEIN_IS_SILENT);
            this.sound(Sound.EndContent);
            return;
        }

        if (!stations || stations.length == 0) {
            await this.sayDynamicInfo("Nothing found");
            this.sound(Sound.EndContent);
        } else {
            await this.exec(new RadioBrowseStationsActivity(stations));
        }
    }
}