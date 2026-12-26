import {RollActivity} from "@voxmate/orc/RollActivity";
import {IConversation, SpatialAudioDirector} from "@voxmate/orc/spatial";
import {beforeEach, describe, expect, test, vi} from "vitest";
import {withVoices} from "./conversation";

const HERE = {x: 1, y: 2};

let voices: IConversation;
let openConversation: ReturnType<typeof vi.fn>;
let confirm: ReturnType<typeof vi.fn>;
let patience: Promise<undefined>;
let waitLonger: ReturnType<typeof vi.fn>;

beforeEach(() => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    voices = {say: vi.fn(), hush: vi.fn(), close: vi.fn()};
    openConversation = vi.fn(async () => voices);
    confirm = vi.fn(async () => true);
    patience = new Promise(() => undefined);
    waitLonger = vi.fn();
});

function speak<T>(fn: (voices: IConversation) => Promise<T>): Promise<T | null> {
    const activity = {
        race: (...promises: Promise<unknown>[]) => Promise.race(promises), delay: () => patience, exec: waitLonger, confirm
    } as unknown as RollActivity;
    return withVoices(activity, {openConversation} as unknown as SpatialAudioDirector, [], HERE, fn);
}

test("the voices are let go when everything is said, and also after an error", async () => {
    expect(await speak(async () => "said")).toBe("said");
    expect(voices.close).toHaveBeenCalledTimes(1);

    await expect(speak(async () => {
        throw new Error("lost my words");
    })).rejects.toThrow("lost my words");
    expect(voices.close).toHaveBeenCalledTimes(2);
});

test("without a connection the player is told so, and can try again", async () => {
    openConversation.mockRejectedValueOnce("offline").mockRejectedValueOnce("unavailable");

    expect(await speak(async () => "said")).toBe("said");

    expect(confirm.mock.calls.map(([question]) => question)).toEqual([
        "There is no internet connection to load the voices. Do you want to try again?",
        "The voices could not be loaded. Do you want to try again?"
    ]);
});

test("a player who gives up hears nothing", async () => {
    openConversation.mockRejectedValue("offline");
    confirm.mockResolvedValue(false);
    const talk = vi.fn(async () => "said");

    expect(await speak(talk)).toBe(null);
    expect(talk).not.toHaveBeenCalled();
});

describe("voices that take long to load", () => {
    let arrive: (voices: IConversation) => void;

    beforeEach(() => {
        openConversation.mockReturnValue(new Promise<IConversation>(resolve => arrive = resolve));
        patience = Promise.resolve(undefined);
    });

    test("are waited for, and then heard", async () => {
        waitLonger.mockImplementation(async () => {
            arrive(voices);
            return {value: voices};
        });
        expect(await speak(async () => "said")).toBe("said");
        expect(waitLonger).toHaveBeenCalledTimes(1);
    });

    test("are let go when they arrive after the player has given up", async () => {
        const talk = vi.fn(async () => "said");
        waitLonger.mockResolvedValue(undefined);

        expect(await speak(talk)).toBe(null);
        arrive(voices);
        await vi.waitFor(() => expect(voices.close).toHaveBeenCalledTimes(1));
        expect(talk).not.toHaveBeenCalled();
    });
});
