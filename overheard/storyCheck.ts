import {ILineSpec, IPhaseSpec, ISceneSpec, ITuning, RouteFinder, ScheduleRunner, TUNING, WorldMap} from "@voxmate/orc/spatial";
import {crossingOf, lineBetween} from "@voxmate/orc/spatial/geometry";
import {IWorldPoint, WorldMaterial} from "@voxmate/voxmate";
import {allLines, conversations, IClue, IStory, phaseLines, voiceOf} from "./story";

const TAGS = /\[[^\]]*\]\s*/g;
const LONGEST_LINE = 500;
const PAUSE_MS = 350;

const BELL_ROPE = "church_rope";

const VOICE_REF_DISTANCE = 1;
const TRANSMISSION: Record<WorldMaterial, number> = {curtain: 0.78, glass: 0.55, wood: 0.45, brick: 0.2, concrete: 0.12};

const MOST_MB = 48;
const MB_PER_MS = 96 / 1e6;

export interface IStoryCheckOptions {
    outline: string;
    durations: (recording: string) => number;
}

export function checkStory(story: IStory, options: IStoryCheckOptions): string[] {
    return new StoryCheck(story, options).run();
}

interface IStay {
    mark: string;
    from: number;
    until: number;
}

class StoryCheck {

    private readonly problems: string[] = [];
    private readonly map: WorldMap;
    private readonly routes: RouteFinder;
    private readonly tuning: ITuning;

    constructor(private readonly story: IStory, private readonly options: IStoryCheckOptions) {
        this.map = new WorldMap(story.map);
        this.routes = new RouteFinder(this.map);
        this.tuning = {...TUNING, ...story.tuning};
    }

    run(): string[] {
        this.checkNames();
        const namesHold = this.problems.length === 0;
        this.checkLines();

        if (namesHold) {
            this.checkOutline();
            this.checkEndings(this.story.clues.filter(clue => this.checkClue(clue)));
            this.checkSceneLengths();
            for (const {id} of this.story.suspects)
                this.checkDayOf(id);
            this.checkMemory();
        }
        return this.problems;
    }

    private report(problem: string) {
        this.problems.push(problem);
    }

    private checkNames() {
        const {map, day, sounds, suspects, clues, questions, start, endings, ...story} = this.story;
        const marks = idsOf(map.marks);
        const places = idsOf([...map.rooms, ...map.areas]);
        const people = idsOf(suspects);

        this.lookUp("A new game", "mark", start, marks);
        this.lookUp("Changing form", "place", story.changingPlace, places);
        for (const place of story.accusationPlaces)
            this.lookUp("The accusation", "place", place, places);
        this.lookUp("The culprit", "suspect", story.culprit, people);
        this.lookUp("The deciding clue", "clue", story.decidingClue, idsOf(clues));

        this.lookUp("The bell", "mark", BELL_ROPE, marks);
        if (sounds.bellLandmark !== undefined)
            this.lookUp("The bell", "landmark", sounds.bellLandmark, idsOf(map.landmarks));

        for (const id of people)
            if (!(id in day.start))
                this.report(`The day does not say where '${id}' starts.`);
        for (const id of Object.keys(day.start)) {
            this.lookUp("The start of the day", "suspect", id, people);
            this.lookUp("The start of the day", "mark", day.start[id], marks);
        }

        for (const {id, walks, scenes} of day.phases) {
            for (const {villager, to} of walks) {
                this.lookUp(`A walk in '${id}'`, "suspect", villager, people);
                this.lookUp(`A walk in '${id}'`, "mark", to, marks);
            }
            for (const scene of scenes)
                this.checkNamesInScene(scene, marks, people);
        }

        for (const {id, phase, scene, place, listenAt} of clues) {
            const user = `The clue '${id}'`;
            this.lookUp(user, "phase", phase, idsOf(day.phases));
            this.lookUp(user, "scene", scene, idsOf(this.scenes));
            this.lookUp(user, "place", place, places);
            this.lookUp(user, "mark", listenAt, marks);
        }
        for (const {id, suspect, clue} of questions) {
            this.lookUp(`The question '${id}'`, "suspect", suspect, people);
            if (clue !== undefined)
                this.lookUp(`The question '${id}'`, "clue", clue, idsOf(clues));
        }
        for (const {id, bellBefore, lines} of [endings.solved, endings.notProven, ...Object.values(endings.wrong)])
            this.lookUp(`The ending '${id}'`, "line", bellBefore, idsOf(lines));
    }

