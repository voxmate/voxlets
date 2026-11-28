import cheerio from "cheerio";
import moment from "moment";
import voxmate from "@voxmate/voxmate";
import {arrayToText} from "@voxmate/voxmate/utility/array";
import {randomId} from "@voxmate/voxmate/utility/random";
import {
    ArticleExtractor,
    Browser,
    INewsArticle,
    INewsArticleDescriptor,
    INewsArticleSection,
} from "./providers";

// Pure-data declarative extractor schema (docs/epic/self-healing-voxlets/feats/04-declarative-extractor-model.md).
// Everything site-specific is JSON-serializable data so the `self-healer` agent can mutate a broken
// schema and validate it directly against a captured HTML fixture without touching imperative code.

export type DeclarativeDateRule = {
    selector: string;
    attr?: string;
    format?: string;
    unixSeconds?: boolean;
    utc?: boolean;
};

export type DeclarativeRule =
    | { kind: "staticBanner"; title: string }
    | { kind: "removeAfter"; selector: string }
    | { kind: "removeLinkOnlyLists"; listSelector?: string }
    | { kind: "removeTextContaining"; selector: string; contains: string }
    | {
        kind: "extractText";
        selector: string;
        title?: string;
        titleFromText?: boolean;
        singleMatchOnly?: boolean;
        subSelector?: string;
        authorSelector?: string;
        dateSelector?: string;
        removeIfEmpty?: boolean;
      }
    | { kind: "extractFigureImageAlt"; minAreaRoot?: number };

export type DeclarativeExtractorBody = {
    pageContentSelector: string;
    articleTitleSelector?: string;
    authorSelector?: string;
    date?: DeclarativeDateRule[];
    extractHeaderCaptions?: boolean;
    extractFigureCaptions?: boolean;
    extractListingsText?: boolean;
    filterSelectors?: string[];
    filterText?: string[];
    pageRules?: DeclarativeRule[];
    articleRules?: DeclarativeRule[];
    expectedMinParagraphs?: number;
};

export type DeclarativeBranch = {
    name: string;
    matchSelector: string;
    exactMatchCount?: number;
    expectedEmpty?: boolean;
    schema: DeclarativeExtractorBody;
};

export interface IDeclarativeExtractorSchema extends DeclarativeExtractorBody {
    version: 1;
    sourceUid: string;
    branches?: DeclarativeBranch[];
}

export interface IExtractionYieldTelemetry {
    sourceUid: string;
    url: string;
    branchName: string;
    pageContentSelector: string;
    pageContentMatches: number;
    paragraphCount: number;
    sectionCount: number;
    expectedMinParagraphs: number;
    htmlLength: number;
    expectedEmpty: boolean;
    driftDetected: boolean;
    zeroMatchSelectors: string[];
}

export interface IDeclarativeExtractionResult {
    article: INewsArticle;
    telemetry: IExtractionYieldTelemetry;
}

const MIN_NON_TRIVIAL_HTML_LEN = 400;
const FALLBACK_DRIFT_MESSAGE =
    "We could not load the full text of this article right now. The source page layout may have changed.";

type ExtractedFeatureMark = {
    title: string;
    text: string | string[];
};

