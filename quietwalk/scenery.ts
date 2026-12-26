import {IWorldPoint} from "@voxmate/voxmate";
import {Part} from "./place";

export type Range = [from: number, to: number];

export interface ISpot extends IWorldPoint {
    share?: number;
    lateMs?: number;
}

export interface ILoudness {
    volume: number;
    near: number;
    far: number;
}

export interface IBed extends ILoudness {
    id: string;
    sound: string;
    spots: ISpot[];
    follows?: boolean;
    by?: { [part in Part]?: number };
    inRain?: number;
    inTheDry?: number;
}

export interface ICaller extends ILoudness {
    id: string;
    sounds: string[];
    spots: IWorldPoint[];
    every: Range;
    parts?: Part[];
    weather?: "dry" | "rain" | "dripping";
}

export interface ITraveller extends ILoudness {
    id: string;
    hums?: string;
    calls?: string[];
    way: IWorldPoint[];
    speed: number;
    rests: Range;
    parts: Part[];
    weather?: "dry";
}

const AROUND = 21;

const everySide: ISpot[] = [0, 1, 2].map(i => ({
    x: Math.round(AROUND * Math.sin(2 * Math.PI * i / 3)),
    y: Math.round(AROUND * Math.cos(2 * Math.PI * i / 3)),
    share: i / 3
}));

const scattered = (...spots: [x: number, y: number][]): ISpot[] => spots.map(([x, y], i) => ({x, y, share: i * 0.382 % 1}));

const at = (...spots: [x: number, y: number][]): IWorldPoint[] => spots.map(([x, y]) => ({x, y}));

const ALONG_THE_BEACH_MS = 1_300;

const breaking = (...spots: [x: number, y: number][]): ISpot[] => spots.map(([x, y], i) => ({x, y, lateMs: i * ALONG_THE_BEACH_MS}));

const NIGHT_ONLY = {morning: 0, afternoon: 0, evening: 0.45, night: 1};
const DAY_ONLY = {morning: 0.7, afternoon: 1, evening: 0.3, night: 0};

export const BEDS: IBed[] = [
    {id: "waves", sound: "shore/waves.ogg", spots: breaking([-62, 8], [-56, 38], [-52, 68], [-58, 98]), volume: 1, near: 9, far: 110, by: {night: 0.75}},
    {id: "sea", sound: "shore/sea.ogg", spots: scattered([-68, 25], [-68, 80]), volume: 0.6, near: 25, far: 170},
    {id: "wind", sound: "air/wind.ogg", spots: everySide, follows: true, volume: 0.4, near: 22, far: 60, by: {evening: 0.75, night: 0.6}},
    {id: "grass", sound: "air/grass.ogg", spots: scattered([2, 18], [22, 62], [-4, 78], [38, 30], [26, 190], [-12, 236], [-58, 236]), volume: 0.45, near: 6, far: 45, by: {evening: 0.7, night: 0.5}},
    {id: "leaves", sound: "wood/leaves.ogg", spots: scattered([-45, 118], [-14, 122], [-56, 148], [-27, 150], [2, 146], [-10, 166], [-42, 168]), volume: 0.6, near: 6, far: 50, by: {evening: 0.8, night: 0.6}},
    {id: "brook", sound: "stream/brook.ogg", spots: scattered([-54, 99], [-37, 99], [-23, 99], [-5, 99], [18, 99], [42, 99]), volume: 0.8, near: 3, far: 50},
    {id: "spring", sound: "stream/brook.ogg", spots: [{x: 43, y: 134, share: 0.55}], volume: 0.4, near: 2, far: 30},
    {id: "fountain", sound: "village/fountain.ogg", spots: [{x: -22, y: 202}], volume: 0.8, near: 4, far: 75},
    {id: "crickets", sound: "air/crickets.ogg", spots: scattered([-6, 30], [24, 48], [8, 82], [-18, 112], [20, 160], [-4, 232], [-56, 230], [22, 112]), volume: 0.3, near: 3, far: 40, by: NIGHT_ONLY, inRain: 0.1},
    {id: "grasshoppers", sound: "air/grasshoppers.ogg", spots: scattered([-4, 24], [14, 40], [32, 58], [6, 70], [30, 20]), volume: 0.3, near: 3, far: 35, by: DAY_ONLY, inRain: 0},
    {id: "cat", sound: "barn/purr.ogg", spots: [{x: -35.5, y: 251}], volume: 0.6, near: 0.9, far: 9},
    {id: "rain", sound: "rain/rain.ogg", spots: everySide, follows: true, volume: 0.6, near: 22, far: 60, inTheDry: 0},
    {id: "roof", sound: "rain/roof.ogg", spots: scattered([-34, 241], [-26, 241], [-34, 251], [-26, 251]), volume: 0.7, near: 5, far: 60, inTheDry: 0}
];

const BOUGHS = at([-48, 114], [-20, 118], [-60, 134], [-38, 142], [-14, 138], [4, 128], [-52, 160], [-24, 164], [6, 160], [-36, 126]);
const ROOFS = at([-50, 186], [-12, 184], [-48, 222], [-12, 220], [-30, 226]);

const takes = (name: string, count: number): string[] => Array.from({length: count}, (_, i) => `${name}_${i + 1}.ogg`);

