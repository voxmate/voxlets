import {Rolodex} from "@voxmate/orc/rolodex";
import {
    CompassWalkUx,
    ExploratoryPlaneUx,
    IInteractable,
    ILineSpec,
    PLAYER,
    SpatialEvent,
    SpatialWorldActivity,
    SwipeTurnUx
} from "@voxmate/orc/spatial";
import {HapticSignal} from "@voxmate/voxmate";
import {ControllablePromise} from "@voxmate/voxmate/utility/common";
import {AccusationActivity} from "./AccusationActivity";
import {withVoices} from "./conversation";
import {Fetcher, prefetch} from "./fetching";
import {journalPages} from "./journal";
import {IInterlude, LinesActivity} from "./LinesActivity";
import {Loop} from "./Loop";
import {endingFor, hasEnoughToAccuse, questionsFor} from "./mystery";
import {PlaceNames} from "./PlaceNames";
import {lengthOf, prefetchOrder, VILLAGE_SOUNDS} from "./recordings";
import {SavedGame} from "./SavedGame";
import {STORY} from "./script";
import {SettingsActivity} from "./SettingsActivity";
import {IEnding, phaseLines} from "./story";
import {TalkActivity} from "./TalkActivity";
import {HAMMER, HUM_VOLUME} from "./tuning";
import {untilLoaded} from "./untilLoaded";
import {createVillage} from "./village";
import {WorldTimer} from "./WorldTimer";

const SHIMMER = "boot/shimmer.ogg";
const CLUE = "boot/clue.ogg";

const SMITH = "garrick";
const ANVIL = "anvil";

const TO_BECOME_HUMAN = "You can become Human in the Whispering Woods.";

const NOT_AS_A_WISP: { [kind in IInteractable["kind"]]: string } = {
    villager: `A Wisp has no voice. ${TO_BECOME_HUMAN}`,
    door: `A Wisp cannot open or close a door. ${TO_BECOME_HUMAN}`,
    thing: `A Wisp cannot touch anything. ${TO_BECOME_HUMAN}`
};

export const START_OVER = "start over";

export type VillageOutcome = IEnding | typeof START_OVER | undefined;

export class VillageActivity extends SpatialWorldActivity<VillageOutcome> {

    private readonly placeNames: PlaceNames;
    private readonly bell: WorldTimer;
    private readonly hammer: Loop;
    private readonly hum: Loop;
    private readonly told = new ControllablePromise<void>();
    private readonly peopled = new ControllablePromise<void>();
    private readonly fetcher = new Fetcher();
    private hasLostConnection = false;
    private underWay = false;

    constructor(private readonly saved: SavedGame, private readonly bellHasRung: boolean) {
        super(
            timers => createVillage(saved.game, timers),
            timers => [new ExploratoryPlaneUx(timers), new SwipeTurnUx(), new CompassWalkUx(timers)],
            saved.preferences.driver);

        const {clock, timers, director, controller} = this.world;
        director.voiceMode = saved.preferences.voices;
        this.placeNames = new PlaceNames(clock, timers, name => controller.say(`${name}.`));
        this.bell = new WorldTimer(clock, timers);
        this.hammer = new Loop(() => director.playLoop("core/hammer.ogg", {object: SMITH, ...HAMMER}));
        this.hum = new Loop(() => director.playLoop("core/hum.ogg", {object: PLAYER, volume: HUM_VOLUME}));
    }

    protected override async begin(): Promise<void> {
        await Promise.all([
            this.startWorld(),
            this.aside(() => this.welcome())
        ]);
        this.underWay = true;
    }

    private async startWorld(): Promise<void> {
        const {game: {phase, day}} = this.saved;
        prefetch(prefetchOrder(phase));
        await this.race(this.fetchWhileTelling().catch(() => {
            this.hasLostConnection = true;
            return this.told;
        }), this.told);

        const started = this.world.start(phase, day, {bell: !this.bellHasRung});
        this.peopled.resolve();
        await started;
    }

    private async fetchWhileTelling(): Promise<void> {
        await this.fetcher.fetch(this.introductionFiles, {loadingSound: false});
        await this.fetcher.fetch(this.villageFiles, {loadingSound: false});
    }

    private get introductionFiles(): string[] {
        return this.saved.game.introduced ? [] : this.recordingsOf(STORY.introduction);
    }

    private get villageFiles(): string[] {
        return [...VILLAGE_SOUNDS, ...this.recordingsOf(phaseLines(STORY, this.saved.game.phase))];
    }

    private recordingsOf(lines: ILineSpec[]): string[] {
        return this.saved.preferences.voices === "recorded" ? lines.map(({recording}) => recording) : [];
    }