function applyDeclarativeRules(
    $: cheerio.Root,
    scope: cheerio.Cheerio,
    rules: DeclarativeRule[] | undefined,
    mode: "page" | "article",
    markClass: string,
    registry: Record<string, ExtractedFeatureMark>,
    pageSections: INewsArticleSection[],
) {
    if (!rules || rules.length === 0) return;

    const record = (el: cheerio.Cheerio, title: string, text: string | string[] = "") => {
        if (mode === "page") {
            if (title.trim()) pageSections.push({kind: "feature-title", text: title.trim()});
            if (text && (typeof text === "string" ? text.trim().length > 0 : text.length > 0)) {
                pageSections.push({kind: "feature", text});
            }
            el.remove();
            return;
        }
        if (el.length === 1) {
            const id = randomId();
            el.replaceWith(`<extracted-feature id='${id}' class="${markClass}"></extracted-feature>`);
            registry[id] = {title: title.trim(), text};
        } else if (el.length > 1) {
            el.remove();
        }
    };

    for (const rule of rules) {
        switch (rule.kind) {
            case "staticBanner": {
                if (rule.title.trim()) {
                    pageSections.push({kind: "feature-title", text: rule.title.trim()});
                }
                break;
            }
            case "removeAfter": {
                scope.find(rule.selector).nextAll().remove();
                break;
            }
            case "removeLinkOnlyLists": {
                const listSel = rule.listSelector || "ul";
                scope.find(listSel).each((_i, elem) => {
                    const list = $(elem);
                    const items = list.find("li").get();
                    if (items.length === 0) return;
                    const allLinks = items.every((li) => $(li).find("a").length > 0);
                    if (allLinks) list.remove();
                });
                break;
            }
            case "removeTextContaining": {
                scope.find(rule.selector).each((_i, elem) => {
                    const el = $(elem);
                    if (el.text().indexOf(rule.contains) !== -1) {
                        el.remove();
                    }
                });
                break;
            }
            case "extractText": {
                const nodes = scope.find(rule.selector).get();
                if (rule.singleMatchOnly && nodes.length !== 1) break;
                for (const rawNode of nodes) {
                    const el = $(rawNode);
                    const bodyText = rule.subSelector
                        ? el.find(rule.subSelector).text().trim()
                        : el.text().trim();
                    let title = rule.titleFromText ? el.text().trim() : (rule.title ?? "");
                    if (rule.authorSelector) {
                        const author = el.find(rule.authorSelector).text().trim();
                        if (author) title = title ? `${title} by ${author}` : author;
                    }
                    if (rule.dateSelector) {
                        const dateStr = el.find(rule.dateSelector).text().trim();
                        if (dateStr) title = title ? `${title} on ${dateStr}` : dateStr;
                    }
                    if (bodyText || (rule.titleFromText && title)) {
                        const featureText = rule.titleFromText ? "" : bodyText;
                        record(el, title, featureText);
                    } else if (rule.removeIfEmpty) {
                        el.remove();
                    }
                }
                break;
            }
            case "extractFigureImageAlt": {
                const minArea = rule.minAreaRoot ?? 300;
                const figures = scope.find("figure").get();
                for (const rawFig of figures) {
                    const figure = $(rawFig);
                    if (figure.find("figcaption").length > 0) continue;
                    const altText = figure.find("img").attr("alt")?.trim();
                    if (altText) {
                        record(figure, "Image", altText);
                        continue;
                    }
                    const dli = figure.find(".js-delayed-image-load");
                    const delayedAlt = dli.attr("data-alt")?.trim();
                    if (delayedAlt) {
                        const width = parseInt(dli.attr("data-width") || "0", 10);
                        const height = parseInt(dli.attr("data-height") || "0", 10);
                        if (Math.sqrt(width * height) < minArea) figure.remove();
                        else record(figure, "Image", delayedAlt);
                    }
                }
                break;
            }
        }
    }
}

function parseDeclarativeDate($: cheerio.Root, rules: DeclarativeDateRule[] | undefined): Date | undefined {
    if (!rules) return undefined;
    for (const rule of rules) {
        const node = $(rule.selector).first();
        if (node.length === 0) continue;
        const raw = rule.attr ? node.attr(rule.attr)?.trim() : node.text().trim();
        if (!raw) continue;
        if (rule.unixSeconds) {
            const sec = parseInt(raw, 10);
            if (!Number.isNaN(sec)) return moment(sec * 1000).toDate();
            continue;
        }
        const parsed = rule.utc
            ? (rule.format ? moment.utc(raw, rule.format).local() : moment.utc(raw).local())
            : (rule.format ? moment(raw, rule.format) : moment(raw));
        if (parsed.isValid()) return parsed.toDate();
    }
    return undefined;
}

export function extractWithDeclarativeSchema(
    schema: IDeclarativeExtractorSchema,
    html: string,
    descriptor: INewsArticleDescriptor,
): IDeclarativeExtractionResult {
    return extractFromCheerioRoot(schema, cheerio.load(html), html.length, descriptor);
}

