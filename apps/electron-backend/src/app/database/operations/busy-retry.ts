import type { AppDatabase } from '../database.types';

export interface BusyRetryOptions {
    budgetMs?: number;
    attemptTimeoutMs?: number;
    firstDelayMs?: number;
    maxDelayMs?: number;
    sleep?: (ms: number) => Promise<void>;
    now?: () => number;
    random?: () => number;
}

interface BusyClient {
    pragma(source: string, options?: { simple?: boolean }): unknown;
}

export function isSqliteBusy(error: unknown): boolean {
    const code = (error as { code?: unknown } | null)?.code;
    return (
        typeof code === 'string' &&
        (code.startsWith('SQLITE_BUSY') || code.startsWith('SQLITE_LOCKED'))
    );
}

function withTimeout<T>(client: BusyClient, ms: number, op: () => T): T {
    const previous = Number(client.pragma('busy_timeout', { simple: true }));
    client.pragma(`busy_timeout = ${Math.trunc(ms)}`);
    try {
        return op();
    } finally {
        client.pragma(`busy_timeout = ${previous}`);
    }
}

/** Retries a sync write on SQLITE_BUSY; the wait is a timer so the worker keeps serving other messages. */
export async function withBusyRetry<T>(
    db: AppDatabase | { $client: BusyClient },
    op: () => T,
    {
        budgetMs = 60_000,
        attemptTimeoutMs = 250,
        firstDelayMs = 100,
        maxDelayMs = 2_000,
        sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
        now = Date.now,
        random = Math.random,
    }: BusyRetryOptions = {}
): Promise<T> {
    const started = now();
    let retried = 0;
    for (;;) {
        try {
            return withTimeout(
                (db as { $client: BusyClient }).$client,
                attemptTimeoutMs,
                op
            );
        } catch (error) {
            const remaining = budgetMs - (now() - started);
            if (!isSqliteBusy(error) || remaining <= 0) {
                if (retried > 0 && error && typeof error === 'object') {
                    (error as { retried?: number }).retried = retried;
                }
                throw error;
            }
            const backoff = Math.min(maxDelayMs, firstDelayMs * 2 ** retried);
            const delay = Math.min(remaining, backoff * (0.5 + random() / 2));
            retried += 1;
            await sleep(delay);
        }
    }
}
