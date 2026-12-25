import {expect, test} from "vitest";
import {ffmpeg, loudness, SPEECH_LUFS, toRecording} from "./ffmpeg.ts";

test("what ElevenLabs sends becomes mono Ogg Vorbis at 48 kHz, the same file every time", async () => {
    const mp3 = await ffmpeg(["-f", "lavfi", "-i", "sine=f=440:r=44100:d=0.5", "-ac", "2", "-f", "mp3", "pipe:1"]);
    const recording = await toRecording(mp3);

    expect(recording.subarray(0, 4).toString()).toBe("OggS");
    const header = recording.indexOf("\x01vorbis");
    expect(recording[header + 11]).toBe(1);
    expect(recording.readUInt32LE(header + 12)).toBe(48_000);
    expect((await toRecording(mp3)).equals(recording)).toBe(true);
});

const toneAt = (volume: string) =>
    ffmpeg(["-f", "lavfi", "-i", "sine=f=440:r=44100:d=2", "-af", `volume=${volume}`, "-f", "wav", "pipe:1"]);

test("quiet and loud voices are recorded equally loud, as loud as the placeholders", async () => {
    for (const volume of ["-20dB", "0dB", "10dB"])
        expect(Math.abs(await loudness(await toRecording(await toneAt(volume))) - SPEECH_LUFS)).toBeLessThan(1);
});

test("silence is not taken for a recording", async () => {
    await expect(toRecording(await toneAt("0"))).rejects.toThrow("silence");
});
