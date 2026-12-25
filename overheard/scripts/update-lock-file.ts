import {join} from "node:path";
import {parseArgs} from "node:util";
import {updateLockFile} from "./lockFile.ts";
import {loadNeeded, RECORDINGS, ROOT} from "./recordings.ts";

const {values: {release}} = parseArgs({options: {release: {type: "string"}}});
const {lines, sounds} = await loadNeeded();
const played = [...lines.map(({recording}) => recording), ...sounds];
console.log(await updateLockFile(join(ROOT, "assets.lock.json"), RECORDINGS, played, release));
