import {Browser, RssFeedNewsProvider} from "../providers";
import {DeclarativeExtractor, IDeclarativeExtractorSchema} from "../declarativeExtractor";
import {EN} from "@voxmate/voxmate";

export const SKY_NEWS_SCHEMA: IDeclarativeExtractorSchema = {
    version: 1,
    sourceUid: "http://feeds.skynews.com/feeds/rss/",
    pageContentSelector: ".sdc-article-body",
    extractHeaderCaptions: true,
    extractFigureCaptions: true,
    extractListingsText: true,
    authorSelector: ".sdc-article-author__byline",
    date: [
        {
            selector: ".sdc-article-date__date-time",
            format: "dddd DD MMMM YYYY HH:mm",
            utc: true,
        },
    ],
    filterSelectors: [".sdc-article-related-stories", ".sdc-article-custom-markup"],
    filterText: [":: Listen to"],
    pageRules: [
        {
            kind: "extractText",
            selector: "h2",
            titleFromText: true,
            singleMatchOnly: true,
        },
    ],
    articleRules: [
        {
            kind: "removeTextContaining",
            selector: "p strong",
            contains: "Listen to the Daily podcast on",
        },
        {
            kind: "extractText",
            selector: ".twitter-tweet",
            title: "Tweet",
            removeIfEmpty: true,
        },
    ],
    expectedMinParagraphs: 1,
};

export class SkyNews extends RssFeedNewsProvider {
    constructor(browser: Browser) {
        super(browser, {
            rootUrl: SKY_NEWS_SCHEMA.sourceUid,
            descriptor: {
                language: EN,
                description: "An online edition of Sky News, a British free-to-air television news channel founded in 1989. " +
                    "Sky News reports on a wide range of stories in the UK and around the world, ranging from politics to business and arts.",
                name: "Sky News"
            },
            categories: [
                {feedUrl: "home.xml", listable: true, name: "All Articles"},
                {feedUrl: "uk.xml", listable: true, name: "UK"},
                {feedUrl: "world.xml", listable: true, name: "World"},
                {feedUrl: "politics.xml", listable: true, name: "Politics"},
                {feedUrl: "us.xml", listable: true, name: "US"},
                {feedUrl: "technology.xml", listable: true, name: "Science and Technology"},
                {feedUrl: "business.xml", listable: true, name: "Business"},
                {feedUrl: "entertainment.xml", listable: true, name: "Ents and Arts"},
                {feedUrl: "strange.xml", listable: true, name: "Offbeat"},
            ],
            extractor: new DeclarativeExtractor(SKY_NEWS_SCHEMA)
        });
    }
}
