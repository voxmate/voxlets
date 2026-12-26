import {IExperience} from "../experience";
import {bench} from "./bench";
import {cafe} from "./cafe";
import {close} from "./close";
import {door} from "./door";
import {path} from "./path";
import {rooms} from "./rooms";
import {tooMuch} from "./tooMuch";
import {turn} from "./turn";

export const EXPERIENCES: readonly IExperience[] = [path, bench, close, door, rooms, turn, cafe, tooMuch];
