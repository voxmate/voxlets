import {clientRPC, RPCSocketOptions, subscribe} from "@voxmate/orc/RPCSocketActivity";
import {Activity} from "@voxmate/orc/orc";
import {backendSocketUrl} from "@voxmate/orc/backend";
import {NavigatorActivity} from "@voxmate/orc/navigation/NavigatorActivity";
import {Gesture, Sound} from "@voxmate/voxmate";
import {CancellationToken} from "@voxmate/orc/RPCUtility";
import {GameRoomActivity} from "@voxmate/orc/GameRoomActivity";
import {ControllablePromise} from "@voxmate/voxmate/utility/common";
import {
    describeEnding,
    GameCenterServiceLauncher,
    IGameCenterPlayLaunch,
    IGameCenterServiceLaunch,
    IGameCenterServiceResult,
    MatchEnding,
} from "@voxmate/orc/gamecenter";
import {arrayToText} from "@voxmate/voxmate/utility/array";
import {mult} from "@voxmate/voxmate/utility/strings";
import {RichActivity} from "@voxmate/orc/RichActivity";

const TICTACTOE_IDENT = "github.com/voxmate/voxlets/tictactoe";

function resolveSocketUrl(server: string | undefined, roomId: string): string {
    const encodedRoom = encodeURIComponent(roomId);
    if (!server) {
        return backendSocketUrl(TICTACTOE_IDENT, `/ws/tictactoe/${encodedRoom}`);
    }
    if (/\/ws\/[^/]+\/?$/.test(server)) {
        return `${server.replace(/\/+$/, "")}/${encodedRoom}`;
    }
    return server;
}

interface IGridTile {
    i: number;
    j: number;
    mark: "x" | "o" | null;
}

class TicTacToeGame {
    private _picking: ControllablePromise<IGridTile> | null = null;

    constructor(public grid: IGridTile[], readonly mark: "x" | "o") {
    }

    beginPicking(): Promise<IGridTile> {
        this._picking = new ControllablePromise<IGridTile>();
        return this._picking;
    }

    pick(tile: IGridTile) {
        if (this._picking) {
            tile.mark = this.mark;
            this._picking.resolve(tile);
        }
        this._picking = null;
    }

    get canPick() {
        return !!this._picking;
    }
}

const positions = [
    "North Eastern", "Northern", "North Western",
    "Eastern", "Central", "Western",
    "South Eastern", "Southern", "South Western"];

class TicTacToeBoardActivity extends NavigatorActivity {

    constructor(private readonly game: TicTacToeGame) {
        super(3, 3);
    }

    get grid(): IGridTile[] {
        return this.game.grid;
    }

    async descend(i: number, j: number) {
        const tile = this.grid[i + 3 * j];

        if (tile.mark !== null) {
            this.sound(Sound.Bad);
            return false;
        }

        if (!this.game.canPick) {
            this.sound(Sound.Bad);
            this.setInterrupt(await this.sayInfo("It's not your turn"));
            return false;
        }

        this.sound(Sound.Good);
        this.game.pick(tile);
        return false;
    }

    async describeMapTile(i: number, j: number): Promise<any> {
        const idx = i + 3 * j;
        const pd = positions[idx];
        const mark = this.grid[idx].mark;
        const marking = (mark ? {"x": "crossed", "o": "circled"}[mark] : null) ?? "unmarked";
        await this.sayDynamicContent(`${pd} tile is ${marking}`);
    }

    async handleRepeatedBump(_gesture: Gesture): Promise<void> {
        if (await this.confirm("Do you want to abandon the game?", true))
            throw GameRoomActivity.AbandonGame;
    }
}

export class TicTacToeGameRoom extends GameRoomActivity {

    private game?: TicTacToeGame;

    protected override async synchronize() {
        await super.synchronize();
        const {grid, mark} = await this.rpc.call("info");
        if (this.game)
            this.updateGrid(grid);
        else this.game = new TicTacToeGame(grid, mark);
    }

    @subscribe("grid")
    updateGrid(grid: IGridTile[]) {
        this.game!.grid = grid;
    }

    @clientRPC("pickGridElement", false)
    async pickGridElement(cancel: CancellationToken) {
        return this.registerPlayerAction(cancel, this.game!.beginPicking());
    }

    async makePlayingActivity(): Promise<Activity> {
        return new TicTacToeBoardActivity(this.game!);
    }
}

interface ITicTacToeResult {
    moves: number;
    ending: MatchEnding;
}

export async function main(launch?: IGameCenterServiceLaunch<ITicTacToeResult>) {
    if (!launch)
        return;

    const launcher = new class extends GameCenterServiceLauncher<ITicTacToeResult> {

        constructor() {
            super("tictactoe", launch);
        }

        async launchPlayActivity(server: string, service: string, roomId: string, playLaunch: IGameCenterPlayLaunch) {
            const socketUrl = resolveSocketUrl(server, roomId);
            const socketOptions: RPCSocketOptions = {
                ...(playLaunch.matchTicket ? {matchTicket: playLaunch.matchTicket} : {}),
            };
            return new TicTacToeGameRoom(socketUrl, service, roomId, socketOptions);
        }

        async launchResultActivity(result: IGameCenterServiceResult<ITicTacToeResult>) {
            return new class extends RichActivity {
                protected async run() {
                    if (!result.result)
                        return;
                    const {moves, ending} = result.result;
                    await this.sayDynamicInfo(describeEnding(result.winner, ending, arrayToText(Object.values(result.players))));
                    if (moves > 0)
                        await this.sayDynamicInfo(`It took ${moves} ${mult("move", moves)}.`);
                }
            };
        }
    };

    return launcher.run();
}
