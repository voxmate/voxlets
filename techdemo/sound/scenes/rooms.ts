import {IExperience} from "../experience";
import {IRoom, Point, YOU} from "../Stage";

interface IStop {
    name: string;
    line: string;
    at: Point;
    speaker: number;
    room?: Pick<IRoom, "walls" | "ceiling"> & { size: Point };
}

export const SECONDS_EACH = 14.5;
export const CLAP_AT = 5.2;

export const STOPS: IStop[] = [
    {name: "cupboard", line: "room_cupboard", at: [0, 0], speaker: 0.45, room: {size: [1.4, 1.4], walls: "curtain", ceiling: 2.1}},
    {name: "living-room", line: "room_living_room", at: [200, 0], speaker: 1.6, room: {size: [5, 4], walls: "curtain", ceiling: 2.5}},
    {name: "hall", line: "room_hall", at: [400, 0], speaker: 3, room: {size: [14, 10], walls: "curtain", ceiling: 5}},
    {name: "cathedral", line: "room_cathedral", at: [600, 0], speaker: 5, room: {size: [26, 60], walls: "concrete", ceiling: 22}},
    {name: "outside", line: "room_outside", at: [800, 0], speaker: 3}
];

export const rooms: IExperience = {
    id: "rooms",
    name: "Rooms",
    about: "You hear the same clap and the same sentence in a cupboard, a living room, a big hall, a cathedral, and outside. Listen for how big each place is.",
    seconds: STOPS.length * SECONDS_EACH,
    play(stage) {
        stage.you(...STOPS[0].at);
        STOPS.forEach(({name, line, at: [x, y], speaker, room}, i) => {
            if (room) {
                const [width, length] = room.size;
                stage.room(name, {...room, from: [x - width / 2, y - length / 2], to: [x + width / 2, y + length / 2]});
            }
            const starts = i * SECONDS_EACH;
            const here = {at: [x, y + speaker] as Point, near: 1.9};
            if (i > 0)
                stage.after(starts, () => stage.jump(YOU, x, y));
            stage.after(starts + 0.8, () => stage.once(`voices/${line}`, here));
            stage.after(starts + 3.2, () => stage.once("calls/clap", {...here, volume: 0.7}));
            stage.after(starts + CLAP_AT, () => stage.once("calls/clap", {...here, volume: 0.7}));
            stage.after(starts + 7.4, () => stage.once("voices/room_sentence", here));
        });
    }
};
