import {ILineSpec, ISceneSpec} from "@voxmate/orc/spatial";
import {IClue, IInspection, IQuestion, IStory, ISuspect} from "./story";
import {WORLD_TUNING} from "./tuning";
import map from "./world.json";

type Act = "act1" | "act2";
type Said = [speaker: string, text: string];

const MORNING_AND_NOON: Act = "act1";
const DUSK_AND_NIGHT: Act = "act2";

function lines(act: Act, id: string, said: Said[]): ILineSpec[] {
    return said.map(([speaker, text], i) => {
        const name = `${id}_${i + 1}`;
        return {id: name, speaker, text, recording: `voices/${act}/${name}.ogg`};
    });
}

type SceneText = Pick<ISceneSpec, "id" | "at" | "cast"> & { act: Act, said: Said[], keyLine: number, cover: Said[] };

function secretScene({id, at, cast, act, said, keyLine, cover}: SceneText): ISceneSpec {
    return {
        id, at, cast,
        requiresHidden: true,
        lines: lines(act, id, said),
        cover: lines(act, `${id}_cover`, cover),
        clue: {id, line: `${id}_${keyLine}`}
    };
}

const oneCup = secretScene({
    id: "one_cup", at: 35_000, act: MORNING_AND_NOON,
    cast: {marta: "tavern_marta", garrick: "tavern_garrick"},
    said: [
        ["garrick", "[quietly] Say it plainly, Marta. How much did you pour him?"],
        ["marta", "[defensive] Less than they'll say I did."],
        ["garrick", "They pulled him out of the Fountain at first light. They'll say plenty."],
        ["marta", "[sighs] One cup of mine and a pull from his own flask, and by eleven he couldn't stand. I had a full room till the bell. I never saw who took him home."],
        ["garrick", "[grimly] Nobody took him home."],
        ["marta", "I've seen that man drink six and climb his tower whistling. [uneasy] One cup, Garrick."],
        ["garrick", "Then keep that behind this window. A drunk who drowns is a sad thing. A drunk from your Tavern is the end of you."]
    ],
    keyLine: 4,
    cover: [
        ["marta", "[brightly] Another log on the fire, Garrick? It's a cold one."],
        ["garrick", "It is. Cold for the time of year."],
        ["marta", "Fog by noon, I shouldn't wonder."]
    ]
});

const emptyShelf = secretScene({
    id: "empty_shelf", at: 35_000, act: MORNING_AND_NOON,
    cast: {sorrel: "cottage_sorrel", isolde: "cottage_isolde"},
    said: [
        ["isolde", "[impatient] My usual, Sorrel, and quickly. I have not slept."],
        ["sorrel", "[coughs] Nobody has, my lady. Not after this morning."],
        ["isolde", "What is this? This is the weak one."],
        ["sorrel", "The strong draught's gone, my lady. You'll have to open this one yourself. These hands can't pull a cork."],
        ["isolde", "Gone? There was a full bottle on that shelf on Sunday."],
        ["sorrel", "There was. Then there was an order on my step, with the coin on top. So I filled it. I always do."],
        ["isolde", "[coldly] An order from whom?"],
        ["sorrel", "[quietly] I'd sooner not say, with the bell-ringer lying cold. Good day to you, my lady."]
    ],
    keyLine: 4,
    cover: [
        ["sorrel", "[cheerfully] And a spoon of honey for the throat, my lady."],
        ["isolde", "How very kind."],
        ["sorrel", "The chimes say rain. They're never wrong, my chimes."]
    ]
});

const lateStroke = secretScene({
    id: "late_stroke", at: 35_000, act: MORNING_AND_NOON,
    cast: {garrick: "archway_garrick", sorrel: "archway_sorrel"},
    said: [
        ["sorrel", "[out of breath] You've stopped hammering. You only stop when something's wrong."],
        ["garrick", "Did you hear it last night? Midnight?"],
        ["sorrel", "I'm old, Garrick, not deaf. Twelve strokes."],
        ["garrick", "Eleven, and then a twelfth. [quietly] It hung back, like a foot feeling for a stair."],
        ["sorrel", "The man had been drinking. That's all it was."],
        ["garrick", "[firmly] Thirty years, and he never once dragged the last stroke. Whoever rang midnight, it wasn't Tobias."],
        ["sorrel", "[whispers] Then where was Tobias?"],
        ["garrick", "[grimly] I don't like to think where Tobias was."]
    ],
    keyLine: 6,
    cover: [
        ["garrick", "Horseshoes, then. Four of them."],
        ["sorrel", "Four's the usual number, for a horse."],
        ["garrick", "[gruffly] It is."]
    ]
});

