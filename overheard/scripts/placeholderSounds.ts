import {SPEECH_LUFS} from "./ffmpeg.ts";

export interface IPlaceholder {
    graph: string;
    loudness: number;
}

const RATE = 48_000;
const SEAM_SECONDS = 0.5;

type Note = [at: number, volume: number, hertz: number];
type Partial = [ratio: number, volume: number, decay: number];

const BELL: Partial[] = [
    [0.5, 0.5, 0.3], [1, 0.8, 0.6], [1.2, 0.6, 0.8], [1.5, 0.3, 1], [2, 1, 1.1], [2.5, 0.35, 1.8], [3, 0.3, 2.4], [4.1, 0.2, 4]
];
const CHIME: Partial[] = [[1, 1, 1.8], [2.76, 0.45, 3.5], [5.4, 0.2, 7]];
const ANVIL: Partial[] = [[1, 1, 9], [1.63, 0.8, 12], [2.71, 0.6, 16], [4.13, 0.4, 30]];

function ringing(seconds: number, notes: Note[], partials: Partial[]): string {
    const terms = notes.flatMap(([at, volume, hertz]) => partials.map(([ratio, level, decay]) => {
        const since = `max(0,t-${at})`;
        return `${volume * level}*exp(-${decay}*${since})*sin(${hertz * ratio}*2*PI*${since})`;
    }));
    return `aevalsrc='0.2*(${terms.join("+")})':s=${RATE}:d=${seconds}`;
}

function noise(seconds: number, color: "white" | "pink" | "brown", seed: number): string {
    return `anoisesrc=r=${RATE}:c=${color}:s=${seed}:d=${seconds}`;
}

function crackle(seconds: number, seed: number, rarity: number): string {
    return `${noise(seconds, "white", seed)},aeval='if(gt(abs(val(0)),${rarity}),val(0),0)',` +
        "bandpass=f=2200:width_type=q:w=1.2,volume=12,asoftclip=tanh";
}

function shaped(sound: string, envelope: string): string {
    return `${sound},aeval='val(0)*(${envelope})'`;
}

function mix(...sounds: string[]): string {
    return sounds.map((sound, i) => `${sound}[in${i}];`).join("") +
        `${sounds.map((_, i) => `[in${i}]`).join("")}amix=inputs=${sounds.length}:normalize=0`;
}

function loop(seconds: number, loudness: number, sound: (seconds: number) => string): IPlaceholder {
    return {
        loudness,
        graph: `${sound(seconds + SEAM_SECONDS)},asplit[one][two];` +
            `[one]atrim=${seconds}:${seconds + SEAM_SECONDS},asetpts=PTS-STARTPTS,afade=out:d=${SEAM_SECONDS}:curve=qsin[after];` +
            `[two]atrim=0:${seconds},afade=in:d=${SEAM_SECONDS}:curve=qsin[loop];[after][loop]amix=normalize=0`
    };
}

function effect(loudness: number, graph: string): IPlaceholder {
    return {loudness, graph};
}

const STEP_SECONDS = 0.5;
const sinceStep = `mod(t,${STEP_SECONDS})`;
const everyOtherSofter = `(1-0.25*mod(floor(t/${STEP_SECONDS}),2))`;

function footsteps(sound: (seconds: number) => string): IPlaceholder {
    return loop(3, -26, sound);
}

function step(decay: number, attack = 300): string {
    return `${everyOtherSofter}*exp(-${decay}*${sinceStep})*(1-exp(-${attack}*${sinceStep}))`;
}

function thump(seconds: number, hertz: number, decay: number): string {
    return `aevalsrc='${everyOtherSofter}*exp(-${decay}*${sinceStep})*sin(${hertz}*2*PI*${sinceStep})':s=${RATE}:d=${seconds}`;
}

