import {rmSync} from "node:fs";
import {join} from "node:path";
import {parseArgs} from "node:util";
import {Budget} from "./budget.ts";
import {updateLockFile} from "./lockFile.ts";
import {prepare} from "./prepare.ts";
import {isRecorded, loadNeeded, RECORDINGS, ROOT, save, SPENT, TAKES} from "./recordings.ts";
import {missingTakes, renderSounds, summary, takesOf} from "./renderSounds.ts";

const {values: {"dry-run": dryRun, release, again}} = parseArgs({options: {
    "dry-run": {type: "boolean"},
    release: {type: "string"},
    again: {type: "string"}
}});

const {lines, sounds} = await loadNeeded();
const retakes = again === undefined ? [] : sounds.filter(name => name.includes(again));
const wanted = again === undefined ? sounds.filter(name => !isRecorded(name)) : retakes;
const missing = (name: string) => retakes.includes(name) ? takesOf(name, TAKES) : missingTakes(name, TAKES);

console.log(`To make:\n${summary(wanted, name => missing(name).length)}\n${new Budget(SPENT)}`);
if (!dryRun) {
    if (wanted.length > 0) {
        const service = await prepare(release);
        retakes.flatMap(name => takesOf(name, TAKES)).forEach(path => rmSync(path, {force: true}));
        let done = 0;
        await renderSounds(wanted, service, TAKES, async (name, sound) => {
            save(join(RECORDINGS, name), sound);
            console.log(`${++done} of ${wanted.length}: ${name}`);
        });
        console.log(`${service.budget}`);
    }
    console.log(await updateLockFile(join(ROOT, "assets.lock.json"), RECORDINGS, [...lines.map(({recording}) => recording), ...sounds], release));
}
