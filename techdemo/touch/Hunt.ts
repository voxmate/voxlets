export interface ITask {
    wanted: string;
    way: string;
    ask?: string;
}

interface ITry {
    way: string;
    ms: number;
    isRight: boolean;
}

export function seconds(ms: number): string {
    return `${(ms / 1000).toFixed(1)} seconds`;
}

export function flat<T>(lists: T[][]): T[] {
    return ([] as T[]).concat(...lists);
}

export function average(numbers: number[]): number {
    return numbers.reduce((sum, number) => sum + number, 0) / Math.max(numbers.length, 1);
}

export class Hunt {

    private readonly tries: ITry[] = [];
    private next = 0;
    private since = Date.now();

    constructor(private readonly tasks: ITask[]) {
    }

    get task(): ITask | undefined {
        return this.tasks[this.next];
    }

    get isDone(): boolean {
        return !this.task;
    }

    get lastQuestion(): string {
        for (let index = Math.min(this.next, this.tasks.length - 1); index >= 0; --index)
            if (this.tasks[index].ask)
                return this.tasks[index].ask!;
        return "";
    }

    begin() {
        this.since = Date.now();
    }

    press(answer: string): boolean {
        const task = this.task;
        if (!task)
            return false;
        const isRight = answer === task.wanted;
        this.tries.push({way: task.way, ms: Date.now() - this.since, isRight});
        if (isRight) {
            ++this.next;
            this.begin();
        }
        return isRight;
    }

    facts(): string[] {
        const ways = this.tries.map(({way}) => way).filter((way, index, all) => all.indexOf(way) === index);
        return ways.map(way => {
            const right = this.tries.filter(attempt => attempt.way === way && attempt.isRight);
            const wrong = this.tries.filter(attempt => attempt.way === way && !attempt.isRight).length;
            const timed = right.length > 1 ? right.slice(1) : right;
            return `${way}: ${right.length} right, ${wrong} wrong, ${seconds(average(timed.map(({ms}) => ms)))} each.`;
        });
    }
}