const FOOTSTEPS: { [name: string]: IPlaceholder } = {
    "boot/steps_grass.ogg": footsteps(s =>
        shaped(`${noise(s, "pink", 1)},highpass=f=700,lowpass=f=4000`, step(16, 60))),
    "boot/steps_leaves.ogg": footsteps(s => mix(
        shaped(`${crackle(s, 2, 0.98)},highpass=f=1800`, step(8, 60)),
        shaped(`${noise(s, "white", 3)},highpass=f=3500,volume=0.1`, step(9, 50)))),
    "boot/steps_cobbles.ogg": footsteps(s => mix(
        shaped(`${noise(s, "white", 4)},bandpass=f=2600:width_type=q:w=1.5`, step(70, 2000)),
        thump(s, 190, 40))),
    "boot/steps_planks.ogg": footsteps(s => mix(
        shaped(`${noise(s, "white", 5)},bandpass=f=900:width_type=q:w=2,volume=0.5`, step(60, 1500)),
        thump(s, 125, 18), thump(s, 236, 26))),
    "boot/steps_stone.ogg": footsteps(s =>
        `${shaped(`${noise(s, "white", 6)},highpass=f=2200,lowpass=f=9000`, step(90, 3000))},aecho=1:0.7:43|71|113:0.4|0.3|0.2`),
    "boot/steps_dirt.ogg": footsteps(s => mix(
        shaped(`${noise(s, "brown", 7)},lowpass=f=900,volume=3`, step(28, 200)),
        thump(s, 80, 30))),
    "boot/steps_gravel.ogg": footsteps(s =>
        shaped(`${crackle(s, 8, 0.9)},bandpass=f=3500:width_type=q:w=0.7`, step(11, 120))),
    "boot/steps_water.ogg": footsteps(s => mix(
        shaped(`${noise(s, "white", 9)},bandpass=f=1300:width_type=q:w=0.8`, step(8, 40)),
        `aevalsrc='0.3*exp(-14*${sinceStep})*sin(2*PI*(420+900*${sinceStep})*${sinceStep})':s=${RATE}:d=${s}`))
};

const LOOPS: { [name: string]: IPlaceholder } = {
    "core/fountain.ogg": loop(12, -24, s => mix(
        `${noise(s, "pink", 20)},highpass=f=500,lowpass=f=9000`,
        `${noise(s, "white", 21)},bandpass=f=750:width_type=q:w=3,tremolo=f=9:d=0.7,tremolo=f=5.5:d=0.5,volume=0.8`)),
    "core/hearth.ogg": loop(12, -26, s => mix(
        `${noise(s, "brown", 22)},lowpass=f=350,volume=0.6`, crackle(s, 23, 0.9998))),
    "core/forge.ogg": loop(10, -24, s => mix(
        shaped(`${noise(s, "brown", 24)},highpass=f=60,lowpass=f=1100,volume=2`, "0.6-0.4*cos(2*PI*t/5)"),
        crackle(s, 25, 0.99993))),
    "core/chimes.ogg": loop(16, -27, s => ringing(s, [
        [0.8, 0.8, 1047], [1.1, 0.5, 1319], [2.9, 0.7, 1568], [4.6, 0.6, 1175], [4.9, 0.9, 1760], [5.3, 0.4, 1319],
        [7.8, 0.7, 1047], [9.4, 0.5, 1760], [9.7, 0.8, 1568], [11.9, 0.6, 1319], [12.2, 0.7, 1175], [14.1, 0.5, 1568]
    ], CHIME)),
    "core/woods.ogg": loop(16, -26, s => mix(
        shaped(`${noise(s, "pink", 26)},lowpass=f=900`, "0.6+0.3*sin(2*PI*t/8)+0.1*sin(2*PI*t/3.2)"),
        shaped(`${noise(s, "pink", 27)},highpass=f=3000,volume=0.7`, "0.5-0.4*cos(2*PI*t/8)"),
        owl(s, [[5, 0.35], [5.7, 0.2], [6.05, 0.9]]))),
    "core/hum.ogg": loop(8, -28, s =>
        `aevalsrc='(0.6+0.2*sin(2*PI*t/4))*(0.5*sin(2*PI*220*t)+0.3*sin(2*PI*330.5*t)+0.15*sin(2*PI*441*t))':s=${RATE}:d=${s}`),
    "core/hammer.ogg": loop(8, -22, s => {
        const strokes = [1, 2, 3, 4, 5, 6, 7, 8].flatMap((at, i): Note[] =>
            [[at - 0.45, i % 2 ? 0.8 : 1, 1480], [at - 0.05, 0.3, 1510]]);
        return mix(ringing(s, strokes, ANVIL), ringing(s, strokes, [[0.09, 1.2, 35]]));
    })
};

