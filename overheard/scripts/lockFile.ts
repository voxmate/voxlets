import {createHash} from "node:crypto";
import {existsSync, readdirSync, readFileSync} from "node:fs";
import {join} from "node:path";
import {durationMs, PLACEHOLDER_MARK} from "./ffmpeg.ts";
import {readJson, save} from "./recordings.ts";

const RELEASES = "https://github.com/voxmate/voxlets/releases/download";
const MIB = 1024 * 1024;
const LIMITS = {files: 2_000, fileBytes: 64 * MIB, allBytes: 400 * MIB};

export interface ILockedAsset {
    name: string;
    releaseUrl: string;
    sha256: string;
    sizeBytes: number;
    durationMs: number;
}

export type IFoundFile = Omit<ILockedAsset, "releaseUrl">;

export interface ILockFile {
    schemaVersion: 1;
    assets: ILockedAsset[];
}

export interface ILockChange {
    lock: ILockFile;
    released: string[];
    removed: string[];
    unused: string[];
    missing: string[];
}

const lastPart = (name: string) => name.slice(name.lastIndexOf("/") + 1);

export function changeLock(locked: ILockedAsset[], files: IFoundFile[], played: string[], release?: string): ILockChange {
    if (release !== undefined)
        checkRelease(release);

    const before = new Map(locked.map(asset => [asset.name, asset]));
    const found = new Set(files.map(({name}) => name));
    const released = files.filter(({name, sha256}) => before.get(name)?.sha256 !== sha256).map(({name}) => name).sort();
    if (released.length > 0 && release === undefined)
        throw new Error(`${released.length} files are new or changed, such as ${released[0]}. ` +
            "Say in which new release they will be published, with --release overheard-v1.0.1");

    const assets = [
        ...locked.filter(({name}) => !found.has(name) && played.includes(name)),
        ...files.map(({name, sha256, sizeBytes, durationMs}) => ({
            name,
            releaseUrl: released.includes(name) ? `${RELEASES}/${release}/${lastPart(name)}` : before.get(name)!.releaseUrl,
            sha256, sizeBytes, durationMs
        }))
    ].sort((a, b) => a.name < b.name ? -1 : 1);
    checkNames(assets);
    checkSizes(assets);

    const names = new Set(assets.map(({name}) => name));
    return {
        lock: {schemaVersion: 1, assets},
        released,
        removed: locked.map(({name}) => name).filter(name => !names.has(name)),
        unused: [...found].filter(name => !played.includes(name)).sort(),
        missing: played.filter(name => !names.has(name)).sort()
    };
}

export function checkRelease(release: string): void {
    if (!/^overheard-v\d+\.\d+\.\d+$/.test(release))
        throw new Error(`'${release}' is not the name of a release, such as overheard-v1.0.1`);
}

function checkNames(assets: ILockedAsset[]): void {
    const byLastPart = new Map<string, string>();
    for (const {name} of assets) {
        const other = byLastPart.get(lastPart(name));
        if (other !== undefined)
            throw new Error(`${other} and ${name} would be the same file, because a GitHub release has no folders`);
        byLastPart.set(lastPart(name), name);
    }
}

function checkSizes(assets: ILockedAsset[]): void {
    const tooBig = assets.find(({sizeBytes}) => sizeBytes > LIMITS.fileBytes);
    if (tooBig)
        throw new Error(`${tooBig.name} is larger than 64 MiB`);
    if (assets.length > LIMITS.files)
        throw new Error(`${assets.length} files are more than the ${LIMITS.files} that a voxlet may have`);
    if (assets.reduce((sum, {sizeBytes}) => sum + sizeBytes, 0) > LIMITS.allBytes)
        throw new Error("All files together are larger than 400 MiB");
}

export function readLock(path: string): ILockedAsset[] {
    return readJson<ILockFile>(path, {schemaVersion: 1, assets: []}).assets;
}

export async function updateLockFile(path: string, folder: string, played: string[], release?: string): Promise<string> {
    const names = existsSync(folder)
        ? readdirSync(folder, {recursive: true, withFileTypes: true})
            .filter(entry => entry.isFile() && !entry.name.startsWith("."))
            .map(({parentPath, name}) => join(parentPath, name).slice(folder.length + 1))
        : [];
    const files: IFoundFile[] = [];
    let placeholders = 0;
    for (const name of names) {
        const content = readFileSync(join(folder, name));
        if (content.includes(PLACEHOLDER_MARK))
            placeholders++;
        files.push({
            name,
            sha256: createHash("sha256").update(content).digest("hex"),
            sizeBytes: content.length,
            durationMs: await durationMs(join(folder, name))
        });
    }

    const {lock, released, removed, unused, missing} = changeLock(readLock(path), files, played, release);
    save(path, `${JSON.stringify(lock, null, 2)}\n`);

    const list = (title: string, items: string[]) => items.length > 0 ? [`${title}: ${items.join(", ")}`] : [];
    return [
        `${lock.assets.length} files are locked. ${placeholders} of them are placeholders.`,
        ...released.length > 0 ? [`${released.length} new or changed files have to be published in the release ${release}.`] : [],
        ...list("No longer locked", removed),
        ...list("The story does not play these files, so they can be deleted", unused),
        ...list("Nobody has made these yet", missing)
    ].join("\n");
}
