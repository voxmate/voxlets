import {Activity, Orchestrator} from "@voxmate/orc/orc";
import {nextPosition} from "@voxmate/orc/ListPosition";
import {Gesture} from "@voxmate/voxmate";

interface Tip {
    title: string;
    text: string;
}

const tips: Tip[] = [
    {title: "Watering", text: "Water early in the morning."},
    {title: "Soil", text: "Add compost every spring."},
    {title: "Light", text: "Turn pots once a week."},
];

class TipsActivity extends Activity<void> {
    private index = 0;

    async run() {
        while (this.isActive) {
            const tip = tips[this.index];
            const input = await this.say(`${tip.title}. ${tip.text}`) ?? await this.get();
            if (input.gesture === Gesture.Left) {
                return this.end();
            }
            if (input.gesture === Gesture.Right) {
                this.index = nextPosition(this.index, tips.length);
            }
        }
    }
}

export async function main() {
    await new Orchestrator().start(TipsActivity);
}
