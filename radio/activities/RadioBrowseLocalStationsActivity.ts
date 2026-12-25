import {IStationDescriptor} from "../common/common.radio";
import {localStations} from "../common/tunein";
import {RichActivity} from "@voxmate/orc/RichActivity";
import {RadioBrowseStationsActivity} from "./RadioBrowseStationsActivity";

export class RadioBrowseLocalStationsActivity extends RichActivity {

    private stations: IStationDescriptor[] = [];

    constructor() {
        super();
    }

    protected async init(): Promise<void> {
        await super.init();

        try {
            this.stations = await localStations(this);
        } catch (e) {
            if (this.isFlowControl(e))
                throw e;
            console.error("Local stations failed", e);
        }
    }

    protected async run(): Promise<void> {

        if (this.stations.length == 0) {
            await this.sayDynamicInfo("Unable to find local stations");
            return;
        }

        await this.exec(new RadioBrowseStationsActivity(this.stations));
    }
}