export function extractFromCheerioRoot(
    schema: IDeclarativeExtractorSchema,
    $: cheerio.Root,
    htmlLength: number,
    descriptor: INewsArticleDescriptor,
): IDeclarativeExtractionResult {
    let activeBody: DeclarativeExtractorBody = schema;
    let branchName = "default";
    let expectedEmpty = false;

    if (schema.branches) {
        for (const branch of schema.branches) {
            const matchCount = $(branch.matchSelector).length;
            const matched = branch.exactMatchCount !== undefined
                ? matchCount === branch.exactMatchCount
                : matchCount > 0;
            if (matched) {
                activeBody = branch.schema;
                branchName = branch.name;
                expectedEmpty = Boolean(branch.expectedEmpty);
                break;
            }
        }
    }

    const sections: INewsArticleSection[] = [];
    let header: string | null = null;
    let paragraphs: string[] = [];
    let figure: string | null = null;
    let author: string | undefined = undefined;
    const markClass = `decl_${randomId()}`;
    const markSelector = `.${markClass}`;
    const featureRegistry: Record<string, ExtractedFeatureMark> = {};

    function commit() {
        if (header !== null) {
            sections.push({text: header, kind: "header"});
            header = null;
        }
        if (figure !== null) {
            sections.push({text: figure, kind: "figure"});
            figure = null;
        }
        if (paragraphs.length > 0) {
            sections.push({text: paragraphs, kind: "paragraphs"});
            paragraphs = [];
        }
    }

    function addFeatureComponent(comp: ExtractedFeatureMark | undefined) {
        if (!comp) return;
        if (comp.title) sections.push({text: comp.title, kind: "feature-title"});
        if (comp.text && (typeof comp.text === "string" ? comp.text.length > 0 : comp.text.length > 0)) {
            sections.push({text: comp.text, kind: "feature"});
        }
    }

    applyDeclarativeRules($, $.root(), activeBody.pageRules, "page", markClass, featureRegistry, sections);

    const zeroMatchSelectors: string[] = [];
    if (activeBody.authorSelector) {
        const matched = $(activeBody.authorSelector);
        if (matched.length === 0) zeroMatchSelectors.push(activeBody.authorSelector);
        author = arrayToText(matched.get().map((a) => cheerio(a).text().trim()));
        if (author && (author.startsWith("By") || author.startsWith("by"))) {
            author = author.substr(2);
        }
    }

    const publicationDate = parseDeclarativeDate($, activeBody.date);

    if (activeBody.articleTitleSelector) {
        const titleEl = $(activeBody.articleTitleSelector);
        if (titleEl.length === 0) zeroMatchSelectors.push(activeBody.articleTitleSelector);
        const titleText = titleEl.text().trim();
        if (titleText) header = titleText;
    }

    // Apply filterSelectors BEFORE querying contentScope (matching SimpleExtractor ordering).
    if (activeBody.filterSelectors) {
        for (const selector of activeBody.filterSelectors) {
            $.root().find(selector).remove();
        }
    }

    const contentScope =
        activeBody.pageContentSelector === "*" ? $.root() : $(activeBody.pageContentSelector);
    const pageContentMatches = contentScope.length;
    if (activeBody.pageContentSelector !== "*" && pageContentMatches === 0) {
        zeroMatchSelectors.push(activeBody.pageContentSelector);
    }

    applyDeclarativeRules($, contentScope, activeBody.articleRules, "article", markClass, featureRegistry, sections);

    commit();

    const subSelectors: string[] = ["p", markSelector];
    if (activeBody.extractHeaderCaptions) subSelectors.push("h1, h2, h3, h4, h5");
    if (activeBody.extractFigureCaptions) subSelectors.push("figcaption");
    if (activeBody.extractListingsText) subSelectors.push("li");
    const combinedSubSelector = subSelectors.join(", ");

    const seen = new Set<cheerio.Element>();
    contentScope.each((_idx, element) => {
        $(element).find(combinedSubSelector).each((_jdx, par: cheerio.Element) => {
            if (seen.has(par)) return;
            seen.add(par);
            const elem = $(par);
            if (elem.is(markSelector)) {
                commit();
                addFeatureComponent(featureRegistry[elem.attr("id") || ""]);
                return;
            }
            if (par.type === "text") return;
            const tag = par.tagName;
            const text = elem.text().trim();
            if (text.length === 0) return;

            if (tag === "p" || tag === "li") {
                if (tag === "li" && elem.find("p").get().length > 0) return;
                paragraphs.push(text);
            } else if (/h[123456]/i.test(tag)) {
                commit();
                header = text;
                commit();
            } else if (tag === "figcaption") {
                commit();
                figure = text;
                commit();
            }
        });
    });

    commit();

    let finalSections = sections;
    if (activeBody.filterText && activeBody.filterText.length > 0) {
        const lowerFilters = activeBody.filterText
            .map((f) => f.trim().toLowerCase())
            .filter((f) => f.length > 0);
        for (const filter of lowerFilters) {
            finalSections = finalSections.filter((s) => {
                if (typeof s.text === "string") {
                    return s.text.toLowerCase().indexOf(filter) === -1;
                }
                s.text = s.text.filter((ss) => ss.toLowerCase().indexOf(filter) === -1);
                return s.text.length > 0;
            });
        }
    }

    finalSections = finalSections.filter((s) =>
        typeof s.text === "string" ? s.text.length > 0 : s.text.length > 0,
    );

    // Count surviving body paragraphs AFTER filterText so filtered-out boilerplate never hides drift.
    let paragraphCount = 0;
    for (const s of finalSections) {
        if (s.kind === "paragraphs") {
            paragraphCount += Array.isArray(s.text) ? s.text.length : 1;
        }
    }

    const expectedMinParagraphs = expectedEmpty ? 0 : (activeBody.expectedMinParagraphs ?? 1);
    const nonTrivialHtml = htmlLength >= MIN_NON_TRIVIAL_HTML_LEN;
    const selectorMissed = activeBody.pageContentSelector !== "*" && pageContentMatches === 0;
    const driftDetected =
        !expectedEmpty &&
        nonTrivialHtml &&
        (paragraphCount < expectedMinParagraphs || selectorMissed);

    const telemetry: IExtractionYieldTelemetry = {
        sourceUid: schema.sourceUid,
        url: descriptor.url,
        branchName,
        pageContentSelector: activeBody.pageContentSelector,
        pageContentMatches,
        paragraphCount,
        sectionCount: finalSections.length,
        expectedMinParagraphs,
        htmlLength,
        expectedEmpty,
        driftDetected,
        zeroMatchSelectors,
    };

    const outputSections = driftDetected
        ? [{kind: "paragraphs" as const, text: [FALLBACK_DRIFT_MESSAGE]}]
        : finalSections;

    return {
        article: {
            author,
            publicationDate,
            sections: outputSections,
            ...descriptor,
        },
        telemetry,
    };
}

