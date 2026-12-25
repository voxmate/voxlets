import {cpSync, mkdirSync} from "node:fs";
import {join} from "node:path";
import {loadNeeded, NEEDED, ROOT, save} from "./recordings.ts";

const [folder] = process.argv.slice(2);
if (!folder)
    throw new Error("Say into which new folder, such as /tmp/overheard-recording");
mkdirSync(folder);
cpSync(join(ROOT, "scripts"), join(folder, "scripts"), {recursive: true, filter: path => !path.endsWith(".test.ts")});
save(join(folder, NEEDED), JSON.stringify(await loadNeeded(), null, 4));
