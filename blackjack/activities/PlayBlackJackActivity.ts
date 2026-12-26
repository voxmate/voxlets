import {Activity} from "@voxmate/orc/orc";
import {Actor, Gesture} from "@voxmate/voxmate";

import {type Card, isBlackjack, isBusted, Round, totalOf} from "../round";

export class PlayBlackJackActivity extends Activity {

    private round!: Round;
    private cash: number = 100;
    private bet: number = 10;
    private rulesAnnounceCount = 0;

    constructor() {
        super();
        this.cash = parseInt(localStorage.getItem("CASH") ?? "100");
    }

    startGame() {
        this.round = new Round();
        this.cash -= this.bet;

        this.save();
    }

    async help() {
        return [
            "This is a simple demo game of black jack.",
            "We made it to showcase Voxmate for 2018 Vision Village event in Solihull, UK"
        ];
    }

    private buildCardString(cards: Card[], skip: number): string[] {
        return cards.slice(skip).map(({name, suit}) => `${name} of ${suit}`);
    }

    async describeState(skipMe: number, skipDealer: number, userFirst: boolean) {
        const {player, dealer} = this.round;

        const mine = [...this.buildCardString(player, skipMe), `I have ${totalOf(player)}`];
        const dealers = [...this.buildCardString(dealer, skipDealer), `I have ${totalOf(dealer)}`];
        const hasNewDealerCards = dealer.length > skipDealer;

        if (userFirst) await this.saySkippingMultiple(Actor.Informational, ...mine);
        if (hasNewDealerCards) await this.saySkippingMultiple(Actor.Content, ...dealers);
        if (!userFirst) await this.saySkippingMultiple(Actor.Informational, ...mine);
    }

    save() {
        localStorage.setItem("CASH", this.cash.toString());
    }

    private async payOut() {
        const {isOver, winner} = this.round;
        if (!isOver || winner === "dealer") return await this.saySkippingContent("I won this time.");
        this.cash += winner === "player" ? 2 * this.bet : this.bet;
        this.save();
        await this.saySkippingContent(winner === "player" ? "You won!" : "Nobody won. You get your bet back.");
    }

    private async announceCash() {
        await this.sayDynamicContent(`You've got ${this.cash} dollars`);
    }

    protected async run() {

        await this.saySkippingContent("I'll be your dealer today");
        await this.announceCash();

        while (this.cash > 0) {

            await this.saySkippingContent(`Swipe down to place ${this.bet} dollar bet`);
            await this.get();

            this.startGame();

            let [myCount, dealerCount] = [0, 0];
            let stage = 0;

            do {

                await this.describeState(myCount, dealerCount, stage == 1);

                if (stage === 0)
                    stage = 1;

                dealerCount = this.round.dealer.length;
                myCount = this.round.player.length;

                if (this.round.isOver) {
                    if (isBlackjack(this.round.dealer)) await this.saySkippingContent("I got blackjack!");
                    else if (isBlackjack(this.round.player)) await this.saySkippingContent("You got blackjack");
                    else if (isBusted(this.round.player)) await this.sayInfo("I am busted", {forwardInterrupt: true});
                    break;
                }

                if (this.rulesAnnounceCount < 3) {
                    await this.saySkippingContent("Swipe up to stand, double tap to hit");
                    ++this.rulesAnnounceCount;
                }

                const ui = await this.get();
                if (ui.kind == "gesture") {

                    if (ui.gesture === Gesture.DoubleTap) {
                        this.round.hit();
                    }

                    if (ui.gesture === Gesture.Up) {
                        stage = 2;
                        this.round.stand();
                    }
                }
            } while (this.isActive);

            await this.payOut();
            await this.announceCash();
        }

        await this.saySkippingContent(
            "You run out of cash buddy.",
            "Come back when you got some more");

        localStorage.clear();
    }
}
