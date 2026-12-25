const SEPARATORS = /[\s\u0021-\u002f\u003a-\u0040\u005b-\u0060\u007b-\u007e\u2000-\u206f]+/;
const ACCENTS = /[\u0300-\u036f]/g;
const LEAST_LIKENESS = 0.7;

function wordsOf(text: string): string[] {
    return text.normalize("NFKD").replace(ACCENTS, "").toLowerCase().split(SEPARATORS).filter(word => word.length > 0);
}

function editDistance(from: string, to: string): number {
    let distances = Array.from({length: to.length + 1}, (_, column) => column);
    for (let row = 1; row <= from.length; row++) {
        const next = [row];
        for (let column = 1; column <= to.length; column++) {
            const replaced = distances[column - 1] + (from[row - 1] === to[column - 1] ? 0 : 1);
            next.push(Math.min(replaced, distances[column] + 1, next[column - 1] + 1));
        }
        distances = next;
    }
    return distances[to.length];
}

function likeness(asked: string, heard: string): number {
    const alike = 1 - editDistance(asked, heard) / Math.max(asked.length, heard.length, 1);
    return alike < LEAST_LIKENESS ? 0 : alike;
}

export function closestNamesFirst<T extends { name: string }>(asked: string, named: T[]): T[] {
    const askedWords = wordsOf(asked);
    const ranked = named.map(item => {
        const words = wordsOf(item.name);
        const wordLikeness = askedWords.map(askedWord => Math.max(0, ...words.map(word => likeness(askedWord, word))));
        return {
            item: item,
            words: wordLikeness.reduce((sum, alike) => sum + alike, 0),
            wholeName: likeness(askedWords.join(" "), words.join(" "))
        };
    });
    ranked.sort((a, b) => b.words - a.words || b.wholeName - a.wholeName);
    return ranked.map(entry => entry.item);
}