export const CALLERS: ICaller[] = [
    {id: "robin", sounds: takes("wood/robin", 4), spots: BOUGHS, every: [5, 13], parts: ["morning", "afternoon"], weather: "dry", volume: 0.5, near: 7, far: 80},
    {id: "blackbird", sounds: takes("wood/blackbird", 5), spots: [...BOUGHS, ...ROOFS], every: [6, 14], parts: ["morning", "evening"], weather: "dry", volume: 0.65, near: 9, far: 100},
    {id: "tit", sounds: takes("wood/tit", 2), spots: BOUGHS, every: [11, 26], parts: ["morning", "afternoon"], weather: "dry", volume: 0.45, near: 7, far: 70},
    {id: "cuckoo", sounds: takes("wood/cuckoo", 1), spots: at([-66, 168], [12, 150], [30, 170]), every: [35, 80], parts: ["morning", "afternoon"], weather: "dry", volume: 0.7, near: 14, far: 140},
    {id: "pigeon", sounds: takes("wood/pigeon", 2), spots: [...BOUGHS.slice(0, 5), ...ROOFS], every: [16, 38], parts: ["morning", "afternoon", "evening"], volume: 0.6, near: 7, far: 70},
    {id: "woodpecker", sounds: takes("wood/woodpecker", 2), spots: BOUGHS, every: [18, 45], parts: ["morning", "afternoon"], weather: "dry", volume: 0.6, near: 9, far: 100},
    {id: "nightingale", sounds: takes("wood/nightingale", 5), spots: at([-36, 126], [-34, 128]), every: [4, 9], parts: ["night"], weather: "dry", volume: 0.7, near: 9, far: 100},
    {id: "owl", sounds: takes("wood/owl", 2), spots: at([-62, 162], [10, 166], [-8, 116], [20, 200]), every: [24, 60], parts: ["night"], volume: 0.7, near: 14, far: 150},
    {id: "sparrows", sounds: takes("village/sparrows", 3), spots: ROOFS, every: [4, 11], parts: ["morning", "afternoon"], weather: "dry", volume: 0.45, near: 5, far: 45},
    {id: "chime", sounds: takes("village/chime", 5), spots: at([-40, 212]), every: [6, 15], volume: 0.6, near: 4, far: 55},
    {id: "drip", sounds: takes("cave/drip", 5), spots: at([33, 121], [36, 134], [40, 122], [43, 128], [39, 135], [42, 132]), every: [0.7, 3.2], volume: 0.7, near: 2.5, far: 30},
    {id: "bucket", sounds: takes("barn/bucket", 4), spots: at([-25, 246]), every: [1.1, 2.6], weather: "dripping", volume: 0.7, near: 2, far: 25},
    {id: "creak", sounds: takes("barn/creak", 3), spots: at([-37, 240], [-23, 254], [-30, 255]), every: [9, 24], volume: 0.5, near: 3, far: 25},
    {id: "thunder", sounds: takes("rain/thunder", 2), spots: at([-68, 200], [-60, 262], [40, 262]), every: [28, 60], weather: "rain", volume: 0.8, near: 60, far: 400}
];

export const TRAVELLERS: ITraveller[] = [
    {id: "gull_north", calls: takes("shore/gull", 4), way: at([-66, 20], [-44, 60], [-62, 110]), speed: 7, rests: [6, 16], parts: ["morning", "afternoon", "evening"], volume: 0.55, near: 12, far: 110},
    {id: "gull_south", calls: takes("shore/gull", 4), way: at([-60, 92], [-36, 48], [-66, 4]), speed: 6, rests: [9, 24], parts: ["morning", "afternoon", "evening"], volume: 0.5, near: 12, far: 110},
    {id: "boat", hums: "shore/boat.ogg", way: at([-120, -60], [-104, 60], [-128, 190]), speed: 2.4, rests: [20, 50], parts: ["morning", "afternoon"], volume: 0.7, near: 24, far: 130},
    {id: "bee", hums: "air/bee.ogg", way: at([4, 36], [6, 39], [9, 37], [8, 33], [12, 31], [15, 35], [13, 40], [17, 44], [21, 41], [19, 36], [14, 38], [9, 41], [4, 36]), speed: 1.6, rests: [4, 15], parts: ["morning", "afternoon"], weather: "dry", volume: 0.35, near: 1.5, far: 18},
    {id: "lark", hums: "air/lark.ogg", way: at([10, 60], [26, 66], [34, 52], [20, 40], [8, 50], [10, 60]), speed: 1.2, rests: [18, 40], parts: ["morning", "afternoon"], weather: "dry", volume: 0.45, near: 10, far: 90}
];

export const HANDLING: { [thing: string]: { sounds: string[], volume: number } } = {
    fountain: {sounds: takes("village/pebble", 2), volume: 0.9},
    chime: {sounds: takes("village/chime", 5), volume: 1},
    pool: {sounds: takes("cave/pebble", 2), volume: 0.9}
};

export const ALL_SOUNDS: string[] = [...new Set([
    ...BEDS.map(({sound}) => sound),
    ...CALLERS.reduce<string[]>((all, {sounds}) => [...all, ...sounds], []),
    ...TRAVELLERS.reduce<string[]>((all, {hums, calls = []}) => [...all, ...(hums ? [hums] : calls)], []),
    ...Object.values(HANDLING).reduce<string[]>((all, {sounds}) => [...all, ...sounds], [])
])];
