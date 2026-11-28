import {Browser, RssFeedNewsProvider} from "../providers";
import {DeclarativeExtractor, IDeclarativeExtractorSchema} from "../declarativeExtractor";
import cheerio from "cheerio";
import {EN} from "@voxmate/voxmate";

export function isVideoPost($: cheerio.Root): boolean {
    return $.root().find(".vxp").length == 1;
}

export const BBC_SCHEMA: IDeclarativeExtractorSchema = {
    version: 1,
    sourceUid: "http://feeds.bbci.co.uk/news/",
    pageContentSelector: ".story-body__inner",
    extractHeaderCaptions: true,
    extractFigureCaptions: true,
    extractListingsText: true,
    authorSelector: ".byline__name",
    date: [
        {selector: ".timestamp time", attr: "data-timestamp", unixSeconds: true},
        {selector: ".date.date--v2", attr: "data-seconds", unixSeconds: true},
    ],
    filterSelectors: [
        "h1",
        ".off-screen",
        ".tags-container",
        ".with-extracted-share-icons",
        ".sp-media-asset__smp-message",
        ".bbc-news-vj-embed-wrapper",
    ],
    pageRules: [{kind: "removeAfter", selector: ".story-body"}],
    articleRules: [
        {kind: "removeLinkOnlyLists", listSelector: "ul"},
        {
            kind: "extractText",
            selector: ".social-embed",
            title: "Tweet",
            subSelector: ".twitter-tweet",
            removeIfEmpty: true,
        },
        {kind: "extractFigureImageAlt", minAreaRoot: 300},
    ],
    expectedMinParagraphs: 1,
    branches: [
        {
            name: "video-post",
            matchSelector: ".vxp",
            exactMatchCount: 1,
            expectedEmpty: true,
            schema: {
                pageContentSelector: ".vxp-media__summary",
                pageRules: [{kind: "staticBanner", title: "Video Post"}],
                expectedMinParagraphs: 0,
            },
        },
    ],
};

export class BBC extends RssFeedNewsProvider {
    constructor(browser: Browser) {
        super(browser, {
            rootUrl: BBC_SCHEMA.sourceUid,
            descriptor: {
                language: EN,
                description: "British public service broadcaster. World's largest broadcast news gathering operation, " +
                    "BBC provides readers with latest UK and World News, as well as long reads and educational material",
                name: "BBC"
            },
            categories: [
                {feedUrl: "rss.xml", listable: true, name: "Top Stories"},
                {
                    feedUrl: "uk/rss.xml", listable: true, name: "UK News", subs: [
                        {feedUrl: "england/rss.xml", listable: true, name: "England"},
                        {feedUrl: "northern_ireland/rss.xml", listable: true, name: "Northern Ireland"},
                        {feedUrl: "scotland/rss.xml", listable: true, name: "Scotland"},
                        {feedUrl: "wales/rss.xml", listable: true, name: "Wales"},
                    ]
                },
                {
                    feedUrl: "world/rss.xml", listable: true, name: "World News", subs: [
                        {feedUrl: "world/us_and_canada/rss.xml", listable: true, name: "US and Canada"},
                        {feedUrl: "world/europe/rss.xml", listable: true, name: "Europe"},
                        {feedUrl: "world/middle_east/rss.xml", listable: true, name: "Middle East"},
                        {feedUrl: "world/latin_america/rss.xml", listable: true, name: "Latin America"},
                        {feedUrl: "world/asia/rss.xml", listable: true, name: "Asia"},
                        {feedUrl: "world/africa/rss.xml", listable: true, name: "Africa"},
                    ]
                },
                {feedUrl: "business/rss.xml", listable: true, name: "Business"},
                {feedUrl: "politics/rss.xml", listable: true, name: "Politics"},
                {feedUrl: "health/rss.xml", listable: true, name: "Health"},
                {feedUrl: "education/rss.xml", listable: true, name: "Education"},
                {feedUrl: "science_and_environment/rss.xml", listable: true, name: "Science and Environment"},
                {feedUrl: "stories/rss.xml", listable: true, name: "Stories"},
                {feedUrl: "technology/rss.xml", listable: true, name: "Technology"},
                {feedUrl: "entertainment_and_arts/rss.xml", listable: true, name: "Entertainment and Arts"},
                {feedUrl: "explainers/rss.xml", listable: true, name: "Explainers"},
                {feedUrl: "newsbeat/rss.xml", listable: true, name: "Newsbeat"},
                {feedUrl: "reality_check/rss.xml", listable: true, name: "Reality Check"},
                {feedUrl: "the_reporters/rss.xml", listable: true, name: "Long Reads"},
                {feedUrl: "have_your_say/rss.xml", listable: true, name: "Have your say"},
            ],
            extractor: new DeclarativeExtractor(BBC_SCHEMA)
        });
    }
}
