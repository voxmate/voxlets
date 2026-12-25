import {RPCConnectionLost, RPCSocketActivity, subscribe} from "@voxmate/orc/RPCSocketActivity";
import {RpcFault} from "@voxmate/orc/RpcConnection";
import {Activity} from "@voxmate/orc/orc";
import voxmate, {Gesture, IKeyPress, Sound} from "@voxmate/voxmate";
import {getChatSocketUrl, getMessageText, getUserName, HistoryChange, IChatMessage, IChatSettings} from "../chat/common";
import {VoxLiveChatService} from "../chat/VoxLiveChatService";
import {VoxLiveChatHistoryView} from "./VoxLiveChatHistoryView";

const SENDING_PATIENCE_MS = 1_000;

enum ClientStatus {
    Joined,
    Left
}

interface IClientUpdate {
    nick: string;
    status?: ClientStatus;
    event?: "join" | "leave";
    userId?: string;
    channel?: string;
}

interface ISetNickResult {
    ok: boolean;
    nick: string;
    userId?: string;
}

export class VoxLiveChat extends RPCSocketActivity {

    private readonly chat!: VoxLiveChatService;
    private unansweredMessages = 0;
    private lastPost: Promise<void> = Promise.resolve();

    private async updateHistory(): Promise<void> {
        this.chat.history = await this.rpc.call("history") as IChatMessage[];
    }

    private async joinVoxTeamChannel(): Promise<boolean> {
        return await this.rpc.call("joinChannel", {channel: "voxteam"}) as boolean;
    }

    private postMessage(text: string) {
        this.unansweredMessages++;
        this.lastPost = this.lastPost.then(() => this.rpc.call("post", {text: text})).then(
            () => void this.unansweredMessages--,
            (error) => {
                if (error instanceof RPCConnectionLost)
                    return;
                this.unansweredMessages--;
                this.rpc.afterEvents(() => this.tellAside("Your message was not sent."));
            }
        );
    }

    protected override sentenceForFault(fault: RpcFault): string | undefined {
        if (fault.kind !== "lost")
            return super.sentenceForFault(fault);
        return this.unansweredMessages > 0
            ? "There is still no connection. Your last message may not have been sent."
            : "There is still no connection. You left the chat.";
    }

    private async setNick(nick: string): Promise<ISetNickResult | null | undefined> {
        return await this.rpc.call<ISetNickResult | null | undefined>("setNick", {nick: nick});
    }

    protected override async synchronize() {
        const timer = new Date().getTime();

        const nickResult = await this.setNick(this.chatSettings.nick);
        if (nickResult?.userId) {
            this.chat.userId = nickResult.userId;
        } else {
            const profile = await this.wrap(voxmate.system.profile());
            this.chat.userId = profile.userId;
        }

        await Promise.all([this.updateHistory(), this.joinVoxTeamChannel()]);

        const timeTaken = (new Date().getTime()) - timer;
        console.log("Connection took: ", timeTaken, "(ms)");
    }

    private async announceMessage(message: IChatMessage) {

        this.sound(Sound.MessageNotification);

        if (!this.isManagingActivity) {
            return;
        }

        const [nick, userId] = getUserName(message);
        if (userId === this.chat.userId) {
            this.sound(Sound.Good);
            return;
        }

        await this.asSayGroup(async () => {
            if (!message.edited) {
                if (message.isVoxmateTeam)
                    await this.sayDynamicInfo(nick + " from Voxmate");
                else await this.sayDynamicInfo(nick);
                await this.sayDynamicContent(getMessageText(message));
            } else {
                await this.sayDynamicInfo(`${nick} changed their earlier message`);
            }
        });
    }

    private async announceClientUpdate(clientUpdate: IClientUpdate) {

        if (clientUpdate.userId && clientUpdate.userId === this.chat.userId)
            return;

        this.sound(Sound.Ping);

        if (!this.isManagingActivity) {
            return;
        }

        await this.asSayGroup(async () => {
            const nick = clientUpdate.nick;
            const left = clientUpdate.event === "leave" || clientUpdate.status === ClientStatus.Left;
            await this.sayDynamicInfo(
                left ? `${nick} has left the chat` : `${nick} has joined the chat`,
                {forwardInterrupt: true}
            );
        });
    }

    private async execFocused<T>(fn: () => Promise<T>) {
        const activity = new class FocusActivity extends Activity<T> {
            protected async run(): Promise<T> {
                return await fn();
            }
        };
        return await this.exec(activity);
    }

    private async enterMessageInputMode(key: IKeyPress) {
        await this.execFocused(async () => {

            const text = await this.editField(undefined, {
                typed: key,
                allowEmojiInput: true,
                maxLength: 500
            });

            if (text) {
                this.postMessage(text);
                this.tellWhileLost("Your message will be sent when you are connected again, if you stay in the chat.");
            }
        });
    }

    private async browseHistory() {
        await this.exec(new VoxLiveChatHistoryView());
    }

    @subscribe("message")
    async onMessage(message: IChatMessage) {
        if (this.chat.addMessageToHistory(message) !== HistoryChange.KnownMessage)
            await this.announceMessage(message);
    }

    @subscribe("client")
    async onClientUpdate(clientUpdate: IClientUpdate) {
        await this.announceClientUpdate(clientUpdate);
    }

    @subscribe("message-changed")
    async onMessageEdited(message: IChatMessage) {
        this.chat.addMessageToHistory(message);
        await this.announceMessage(message);
    }

    async runConnected(): Promise<any> {
        await this.say("Vox Chat is Connected", {forwardInterrupt: true});

        await this.execOutsideNavigationalScope(async () => {
            while (this.isActive) {
                const ui = await this.get();
                if (ui.kind == "keyPress") {
                    await this.enterMessageInputMode(ui);
                }

                if (ui.kind == "gesture" && ui.gesture == Gesture.Up) {
                    await this.browseHistory();
                }

                if (ui.kind == "gesture" && (ui.gesture == Gesture.Left || ui.gesture == Gesture.DoubleLeft) && await this.mayLeave())
                    return;
            }
        });
    }

    private async mayLeave(): Promise<boolean> {
        if (this.unansweredMessages > 0 && !this.isConnectionLost)
            await this.withTimeout(undefined, SENDING_PATIENCE_MS, this.lastPost);
        return this.unansweredMessages === 0
            || await this.confirm("Your message is not sent yet. Leave the chat without sending it?", true);
    }

    constructor(readonly chatSettings: IChatSettings) {
        super(getChatSocketUrl(), "chat", "chatroom");
    }

}