    private checkNamesInScene({id, cast, lines, cover = [], clue}: ISceneSpec, marks: string[], people: string[]) {
        const user = `The scene '${id}'`;
        for (const villager of Object.keys(cast)) {
            this.lookUp(user, "suspect", villager, people);
            this.lookUp(user, "mark", cast[villager], marks);
        }
        for (const speaker of unique([...lines, ...cover].map(line => line.speaker)))
            if (!(speaker in cast))
                this.report(`'${speaker}' speaks in the scene '${id}' without being in its cast.`);
        if (clue) {
            this.lookUp(user, "clue", clue.id, idsOf(this.story.clues));
            this.lookUp(user, "line", clue.line, idsOf(lines));
        }
    }

    private lookUp(user: string, kind: string, name: string, known: string[]) {
        if (!known.includes(name))
            this.report(`${user} names the ${kind} '${name}', which does not exist.`);
    }

    private checkLines() {
        const lines = unique(allLines(this.story));

        for (const {id, text} of lines) {
            if (text.length > LONGEST_LINE)
                this.report(`The line '${id}' has ${text.length} characters, and ${LONGEST_LINE} is the most.`);
            if (!/[a-z]/i.test(text.replace(TAGS, "")))
                this.report(`The line '${id}' has no words, and ElevenLabs refuses those.`);
        }

        for (const speaker of unique(lines.map(line => line.speaker)))
            if (!voiceOf(this.story, speaker))
                this.report(`The speaker '${speaker}' has no voice.`);

        const again = repeated(lines, ({id}) => id).map(([, line]) => line);
        for (const {id} of again)
            this.report(`Two different lines have the id '${id}'.`);

        const files = [
            ...this.stayingSounds.map(name => ({owner: `the sound '${name}'`, name})),
            ...lines.filter(line => !again.includes(line)).map(({id, recording}) => ({owner: `the line '${id}'`, name: recording}))
        ];
        for (const [one, other] of repeated(files, ({name}) => lastPartOf(name)))
            this.report(`Two recordings are called '${lastPartOf(one.name)}': of ${one.owner} and of ${other.owner}.`);
    }

    private checkOutline() {
        const {clues} = this.story;
        const rows = clueRows(this.options.outline);

        for (const [title] of rows)
            if (!clues.some(({name}) => name === nameIn(title)))
                this.report(`The clue '${nameIn(title)}' is in the outline and not in the script.`);

        clues.forEach((clue, i) => {
            const row = rows.find(([title]) => nameIn(title) === clue.name);
            if (row)
                this.compareWithOutline(row, clue, i + 1);
            else
                this.report(`The clue '${clue.name}' is in the script and not in the outline.`);
        });
    }

    private compareWithOutline([title, key, phaseName, place, who, keyLine]: string[], clue: IClue, number: number) {
        const {phase, scene} = this.sceneOf(clue);
        const compare = (column: string, outline: string, script: string, agree = outline === script) => {
            if (!agree)
                this.report(`'${column}' of the clue '${clue.name}' is ${outline} in the outline and ${script} in the script.`);
        };

        compare("Clue", title, `${number}. ${clue.name}`);
        compare("Key", key, clue.key ? "Yes" : "No");
        compare("Phase", phaseName, phase.name);
        compare("Place", place, clue.where);
        compare("Who", inOrder(who.split(", ")), this.castInWords(scene));

        const quotes = quotesIn(keyLine);
        const said = spokenUpTo(scene, Math.max(1, quotes.length));
        if (scene.clue)
            compare("Key line", keyLine, said.map(words => `"${words}"`).join(" "),
                quotes.length > 0 && quotes.every((quote, i) => said[i]?.includes(quote)));
    }

    private castInWords({cast}: ISceneSpec): string {
        const names = this.story.suspects.filter(({id}) => id in cast).map(({name}) => name.split(" ").pop()!);
        return inOrder(names.length > 1 ? names : [...names, "alone"]);
    }

