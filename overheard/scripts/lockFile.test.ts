import {expect, test} from "vitest";
import type {IFoundFile, ILockedAsset} from "./lockFile.ts";
import {changeLock} from "./lockFile.ts";

function file(name: string, content = "1", sizeBytes = 1_000): IFoundFile {
    return {name, sha256: content.repeat(64), sizeBytes, durationMs: 1_500};
}

const FILES = [file("core/bell.ogg"), file("voices/act1/one_cup_1.ogg"), file("boot/bump.ogg")];
const PLAYED = FILES.map(({name}) => name);
const RELEASED = changeLock([], FILES, PLAYED, "overheard-v1.0.0").lock.assets;

const address = (assets: ILockedAsset[], name: string) => assets.find(asset => asset.name === name)!.releaseUrl;

test("each file is locked under the address it will have in the release, sorted by name", () => {
    expect(RELEASED.map(({name}) => name)).toEqual(["boot/bump.ogg", "core/bell.ogg", "voices/act1/one_cup_1.ogg"]);
    expect(RELEASED[2]).toEqual({
        name: "voices/act1/one_cup_1.ogg",
        releaseUrl: "https://github.com/voxmate/voxlets/releases/download/overheard-v1.0.0/one_cup_1.ogg",
        sha256: "1".repeat(64), sizeBytes: 1_000, durationMs: 1_500
    });
});

test("only new and changed files get the address of the new release", () => {
    const files = [file("core/bell.ogg", "2"), file("voices/act1/one_cup_1.ogg"), file("boot/bump.ogg"), file("boot/clue.ogg")];
    const {lock: {assets}, released} = changeLock(RELEASED, files, [...PLAYED, "boot/clue.ogg"], "overheard-v1.0.1");
    expect(released).toEqual(["boot/clue.ogg", "core/bell.ogg"]);
    expect(address(assets, "core/bell.ogg")).toMatch("/overheard-v1.0.1/bell.ogg");
    expect(address(assets, "boot/clue.ogg")).toMatch("/overheard-v1.0.1/clue.ogg");
    expect(address(assets, "boot/bump.ogg")).toMatch("/overheard-v1.0.0/bump.ogg");
});

test("a changed file without a new release is refused, and unchanged files need none", () => {
    expect(() => changeLock(RELEASED, [file("core/bell.ogg", "2")], PLAYED)).toThrow("such as core/bell.ogg");
    expect(changeLock(RELEASED, FILES, PLAYED).lock.assets).toEqual(RELEASED);
});

test("a release has to be named like a version", () => {
    expect(() => changeLock([], FILES, PLAYED, "latest")).toThrow("'latest'");
});

test("two files with the same last part of the name are refused", () => {
    expect(() => changeLock([], [file("boot/bell.ogg"), file("core/bell.ogg")], PLAYED, "overheard-v1.0.0"))
        .toThrow("boot/bell.ogg and core/bell.ogg");
    expect(() => changeLock(RELEASED, [file("boot/bell.ogg")], [...PLAYED, "boot/bell.ogg"], "overheard-v1.0.1"))
        .toThrow("boot/bell.ogg and core/bell.ogg");
});

test("a released file that is not on this computer stays locked until the story stops playing it", () => {
    expect(changeLock(RELEASED, [], PLAYED).lock.assets).toEqual(RELEASED);

    const {lock: {assets}, removed} = changeLock(RELEASED, [], ["core/bell.ogg"]);
    expect(assets.map(({name}) => name)).toEqual(["core/bell.ogg"]);
    expect(removed).toEqual(["boot/bump.ogg", "voices/act1/one_cup_1.ogg"]);
});

test("files that nothing plays and sounds that nobody has made are reported", () => {
    const {unused, missing} = changeLock([], FILES, ["core/bell.ogg", "core/hum.ogg"], "overheard-v1.0.0");
    expect(unused).toEqual(["boot/bump.ogg", "voices/act1/one_cup_1.ogg"]);
    expect(missing).toEqual(["core/hum.ogg"]);
});

test("more than the builder accepts is refused", () => {
    const mib = 1024 * 1024;
    const many = (count: number, size: number) => Array.from({length: count}, (_, i) => file(`core/${i}.ogg`, "1", size));
    const lock = (files: IFoundFile[]) => () => changeLock([], files, [], "overheard-v1.0.0");
    expect(lock(many(1, 64 * mib))).not.toThrow();
    expect(lock(many(1, 64 * mib + 1))).toThrow("core/0.ogg");
    expect(lock(many(2_001, 1))).toThrow("2001 files");
    expect(lock(many(7, 60 * mib))).toThrow("400 MiB");
});
