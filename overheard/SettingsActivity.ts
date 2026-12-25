import {RollActivity} from "@voxmate/orc/RollActivity";
import {ISpatialUxDriver, VoiceMode} from "@voxmate/orc/spatial";
import voxmate from "@voxmate/voxmate";

export interface ISettings {
    drivers: readonly ISpatialUxDriver[];
    currentDriver(): ISpatialUxDriver;
    useDriver(id: string): void;

    currentVoices(): VoiceMode;
    useVoices(voices: VoiceMode): void;
}

const VOICES: { [mode in VoiceMode]: string } = {
    recorded: "Recorded voices",
    live: "Live voices"
};

export class SettingsActivity extends RollActivity<void> {

    constructor(private readonly settings: ISettings) {
        super({isSubordinate: true});
    }

    protected override async run(): Promise<void> {
        const {settings} = this;
        const menu = this.roll();
        menu.add(async () => {
            await this.sayDynamicContent(`Controls: ${settings.currentDriver().name}`);
        }, () => this.chooseDriver());
        menu.add(async () => {
            await this.sayDynamicContent(VOICES[settings.currentVoices()]);
        }, () => this.chooseVoices());
        await menu.run();
    }

    private async chooseDriver(): Promise<void> {
        const {drivers, useDriver} = this.settings;
        const choice = this.roll();
        for (const {id, name, help} of drivers)
            choice.add(name, async () => {
                useDriver(id);
                await this.sayDynamicInfo(`${name}. ${help.join(" ")}`);
                return true;
            });
        await choice.run();
    }

    private async chooseVoices(): Promise<void> {
        const {useVoices} = this.settings;
        const choice = this.roll();
        choice.add(VOICES.recorded, async () => {
            useVoices("recorded");
            return true;
        });
        choice.add(`${VOICES.live}. They are made while you play, need the internet, and can cost credits.`,
            async () => {
                if (await this.wrap(voxmate.permissions.request("voice-actor"))) {
                    useVoices("live");
                    await this.sayDynamicInfo("Live voices are on. What has been loaded already is still a recording.");
                } else {
                    await this.sayDynamicInfo("The voices stay recorded. " +
                        "The game can ask you again the next time you open it.");
                }
                return true;
            });
        await choice.run();
    }
}
