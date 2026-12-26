import {Rolodex} from "@voxmate/orc/rolodex";
import {
    CompassWalkUx,
    describeSight,
    ExploratoryPlaneUx,
    IInteractable,
    IWaitingTexts,
    SpatialEvent,
    SpatialWorld,
    SpatialWorldActivity,
    SwipeTurnUx
} from "@voxmate/orc/spatial";
import voxmate, {Gesture, UserInput} from "@voxmate/voxmate";
import {DAY, DESTINATIONS, IDestination, MAP, PARTS, SOUNDS, THINGS, WALK_SPEED} from "./place";
import {PlaceNames} from "./PlaceNames";
import {SavedWalk} from "./SavedWalk";
import {SettingsActivity} from "./SettingsActivity";
import {distance, Soundscape} from "./Soundscape";

const AFTERNOON = PARTS.indexOf("afternoon");
const AFTERNOON_SHOWER_MS = 100_000;

const LISTENS_ON_MS = 30 * 60_000;
const AWAKE_MS = 5 * 60_000;
const RENEWED_MS = 4 * 60_000;

const ARRIVED_WITHIN = 3;

const FIRST_WORDS = [
    "Welcome to Quiet Walk. Headphones are best.",
    "Swipe up to walk. Swipe down to stop. Swipe left or right to turn.",
    "Swipe down with two fingers to open the menu."
];

const HELP_FOR_TWO_FINGERS = [
    "Swipe up with two fingers to hear where you are.",
    "Swipe down with two fingers to open the menu. There you can walk to a place by its name, change the controls, and leave."
];

export class QuietWalkActivity extends SpatialWorldActivity<void> {

    private readonly saved: SavedWalk;
    private readonly soundscape: Soundscape;
    private readonly placeNames: PlaceNames;
    private underWay = false;
    private touchedAt = 0;

    constructor() {
        const saved = new SavedWalk();
        super(
            timers => new SpatialWorld({
                map: MAP,
                villagers: [],
                things: THINGS,
                day: DAY,
                sounds: SOUNDS,
                tuning: {walkSpeed: WALK_SPEED},
                durations: () => 0,
                prefetch: () => [],
                player: saved.walk.walker,
                timers
            }),
            timers => [new SwipeTurnUx(), new ExploratoryPlaneUx(timers), new CompassWalkUx(timers)],
            saved.preferences.driver);

        const {world} = this;
        this.saved = saved;
        this.soundscape = new Soundscape(world.timers, () => ({...world.player(), isWalking: world.controller.walking}));
        this.placeNames = new PlaceNames(world.timers, name => world.controller.say(`${name}.`));
    }

    protected override async begin(): Promise<void> {
        const {phase, day} = this.saved.walk;
        this.onEnd(() => this.soundscape.stop());
        this.stayAwake();

        const started = this.world.start(phase, day);
        void this.soundscape.begin(PARTS[phase]);
        const cutShort = await this.welcome();
        const opensMenu = cutShort?.kind === "gesture" && cutShort.gesture === Gesture.DoubleDown;
        if (cutShort && opensMenu)
            this.input(cutShort);

        await started;
        this.underWay = true;
        if (cutShort && !opensMenu)
            this.input(cutShort);
    }

    private async welcome(): Promise<UserInput | null> {
        const {preferences} = this.saved;
        const place = this.placeHere();
        if (place)
            this.placeNames.learn(place.id);

        const whereAndWhen = `It is ${this.saved.partName}. You are ${this.whereabouts()}.`;
        const words = preferences.knowsControls ? [whereAndWhen] : [...FIRST_WORDS, whereAndWhen];
        const cutShort = await this.aside(() => this.sayDynamicInfo(words.join(" ")), {ducked: true});

        preferences.knowsControls = true;
        this.saved.save();
        return cutShort;
    }