    private async welcome(): Promise<void> {
        const {game, preferences} = this.saved;
        if (!preferences.knowsControls) {
            await this.explainControls();
            preferences.knowsControls = true;
            this.saved.save();
        }
        if (!game.introduced) {
            const isIntroductionHere = await this.fetchIntroduction();
            this.told.resolve();
            await this.peopled;
            if (isIntroductionHere && await this.speak(STORY.introduction)) {
                game.introduced = true;
                this.saved.save();
            }
        }
        await this.sayWhereToBegin();
        this.told.resolve();
    }

    private async fetchIntroduction(): Promise<boolean> {
        const files = this.hasLostConnection ? [...this.introductionFiles, ...this.villageFiles] : this.introductionFiles;
        const isHere = await untilLoaded(this, () => this.fetcher.fetch(files, {loadingSound: true})) !== null;
        if (!isHere)
            this.fetcher.stop();
        return isHere;
    }

    private async explainControls(): Promise<void> {
        const cutShort = await this.sayDynamicInfo("Welcome to Overheard. Headphones are best, because you find your way " +
            "by what you hear to your left and to your right, but you can play without them. Double-tap when you are ready.");
        if (!cutShort)
            await this.get();
        await this.readLong(this.controls, {escapeAfterLastBlock: true});
    }

    private async sayWhereToBegin(): Promise<void> {
        const {phase, wisp, hasBeenWisp, player} = this.saved.game;
        const place = this.world.map.placeAt(player);
        if (place)
            this.placeNames.knows(place.id);
        const hint = !hasBeenWisp && place?.id === STORY.changingPlace
            ? " To become a Wisp, swipe down with two fingers, and pick Change form to Wisp." : "";
        await this.sayDynamicInfo(`It is ${STORY.day.phases[phase].name}. You are ${wisp ? "a Wisp" : "Human"} ` +
            `in the ${place ? place.name : "village"}.${hint}`);
    }

    protected override onWorldEvent(event: SpatialEvent): void | Promise<void> {
        switch (event.type) {
            case "phase_started":
                return this.onPhase(event.index, event.day);
            case "villager_walks":
                return this.onSmithMoved(event.villager, null);
            case "villager_arrived":
                return this.onSmithMoved(event.villager, event.mark);
            case "entered_room":
                return this.placeNames.entered(event.place, event.name);
            case "left_room":
                return this.placeNames.left(event.place);
            case "door_changed":
                return this.onDoor(event.door, event.open);
            case "clue_discovered":
                return this.onClue(event.clue);
            case "scene_interrupted":
                return this.remark("They have seen you, and change the subject.");
        }
    }

    private onPhase(phase: number, day: number): void {
        Object.assign(this.saved.game, {phase, day});
        this.remember();
        this.hum.playing = !this.world.visible;
        if (this.underWay)
            this.bell.set(lengthOf(STORY.sounds.bell), () =>
                this.world.controller.say(`${STORY.day.phases[phase].name}.`));
    }

    private onSmithMoved(villager: string, mark: string | null): void {
        if (villager === SMITH)
            this.hammer.playing = mark === ANVIL;
    }

    private async onDoor(door: string, open: boolean): Promise<void> {
        this.remember();
        await this.remark(`${this.world.map.door(door).name} ${open ? "open" : "closed"}.`);
    }

    private async onClue(id: string): Promise<void> {
        const {clues} = this.saved.game;
        if (clues.includes(id))
            return;
        clues.push(id);
        this.remember();

        this.world.director.playEffect(CLUE);
        this.haptic(HapticSignal.Activate);
        await this.remark(`New in your journal: ${STORY.clues.find(clue => clue.id === id)!.name}.`);
    }

    protected override async onInteract(target: IInteractable): Promise<void> {
        const {kind, id} = target;
        if (!this.world.visible)
            return this.remark(NOT_AS_A_WISP[kind]);
        if (kind === "door")
            return super.onInteract(target);
        if (kind === "thing")
            await this.aside(() => this.speak(STORY.things.find(thing => thing.id === id)!.lines));
        else
            await this.aside(() => this.talkTo(id));
    }

    private async talkTo(id: string): Promise<void> {
        const {game} = this.saved;
        const suspect = STORY.suspects.find(suspect => suspect.id === id)!;
        const questions = questionsFor(STORY, game, id);
        if (!game.met.includes(id)) {
            game.met.push(id);
            this.saved.save();
        }

        const lines = questions.reduce((all, {answer}) => [...all, ...answer], [suspect.greeting]);
        const accuses = await withVoices(this, this.world.director, lines, this.world.villager(id), voices =>
            this.exec(new TalkActivity({
                suspect, questions, voices,
                canAccuse: this.canAccuse(),
                isAsked: question => game.asked.includes(question),
                onAsk: question => this.onAsk(question)
            })));
        if (accuses)
            await this.accuse();
    }