    private checkClue(clue: IClue): boolean {
        const {id, place, listenAt} = clue;
        const {start} = this.story;
        const {phase, scene} = this.sceneOf(clue);
        const keyLine = scene.lines.find(line => line.id === scene.clue?.line);

        if (scene.clue?.id !== id || !keyLine) {
            this.report(`The scene '${scene.id}' does not unlock the clue '${id}'.`);
            return false;
        }

        if (phase.id !== clue.phase)
            this.report(`The clue '${id}' belongs to '${clue.phase}', but the scene '${scene.id}' plays in '${phase.id}'.`);
        if (!scene.requiresHidden)
            this.report(`The scene '${scene.id}' goes on in front of a visible player.`);
        if (!scene.cover?.length)
            this.report(`The scene '${scene.id}' has no cover dialogue.`);

        const saidAt = scene.cast[keyLine.speaker];
        if (this.map.placeAt(this.map.mark(saidAt))?.id !== place)
            this.report(`The key line of the scene '${scene.id}' is said at '${saidAt}', which is not in '${place}'.`);

        const way = this.routes.find(this.map.mark(start), this.map.mark(listenAt), door => this.map.isDoorOpen(door));
        if (!way.found) {
            const why = way.door === null ? "" : `, because '${way.door}' is closed`;
            this.report(`No way leads from '${start}' to '${listenAt}' for the clue '${id}'${why}.`);
            return false;
        }

        const walkMs = way.route.lengthM / this.tuning.walkSpeed * 1000;
        const keyLineAt = scene.at + this.untilNextLine(scene, scene.lines.slice(0, scene.lines.indexOf(keyLine)));
        if (walkMs > keyLineAt)
            this.report(`The key line of the scene '${scene.id}' begins ${seconds(keyLineAt)} after the bell, ` +
                `but the walk from '${start}' to '${listenAt}' takes ${seconds(walkMs)}.`);

        const {hearingThreshold} = this.tuning;
        const loudness = this.voiceLoudness(this.map.mark(listenAt), this.map.mark(saidAt));
        if (loudness < hearingThreshold) {
            this.report(`The key line of the scene '${scene.id}' cannot be heard at '${listenAt}': ` +
                `its loudness there is ${loudness.toFixed(2)}, and it takes ${hearingThreshold}.`);
            return false;
        }
        return true;
    }

    private voiceLoudness(ear: IWorldPoint, mouth: IWorldPoint): number {
        const {voiceMaxDistance} = this.tuning;
        const distance = Math.hypot(mouth.x - ear.x, mouth.y - ear.y);
        if (distance >= voiceMaxDistance)
            return 0;
        const faded = Math.max(0, distance / voiceMaxDistance - 0.8) / 0.2;
        const falloff = VOICE_REF_DISTANCE / Math.max(distance, VOICE_REF_DISTANCE) * (0.5 + 0.5 * Math.cos(Math.PI * faded));

        const between = new Map<string, number>();
        for (const {line, material} of [...this.map.walls, ...this.map.doors.filter(({id}) => !this.map.isDoorOpen(id))]) {
            const crossing = crossingOf(lineBetween(ear, mouth), line);
            if (crossing !== null) {
                const corner = crossing.toFixed(6);
                between.set(corner, Math.min(between.get(corner) ?? 1, TRANSMISSION[material]));
            }
        }
        return [...between.values()].reduce((loudness, transmission) => loudness * transmission, falloff);
    }

    private checkEndings(clues: IClue[]) {
        const {culprit, decidingClue, keyCluesNeeded, suspects, start, changingPlace, accusationPlaces, endings} = this.story;
        const from = this.map.mark(start);

        if (this.map.placeAt(from)?.id !== changingPlace)
            this.report(`A new game begins at '${start}', which is not in '${changingPlace}', where the player can change form.`);

        if (!accusationPlaces.some(place => this.routes.find(from, this.map.centreOf(place), () => true).found))
            this.report(`No ending can be reached, because no way leads from '${start}' to a place for accusing somebody.`);

        const keyClues = clues.filter(({key}) => key);
        const withoutDeciding = keyClues.filter(({id}) => id !== decidingClue);
        if (keyClues.length < keyCluesNeeded)
            this.report(`No ending can be reached, because the player can get ${keyClues.length} key clues and needs ${keyCluesNeeded}.`);
        else if (withoutDeciding.length < keyCluesNeeded)
            this.report(`The ending '${endings.notProven.id}' cannot be reached, because an accusation needs ${keyCluesNeeded} ` +
                `key clues, and without '${decidingClue}' there are ${withoutDeciding.length}.`);
        if (!clues.some(({id}) => id === decidingClue))
            this.report(`The ending '${endings.solved.id}' cannot be reached, because the player cannot get the clue '${decidingClue}'.`);

        const innocent = idsOf(suspects).filter(id => id !== culprit);
        for (const id of innocent)
            if (!endings.wrong[id])
                this.report(`Accusing '${id}' leads to no ending.`);
        for (const id of Object.keys(endings.wrong))
            if (!innocent.includes(id))
                this.report(`The ending '${endings.wrong[id].id}' cannot be reached, because '${id}' is not an innocent suspect.`);
    }

