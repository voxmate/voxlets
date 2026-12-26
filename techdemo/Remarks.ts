import {useBackend} from "@voxmate/orc/backend";
import {Verdict} from "./QuestionActivity";
import {ROUND} from "./round";

export interface IRemark {
    demo: string;
    verdict: Verdict | null;
    words: string | null;
    facts: string[];
    switches: { [name: string]: string };
    wasLeftEarly: boolean;
}

export interface IKeptRemark extends IRemark {
    id: string;
    round: string;
    madeAt: number;
}

declare abstract class TechDemoBackend {
    keepRemark(remark: IKeptRemark): Promise<{ ok: true }>;
}

const WAITING = "remarks";

export class Remarks {

    private readonly backend = useBackend<typeof TechDemoBackend>({reads: ["keepRemark"]});
    private sending: Promise<void> = Promise.resolve();

    get waiting(): number {
        return this.read().length;
    }

    keep(remark: IRemark): void {
        const madeAt = Date.now();
        const id = `${madeAt.toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
        this.write([...this.read(), {...remark, id, round: ROUND, madeAt}]);
        void this.send();
    }

    send(): Promise<void> {
        this.sending = this.sending.then(() => this.sendWaiting());
        return this.sending;
    }

    private async sendWaiting(): Promise<void> {
        for (const remark of this.read()) {
            try {
                await this.backend.keepRemark(remark);
                this.write(this.read().filter(({id}) => id !== remark.id));
            } catch (reason) {
                console.warn("A remark stays on this phone for now:", reason);
            }
        }
    }

    private read(): IKeptRemark[] {
        return JSON.parse(localStorage.getItem(WAITING) ?? "[]");
    }

    private write(remarks: IKeptRemark[]): void {
        localStorage.setItem(WAITING, JSON.stringify(remarks));
    }
}