    private onAsk(question: string): void {
        const {asked} = this.saved.game;
        if (asked.includes(question))
            return;
        asked.push(question);
        this.saved.save();
    }

    private canAccuse(): boolean {
        const {map} = this.world;
        const place = map.placeAt(this.world.player());
        return place !== null && STORY.accusationPlaces.includes(place.id) && hasEnoughToAccuse(STORY, this.saved.game);
    }

    private async accuse(): Promise<void> {
        const {accusation, suspects} = STORY;
        const accused = await withVoices(this, this.world.director, [accusation], this.world.player(), voices =>
            this.exec(new AccusationActivity(voices, accusation, suspects)));
        if (!accused)
            return;

        const ending = endingFor(STORY, this.saved.game, accused);
        if (!await this.speak(ending.lines, this.bellBefore(ending)))
            return;
        if (ending.solved)
            this.saved.solve();
        else
            this.saved.wakeAgain();
        this.end(ending);
    }

    private bellBefore({bellBefore}: IEnding): IInterlude {
        const {map, sounds} = STORY;
        const tower = map.landmarks.find(({id}) => id === sounds.bellLandmark);
        return {
            before: bellBefore,
            lengthMs: lengthOf(sounds.bell),
            play: () => this.world.director.playEffect(sounds.bell, tower)
        };
    }

    protected override addMenuEntries(menu: Rolodex): void {
        const {world} = this;
        const name = world.visible ? "Change form to Wisp" : "Change form to Human";
        menu.add(name, async () => {
            if (world.map.placeAt(world.player())?.id === STORY.changingPlace)
                return () => this.changeForm();
            await this.sayDynamicInfo("Changing form is only safe in the Whispering Woods.");
        }).showWhen(async () => this.underWay);
        menu.add("Start over", async () => {
            if (await this.confirm("Start the story from the beginning? Your clues will be forgotten.", true))
                return () => this.end(START_OVER);
        });
    }

    private async changeForm(): Promise<void> {
        const {world, saved: {game}} = this;
        world.visible = !world.visible;
        this.hum.playing = !world.visible;
        const isFirstTime = !world.visible && !game.hasBeenWisp;
        game.hasBeenWisp = game.hasBeenWisp || isFirstTime;
        this.remember();

        await this.aside(async () => {
            world.director.playEffect(SHIMMER);
            this.haptic(HapticSignal.Pulse);
            await this.delay(lengthOf(SHIMMER));
            if (isFirstTime)
                await this.speak(STORY.firstChange);
        });
        await this.remark(world.visible ? "You are Human." : "You are a Wisp.");
    }

    protected override async openJournal(): Promise<void> {
        await this.roll(...journalPages(STORY, this.saved.game)).run();
    }

    protected override async openSettings(): Promise<void> {
        const {saved, world: {director}} = this;
        await this.exec(new SettingsActivity({
            drivers: this.drivers,
            currentDriver: () => this.driver,
            useDriver: id => {
                this.useDriver(id);
                saved.preferences.driver = id;
                saved.save();
            },
            currentVoices: () => director.voiceMode,
            useVoices: voices => {
                director.voiceMode = saved.preferences.voices = voices;
                saved.save();
            }
        }));
    }

    protected override get controls(): string[] {
        return [...super.controls, "To leave the game, pick Leave in the menu."];
    }

    protected override worldHelp(): string[] {
        return [
            "Find out who killed Tobias, the bell-ringer.",
            "Nobody sees a Wisp, so as a Wisp you can listen to what people say in secret.",
            "As a Human you can talk to people, open doors and look at things.",
            "You change form in the Whispering Woods, from the menu.",
            `With ${STORY.keyCluesNeeded} key clues you can accuse somebody. Talk to anybody at the Manor or beside the Fountain.`
        ];
    }

    protected override async onLeave(): Promise<void> {
        this.remember();
    }

    private async speak(lines: ILineSpec[], interlude?: IInterlude): Promise<boolean> {
        const spoken = await withVoices(this, this.world.director, lines, this.world.player(), async voices => {
            await this.exec(new LinesActivity(voices, lines, interlude));
            return true;
        });
        return spoken !== null;
    }

    private remember(): void {
        const {world, saved} = this;
        Object.assign(saved.game, {
            wisp: !world.visible,
            player: world.player(),
            openDoors: world.map.doors.map(({id}) => id).filter(id => world.map.isDoorOpen(id))
        });
        saved.save();
    }
}