    private checkSceneLengths() {
        for (const {id, durationMs, scenes} of this.story.day.phases)
            for (const scene of scenes) {
                const over = scene.at + this.lengthOf(scene);
                if (over > durationMs)
                    this.report(`The scene '${scene.id}' can last ${seconds(over - durationMs)} longer than '${id}'.`);
            }
    }

    private checkDayOf(villager: string) {
        const {day, culprit} = this.story;
        const stays = this.staysOf(villager);

        const end = ScheduleRunner.startMarks(day, day.phases.length)[villager];
        if (end !== day.start[villager])
            this.report(`'${villager}' ends the day at '${end}' and starts it at '${day.start[villager]}'.`);

        for (const {mark, from, until} of stays.slice(1))
            if (until < from)
                this.report(`'${villager}' sets off again ${seconds(from - until)} before reaching '${mark}'.`);

        day.phases.forEach(({id, scenes}, index) => {
            const began = this.beginningOf(index);
            if (villager === culprit) {
                const {mark, from} = stayAt(stays, began);
                if (mark !== BELL_ROPE || from > began)
                    this.report(`'${villager}' is not at '${BELL_ROPE}' when the bell rings for '${id}'.`);
            }
            for (const scene of scenes)
                if (villager in scene.cast)
                    this.checkPresence(villager, scene, began + scene.at, stays);
        });
    }

    private checkPresence(villager: string, scene: ISceneSpec, beginsAt: number, stays: IStay[]) {
        const {mark, from, until} = stayAt(stays, beginsAt);
        const over = beginsAt + this.lengthOf(scene);

        if (mark !== scene.cast[villager])
            this.report(`'${villager}' should be at '${scene.cast[villager]}' for the scene '${scene.id}', and not at '${mark}'.`);
        else if (from > beginsAt)
            this.report(`'${villager}' reaches '${mark}' ${seconds(from - beginsAt)} after the scene '${scene.id}' begins.`);
        else if (until < over)
            this.report(`'${villager}' leaves '${mark}' ${seconds(over - until)} before the scene '${scene.id}' can be over.`);
    }

    private staysOf(villager: string): IStay[] {
        const {day} = this.story;
        const dayMs = this.beginningOf(day.phases.length);
        const walks = this.walksOf(villager);
        if (walks.length === 0)
            return [{mark: day.start[villager], from: 0, until: Infinity}];

        const stays = walks.map(({to, at}, i): IStay => {
            const previous = walks[i > 0 ? i - 1 : walks.length - 1].to;
            const next = i + 1 < walks.length ? walks[i + 1].at : walks[0].at + dayMs;
            return {mark: to, from: at + this.walkMs(villager, previous, to), until: next};
        });
        const last = stays[stays.length - 1];
        return [{mark: last.mark, from: last.from - dayMs, until: last.until - dayMs}, ...stays];
    }

    private walksOf(villager: string): { to: string, at: number }[] {
        const walks: { to: string, at: number }[] = [];
        this.story.day.phases.forEach((phase, index) => {
            for (const {to, at} of phase.walks.filter(walk => walk.villager === villager))
                if (at > phase.durationMs)
                    this.report(`'${villager}' never sets off for '${to}', because '${phase.id}' is over by then.`);
                else
                    walks.push({to, at: this.beginningOf(index) + at});
        });
        return walks.sort((a, b) => a.at - b.at);
    }

    private walkMs(villager: string, from: string, to: string): number {
        const {found, route} = this.routes.find(this.map.mark(from), this.map.mark(to), () => true);
        if (!found)
            this.report(`No way leads '${villager}' from '${from}' to '${to}'.`);
        return found ? route.lengthM / this.tuning.villagerSpeed * 1000 : 0;
    }

