import {IDemo} from "../demo";
import {ExperienceActivity} from "./ExperienceActivity";
import {EXPERIENCES} from "./scenes";
import {WhereActivity} from "./WhereActivity";

export const soundDemos: readonly IDemo[] = [
    ...EXPERIENCES.map(experience => ({
        id: `sound/${experience.id}`,
        name: experience.name,
        about: experience.about,
        open: () => new ExperienceActivity(experience)
    })),
    {
        id: "sound/front-or-behind",
        name: "Front or behind?",
        about: "You hear a rattle, twenty times. Swipe up if it was in front of you, and down if it was behind you. Double-tap to hear it again.",
        open: () => new WhereActivity()
    }
];