const burnedPage = secretScene({
    id: "burned_page", at: 36_000, act: MORNING_AND_NOON,
    cast: {isolde: "hall_isolde", marta: "hall_guest"},
    said: [
        ["marta", "I'll put your basket here, my lady. [hesitates] They say Tobias came up this road, the day before he died."],
        ["isolde", "They say a great deal at your Tavern."],
        ["marta", "He paid me everything he owed that night. In new crowns, my lady."],
        ["isolde", "[coldly] Very well. He had found something in the parish register, and he meant to read it out in church."],
        ["isolde", "I paid him to burn a page, and he burned it. Why would I want him dead after that?"],
        ["marta", "[quietly] Whose page was it?"],
        ["isolde", "[sharply] It is ash now, and you will leave it so. Good day, Marta."]
    ],
    keyLine: 5,
    cover: [
        ["isolde", "The pears were excellent, Marta."],
        ["marta", "[politely] I'm glad, my lady. It's been a good year for pears."],
        ["isolde", "There is a wind today. I do believe the leaves are turning."]
    ]
});

const greyMare = secretScene({
    id: "grey_mare", at: 35_000, act: DUSK_AND_NIGHT,
    cast: {sorrel: "fountain_sorrel", marta: "fountain_marta"},
    said: [
        ["sorrel", "[out of breath] Stay with me a moment. I can't look at that water alone."],
        ["marta", "You're shaking, Sorrel. What is it?"],
        ["sorrel", "[voice breaking] It was mine, what he drank. My strong draught was in that flask. I'd know the smell of it anywhere."],
        ["marta", "Who did you sell it to?"],
        ["sorrel", "I never saw a face. The order came from the Manor, for the grey mare."],
        ["marta", "Sorrel, they sold that mare in spring."],
        ["sorrel", "[gasps] Sold? [whispers] Then who ordered a sleeping draught for her?"],
        ["marta", "[whispers] Somebody who didn't want you to ask who would be sleeping."]
    ],
    keyLine: 6,
    cover: [
        ["sorrel", "[sighs] It's the evenings I notice. They draw in."],
        ["marta", "I'll bring you some soup later."],
        ["sorrel", "You're a good girl, Marta."]
    ]
});

const gardenGate = secretScene({
    id: "garden_gate", at: 24_000, act: DUSK_AND_NIGHT,
    cast: {isolde: "hall_isolde", ambrose: "hall_guest"},
    said: [
        ["ambrose", "[softly] I've brought the lamp oil, my lady."],
        ["isolde", "Put it there. I slept badly last night, Ambrose."],
        ["ambrose", "I'm sorry to hear it, my lady."],
        ["isolde", "Midnight struck, and then I heard the garden gate. That was you, Ambrose?"],
        ["ambrose", "[hesitates] It was. The hinge wants oil. I'm sorry if it woke you."],
        ["isolde", "I was awake. So if anybody asks, I can say where you were, and you can say where I was."],
        ["ambrose", "[quietly] That's kind of you, my lady."],
        ["isolde", "It is not kindness. It is common sense."]
    ],
    keyLine: 4,
    cover: [
        ["ambrose", "The late roses want cutting back, my lady."],
        ["isolde", "Then cut them back."],
        ["ambrose", "[gently] I'll see to it before the frost."]
    ]
});

