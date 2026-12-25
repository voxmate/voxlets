import {ffmpeg, leveled, loudest} from "./ffmpeg.ts";
import {PLACEHOLDER_SOUNDS} from "./placeholderSounds.ts";

export interface ISoundEffect {
    prompt: string;
    takes: number;
    takeSeconds: number;
    graph: (peaks: number[]) => { inputs: number[], graph: string };
}

const FADED_IN_SECONDS = 0.7;
const SILENCE_DB = -60;
const SEAM_SECONDS = 0.5;

function background(seconds: number, prompt: string): ISoundEffect {
    return {
        prompt, takes: 1, takeSeconds: seconds + 2,
        graph: () => ({inputs: [0], graph: "[0:a]aresample=48000,asplit[one][two];" +
            `[one]atrim=${FADED_IN_SECONDS + seconds}:${FADED_IN_SECONDS + seconds + SEAM_SECONDS},asetpts=PTS-STARTPTS,afade=out:d=${SEAM_SECONDS}:curve=qsin[after];` +
            `[two]atrim=${FADED_IN_SECONDS}:${FADED_IN_SECONDS + seconds},asetpts=PTS-STARTPTS,afade=in:d=${SEAM_SECONDS}:curve=qsin[loop];` +
            "[after][loop]amix=normalize=0:duration=longest"})
    };
}

interface IStrokes {
    prompt: string;
    takes: number;
    takeSeconds: number;
    at: number[];
    longest: number;
    seconds: number;
    loops: boolean;
}

function strokes({prompt, takes, takeSeconds, at, longest, seconds, loops}: IStrokes): ISoundEffect {
    const times = loops ? [...at, ...at.map(time => time + seconds)] : at;
    const from = loops ? seconds : 0;
    return {
        prompt, takes, takeSeconds,
        graph: peaks => {
            const inputs = times.map((_, i) => i % at.length % takes);
            const placed = times.map((time, i) =>
                `[${i}:a]aresample=48000,aformat=channel_layouts=mono,volume=${(-3 - peaks[inputs[i]]).toFixed(2)}dB,` +
                "silenceremove=start_periods=1:start_threshold=-30dB:start_silence=0.005:detection=peak,asetpts=N/SR/TB," +
                `atrim=0:${longest},areverse,afade=in:d=0.08,areverse,adelay=${Math.round(time * 1_000)}[at${i}];`);
            return {inputs, graph: `${placed.join("")}anullsrc=r=48000:cl=mono:d=${from + seconds}[silence];[silence]${times.map((_, i) => `[at${i}]`).join("")}` +
                `amix=inputs=${times.length + 1}:normalize=0:duration=longest,atrim=${from}:${from + seconds},asetpts=PTS-STARTPTS`};
        }
    };
}

function once(seconds: number, prompt: string): ISoundEffect {
    return strokes({prompt, takes: 1, takeSeconds: Math.max(1, seconds), at: [0], longest: seconds, seconds, loops: false});
}

function steps(ground: string): ISoundEffect {
    return strokes({
        prompt: `One single footstep of a leather boot ${ground}, close up, no background noise`,
        takes: 4, takeSeconds: 1, at: [0, 0.5, 1, 1.5, 2, 2.5], longest: 0.6, seconds: 3, loops: true
    });
}

export const SOUND_EFFECTS: { [name: string]: ISoundEffect } = {
    "boot/steps_grass.ogg": steps("on short grass"),
    "boot/steps_leaves.ogg": steps("in dry autumn leaves"),
    "boot/steps_cobbles.ogg": steps("on cobblestones, outdoors"),
    "boot/steps_planks.ogg": steps("on a hollow wooden floor"),
    "boot/steps_stone.ogg": steps("on the stone floor of an old church"),
    "boot/steps_dirt.ogg": steps("on packed earth"),
    "boot/steps_gravel.ogg": steps("on a gravel path"),
    "boot/steps_water.ogg": steps("in shallow water, a small splash"),

    "core/fountain.ogg": background(12, "A stone village fountain, steady trickling and splashing water, close up, no birds, no people"),
    "core/hearth.ogg": background(12, "A log fire in a hearth, soft crackling, steady, indoors, no music, no people"),
    "core/forge.ogg": background(10, "A blacksmith's forge, roaring coal fire with slowly breathing bellows, no hammering, no people"),
    "core/chimes.ogg": background(16, "Small metal wind chimes in a light breeze, a few soft notes now and then, no birds"),
    "core/woods.ogg": background(16, "Wind in the leaves of an old oak, like faint whispering, a branch creaks softly, no birds, no voices"),
    "core/hum.ogg": background(8, "A soft, steady, ghostly hum, warm and airy, constant pitch and volume, no melody"),
    "core/hammer.ogg": strokes({
        prompt: "One single blow of a blacksmith's hammer on an anvil, ringing out, no background noise",
        takes: 4, takeSeconds: 2, at: [0.55, 1.55, 2.55, 3.55, 4.55, 5.55, 6.55, 7.55], longest: 1.8, seconds: 8, loops: true
    }),

    "core/bell.ogg": strokes({
        prompt: "One single stroke of a deep old bronze church bell, ringing out for a long time, no background noise",
        takes: 1, takeSeconds: 8, at: [0.05, 2.05, 4.05, 6.05, 9.45], longest: 5.5, seconds: 15, loops: false
    }),
    "core/door_open.ogg": once(1.4, "An old wooden door: the latch clicks and the door creaks open, close up, no background noise"),
    "core/door_close.ogg": once(0.9, "A heavy old wooden door falls shut and the latch clicks, close up, no background noise"),
    "boot/bump.ogg": once(0.6, "One dull, soft thud of a shoulder against a wooden wall, no background noise"),
    "boot/shimmer.ogg": once(2.4, "A magical shimmer, tiny glass bells rising quickly and fading away, gentle"),
    "boot/clue.ogg": once(1.8, "Three soft rising notes of a small music box, a discovery, gentle, no background noise")
};

export async function mixed(name: string, takes: string[]): Promise<Buffer> {
    const peaks = await Promise.all(takes.map(loudest));
    if (peaks.some(peak => peak < SILENCE_DB))
        throw new Error(`${name}: ElevenLabs sent silence. Ask again with --again ${name}`);
    const {inputs, graph} = SOUND_EFFECTS[name].graph(peaks);
    const sound = await ffmpeg([
        ...inputs.flatMap(take => ["-i", takes[take]]),
        "-filter_complex", graph, "-c:a", "pcm_f32le", "-f", "wav", "-bitexact", "pipe:1"
    ]);
    return leveled(sound, PLACEHOLDER_SOUNDS[name].loudness);
}
