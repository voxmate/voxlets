import {RollActivity} from "@voxmate/orc/RollActivity";
import {IDemo} from "./demo";
import {DemoListActivity} from "./DemoListActivity";
import {Remarks} from "./Remarks";
import {ROUND} from "./round";
import {soundDemos} from "./sound";
import {touchDemos} from "./touch";

export class TechDemoActivity extends RollActivity<void> {

    private readonly remarks = new Remarks();

    protected override async run(): Promise<void> {
        void this.remarks.send();
        const menu = this.roll().setTitle(`${ROUND}.`);
        menu.add("Sound", () => this.openList(soundDemos));
        menu.add("Touch", () => this.openList(touchDemos));
        menu.add(async () => {
            await this.sayDynamicContent(`Send again. Remarks that are still on this phone: ${this.remarks.waiting}`);
        }, () => this.sendAgain()).showWhen(async () => this.remarks.waiting > 0);
        await menu.run();
    }

    private async openList(demos: readonly IDemo[]): Promise<void> {
        await this.exec(new DemoListActivity(demos, this.remarks));
    }

    private async sendAgain(): Promise<void> {
        await this.freeze(this.remarks.send(), "Sending");
        await this.sayDynamicInfo(this.remarks.waiting === 0 ? "Sent." : "That did not work. They stay on this phone.");
    }
}
