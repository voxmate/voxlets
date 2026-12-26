import {IExperience} from "../experience";
import {around} from "../Stage";

const HERE = {x: 0, y: 0};
const BAND: [sound: string, heading: number, volume: number][] = [["loops/guitar", 0, 1], ["loops/flute", 90, 0.8], ["loops/bass", 180, 1], ["loops/drum", 270, 0.9]];

export const turn: IExperience = {
    id: "turn",
    name: "Turn your head",
    about: "Four musicians stand around you. Swipe left or right to turn, or turn around with your phone in your hand. Each of them has to stay where they are.",
    seconds: 75,
    level: 1,
    isTurnable: true,
    rehearsedTurns: [[8, 45], [11, 45], [17, 45], [20, 45], [26, 45], [29, 45], [35, 45], [38, 45], [46, -90], [52, -90], [58, -90], [64, -90]],
    play(stage) {
        stage.you(0, 0);
        for (const [sound, heading, volume] of BAND)
            stage.loop(sound, {at: around(HERE, 2.2, heading), near: 1.6, volume});
    }
};
