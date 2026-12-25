import {existsSync} from "node:fs";
import {join} from "node:path";
import type {IElevenLabs} from "./elevenLabs.ts";
import {generate, priceOfSound} from "./elevenLabs.ts";
import {inParallel} from "./parallel.ts";
import {save} from "./recordings.ts";
import {mixed, SOUND_EFFECTS} from "./soundEffects.ts";

const MODEL = "eleven_text_to_sound_v3";
const AT_ONCE = 3;

export function takesOf(name: string, folder: string): string[] {
    return Array.from({length: SOUND_EFFECTS[name].takes}, (_, i) => join(folder, name.replace(".ogg", `.${i + 1}.mp3`)));
}

export function missingTakes(name: string, folder: string): string[] {
    return takesOf(name, folder).filter(path => !existsSync(path));
}

export function summary(names: string[], takesToMake: (name: string) => number): string {
    const row = (name: string, seconds: number, dollars: number) =>
        `${name.padEnd(24)}${String(Number(seconds.toFixed(1))).padStart(5)} seconds   $${dollars.toFixed(2)}`;
    const cost = names.map(name => {
        const {takeSeconds} = SOUND_EFFECTS[name];
        const takes = takesToMake(name);
        return {name, seconds: takes * takeSeconds, dollars: takes * priceOfSound(takeSeconds)};
    });
    const total = (of: "seconds" | "dollars") => cost.reduce((sum, next) => sum + next[of], 0);
    return [...cost.map(({name, seconds, dollars}) => row(name, seconds, dollars)), row("total", total("seconds"), total("dollars"))].join("\n");
}

export async function renderSounds(names: string[], service: IElevenLabs, folder: string,
    keep: (name: string, sound: Uint8Array) => Promise<void>): Promise<void> {
    await inParallel(AT_ONCE, names, async name => {
        const {prompt, takeSeconds} = SOUND_EFFECTS[name];
        for (const path of missingTakes(name, folder))
            save(path, await generate({
                what: name,
                path: "sound-generation",
                body: {text: prompt, duration_seconds: takeSeconds, model_id: MODEL},
                dollars: priceOfSound(takeSeconds)
            }, service));
        await keep(name, await mixed(name, takesOf(name, folder)));
    });
}
