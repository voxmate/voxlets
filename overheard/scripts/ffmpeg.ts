import {spawn} from "node:child_process";

export const PLACEHOLDER_MARK = "status=placeholder";

export const AS_RECORDING = [
    "-map_metadata", "-1", "-fflags", "+bitexact", "-flags:a", "+bitexact",
    "-ac", "1", "-ar", "48000", "-c:a", "libvorbis", "-b:a", "48k", "-f", "ogg", "pipe:1"
];

export async function ffmpeg(args: string[], input?: Uint8Array): Promise<Buffer> {
    return (await run("ffmpeg", ["-loglevel", "error", ...args], input)).out;
}

export const SPEECH_LUFS = -18;
const SILENCE_LUFS = -60;

export async function toRecording(speech: Uint8Array): Promise<Buffer> {
    if (await loudness(speech) < SILENCE_LUFS)
        throw new Error("ElevenLabs sent silence");
    return leveled(speech, SPEECH_LUFS);
}

export async function leveled(sound: Uint8Array, lufs: number, args: string[] = []): Promise<Buffer> {
    const gain = lufs - await loudness(sound);
    return ffmpeg(["-i", "pipe:0", "-af", `volume=${gain.toFixed(2)}dB,alimiter=limit=0.7:level=false:latency=true`, ...args, ...AS_RECORDING], sound);
}

export async function durationMs(path: string): Promise<number> {
    const {out} = await run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path]);
    return Math.round(Number(out) * 1_000);
}

export async function loudness(sound: Uint8Array): Promise<number> {
    const {log} = await run("ffmpeg", ["-hide_banner", "-i", "pipe:0", "-af", "ebur128=framelog=quiet", "-f", "null", "-"], sound);
    return Number(/I:\s+(\S+) LUFS/.exec(log.slice(log.lastIndexOf("Summary:")))![1]);
}

export async function loudest(path: string): Promise<number> {
    const {log} = await run("ffmpeg", ["-hide_banner", "-i", path, "-af", "volumedetect", "-f", "null", "-"]);
    return Number(/max_volume: (\S+) dB/.exec(log)?.[1]);
}

function run(program: string, args: string[], input?: Uint8Array): Promise<{ out: Buffer, log: string }> {
    return new Promise((resolve, reject) => {
        const child = spawn(program, args);
        const out: Buffer[] = [];
        const log: Buffer[] = [];
        child.stdout.on("data", chunk => out.push(chunk));
        child.stderr.on("data", chunk => log.push(chunk));
        child.on("error", reject);
        child.on("close", code => code === 0
            ? resolve({out: Buffer.concat(out), log: Buffer.concat(log).toString()})
            : reject(new Error(`${program} failed: ${Buffer.concat(log)}`)));
        child.stdin.on("error", () => {});
        child.stdin.end(input);
    });
}
