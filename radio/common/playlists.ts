import {Activity} from "@voxmate/orc/orc";
import voxmate from "@voxmate/voxmate";

const MAX_PLAYLIST_BYTES = 65536;
const MAX_PLAYLIST_LINES = 200;
const PLAYLIST_WITHIN_MS = 10_000;
const HTTP_URL_REGEX = /^https?:\/\/\S+$/i;

export function isPlaylistUrl(url: string): boolean {
    if (!url || url.endsWith("+++hls"))
        return false;
    return /\.(pls|m3u)([?#].*)?$/i.test(url);
}

function streamInPls(lines: string[]): string | null {
    for (const line of lines) {
        const match = /^file\d+\s*=\s*(\S+)/i.exec(line);
        if (match && HTTP_URL_REGEX.test(match[1]))
            return match[1];
    }
    return null;
}

function streamInM3u(lines: string[]): string | null {
    return lines.find(line => HTTP_URL_REGEX.test(line)) || null;
}

function extractStreamFromPlaylist(content: string): string | null {
    const lines = content
        .slice(0, MAX_PLAYLIST_BYTES)
        .split(/\r?\n/, MAX_PLAYLIST_LINES)
        .map(line => line.trim());
    return streamInPls(lines) || streamInM3u(lines);
}

export async function resolvePlaylistUrl(context: Activity, url: string): Promise<string> {
    try {
        const response = await context.wrap(
            voxmate.http.request(url, "GET", "", {"Range": "bytes=0-65535"}, {timeoutMs: PLAYLIST_WITHIN_MS})
        );
        if (response.ok && response.content) {
            const extracted = extractStreamFromPlaylist(response.content);
            if (extracted)
                return extracted;
        }
    } catch (e) {
        if (context.isFlowControl(e))
            throw e;
        console.log("Failed to resolve playlist URL, falling back to original URL", e);
    }
    return url;
}
