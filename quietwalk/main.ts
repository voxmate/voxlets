import {Orchestrator} from "@voxmate/orc/orc";
import {QuietWalkActivity} from "./QuietWalkActivity";

export async function main() {
    await new Orchestrator().start(QuietWalkActivity);
}
