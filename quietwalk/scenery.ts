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
    {id: "waves", sound: "loops/waves.ogg", spots: breaking([-62, 8], [-56, 38], [-52, 68], [-58, 98]), volume: 1, near: 15, far: 85, by: {night: 0.75}},
    {id: "sea", sound: "loops/sea.ogg", spots: [{x: -68, y: 52}], volume: 0.5, near: 25, far: 130},
    {id: "wind", sound: "loops/wind.ogg", spots: everySide, follows: true, volume: 0.15, near: 22, far: 60, by: {evening: 0.75, night: 0.6}},
    {id: "grass", sound: "loops/grass.ogg", spots: scattered([2, 18], [22, 62], [-4, 78], [38, 30], [28, 162], [24, 206], [-12, 240], [26, 250], [-54, 248]), volume: 0.8, near: 9, far: 32, by: {evening: 0.7, night: 0.5}},
    {id: "leaves", sound: "loops/leaves.ogg", spots: scattered([-45, 118], [-14, 122], [-56, 148], [-27, 150], [2, 146], [-10, 166], [-42, 168]), volume: 0.75, near: 11, far: 30, by: {evening: 0.8, night: 0.6}},
    {id: "brook", sound: "loops/brook.ogg", spots: scattered([-52, 99], [-36, 99], [-24, 99], [0, 99], [24, 99], [46, 99]), volume: 1, near: 7, far: 31},
    {id: "spring", sound: "loops/brook.ogg", spots: [{x: 43, y: 134, share: 0.55}], volume: 0.7, near: 4.5, far: 26},
    {id: "fountain", sound: "loops/fountain.ogg", spots: [{x: -22, y: 202}], volume: 0.9, near: 7, far: 60},
    {id: "crickets", sound: "loops/crickets.ogg", spots: scattered([-6, 34], [24, 52], [6, 84], [-18, 114], [20, 158], [-4, 232], [-56, 232], [20, 112]), volume: 0.6, near: 5, far: 34, by: NIGHT_ONLY, inRain: 0.1},
    {id: "grasshoppers", sound: "loops/grasshoppers.ogg", spots: scattered([0, 26], [16, 58], [34, 40], [28, 176]), volume: 0.7, near: 4, far: 24, by: DAY_ONLY, inRain: 0},
    {id: "cat", sound: "loops/purr.ogg", spots: [{x: -35.5, y: 251}], volume: 0.9, near: 1.2, far: 9},
    {id: "rain", sound: "loops/rain.ogg", spots: everySide, follows: true, volume: 0.45, near: 22, far: 60, inTheDry: 0},
    {id: "roof", sound: "loops/roof.ogg", spots: scattered([-34, 241], [-26, 241], [-34, 251], [-26, 251]), volume: 0.7, near: 5, far: 45, inTheDry: 0}
];

const BOUGHS = at([-48, 114], [-20, 118], [-60, 134], [-38, 142], [-14, 138], [4, 128], [-52, 160], [-24, 164], [6, 160], [-36, 126]);
const ROOFS = at([-50, 186], [-12, 184], [-48, 222], [-12, 220], [-30, 226]);

const takes = (name: string, count: number): string[] => Array.from({length: count}, (_, i) => `${name}_${i + 1}.ogg`);

