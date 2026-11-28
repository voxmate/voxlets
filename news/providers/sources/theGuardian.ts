import {Browser, RssFeedNewsProvider} from "../providers";
import {DeclarativeExtractor, IDeclarativeExtractorSchema} from "../declarativeExtractor";
import {EN} from "@voxmate/voxmate";

const GUARDIAN_TWEET_RULE = {
    kind: "extractText" as const,
    selector: ".element-tweet",
    title: "Tweet",
    subSelector: ".tweet-body",
    authorSelector: ".tweet__user-name",
    dateSelector: ".tweet-date",
    removeIfEmpty: true,
};

export const THE_GUARDIAN_SCHEMA: IDeclarativeExtractorSchema = {
    version: 1,
    sourceUid: "https://www.theguardian.com/",
    articleTitleSelector: ".content__standfirst",
    pageContentSelector: ".content__article-body",
    extractFigureCaptions: true,
    extractListingsText: true,
    authorSelector: "span[itemprop=author]",
    date: [{selector: "time[itemprop=datePublished]", format: "ddd DD MMM YYYY HH mm"}],
    filterSelectors: [".submeta", "span.bullet"],
    articleRules: [GUARDIAN_TWEET_RULE],
    expectedMinParagraphs: 1,
    branches: [
        {
            name: "liveblog",
            matchSelector: ".content__main-column--liveblog",
            schema: {
                pageContentSelector: ".block--content",
                extractHeaderCaptions: true,
                extractFigureCaptions: true,
                extractListingsText: true,
                filterSelectors: [".block-time", ".liveblog-block-byline__name"],
                articleRules: [GUARDIAN_TWEET_RULE],
                expectedMinParagraphs: 1,
            },
        },
    ],
};

export class TheGuardian extends RssFeedNewsProvider {
    constructor(browser: Browser) {
        super(browser, {
            rootUrl: THE_GUARDIAN_SCHEMA.sourceUid,
            descriptor: {
                language: EN,
                description: "An online edition of The Guardian, British daily tabloid founded in 1821. " +
                    "It features UK and World News, sports, culture and lifestyle coverage, as well as editorial columns, opinion pieces and analyses.",
                name: "The Guardian"
            },
            categories: [
                {
                    feedUrl: "international/rss", listable: true, name: "World News", subs: [
                        {feedUrl: "uk-news/rss", listable: true, name: "UK News"},
                        {feedUrl: "uk/environment/rss", listable: true, name: "Environment"},
                        {feedUrl: "science/rss", listable: true, name: "Science"},
                        {feedUrl: "cities/rss", listable: true, name: "Cities"},
                        {feedUrl: "global-development/rss", listable: true, name: "Global Development"},
                        {feedUrl: "uk/technology/rss", listable: true, name: "Technology"},
                        {feedUrl: "uk/business/rss", listable: true, name: "Business"},
                        {feedUrl: "tone/obituaries/rss", listable: true, name: "Obituaries"},
                    ]
                },
                {
                    feedUrl: "uk/commentisfree/rss", listable: true, name: "Opinion", subs: [
                        {feedUrl: "profile/editorial/rss", listable: true, name: "The Guardian view"},
                        {feedUrl: "index/contributors/rss", listable: true, name: "Columnists"},
                        {feedUrl: "tone/letters/rss", listable: true, name: "Letters"},
                    ]
                },
                {
                    feedUrl: "uk/sport/rss", listable: true, name: "Sport", subs: [
                        {feedUrl: "football/rss", listable: true, name: "Football"},
                        {feedUrl: "sport/cricket/rss", listable: true, name: "Cricket"},
                        {feedUrl: "sport/rugby-union/rss", listable: true, name: "Rugby union"},
                        {feedUrl: "sport/tennis/rss", listable: true, name: "Tennis"},
                        {feedUrl: "sport/cycling/rss", listable: true, name: "Cycling"},
                        {feedUrl: "sport/formulaone/rss", listable: true, name: "Formula one"},
                        {feedUrl: "sport/golf/rss", listable: true, name: "Golf"},
                        {feedUrl: "sport/us-sport/rss", listable: true, name: "US sports"},
                    ]
                },
                {
                    feedUrl: "uk/culture/rss", listable: true, name: "Culture", subs: [
                        {feedUrl: "books/rss", listable: true, name: "Books"},
                        {feedUrl: "music/rss", listable: true, name: "Music"},
                        {feedUrl: "uk/tv-and-radio/rss", listable: true, name: "TV and radio"},
                        {feedUrl: "artanddesign/rss", listable: true, name: "Art and design"},
                        {feedUrl: "uk/film/rss", listable: true, name: "Film"},
                        {feedUrl: "music/classical-music-and-opera/rss", listable: true, name: "Classical"},
                        {feedUrl: "stage/rss", listable: true, name: "Stage"},
                    ]
                },
                {
                    feedUrl: "uk/lifeandstyle/rss", listable: true, name: "Lifestyle", subs: [
                        {feedUrl: "fashion/rss", listable: true, name: "Fashion"},
                        {feedUrl: "food/rss", listable: true, name: "Food"},
                        {feedUrl: "tone/recipes/rss", listable: true, name: "Recipes"},
                        {feedUrl: "lifeandstyle/love-and-sex/rss", listable: true, name: "Love and sex"},
                        {
                            feedUrl: "lifeandstyle/health-and-wellbeing/rss",
                            listable: true,
                            name: "Health and fitness"
                        },
                        {feedUrl: "lifeandstyle/home-and-garden/rss", listable: true, name: "Home and garden"},
                        {feedUrl: "lifeandstyle/women/rss", listable: true, name: "Women"},
                        {feedUrl: "lifeandstyle/men/rss", listable: true, name: "Men"},
                    ]
                },
            ],
            extractor: new DeclarativeExtractor(THE_GUARDIAN_SCHEMA)
        });
    }
}
