import {mkdtempSync, readFileSync, rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {afterEach, beforeEach, expect, test} from "vitest";
import {ffmpeg, PLACEHOLDER_MARK, toRecording} from "./ffmpeg.ts";
import {readLock, updateLockFile} from "./lockFile.ts";
import {save} from "./recordings.ts";

let folder: string;
beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), "overheard-test-"));
});
afterEach(() => rmSync(folder, {recursive: true}));

test("the lock file describes the files on disk, and the same files give the same bytes", async () => {
    const recordings = join(folder, "release-assets");
    const path = join(folder, "assets.lock.json");
    const beep = ["-f", "lavfi", "-i", "sine=d=1.25"];
    save(join(recordings, "core/bell.ogg"), await toRecording(await ffmpeg([...beep, "-f", "wav", "pipe:1"])));
    save(join(recordings, "boot/bump.ogg"), await ffmpeg([...beep, "-metadata", PLACEHOLDER_MARK, "-f", "ogg", "pipe:1"]));
    save(join(recordings, ".DS_Store"), "");

    const report = await updateLockFile(path, recordings, ["core/bell.ogg", "boot/bump.ogg"], "overheard-v1.0.0");
    expect(report).toMatch("2 files are locked. 1 of them are placeholders.");
    const assets = readLock(path);
    expect(assets.map(({name}) => name)).toEqual(["boot/bump.ogg", "core/bell.ogg"]);
    expect(assets[1].durationMs).toBe(1_250);
    expect(assets[1].sizeBytes).toBe(readFileSync(join(recordings, "core/bell.ogg")).length);

    const first = readFileSync(path, "utf8");
    await updateLockFile(path, recordings, ["core/bell.ogg", "boot/bump.ogg"]);
    expect(readFileSync(path, "utf8")).toBe(first);
});
