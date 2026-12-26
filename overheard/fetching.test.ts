import {beforeEach, expect, test, vi} from "vitest";
import {Fetcher, refusalOf} from "./fetching";

type Download = Promise<void> & { arrive(): void, refuse(reason: string): void, cancel: ReturnType<typeof vi.fn> };

const {ensure} = vi.hoisted(() => ({ensure: vi.fn()}));
vi.mock("@voxmate/voxmate", () => ({default: {assets: {ensure}}}));

let downloads: { [name: string]: Download };

beforeEach(() => {
    downloads = {};
    ensure.mockReset().mockImplementation((name: string) => {
        let arrive!: () => void;
        let refuse!: (reason: string) => void;
        const arrival = new Promise<void>((resolve, reject) => [arrive, refuse] = [resolve, reject]);
        return downloads[name] = Object.assign(arrival, {arrive, refuse, cancel: vi.fn(() => refuse("cancelled"))});
    });
});

test("everything is asked for at once, and is here when the last file has arrived", async () => {
    const fetched = new Fetcher().fetch(["one", "two"], {loadingSound: false});
    expect(ensure.mock.calls).toEqual([["one", {loadingSound: false}], ["two", {loadingSound: false}]]);

    downloads.one.arrive();
    downloads.two.arrive();
    await expect(fetched).resolves.toBeUndefined();
});

test("after stopping nothing is under way any more, and what has arrived is left alone", async () => {
    const fetcher = new Fetcher();
    const over = fetcher.fetch(["one"], {loadingSound: false});
    downloads.one.arrive();
    await over;
    const stopped = fetcher.fetch(["two", "three"], {loadingSound: true});

    fetcher.stop();

    await expect(stopped).rejects.toBe("cancelled");
    expect(downloads.one.cancel).not.toHaveBeenCalled();
    expect(downloads.two.cancel).toHaveBeenCalledTimes(1);
    expect(downloads.three.cancel).toHaveBeenCalledTimes(1);
});

test("a lost connection is noticed although the files that are needed first are stuck on their way", async () => {
    const fetcher = new Fetcher();
    const introduction = fetcher.fetch(["one", "two"], {loadingSound: true});
    const village = fetcher.fetch(["bell"], {loadingSound: false});

    downloads.bell.refuse("offline");

    await expect(Promise.race([introduction, refusalOf(village)])).rejects.toBe("offline");
});

test("the files that are needed first do not wait for the others", async () => {
    const fetcher = new Fetcher();
    const introduction = fetcher.fetch(["one"], {loadingSound: true});
    const village = fetcher.fetch(["bell"], {loadingSound: false});

    downloads.one.arrive();

    await expect(Promise.race([introduction, refusalOf(village)])).resolves.toBeUndefined();
});