    protected override onWorldEvent(event: SpatialEvent): void | Promise<void> {
        switch (event.type) {
            case "phase_started":
                return this.onPart(event.index, event.day);
            case "entered_room":
                return this.placeNames.entered(event.place);
            case "left_room":
                return this.placeNames.left(event.place);
            case "stopped":
                return this.remember();
            case "wall_bump":
                return this.onBump(event.wall, event.y);
        }
    }

    private onPart(phase: number, day: number): void {
        Object.assign(this.saved.walk, {phase, day});
        this.remember();
        this.soundscape.turnTo(PARTS[phase]);
        if (phase === AFTERNOON)
            this.world.timers.setTimeout(() => this.soundscape.letItRain(), AFTERNOON_SHOWER_MS);
        if (this.underWay)
            this.world.controller.say(`${this.saved.partName}.`);
    }

    private onBump(wall: string, y: number): void | Promise<void> {
        if (!wall.startsWith("edge."))
            return;
        const isAtSea = wall === "edge.west" && y < 103;
        return this.remark(isAtSea ? "Deep water." : "A hedge.");
    }

    protected override async onInteract(target: IInteractable): Promise<void> {
        this.soundscape.handle(target.id, {x: target.x, y: target.y});
    }

    protected override addMenuEntries(menu: Rolodex): void {
        menu.add("Walk to a place", () => this.chooseDestination());
    }

    private async chooseDestination(): Promise<(() => Promise<void>) | undefined> {
        const walker = this.world.player();
        const choice = this.roll();
        DESTINATIONS
            .filter(({id}) => id !== this.placeHere()?.id)
            .sort((a, b) => distance(walker, a.spot) - distance(walker, b.spot))
            .forEach(destination => choice.add(
                `${describeSight({name: destination.name, at: destination.spot}, walker)}`,
                async () => () => this.walkTo(destination)));
        return choice.run();
    }

    private async walkTo({id, name, spot}: IDestination): Promise<void> {
        const wasKnown = this.placeNames.knows(id);
        const {reason} = await this.world.controller.walkTo(spot.x, spot.y);
        if (reason === "arrived" && wasKnown && distance(this.world.player(), spot) < ARRIVED_WITHIN)
            await this.remark(`${name}.`);
    }

    protected override async openSettings(): Promise<void> {
        await this.exec(new SettingsActivity({
            drivers: this.drivers,
            currentDriver: () => this.driver,
            useDriver: id => {
                this.useDriver(id);
                this.saved.preferences.driver = id;
                this.saved.save();
            }
        }));
    }

    protected override get controls(): string[] {
        return [...this.driver.help, ...HELP_FOR_TWO_FINGERS];
    }

    protected override worldHelp(): string[] {
        return [
            "This walk is for listening. There is nothing to win and nothing to lose, and nobody is waiting for you.",
            "Stand still for as long as you like. The day goes by, the weather changes, and a bell rings when a new part of the day begins."
        ];
    }

    protected override get waitingTexts(): IWaitingTexts {
        return {
            loading: "The sounds are loading.",
            retry: "Try loading the sounds again",
            failures: {
                offline: "There is no internet connection to load the sounds.",
                unavailable: "The sounds could not be loaded."
            }
        };
    }

    protected override async onLeave(): Promise<void> {
        this.remember();
    }

    private placeHere(): IDestination | null {
        const place = this.world.map.placeAt(this.world.player());
        return DESTINATIONS.find(({id}) => id === place?.id) ?? null;
    }

    private whereabouts(): string {
        const {map} = this.world;
        const place = map.placeAt(this.world.player()) ?? MAP;
        const preposition = this.placeHere()?.preposition ?? "in";
        return `${preposition} the ${place.name}`;
    }

    private remember(): void {
        this.touchedAt = voxmate.world.getSceneTime();
        this.saved.walk.walker = this.world.player();
        this.saved.save();
    }

    private stayAwake(): void {
        if (voxmate.world.getSceneTime() - this.touchedAt < LISTENS_ON_MS)
            voxmate.system.stayAwake(AWAKE_MS);
        this.world.timers.setTimeout(() => this.stayAwake(), RENEWED_MS);
    }
}
