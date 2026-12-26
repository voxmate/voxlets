import {RouteFinder, WorldMap} from "@voxmate/orc/spatial";
import {expect, test} from "vitest";
import {DAY, DESTINATIONS, MAP, PARTS, SOUNDS, START, THINGS, WALK_SPEED} from "./place";

const map = new WorldMap(MAP);
const routes = new RouteFinder(map);
const NO_DOORS = () => false;
const REACH = 2;

const secondsFor = (meters: number) => meters / WALK_SPEED;
const far = (a: { x: number, y: number }, b: { x: number, y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

test("every named place can be walked to from every other one, and from the start", () => {
    for (const from of [START, ...DESTINATIONS.map(({spot}) => spot)])
        for (const {id, spot} of DESTINATIONS) {
            const result = routes.find(from, spot, NO_DOORS);
            expect(result.found, `${id} from ${from.x}, ${from.y}`).toBe(true);
            expect(result.route!.points[result.route!.points.length - 1]).toEqual(spot);
        }
});

test("each of them is where its name says", () => {
    for (const {id, name, spot} of DESTINATIONS)
        expect(map.placeAt(spot)).toEqual({id, name});
});

test("everything that can be used can be reached", () => {
    for (const {id, x, y} of THINGS) {
        const {route} = routes.find(START, {x, y}, NO_DOORS);
        expect(far(route!.points[route!.points.length - 1], {x, y}), id).toBeLessThan(REACH);
    }
});

test("it takes three to five minutes from one end to the other", () => {
    const longest = Math.max(...DESTINATIONS.map(({spot}) =>
        Math.max(...DESTINATIONS.map(other => routes.find(spot, other.spot, NO_DOORS).route!.lengthM))));
    const [west, south, , north] = MAP.bounds;
    const endToEnd = routes.find({x: west + 1, y: south + 1}, {x: 30, y: north - 1}, NO_DOORS).route!.lengthM;
    expect(secondsFor(longest)).toBeGreaterThan(120);
    expect(secondsFor(endToEnd)).toBeGreaterThan(180);
    expect(secondsFor(endToEnd)).toBeLessThan(300);
});

test("somebody who only walks straight on passes the bridge, the wood, the village and the barn", () => {
    const {route} = routes.find(START, {x: START.x, y: 262}, NO_DOORS);
    expect(route!.points).toHaveLength(1);
    const passed = Array.from({length: 200}, (_, meters) => map.placeAt({x: START.x, y: START.y + meters})?.id);
    expect([...new Set(passed)].filter(Boolean)).toEqual(["shore", "bridge", "wood", "square", "barn"]);
});

test("the ground sounds different in every kind of place, and there are steps for all of it", () => {
    const floors = DESTINATIONS.map(({spot}) => map.floorAt(spot));
    expect(new Set(floors).size).toBe(floors.length);
    for (const floor of [MAP.floor, ...[...MAP.rooms, ...MAP.areas].map(place => place.floor ?? MAP.floor)])
        expect(SOUNDS.footsteps).toHaveProperty(floor);
});

test("the day has the parts that the sounds know", () => {
    expect(DAY.phases.map(({id}) => id)).toEqual(PARTS);
});
