import {existsSync} from "node:fs";
import {join} from "node:path";
import {parseArgs} from "node:util";
import {Budget} from "./budget.ts";
import {toRecording} from "./ffmpeg.ts";
import {readLock, updateLockFile} from "./lockFile.ts";
import {prepare} from "./prepare.ts";
import {loadNeeded, readJson, RECORDINGS, ROOT, save, SPENT, TAKES} from "./recordings.ts";
import type {ICast, IRenderedLines} from "./renderVoices.ts";
import {castLines, linesToRender, RENDERED_LINES, renderLines, summary, withRendered} from "./renderVoices.ts";

const MODEL = "eleven_v4_turbo";
const SHARED_CAST = join(ROOT, "../../../common/voices/cast.json");
const LOCK_FILE = join(ROOT, "assets.lock.json");

const {values: options} = parseArgs({options: {
    "dry-run": {type: "boolean"},
    release: {type: "string"},
    cast: {type: "string", default: SHARED_CAST},
    model: {type: "string", default: MODEL},
    again: {type: "string"}
}});

const {lines, sounds} = await loadNeeded();
if (!existsSync(options.cast))
    throw new Error(`There is no cast list at ${options.cast}. Say where it is with --cast.`);
const cast = readJson<ICast>(options.cast, {});
const story = castLines(lines, cast, options.model);
let rendered = readJson<IRenderedLines>(RENDERED_LINES, {});
const locked = new Set(readLock(LOCK_FILE).map(({name}) => name));
const {again} = options;
const changed = again === undefined
    ? linesToRender(story, rendered, name => locked.has(name) || existsSync(join(RECORDINGS, name)))
    : story.filter(({recording}) => recording.includes(again));

console.log(`To render with ${options.model}:\n${summary(changed)}\n${new Budget(SPENT)}`);
if (!options["dry-run"]) {
    if (changed.length > 0)
        await render();
    console.log(await updateLockFile(LOCK_FILE, RECORDINGS, [...lines.map(({recording}) => recording), ...sounds], options.release));
}

async function render(): Promise<void> {
    const service = await prepare(options.release);
    let done = 0;
    await renderLines(changed, service, async (line, audio) => {
        save(join(TAKES, line.recording.replace(".ogg", ".mp3")), audio);
        save(join(RECORDINGS, line.recording), await toRecording(audio));
        rendered = withRendered(rendered, line, story);
        save(RENDERED_LINES, `${JSON.stringify(rendered, null, 4)}\n`);
        console.log(`${++done} of ${changed.length}: ${line.recording}`);
    });
    console.log(`${service.budget}`);
}