const hammer = secretScene({
    id: "hammer", at: 35_000, act: DUSK_AND_NIGHT,
    cast: {garrick: "tavern_garrick", marta: "tavern_marta"},
    said: [
        ["marta", "People are asking where you were, Garrick. You and Tobias had words that day."],
        ["garrick", "[annoyed] I was at my anvil. Where else would I be?"],
        ["marta", "[chuckles] Oh, I know. Ten till midnight, your hammer never stopped. I should know, I was cursing it."],
        ["garrick", "[chuckles] Cursing it, were you? [sighs] I was hammering so I wouldn't have to think."],
        ["marta", "About what?"],
        ["garrick", "[quietly] About a man who rang that bell for thirty years, and me shouting at him over a bill."],
        ["marta", "[softly] Drink up. It's on the house tonight."]
    ],
    keyLine: 3,
    cover: [
        ["marta", "Same again?"],
        ["garrick", "Same again."],
        ["marta", "Mind the step on your way out. The lamp's low."]
    ]
});

const lordsSon = secretScene({
    id: "lords_son", at: 30_000, act: DUSK_AND_NIGHT,
    cast: {ambrose: "garden_bench"},
    said: [
        ["ambrose", "[softly] There. That's the last of the roses covered."],
        ["ambrose", "[sighs] You'd have laughed, Tobias. All my life I've clipped another family's hedges, and they were mine."],
        ["ambrose", "You found it in the register, and you shook my hand. You said you'd read it out on Sunday."],
        ["ambrose", "[whispers] A lord's son, you told me. [voice breaking] Then you sold my name for fifty crowns."],
        ["ambrose", "[quietly] You never even asked me for fifty-one."],
        ["ambrose", "[sighs] It's nearly time. Somebody has to ring it."]
    ],
    keyLine: 4,
    cover: [
        ["ambrose", "[startled] Oh. I didn't hear you on the gravel."],
        ["ambrose", "[gently] Mind the thorns. They're hard to see after dark."],
        ["ambrose", "There'll be frost by morning."]
    ]
});

const CLUES: IClue[] = [
    {
        id: "one_cup", name: "One cup", key: true,
        phase: "morning", scene: "one_cup", where: "Tavern, by the back window", place: "tavern", listenAt: "listen_tavern",
        note: "Marta says that Tobias had one cup of hers and a drink from his own flask, and could not stand by eleven. " +
            "She had a full room until the midnight bell, and did not see who took him home."
    },
    {
        id: "empty_shelf", name: "The empty shelf", key: false,
        phase: "morning", scene: "empty_shelf", where: "Herbalist Cottage", place: "cottage", listenAt: "listen_cottage",
        note: "Sorrel has sold her strongest sleeping draught. Her hands are too weak to pull a cork."
    },
    {
        id: "late_stroke", name: "The late stroke", key: true,
        phase: "noon", scene: "late_stroke", where: "Blacksmith, by the archway", place: "blacksmith",
        listenAt: "listen_blacksmith",
        note: "The last stroke came late at midnight. Garrick says that Tobias never rang it late in thirty years, " +
            "so somebody else rang that bell."
    },
    {
        id: "burned_page", name: "The burned page", key: false,
        phase: "noon", scene: "burned_page", where: "Manor hall, garden doors open", place: "hall", listenAt: "listen_hall",
        note: "Lady Isolde paid Tobias to burn a page of the parish register. He had done it before he died, " +
            "so she had no reason to harm him."
    },
    {
        id: "grey_mare", name: "The grey mare", key: true,
        phase: "dusk", scene: "grey_mare", where: "Beside the Fountain", place: "square", listenAt: "listen_fountain",
        note: "The sleeping draught was in Tobias's flask. The order for it came from the Manor, for a grey mare " +
            "that was sold in spring."
    },
    {
        id: "garden_gate", name: "The garden gate", key: false,
        phase: "dusk", scene: "garden_gate", where: "Manor hall, garden doors open", place: "hall", listenAt: "listen_hall",
        note: "Lady Isolde heard Ambrose come in through the garden gate, just after midnight had struck."
    },
    {
        id: "hammer", name: "The hammer", key: false,
        phase: "night", scene: "hammer", where: "Tavern, by the back window", place: "tavern", listenAt: "listen_tavern",
        note: "Marta heard Garrick's hammer from ten until midnight, without a break."
    },
    {
        id: "lords_son", name: "A lord's son", key: true,
        phase: "night", scene: "lords_son", where: "Manor garden", place: "garden", listenAt: "listen_garden",
        note: "Ambrose is the old lord's son. Tobias knew it, promised to tell everybody, and sold the secret for fifty crowns."
    }
];