export const CALLERS: ICaller[] = [
    {id: "robin", sounds: takes("calls/robin", 6), spots: BOUGHS, every: [5, 13], parts: ["morning", "afternoon"], weather: "dry", volume: 0.9, near: 11, far: 80},
    {id: "blackbird", sounds: takes("calls/blackbird", 7), spots: [...BOUGHS, ...ROOFS], every: [6, 14], parts: ["morning", "evening"], weather: "dry", volume: 1, near: 15, far: 100},
    {id: "tit", sounds: takes("calls/tit", 2), spots: BOUGHS, every: [11, 26], parts: ["morning", "afternoon"], weather: "dry", volume: 0.75, near: 12, far: 70},
    {id: "cuckoo", sounds: takes("calls/cuckoo", 1), spots: at([-66, 168], [12, 150], [30, 170]), every: [35, 80], parts: ["morning", "afternoon"], weather: "dry", volume: 0.9, near: 18, far: 140},
    {id: "pigeon", sounds: takes("calls/pigeon", 2), spots: [...BOUGHS.slice(0, 5), ...ROOFS], every: [16, 38], parts: ["morning", "afternoon", "evening"], volume: 0.8, near: 11, far: 70},
    {id: "woodpecker", sounds: takes("calls/woodpecker", 2), spots: BOUGHS, every: [18, 45], parts: ["morning", "afternoon"], weather: "dry", volume: 0.9, near: 14, far: 100},
    {id: "nightingale", sounds: takes("calls/nightingale", 5), spots: at([-36, 126], [-34, 128]), every: [4, 9], parts: ["night"], weather: "dry", volume: 1, near: 11, far: 100},
    {id: "owl", sounds: takes("calls/owl", 2), spots: at([-62, 162], [10, 166], [-8, 116], [20, 200]), every: [24, 60], parts: ["night"], volume: 0.7, near: 14, far: 150},
    {id: "sparrows", sounds: takes("calls/sparrows", 3), spots: ROOFS, every: [4, 11], parts: ["morning", "afternoon"], weather: "dry", volume: 0.7, near: 8, far: 45},
    {id: "chime", sounds: takes("calls/chime", 5), spots: at([-40, 212]), every: [6, 15], volume: 0.9, near: 8, far: 55},
    {id: "drip", sounds: takes("calls/drip", 5), spots: at([33, 121], [36, 134], [40, 122], [43, 128], [39, 135], [42, 132]), every: [0.7, 3.2], volume: 0.8, near: 3.5, far: 30},
    {id: "bucket", sounds: takes("calls/bucket", 4), spots: at([-25, 246]), every: [1.1, 2.6], weather: "dripping", volume: 0.9, near: 2, far: 25},
    {id: "creak", sounds: takes("calls/creak", 3), spots: at([-37, 240], [-23, 254], [-30, 255]), every: [9, 24], volume: 0.9, near: 4, far: 25},
    {id: "thunder", sounds: takes("calls/thunder", 2), spots: at([-68, 200], [-60, 262], [40, 262]), every: [28, 60], weather: "rain", volume: 0.45, near: 60, far: 400}
];

export const TRAVELLERS: ITraveller[] = [
    {id: "gull_north", calls: takes("calls/gull", 4), way: at([-66, 20], [-44, 60], [-62, 110]), speed: 7, rests: [6, 16], parts: ["morning", "afternoon", "evening"], volume: 0.8, near: 16, far: 110},
    {id: "gull_south", calls: takes("calls/gull", 4), way: at([-60, 92], [-36, 48], [-66, 4]), speed: 6, rests: [9, 24], parts: ["morning", "afternoon", "evening"], volume: 0.75, near: 16, far: 110},
    {id: "boat", hums: "loops/boat.ogg", way: at([-120, -60], [-104, 60], [-128, 190]), speed: 2.4, rests: [20, 50], parts: ["morning", "afternoon"], volume: 1, near: 45, far: 130},
    {id: "bee", hums: "loops/bee.ogg", way: at([4, 36], [6, 39], [9, 37], [8, 33], [12, 31], [15, 35], [13, 40], [17, 44], [21, 41], [19, 36], [14, 38], [9, 41], [4, 36]), speed: 1.6, rests: [4, 15], parts: ["morning", "afternoon"], weather: "dry", volume: 0.7, near: 2.5, far: 18},
    {id: "lark", hums: "loops/lark.ogg", way: at([10, 60], [26, 66], [34, 52], [20, 40], [8, 50], [10, 60]), speed: 1.2, rests: [18, 40], parts: ["morning", "afternoon"], weather: "dry", volume: 0.7, near: 14, far: 90}
];

export const HANDLING: { [thing: string]: { sounds: string[], volume: number } } = {
    fountain: {sounds: takes("calls/pebble", 2), volume: 0.9},
    chime: {sounds: takes("calls/chime", 5), volume: 1},
    pool: {sounds: takes("calls/cave_pebble", 2), volume: 0.9}
};

export const ALL_SOUNDS: string[] = [...new Set([
    ...BEDS.map(({sound}) => sound),
    ...CALLERS.reduce<string[]>((all, {sounds}) => [...all, ...sounds], []),
    ...TRAVELLERS.reduce<string[]>((all, {hums, calls = []}) => [...all, ...(hums ? [hums] : calls)], []),
    ...Object.values(HANDLING).reduce<string[]>((all, {sounds}) => [...all, ...sounds], [])
])];