    private checkMemory() {
        const {day: {phases}} = this.story;
        const staying = this.megabytes(this.stayingSounds);
        const talks = conversations(this.story).map(({id, lines}) => ({id, size: this.megabytes(recordingsOf(lines))}));
        const talk = talks.reduce((a, b) => b.size > a.size ? b : a);

        phases.forEach((phase, index) => {
            const nextIndex = (index + 1) % phases.length;
            const now = this.megabytes(recordingsOf(phaseLines(this.story, index)));
            const next = this.megabytes(recordingsOf(phaseLines(this.story, nextIndex)));
            const total = staying + now + next + talk.size;
            if (total > MOST_MB)
                this.report(`'${phase.id}' and '${phases[nextIndex].id}' can need ${total.toFixed(1)} MB at once, ` +
                    `and ${MOST_MB} MB is the most: ${staying.toFixed(1)} MB for the sounds that stay loaded, ` +
                    `${now.toFixed(1)} MB for '${phase.id}', ${next.toFixed(1)} MB for '${phases[nextIndex].id}' ` +
                    `and ${talk.size.toFixed(1)} MB for the conversation '${talk.id}'.`);
        });
    }

    private megabytes(recordings: string[]): number {
        return sum(recordings.map(this.options.durations)) * MB_PER_MS;
    }

    private get stayingSounds(): string[] {
        const {map, sounds: {footsteps, doorOpen, doorClose, bump, bell}, extraSounds} = this.story;
        return unique([
            ...map.landmarks.map(({sound}) => sound), ...Object.values(footsteps),
            doorOpen, doorClose, bump, bell, ...extraSounds
        ]);
    }

    private get scenes(): ISceneSpec[] {
        return this.story.day.phases.reduce<ISceneSpec[]>((all, {scenes}) => [...all, ...scenes], []);
    }

    private sceneOf(clue: IClue): { phase: IPhaseSpec, scene: ISceneSpec } {
        const scene = this.scenes.find(({id}) => id === clue.scene)!;
        return {scene, phase: this.story.day.phases.find(({scenes}) => scenes.includes(scene))!};
    }

    private beginningOf(phase: number): number {
        return sum(this.story.day.phases.slice(0, phase).map(({durationMs}) => durationMs));
    }

    private lengthOf(scene: ISceneSpec): number {
        const {lines, cover = [], pauseMs = PAUSE_MS} = scene;
        return sum([lines, cover]
            .filter(part => part.length > 0)
            .map(part => this.untilNextLine(scene, part) - pauseMs));
    }

    private untilNextLine({pauseMs = PAUSE_MS}: ISceneSpec, lines: ILineSpec[]): number {
        return sum(lines.map(({recording}) => this.options.durations(recording) + pauseMs));
    }
}

function stayAt(stays: IStay[], time: number): IStay {
    return stays.find(({until}) => until > time)!;
}

function clueRows(outline: string): string[][] {
    return outline.split("\n")
        .filter(line => /^\| \d+\. /.test(line))
        .map(line => line.split("|").slice(1).map(cell => cell.trim()));
}

function nameIn(title: string): string {
    return title.replace(/^\d+\. /, "");
}

function inOrder(names: string[]): string {
    return [...names].sort().join(", ");
}

function quotesIn(cell: string): string[] {
    return (cell.match(/"[^"]*"/g) ?? []).map(quote => quote.slice(1, -1));
}

function spokenUpTo({lines, clue}: ISceneSpec, count: number): string[] {
    const end = lines.findIndex(({id}) => id === clue?.line) + 1;
    return lines.slice(Math.max(0, end - count), end)
        .map(({text}) => text.replace(TAGS, "").trim());
}

function seconds(ms: number): string {
    return `${(ms / 1000).toFixed(1)} s`;
}

function lastPartOf(recording: string): string {
    return recording.split("/").pop()!;
}

function recordingsOf(lines: ILineSpec[]): string[] {
    return lines.map(({recording}) => recording);
}

function idsOf(things: { id: string }[]): string[] {
    return things.map(({id}) => id);
}

function unique<T>(things: T[]): T[] {
    return [...new Set(things)];
}

function sum(numbers: number[]): number {
    return numbers.reduce((total, number) => total + number, 0);
}

function repeated<T>(things: T[], keyOf: (thing: T) => string): [T, T][] {
    const firsts = new Map<string, T>();
    const repeats: [T, T][] = [];
    for (const thing of things) {
        const first = firsts.get(keyOf(thing));
        if (first === undefined)
            firsts.set(keyOf(thing), thing);
        else
            repeats.push([first, thing]);
    }
    return repeats;
}
