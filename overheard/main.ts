import {Orchestrator} from "@voxmate/orc/orc";
import {OverheardActivity} from "./OverheardActivity";

export async function main() {
    await new Orchestrator().start(OverheardActivity);
}
