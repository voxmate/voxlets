import {join} from "node:path";
import type {IElevenLabs} from "./elevenLabs.ts";
import {generate, priceOfSpeech} from "./elevenLabs.ts";
import {inParallel} from "./parallel.ts";
import type {ISpokenLine} from "./recordings.ts";
import {ROOT} from "./recordings.ts";

export const RENDERED_LINES = join(ROOT, "scripts", "rendered-lines.json");

const AT_ONCE = 3;

export interface ICast {
    [name: string]: { elevenLabs: string, stability: number };
}

export interface IRenderedLine {
    text: string;
    voice: string;
    stability: number;
    model: string;
}

export interface IRenderedLines {
    [recording: string]: IRenderedLine;
}

export interface ILineToRender extends IRenderedLine {
    recording: string;
    cast: string;
}

export function castLines(lines: ISpokenLine[], cast: ICast, model: string): ILineToRender[] {
    return lines.map(({recording, cast: name, text}) => {
        if (!(name in cast))
            throw new Error(`${recording}: there is no voice '${name}' in the cast list`);
        const {elevenLabs, stability} = cast[name];
        return {recording, cast: name, text, voice: elevenLabs, stability, model};
    });
}

export function linesToRender(lines: ILineToRender[], rendered: IRenderedLines, exists: (recording: string) => boolean): ILineToRender[] {
    return lines.filter(line => {
        const last: IRenderedLine | undefined = rendered[line.recording];
        return !last || !exists(line.recording) || last.text !== line.text || last.voice !== line.voice ||
            last.stability !== line.stability || last.model !== line.model;
    });
}

export function withRendered(rendered: IRenderedLines, line: ILineToRender, story: ILineToRender[]): IRenderedLines {
    const {recording, text, voice, stability, model} = line;
    const all = {...rendered, [recording]: {text, voice, stability, model}};
    return Object.fromEntries(story.filter(({recording: name}) => name in all).map(({recording: name}) => [name, all[name]]));
}

export function summary(lines: ILineToRender[]): string {
    const row = (name: string, group: ILineToRender[]) => {
        const characters = group.reduce((sum, {text}) => sum + text.length, 0);
        const dollars = group.reduce((sum, {text, model}) => sum + priceOfSpeech(text, model), 0);
        return `${name.padEnd(20)}${String(group.length).padStart(5)} lines${String(characters).padStart(8)} characters   $${dollars.toFixed(2)}`;
    };
    const voices = [...new Set(lines.map(({cast}) => cast))].sort();
    return [...voices.map(name => row(name, lines.filter(({cast}) => cast === name))), row("total", lines)].join("\n");
}

export async function renderLines(lines: ILineToRender[], service: IElevenLabs,
    keep: (line: ILineToRender, audio: Uint8Array) => Promise<void>): Promise<void> {
    const render = async (line: ILineToRender) => {
        const {recording, voice, text, stability, model} = line;
        await keep(line, await generate({
            what: recording,
            path: `text-to-speech/${voice}/stream`,
            body: {text, model_id: model, voice_settings: {stability}},
            dollars: priceOfSpeech(text, model)
        }, service));
    };
    const first = lines.filter(({voice}, i) => lines.findIndex(other => other.voice === voice) === i);
    await inParallel(1, first, render);
    await inParallel(AT_ONCE, lines.filter(line => !first.includes(line)), render);
}
