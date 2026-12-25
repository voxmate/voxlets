export async function inParallel<T>(workers: number, jobs: T[], run: (job: T) => Promise<void>): Promise<void> {
    const waiting = [...jobs];
    const work = async () => {
        while (waiting.length > 0)
            await run(waiting.shift()!).catch(problem => {
                waiting.length = 0;
                throw problem;
            });
    };
    const results = await Promise.allSettled(Array.from({length: workers}, work));
    const failed = results.find(({status}) => status === "rejected") as PromiseRejectedResult | undefined;
    if (failed)
        throw failed.reason;
}
