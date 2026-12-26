import {IDaySpec, IPhaseSpec, ISoundSpec, IThingSpec, IWorldMapSpec, Segment} from "@voxmate/orc/spatial";

export type Part = "morning" | "afternoon" | "evening" | "night";

export interface IDestination {
    id: string;
    name: string;
    preposition: "on" | "in";
    spot: { x: number, y: number };
}

export const WALK_SPEED = 1.5;

export const START = {x: -30, y: 62, facing: 0};

export const BARN: Segment = [-38, 236, -22, 256];
const CAVE: Segment = [30, 118, 46, 138];

export const MAP: IWorldMapSpec = {
    name: "Open Fields",
    bounds: [-70, 0, 50, 270],
    floor: "grass",
    walls: [
        {id: "barn_south_west", line: [-38, 236, -32, 236], material: "wood"},
        {id: "barn_south_east", line: [-28, 236, -22, 236], material: "wood"},
        {id: "barn_east", line: [-22, 236, -22, 256], material: "wood"},
        {id: "barn_north_east", line: [-28, 256, -22, 256], material: "wood"},
        {id: "barn_north_west", line: [-38, 256, -32, 256], material: "wood"},
        {id: "barn_west", line: [-38, 236, -38, 256], material: "wood"},
        {id: "cave_south", line: [30, 118, 46, 118], material: "concrete"},
        {id: "cave_east", line: [46, 118, 46, 138], material: "concrete"},
        {id: "cave_north", line: [30, 138, 46, 138], material: "concrete"},
        {id: "cave_west_south", line: [30, 118, 30, 124.5], material: "concrete"},
        {id: "cave_west_north", line: [30, 131.5, 30, 138], material: "concrete"}
    ],
    doors: [],
    rooms: [
        {id: "barn", name: "Barn", rect: BARN, floor: "straw", ceilingHeight: 6},
        {id: "cave", name: "Cave", rect: CAVE, floor: "rock", ceilingHeight: 5}
    ],
    areas: [
        {id: "shore", name: "Shore", corners: [[-70, 0], [-12, 0], [-12, 93], [-70, 93]], floor: "sand"},
        {id: "shallows", name: "Shallows", corners: [[-70, 0], [-57, 0], [-51, 38], [-47, 68], [-53, 95], [-70, 95]], floor: "water"},
        {id: "meadow", name: "Meadow", corners: [[-12, 0], [50, 0], [50, 93], [-12, 93]]},
        {id: "stream", name: "Stream", corners: [[-70, 95], [50, 95], [50, 103], [-70, 103]], floor: "water"},
        {id: "bridge", name: "Old Bridge", corners: [[-33, 93.5], [-27, 93.5], [-27, 104.5], [-33, 104.5]], floor: "planks"},
        {id: "wood", name: "Wood", corners: [[-70, 106], [14, 106], [14, 172], [-70, 172]], floor: "leaves"},
        {id: "square", name: "Village Square", corners: [[-52, 180], [-8, 180], [-8, 224], [-52, 224]], floor: "cobbles"},
        {id: "basin", name: "Fountain Basin", corners: [[-24, 200], [-20, 200], [-20, 204], [-24, 204]], floor: "water"}
    ],
    landmarks: [
        {id: "tower", name: "Bell Tower", x: 2, y: 208, sound: "calls/bell.ogg", volume: 1, refDistance: 40, maxDistance: 400}
    ],
    marks: []
};

export const THINGS: IThingSpec[] = [
    {id: "fountain", name: "Fountain", x: -22, y: 202},
    {id: "chime", name: "Wind Chime", x: -40, y: 212},
    {id: "cat", name: "Cat", x: -35.5, y: 251},
    {id: "pool", name: "Pool", x: 42, y: 132}
];

export const DESTINATIONS: IDestination[] = [
    {id: "shore", name: "Shore", preposition: "on", spot: {x: -42, y: 62}},
    {id: "meadow", name: "Meadow", preposition: "in", spot: {x: 16, y: 46}},
    {id: "bridge", name: "Old Bridge", preposition: "on", spot: {x: -30, y: 99}},
    {id: "wood", name: "Wood", preposition: "in", spot: {x: -30, y: 140}},
    {id: "square", name: "Village Square", preposition: "in", spot: {x: -30, y: 204}},
    {id: "barn", name: "Barn", preposition: "in", spot: {x: -33, y: 248}},
    {id: "cave", name: "Cave", preposition: "in", spot: {x: 38, y: 129}}
];

const PART_MS = 4 * 60_000;
const NAMES: { [part in Part]: string } = {morning: "Morning", afternoon: "Afternoon", evening: "Evening", night: "Night"};

export const PARTS = Object.keys(NAMES) as Part[];

export const DAY: IDaySpec = {
    start: {},
    phases: PARTS.map((id): IPhaseSpec => ({id, name: NAMES[id], durationMs: PART_MS, walks: [], scenes: []}))
};

export const SOUNDS: ISoundSpec = {
    footsteps: {
        sand: "loops/steps_sand.ogg",
        grass: "loops/steps_grass.ogg",
        water: "loops/steps_water.ogg",
        planks: "loops/steps_planks.ogg",
        leaves: "loops/steps_leaves.ogg",
        cobbles: "loops/steps_cobbles.ogg",
        straw: "loops/steps_straw.ogg",
        rock: "loops/steps_rock.ogg"
    },
    bump: "calls/bump.ogg",
    bell: "calls/bell.ogg",
    bellLandmark: "tower"
};