const SUSPECTS: ISuspect[] = [
    {
        id: "marta", name: "Marta", voice: "cast:woman_warm", description: "the innkeeper",
        greeting: lines(MORNING_AND_NOON, "marta_greeting", [
            ["marta", "[warmly] Come in, love. Forgive the long faces. We lost our bell-ringer in the night."]
        ])[0]
    },
    {
        id: "garrick", name: "Garrick", voice: "cast:man_gruff", description: "the blacksmith",
        greeting: lines(MORNING_AND_NOON, "garrick_greeting", [
            ["garrick", "[gruffly] If it's shoeing, it can wait. If it's about Tobias, be quick."]
        ])[0]
    },
    {
        id: "isolde", name: "Lady Isolde", voice: "cast:woman_sharp", description: "of the Manor",
        greeting: lines(MORNING_AND_NOON, "isolde_greeting", [
            ["isolde", "[coldly] You may have two minutes."]
        ])[0]
    },
    {
        id: "sorrel", name: "Sorrel", voice: "cast:elder_raspy", description: "the herbalist",
        greeting: lines(MORNING_AND_NOON, "sorrel_greeting", [
            ["sorrel", "[coughs] Ah, a visitor. Speak up, child, and don't touch the blue jars."]
        ])[0]
    },
    {
        id: "ambrose", name: "Ambrose", voice: "cast:man_gentle", description: "the groundskeeper",
        greeting: lines(MORNING_AND_NOON, "ambrose_greeting", [
            ["ambrose", "[softly] Good day to you. It's a sad one, but the garden doesn't know that."]
        ])[0]
    }
];

function ask(suspect: string, id: string, question: string, answers: string[], clue?: string): IQuestion {
    const act = clue !== undefined && CLUES.some(({id, phase}) => id === clue && (phase === "dusk" || phase === "night"))
        ? DUSK_AND_NIGHT : MORNING_AND_NOON;
    const name = `${suspect}_${id}`;
    return {
        id: name, suspect, question, answer: lines(act, name, answers.map(text => [suspect, text])),
        ...(clue !== undefined && {clue})
    };
}

