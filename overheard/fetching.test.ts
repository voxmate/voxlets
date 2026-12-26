import {beforeEach, expect, test, vi} from "vitest";
import {Fetcher} from "./fetching";

type Download = Promise<void> & { arrive(): void, cancel: ReturnType<typeof vi.fn> };

const {ensure} = vi.hoisted(() => ({ensure: vi.fn()}));
vi.mock("@voxmate/voxmate", () => ({default: {assets: {ensure}}}));

let downloads: { [name: string]: Download };

beforeEach(() => {
    downloads = {};
    ensure.mockReset().mockImplementation((name: string) => {
        let arrive!: () => void;
        let refuse!: (reason: string) => void;
        const arrival = new Promise<void>((resolve, reject) => [arrive, refuse] = [resolve, reject]);
        return downloads[name] = Object.assign(arrival, {arrive, cancel: vi.fn(() => refuse("cancelled"))});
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
