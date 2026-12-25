import {Activity} from "@voxmate/orc/orc";
import voxmate from "@voxmate/voxmate";
import {closestNamesFirst} from "./closestNames";
import {IStationDescriptor} from "./common.radio";
import {isPlaylistUrl, resolvePlaylistUrl} from "./playlists";

export const TUNEIN_IS_SILENT = "TuneIn is not answering. Please try again later.";

const LOCAL_STATIONS_URL = "https://opml.radiotime.com/Browse.ashx?c=local&render=json";
const SEARCH_URL = "https://api.tunein.com/profiles?fullTextSearch=true&filter=s&limit=50&formats=mp3,hls&query=";
const STREAMS_URL = "https://opml.radiotime.com/Tune.ashx?render=json&formats=mp3,hls&id=";

const ANSWER_WITHIN_MS = 10_000;
const NOT_IN_THIS_COUNTRY = /\/georestricted\.\w+\.mp3/;
const NOT_ON_THIS_DEVICE = /\/notcompatible\.\w+\.mp3/;
const SHORT_LIVED_ADDRESS = /[?&]jwt_auth=/;

export interface IStationStream {
    url: string;
    isPlaylist: boolean;
}

export type StreamAnswer = IStationStream | "not in this country" | "not playable";

interface IOutline {
    item?: string;
    guide_id?: string;
    text?: string;
    subtext?: string;
    children?: IOutline[];
}

interface IProfile {
    Type?: string;
    GuideId?: string;
    Title?: string;
    Description?: string;
    Children?: IProfile[];
}

interface IStreamOffer {
    element?: string;
    url?: string;
    media_type?: string;
    playlist_type?: string;
    is_direct?: boolean;
}

async function askTuneIn(context: Activity, url: string): Promise<any> {
    const response = await context.wrap(voxmate.http.request(url, "GET", null, {}, {timeoutMs: ANSWER_WITHIN_MS}));
    if (!response.ok || !response.content)
        throw Error(`TuneIn answered ${response.code}`);
    return JSON.parse(response.content);
}

function listOf<T>(value: T[] | undefined): T[] {
    if (!Array.isArray(value))
        throw Error("TuneIn sent something other than a list");
    return value.filter(entry => entry);
}

function stationsInOutlines(outlines: IOutline[]): IStationDescriptor[] {
    const stations: IStationDescriptor[] = [];
    for (const outline of outlines) {
        if (outline.item === "station" && outline.guide_id && outline.text)
            stations.push({id: outline.guide_id, name: outline.text, description: outline.subtext || ""});
        if (outline.children)
            stations.push(...stationsInOutlines(outline.children));
    }
    return stations;
}

function stationsInProfiles(profiles: IProfile[]): IStationDescriptor[] {
    const stations: IStationDescriptor[] = [];
    for (const profile of profiles) {
        if (profile.Type === "Station" && profile.GuideId && profile.Title)
            stations.push({id: profile.GuideId, name: profile.Title, description: profile.Description || ""});
        if (profile.Children)
            stations.push(...stationsInProfiles(listOf(profile.Children)));
    }
    return stations;
}

export async function localStations(context: Activity): Promise<IStationDescriptor[]> {
    const answer = await askTuneIn(context, LOCAL_STATIONS_URL);
    return stationsInOutlines(listOf(answer.body));
}

export async function searchStations(context: Activity, asked: string): Promise<IStationDescriptor[]> {
    const answer = await askTuneIn(context, SEARCH_URL + encodeURIComponent(asked.toLowerCase()));
    return closestNamesFirst(asked, stationsInProfiles(listOf(answer.Items)));
}

function bestStream(offers: IStreamOffer[]): StreamAnswer {
    const audio = offers.filter(offer => offer.element === "audio" && /^https?:\/\/\S+$/i.test(offer.url || ""));
    let playlist: IStationStream | null = null;
    for (const offer of audio) {
        const url = offer.url!;
        if (NOT_IN_THIS_COUNTRY.test(url) || NOT_ON_THIS_DEVICE.test(url))
            continue;
        if ((offer.media_type || "").toLowerCase() === "hls")
            return {url: url.endsWith("+++hls") ? url : `${url}+++hls`, isPlaylist: false};
        if (offer.is_direct === true)
            return {url: url, isPlaylist: isPlaylistUrl(url)};
        if (playlist === null && (/^(m3u|pls)$/i.test(offer.playlist_type || "") || isPlaylistUrl(url)))
            playlist = {url: url, isPlaylist: true};
    }
    if (playlist !== null)
        return playlist;
    return audio.some(offer => NOT_IN_THIS_COUNTRY.test(offer.url!)) ? "not in this country" : "not playable";
}

export async function findStream(context: Activity, stationId: string): Promise<StreamAnswer> {
    const answer = await askTuneIn(context, STREAMS_URL + encodeURIComponent(stationId));
    const stream = bestStream(listOf(answer.body));
    if (typeof stream === "string" || !stream.isPlaylist)
        return stream;
    const url = await resolvePlaylistUrl(context, stream.url);
    return {url: url, isPlaylist: url === stream.url};
}

export function goesStale(url: string): boolean {
    return [SHORT_LIVED_ADDRESS, NOT_IN_THIS_COUNTRY, NOT_ON_THIS_DEVICE].some(kind => kind.test(url));
}