const QUESTIONS: IQuestion[] = [
    ask("marta", "tobias", "Did you know Tobias well?", [
        "Everybody did. He rang us awake, and he rang us to bed. [sighs] One cup every evening, and he always put his chair back."
    ]),
    ask("marta", "midnight", "Where were you at midnight?", [
        "Here, with a full room. Thirty people heard that bell with me, and every one of them wanted another drink."
    ]),
    ask("marta", "stand", "I heard that he could barely stand when he left.", [
        "[whispers] Keep your voice down. He could barely stand when he left, and I'm the one who poured.",
        "[sighs] But one cup never did that to Tobias. Ask Sorrel what does."
    ], "one_cup"),
    ask("marta", "crowns", "What did Tobias pay you with?", [
        "New crowns, the kind you only see at the Manor. I counted them twice, and I wish I hadn't."
    ], "burned_page"),
    ask("marta", "mare", "Are you sure that the grey mare was sold?", [
        "I was at the fair when she went. Ambrose held her rope, and he cried like a child. [quietly] Everybody at the Manor knew."
    ], "grey_mare"),
    ask("marta", "hammer", "Can you swear that Garrick was at his anvil?", [
        "On my mother's ladle. Ten till midnight, and not one breath between."
    ], "hammer"),

    ask("garrick", "tobias", "How did you get on with Tobias?", [
        "I mended his bell, and he rang it. [pause] We got on."
    ]),
    ask("garrick", "midnight", "Where were you at midnight?", [
        "At the anvil. Ask anybody who was trying to sleep."
    ]),
    ask("garrick", "home", "Did you see who took Tobias home?", [
        "I was at the forge. [quietly] If I'd seen him, I'd have carried him myself."
    ], "one_cup"),
    ask("garrick", "stroke", "How can you be sure that it wasn't Tobias who rang?", [
        "You hear a man walk for thirty years, you know his step. [quietly] Listen for yourself. It still comes late."
    ], "late_stroke"),
    ask("garrick", "ringer", "Who rings the bell now?", [
        "Ambrose took the rope this morning. Nobody asked him to."
    ], "late_stroke"),
    ask("garrick", "quarrel", "What did you and Tobias quarrel about?", [
        "[annoyed] He owed me for mending that bell, and I told him so.",
        "[quietly] Thirty years he rang it, and I shouted at him on his last day."
    ], "hammer"),

    ask("isolde", "tobias", "What did you think of Tobias?", [
        "He was punctual. One does not think further about a bell."
    ]),
    ask("isolde", "midnight", "Where were you at midnight?", [
        "In my own house, with the lamp lit. Where else would I be?"
    ]),
    ask("isolde", "sleep", "Why do you need a sleeping draught?", [
        "Because I do not sleep. [impatient] And she gave me the weak one."
    ], "empty_shelf"),
    ask("isolde", "name", "Whose name was on the page?", [
        "[sharply] A child of my father's, whom nobody had ever mentioned to me.",
        "I did not ask for the name. I paid so that I would never have to know it."
    ], "burned_page"),
    ask("isolde", "gate", "What did you hear after midnight?", [
        "The bell, and then the gate, and then boots on the gravel. Ambrose has walked that path for twenty years. One knows."
    ], "garden_gate"),

    ask("sorrel", "tobias", "Did you know Tobias?", [
        "I gave him syrup for his chest every winter. He paid me in gossip, and it was good gossip."
    ]),
    ask("sorrel", "poison", "Could somebody have poisoned him?", [
        "[laughs] Look at me like that, would you? Child, I'd have needed somebody to open the bottle for me."
    ]),
    ask("sorrel", "draught", "What would make a man fall down after one cup?", [
        "[quietly] A sleeping draught. A strong one, in something sweet. He'd never taste it."
    ], "one_cup"),
    ask("sorrel", "buyer", "Who bought the strong draught?", [
        "It was an order on my step, written out neatly, with the coin on top. [quietly] I don't like to say where it was from."
    ], "empty_shelf"),
    ask("sorrel", "drink", "Did the midnight bell sound wrong to you?", [
        "I told Garrick it was the drink. I've been telling myself the same ever since."
    ], "late_stroke"),
    ask("sorrel", "order", "What did the order for the mare look like?", [
        "Small round letters, very tidy. A kind hand, I thought. [voice breaking] I thought it was a kind hand."
    ], "grey_mare"),

    ask("ambrose", "tobias", "Did you know Tobias?", [
        "He was kind to me. [pause] He used to call down from the tower and ask how the roses were."
    ]),
    ask("ambrose", "midnight", "Where were you at midnight?", [
        "Coming home. Her ladyship heard me at the gate."
    ]),
    ask("ambrose", "bell", "Who rings the bell now?", [
        "[softly] I've rung it ever since, because somebody has to. [sighs] The village shouldn't wake to silence as well."
    ], "late_stroke"),
    ask("ambrose", "mare", "Who would order a sleeping draught for the grey mare?", [
        "[pause] The mare. [quietly] I looked after her for eleven years. I expect somebody forgot that she was gone."
    ], "grey_mare"),
    ask("ambrose", "gate", "Where were you when midnight struck?", [
        "On the path. [pause] You don't notice where you are, on a path you know."
    ], "garden_gate"),
    ask("ambrose", "son", "You are the old lord's son.", [
        "[whispers] He read it to me by candlelight. He said, you'll never have to kneel in that garden again.",
        "[voice breaking] I was so happy that I forgot to ask him to write it down."
    ], "lords_son")
];

function look(id: string, name: string, x: number, y: number, act: Act, text: string): IInspection {
    return {id, name, x, y, lines: lines(act, `look_${id}`, [["narrator", text]])};
}

const THINGS: IInspection[] = [
    look("water", "Village Fountain", 0, 0, MORNING_AND_NOON,
        "The water is not even knee-deep. Somebody has laid one white rose on the rim."),
    look("shelf", "Medicine shelf", 24.5, -17, MORNING_AND_NOON,
        "There is one gap on the shelf, the size of a bottle. The dust around it is fresh."),
    look("slate", "Slate on the wall", -25.5, -12, MORNING_AND_NOON,
        "One bell mended, says the slate, and under it a sum. Somebody has wiped the sum away, but not the name."),
    look("labels", "Rose labels", 17, 31.5, MORNING_AND_NOON,
        "Every rose has its own label, in small round letters. Somebody loves this garden.")
];

