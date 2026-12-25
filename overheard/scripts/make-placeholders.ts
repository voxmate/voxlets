import {makePlaceholders} from "./placeholders.ts";
import {loadNeeded, readJson, RECORDINGS} from "./recordings.ts";
import type {IRenderedLines} from "./renderVoices.ts";
import {RENDERED_LINES} from "./renderVoices.ts";

const needed = await loadNeeded();
const made = await makePlaceholders(needed, readJson<IRenderedLines>(RENDERED_LINES, {}), RECORDINGS);
const all = needed.lines.length + needed.sounds.length;
console.log(`Made ${made.length} placeholders and left ${all - made.length} recordings alone.`);
