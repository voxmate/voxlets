import {Orchestrator} from "@voxmate/orc/orc";
import {TechDemoActivity} from "./TechDemoActivity";

export async function main() {
    await new Orchestrator().start(TechDemoActivity);
}
