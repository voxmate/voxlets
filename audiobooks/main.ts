import {Orchestrator} from "@voxmate/orc/orc";
import {BookShelf} from "./BookShelf";
import {LibriVoxMainActivity} from "./activities/providers/librivox/LibriVoxActivities";
import {ResourceCache} from "./ResourceCache";

export async function main() {
    await new Orchestrator()
        .startWithServices(LibriVoxMainActivity, BookShelf, ResourceCache)
}