function owl(seconds: number, hoots: [at: number, length: number][]): string {
    const calls = hoots.map(([at, length]) =>
        `between(t,${at},${at + length})*sin(PI*(t-${at})/${length})*(sin(2*PI*392*t)+0.15*sin(2*PI*784*t))`);
    return `aevalsrc='0.05*(${calls.join("+")})':s=${RATE}:d=${seconds}`;
}

const EFFECTS: { [name: string]: IPlaceholder } = {
    "core/bell.ogg": effect(-18, `${ringing(15, [
        [0.05, 1, 294], [2.05, 1, 294], [4.05, 1, 294], [6.05, 1, 294], [9.45, 0.9, 294]
    ], BELL)},afade=out:st=12.5:d=2.5`),
    "core/door_open.ogg": effect(-24, mix(
        ringing(1.4, [[0.02, 1, 900], [0.09, 0.7, 700]], [[1, 1, 45], [2.3, 0.6, 60]]),
        `aevalsrc='between(t,0.25,1.2)*sin(PI*(t-0.25)/0.95)*(2*mod((38+30*t)*t,1)-1)':s=${RATE}:d=1.4,` +
            "bandpass=f=850:width_type=q:w=4,bandpass=f=1200:width_type=q:w=1.5,volume=1.5")),
    "core/door_close.ogg": effect(-22, mix(
        ringing(0.9, [[0.05, 3, 85]], [[1, 1, 14], [1.9, 0.5, 22]]),
        shaped(`${noise(0.9, "brown", 30)},lowpass=f=1500,volume=2`, "exp(-30*max(0,t-0.05))*gte(t,0.05)"),
        ringing(0.9, [[0.16, 0.8, 1100]], [[1, 1, 50], [2.3, 0.6, 70]]))),
    "boot/bump.ogg": effect(-22, mix(
        ringing(0.6, [[0, 3, 95]], [[1, 1, 18], [1.7, 0.4, 25]]),
        shaped(`${noise(0.6, "brown", 31)},lowpass=f=700,volume=2`, "exp(-35*t)*(1-exp(-600*t))"))),
    "boot/shimmer.ogg": effect(-24, `${ringing(2.4, [
        [0, 0.5, 784], [0.12, 0.6, 988], [0.24, 0.7, 1175], [0.36, 0.8, 1568], [0.48, 0.9, 1976], [0.6, 1, 2349]
    ], CHIME)},tremolo=f=11:d=0.4,afade=out:st=1.6:d=0.8`),
    "boot/clue.ogg": effect(-22, `${ringing(1.8, [
        [0, 0.8, 659], [0.18, 0.9, 880], [0.36, 1, 1319]
    ], CHIME)},afade=out:st=1.2:d=0.6`)
};

export const PLACEHOLDER_SOUNDS: { [name: string]: IPlaceholder } = {...FOOTSTEPS, ...LOOPS, ...EFFECTS};

interface IFreeVoice {
    voice: string;
    pitch: number;
    tempo: number;
    color?: string;
}

const FREE_VOICES: { [cast: string]: IFreeVoice } = {
    "cast:woman_warm": {voice: "slt", pitch: 0.95, tempo: 0.95},
    "cast:woman_sharp": {voice: "slt", pitch: 1.22, tempo: 0.98},
    "cast:elder_raspy": {voice: "kal", pitch: 1.45, tempo: 0.92, color: "tremolo=f=7:d=0.4"},
    "cast:man_gruff": {voice: "rms", pitch: 0.82, tempo: 0.95},
    "cast:man_gentle": {voice: "awb", pitch: 1.05, tempo: 0.92},
    "cast:narrator": {voice: "kal16", pitch: 0.95, tempo: 0.95}
};

export function withoutTags(text: string): string {
    return text.replace(/\[[^\]]*\]/g, " ").replace(/\s+/g, " ").trim();
}

export function speech(cast: string, textFile: string): IPlaceholder {
    const {voice, pitch, tempo, color} = FREE_VOICES[cast];
    const filters = [
        `aresample=${RATE}`, `asetrate=${Math.round(RATE * pitch)}`, `aresample=${RATE}`, `atempo=${(tempo / pitch).toFixed(4)}`,
        ...(color ? [color] : [])
    ];
    return {loudness: SPEECH_LUFS, graph: `flite=voice=${voice}:textfile='${textFile}',${filters.join(",")}`};
}
