import {Activity} from "@voxmate/orc/orc";
import {Board} from "./Board";
import {Letters} from "./Letters";
import {LongList} from "./LongList";
import {NumberPad} from "./NumberPad";
import {PadUnderFinger} from "./PadUnderFinger";
import {Slider} from "./Slider";
import {ThreeButtons} from "./ThreeButtons";
import type {ITouchResult} from "./TouchDemo";
import {TownMap} from "./TownMap";

export type {ITouchResult} from "./TouchDemo";

export interface ITouchDemo {
    id: string;
    name: string;
    about: string;
    open(): Activity<ITouchResult>;
}

export const touchDemos: ITouchDemo[] = [
    {id: "three-buttons", name: "Three buttons", about: "Find a button by ear, and press it.", open: () => new ThreeButtons()},
    {id: "number-pad", name: "Number pad", about: "Which is surer: lifting the finger, or a double-tap?", open: () => new NumberPad()},
    {id: "letters", name: "Letters", about: "A computer keyboard on its side, and the alphabet in rows of five.", open: () => new Letters()},
    {id: "board", name: "Board", about: "Find a square among 81, and find it again.", open: () => new Board()},
    {id: "slider", name: "Slider", about: "Set a beat and a loudness that you hear at once.", open: () => new Slider()},
    {id: "long-list", name: "Long list", about: "Drag through 40 cities, then swipe through them.", open: () => new LongList()},
    {id: "map", name: "Map", about: "Find your way through a town by ticks and vibration.", open: () => new TownMap()},
    {id: "pad-under-finger", name: "The pad comes to you", about: "Wherever your finger lands is the 5.", open: () => new PadUnderFinger()}
];