export function emitExtractionDriftTelemetry(telemetry: IExtractionYieldTelemetry) {
    if (!telemetry.driftDetected) return;
    try {
        // Emit structured telemetry without raw unredacted HTML blobs; raw snapshots are captured
        // separately through platform's sanitized `/errors/report` intake door.
        const payload = JSON.stringify({
            kind: "extraction-drift",
            sourceUid: telemetry.sourceUid,
            url: telemetry.url,
            branchName: telemetry.branchName,
            pageContentSelector: telemetry.pageContentSelector,
            pageContentMatches: telemetry.pageContentMatches,
            paragraphCount: telemetry.paragraphCount,
            expectedMinParagraphs: telemetry.expectedMinParagraphs,
            zeroMatchSelectors: telemetry.zeroMatchSelectors,
            htmlLength: telemetry.htmlLength,
        });
        voxmate?.system?.telemetry?.error?.(
            `extraction-drift:${telemetry.sourceUid}:${telemetry.pageContentSelector}`,
            payload,
        );
    } catch {
        // Non-system or test runtimes without telemetry intrinsic stay unaffected.
    }
}

export class DeclarativeExtractor extends ArticleExtractor {
    constructor(readonly schema: IDeclarativeExtractorSchema) {
        super();
    }

    async getArticle(
        $: cheerio.Root,
        descriptor: INewsArticleDescriptor,
        _browser: Browser,
        rawHtmlLength?: number,
    ): Promise<INewsArticle> {
        const htmlLen = rawHtmlLength ?? $.root().text().length;
        const result = extractFromCheerioRoot(this.schema, $, htmlLen, descriptor);
        if (result.telemetry.driftDetected) {
            emitExtractionDriftTelemetry(result.telemetry);
        }
        return result.article;
    }
}
