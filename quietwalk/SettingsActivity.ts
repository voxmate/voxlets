import {RollActivity} from "@voxmate/orc/RollActivity";
import {ISpatialUxDriver} from "@voxmate/orc/spatial";

export interface ISettings {
    drivers: readonly ISpatialUxDriver[];
    currentDriver(): ISpatialUxDriver;
    useDriver(id: string): void;
}

export class SettingsActivity extends RollActivity<void> {

    constructor(private readonly settings: ISettings) {
        super({isSubordinate: true});
    }

    protected override async run(): Promise<void> {
        const menu = this.roll();
        menu.add(async () => {
            await this.sayDynamicContent(`Controls: ${this.settings.currentDriver().name}`);
        }, () => this.chooseDriver());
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
}