const AGAIN = lines(DUSK_AND_NIGHT, "ending_again", [
    ["narrator", "The last stroke comes late. It is the same morning again, and only you remember."]
])[0];

function wrongEnding(suspect: string, said: Said[]) {
    const id = `wrong_${suspect}`;
    return {id, solved: false, lines: [...lines(DUSK_AND_NIGHT, id, said), AGAIN], bellBefore: AGAIN.id};
}

export const STORY: IStory = {
    map: map as IStory["map"],
    tuning: WORLD_TUNING,

    day: {
        start: {
            marta: "tavern_marta", garrick: "tavern_garrick", isolde: "hall_fireside",
            sorrel: "cottage_sorrel", ambrose: "church_rope"
        },
        phases: [
            {
                id: "morning", name: "Morning", durationMs: 90_000,
                walks: [
                    {villager: "isolde", at: 1_000, to: "cottage_isolde"},
                    {villager: "ambrose", at: 4_000, to: "garden_roses"},
                    {villager: "ambrose", at: 70_000, to: "church_rope"}
                ],
                scenes: [oneCup, emptyShelf]
            },
            {
                id: "noon", name: "Noon", durationMs: 90_000,
                walks: [
                    {villager: "isolde", at: 1_000, to: "hall_isolde"},
                    {villager: "marta", at: 1_000, to: "hall_guest"},
                    {villager: "garrick", at: 3_000, to: "archway_garrick"},
                    {villager: "sorrel", at: 3_000, to: "archway_sorrel"},
                    {villager: "ambrose", at: 5_000, to: "churchyard"},
                    {villager: "ambrose", at: 76_000, to: "church_rope"}
                ],
                scenes: [lateStroke, burnedPage]
            },
            {
                id: "dusk", name: "Dusk", durationMs: 90_000,
                walks: [
                    {villager: "ambrose", at: 1_000, to: "hall_guest"},
                    {villager: "garrick", at: 2_000, to: "anvil"},
                    {villager: "marta", at: 3_000, to: "fountain_marta"},
                    {villager: "sorrel", at: 5_000, to: "fountain_sorrel"},
                    {villager: "ambrose", at: 68_000, to: "church_rope"}
                ],
                scenes: [greyMare, gardenGate]
            },
            {
                id: "night", name: "Night", durationMs: 90_000,
                walks: [
                    {villager: "garrick", at: 1_000, to: "tavern_garrick"},
                    {villager: "marta", at: 2_000, to: "tavern_marta"},
                    {villager: "isolde", at: 3_000, to: "hall_fireside"},
                    {villager: "ambrose", at: 4_000, to: "garden_bench"},
                    {villager: "sorrel", at: 5_000, to: "cottage_sorrel"},
                    {villager: "ambrose", at: 74_000, to: "church_rope"}
                ],
                scenes: [hammer, lordsSon]
            }
        ]
    },

    sounds: {
        footsteps: {
            grass: "boot/steps_grass.ogg", leaves: "boot/steps_leaves.ogg", cobbles: "boot/steps_cobbles.ogg",
            planks: "boot/steps_planks.ogg", stone: "boot/steps_stone.ogg", dirt: "boot/steps_dirt.ogg",
            gravel: "boot/steps_gravel.ogg", water: "boot/steps_water.ogg"
        },
        doorOpen: "core/door_open.ogg",
        doorClose: "core/door_close.ogg",
        bump: "boot/bump.ogg",
        bell: "core/bell.ogg",
        bellLandmark: "church"
    },
    extraSounds: ["boot/shimmer.ogg", "boot/clue.ogg", "core/hum.ogg", "core/hammer.ogg"],

    voices: {narrator: "cast:narrator"},
    suspects: SUSPECTS,
    things: THINGS,
    clues: CLUES,
    questions: QUESTIONS,

    culprit: "ambrose",
    decidingClue: "late_stroke",
    keyCluesNeeded: 3,
    accusationPlaces: ["square", "basin", "hall", "garden"],
    changingPlace: "woods",

    start: "woods_clearing",
    introduction: lines(MORNING_AND_NOON, "introduction", [
        ["narrator", "[calm] Dawn. The fountain runs, the bell has rung, and Tobias the bell-ringer is dead."],
        ["narrator", "You are in the Whispering Woods, above the village. The people down there will talk to you, and they will not tell you everything."],
        ["narrator", "But the Woods can lend you another shape. Nobody sees a Wisp. Stand by a window, and listen."],
        ["narrator", "Four bells make a day. When it is over, the same day begins again, and only you remember it."]
    ]),
    firstChange: lines(MORNING_AND_NOON, "first_change", [
        ["narrator", "[softly] You let go of your weight, and of your name. Nobody can see you now. Go and listen."],
        ["narrator", "No door will open for you like this. Come back to the Woods when you want to be a person again."]
    ]),
    accusation: lines(DUSK_AND_NIGHT, "accusation", [
        ["narrator", "The whole village comes together. The water runs, and nobody speaks. Say the name."]
    ])[0],

    endings: {
        solved: {
            id: "solved", solved: true, bellBefore: "solved_2",
            lines: lines(DUSK_AND_NIGHT, "solved", [
                ["narrator", "You turn to Ambrose, and you ask him to ring the bell. Just once more, so that everybody can hear it."],
                ["garrick", "[quietly] There. The last one. It's late."],
                ["marta", "[whispers] Like it was on the night he died."],
                ["ambrose", "[softly] He always said I pulled like a man who was sorry."],
                ["ambrose", "[voice breaking] He promised me my name, and he sold it. I wanted him to know what that was like. To have nobody hear you."],
                ["ambrose", "[crying] He could hardly stand, and he asked me if I was cold. That's the last thing he said."],
                ["isolde", "[quietly] I never asked whose name it was. I should have asked."],
                ["narrator", "They lead him past the roses. He asks Marta to cover them if it freezes, and she says that she will."],
                ["narrator", "The next morning comes with no bell at all. It is very quiet, and it is a new day."]
            ])
        },
        notProven: {
            id: "not_proven", solved: false, bellBefore: AGAIN.id,
            lines: [...lines(DUSK_AND_NIGHT, "not_proven", [
                ["narrator", "You say his name. Ambrose looks at his hands."],
                ["isolde", "[coldly] Nonsense. He came in by my gate after midnight had struck. Tobias was still ringing."],
                ["garrick", "[gruffly] Then it can't have been him. Nobody drowns a man who's up a tower."],
                ["ambrose", "[softly] Thank you, my lady."],
                ["narrator", "Something about that bell will not leave you alone. But you cannot prove it, and the light is going."]
            ]), AGAIN]
        },
        wrong: {
            marta: wrongEnding("marta", [
                ["narrator", "Everybody looks at Marta, and at the cup in her hand."],
                ["marta", "[voice breaking] I had thirty people in my room till the bell. Ask them. Ask any of them!"],
                ["narrator", "Nobody asks. They have nailed the Tavern shut before they think of counting who was in it."]
            ]),
            garrick: wrongEnding("garrick", [
                ["narrator", "They take the hammer out of Garrick's hand, and he lets them."],
                ["garrick", "[quietly] I shouted at him. I'd have liked to say sorry."],
                ["marta", "[gasps] Wait. The hammer! It never stopped, not till midnight. He can't have been at the Fountain!"],
                ["narrator", "But the cart has already gone."]
            ]),
            isolde: wrongEnding("isolde", [
                ["narrator", "For the first time, nobody stands up when Lady Isolde comes in."],
                ["isolde", "[coldly] I had bought what I wanted, and he had delivered it. Why would I pay twice?"],
                ["ambrose", "[quietly] Her ladyship was indoors when it struck. I saw her lamp."],
                ["narrator", "By the time anybody listens, they have turned her out, and the house is dark."]
            ]),
            sorrel: wrongEnding("sorrel", [
                ["narrator", "They carry Sorrel's jars out into the road, and break them one by one."],
                ["sorrel", "[coughs] Child, give me that bottle. Look at my hands. Look! I can't even open it."],
                ["marta", "[crying] She couldn't have pulled that rope. She couldn't have pulled a cork."],
                ["narrator", "It is very quiet then. All the blue jars are broken."]
            ])
        }
    }
};
