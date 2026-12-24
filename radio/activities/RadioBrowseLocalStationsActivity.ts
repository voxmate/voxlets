import {IStationDescriptor} from "../common/common.radio";
import {RichActivity} from "@voxmate/orc/RichActivity";
import {RadioBrowseStationsActivity} from "./RadioBrowseStationsActivity";

const LOCAL_STATIONS_URL = "https://opml.radiotime.com/Browse.ashx?c=local&render=json";

interface IOutline {
    item?: string;
    guide_id?: string;
    text?: string;
    subtext?: string;
    children?: IOutline[];
}

function stationsIn(outlines: IOutline[]): IStationDescriptor[] {
    const stations: IStationDescriptor[] = [];
    for (const outline of outlines) {
        if (outline.item === "station" && outline.guide_id && outline.text)
            stations.push({id: outline.guide_id, name: outline.text, description: outline.subtext || ""});
        if (outline.children)
            stations.push(...stationsIn(outline.children));
    }
    return stations;
}

export class RadioBrowseLocalStationsActivity extends RichActivity {

    private stations: IStationDescriptor[] = [];

    constructor() {
        super();
    }

    protected async init(): Promise<void> {
        await super.init();

        try {
            const response = await this.httpGet(LOCAL_STATIONS_URL);
            if (response.code != 200)
                throw Error(`TuneIn answered ${response.code}`);
            this.stations = stationsIn(JSON.parse(response.content).body);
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
