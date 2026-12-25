import {mkdtempSync, rmSync, writeFileSync} from "node:fs";
import {availableParallelism, tmpdir} from "node:os";
import {join} from "node:path";
import {ffmpeg, leveled, PLACEHOLDER_MARK} from "./ffmpeg.ts";
import {inParallel} from "./parallel.ts";
import type {IPlaceholder} from "./placeholderSounds.ts";
import {PLACEHOLDER_SOUNDS, speech, withoutTags} from "./placeholderSounds.ts";
import type {INeeded} from "./recordings.ts";
import {isRecorded, save} from "./recordings.ts";
import type {IRenderedLines} from "./renderVoices.ts";

export async function makePlaceholders({lines, sounds}: INeeded, rendered: IRenderedLines, folder: string): Promise<string[]> {
    const texts = mkdtempSync(join(tmpdir(), "overheard-"));
    const jobs = [
        ...lines.map(({recording, cast, text}, i) => ({name: recording, sound: () => {
            const textFile = join(texts, `${i}.txt`);
            writeFileSync(textFile, withoutTags(text));
            return speech(cast, textFile);
        }})),
        ...sounds.map(name => ({name, sound: () => PLACEHOLDER_SOUNDS[name]}))
    ].filter(({name}) => !(name in rendered) && !isRecorded(name, folder));

    try {
        await inParallel(availableParallelism(), jobs, async ({name, sound}) => save(join(folder, name), await fileOf(sound())));
    } finally {
        rmSync(texts, {recursive: true});
    }
    return jobs.map(({name}) => name);
}

async function fileOf(placeholder: IPlaceholder): Promise<Buffer> {
    const sound = await ffmpeg(["-filter_complex", placeholder.graph, "-c:a", "pcm_f32le", "-f", "wav", "-bitexact", "pipe:1"]);
    return leveled(sound, placeholder.loudness, ["-metadata", PLACEHOLDER_MARK]);
}
