import {fileURLToPath} from "node:url";
import {FOUR_COLORS} from "./fourcolors.ts";
import {MATHDOKU} from "./mathdoku.ts";
import {QUIET_WALK} from "./quietwalk.ts";
import {makeSounds} from "./soundFile.ts";
import {TECH_DEMO} from "./techdemo.ts";
import {VOXVILLE} from "./voxville.ts";

const wanted = process.argv.slice(2);
for (const [voxlet, sounds] of Object.entries({fourcolors: FOUR_COLORS, mathdoku: MATHDOKU, quietwalk: QUIET_WALK, techdemo: TECH_DEMO, voxville: VOXVILLE}))
    makeSounds(fileURLToPath(new URL(`../${voxlet}/`, import.meta.url)), sounds, wanted);
