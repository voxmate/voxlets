import type {Budget} from "./budget.ts";

const API = "https://api.elevenlabs.io/v1";
const RETRIES = 6;
const FIRST_WAIT_MS = 2_000;

const PER_THOUSAND_CHARACTERS: { [model: string]: number } = {eleven_v4: 0.08, eleven_v4_turbo: 0.04};
const PER_MINUTE_OF_SOUND = 0.12;
const LEAST_SECONDS = 10;

export function priceOfSpeech(text: string, model: string): number {
    if (!(model in PER_THOUSAND_CHARACTERS))
        throw new Error(`There is no price for '${model}' in elevenLabs.ts`);
    return text.length / 1_000 * PER_THOUSAND_CHARACTERS[model];
}

export function priceOfSound(seconds: number): number {
    return Math.max(seconds, LEAST_SECONDS) / 60 * PER_MINUTE_OF_SOUND;
}

export interface IElevenLabs {
    fetch: typeof fetch;
    wait: (ms: number) => Promise<void>;
    apiKey: string;
    budget: Budget;
}

export interface IRequest {
    what: string;
    path: string;
    body: object;
    dollars: number;
}

export async function generate({what, path, body, dollars}: IRequest, service: IElevenLabs): Promise<Uint8Array> {
    const {wait, budget} = service;
    for (let attempt = 0; ; attempt++) {
        budget.take(dollars, what);
        const response = await send(path, body, service);
        if (response.ok)
            return new Uint8Array(await response.arrayBuffer());

        if (response.status < 500)
            budget.giveBack(dollars);
        const problem = await response.text();
        const passes = response.status === 429 || problem.includes("already_running");
        if (!passes || attempt === RETRIES)
            throw new Error(`${what}: ElevenLabs answered ${response.status}: ${withoutKey(problem, service)}`);
        await wait(FIRST_WAIT_MS * 2 ** attempt);
    }
}

async function send(path: string, body: object, service: IElevenLabs): Promise<Response> {
    try {
        return await service.fetch(`${API}/${path}?output_format=mp3_44100_128`, {
            method: "POST",
            headers: {"xi-api-key": service.apiKey, "content-type": "application/json"},
            body: JSON.stringify(body)
        });
    } catch (problem) {
        throw new Error(withoutKey(String(problem), service));
    }
}

function withoutKey(text: string, {apiKey}: IElevenLabs): string {
    return text.replaceAll(apiKey, "(the key)").replaceAll(apiKey.trim(), "(the key)");
}
