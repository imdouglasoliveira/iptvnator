import type { ErrorJournalEntry, ErrorJournalSource } from '@iptvnator/shared/interfaces';
import { redactSensitiveData } from '@iptvnator/shared/logging';
import { appendFile, mkdir, rename, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';

const MINUTE_MS = 60_000;
const FLUSH_DELAY_MS = 100;
const MAX_FIELD_LENGTH = 2_000;
const MAX_STACK_LENGTH = 8_000;

export type ErrorJournalInput = Omit<ErrorJournalEntry, 't' | 'dropped'>;

export interface ErrorJournal {
    write(entry: ErrorJournalInput): void;
    flush(): Promise<void>;
}

export interface ErrorJournalOptions {
    dir: string;
    now?: () => number;
    maxBytes?: number;
    maxFiles?: number;
    maxLinesPerMinute?: number;
}

function clean(value: unknown, limit: number): string {
    const redacted = redactSensitiveData(String(value ?? ''), {
        maxStringLength: limit,
    });
    return typeof redacted === 'string' ? redacted : JSON.stringify(redacted);
}

function fileName(index: number): string {
    return index === 0 ? 'errors.jsonl' : `errors.${index}.jsonl`;
}

export function createErrorJournal(options: ErrorJournalOptions): ErrorJournal {
    const now = options.now ?? Date.now;
    const maxBytes = options.maxBytes ?? 2 * 1024 * 1024;
    const maxFiles = options.maxFiles ?? 3;
    const maxLines = options.maxLinesPerMinute ?? 200;
    const queue: string[] = [];
    let chain: Promise<void> = Promise.resolve();
    let timer: ReturnType<typeof setTimeout> | null = null;
    let size: number | null = null;
    let windowStart = Number.NEGATIVE_INFINITY;
    let windowCount = 0;
    let dropped = 0;

    const enqueue = (entry: ErrorJournalEntry): void => {
        queue.push(`${JSON.stringify(entry)}\n`);
        if (!timer) {
            timer = setTimeout(() => void flush(), FLUSH_DELAY_MS);
            timer.unref?.();
        }
    };

    const rotate = async (): Promise<void> => {
        await rm(join(options.dir, fileName(maxFiles - 1)), { force: true });
        for (let index = maxFiles - 2; index >= 0; index--) {
            await rename(
                join(options.dir, fileName(index)),
                join(options.dir, fileName(index + 1))
            ).catch(() => undefined);
        }
        size = 0;
    };

    const drain = async (): Promise<void> => {
        const text = queue.splice(0).join('');
        if (!text) return;
        try {
            await mkdir(options.dir, { recursive: true });
            const file = join(options.dir, fileName(0));
            size ??= await stat(file).then(
                (info) => info.size,
                () => 0
            );
            const bytes = Buffer.byteLength(text);
            if (size > 0 && size + bytes > maxBytes) {
                await rotate();
            }
            await appendFile(file, text);
            size += bytes;
        } catch {
            // A broken journal must never raise another error.
            size = null;
        }
    };

    const flush = (): Promise<void> => {
        if (timer) {
            clearTimeout(timer);
            timer = null;
        }
        chain = chain.then(drain, drain);
        return chain;
    };

    return {
        write(entry) {
            try {
                const stamp = now();
                if (stamp - windowStart >= MINUTE_MS) {
                    if (dropped > 0) {
                        enqueue({
                            t: new Date(stamp).toISOString(),
                            source: 'main',
                            level: 'warn',
                            event: 'journal-throttled',
                            message: 'Journal write limit reached',
                            dropped,
                        });
                    }
                    windowStart = stamp;
                    windowCount = 0;
                    dropped = 0;
                }
                if (windowCount >= maxLines) {
                    dropped++;
                    return;
                }
                windowCount++;
                enqueue({
                    t: new Date(stamp).toISOString(),
                    source: entry.source,
                    level: entry.level === 'warn' ? 'warn' : 'error',
                    event: clean(entry.event, 200),
                    message: clean(entry.message, MAX_FIELD_LENGTH),
                    ...(entry.stack && {
                        stack: clean(entry.stack, MAX_STACK_LENGTH),
                    }),
                    ...(entry.route && { route: clean(entry.route, 200) }),
                });
            } catch {
                // Same rule as drain: the journal never throws into callers.
            }
        },
        flush,
    };
}

export interface WorkerLike {
    on(event: string, listener: (...args: never[]) => void): unknown;
}

export function describeError(error: unknown): {
    message: string;
    stack?: string;
} {
    if (error instanceof Error) {
        return { message: error.message, stack: error.stack };
    }
    return { message: String(error) };
}

/** Records the worker's own failures and the `journal` messages it posts. */
export function attachWorkerJournal(
    worker: WorkerLike,
    source: ErrorJournalSource,
    journal: ErrorJournal,
    label: string = source
): void {
    if (typeof worker.on !== 'function') return;
    worker.on('error', ((error: unknown) => {
        journal.write({
            source,
            level: 'error',
            event: `${label}-error`,
            ...describeError(error),
        });
    }) as (...args: never[]) => void);
    worker.on('message', ((message: unknown) => {
        const entry = (message as { type?: string; entry?: ErrorJournalInput })
            ?.entry;
        if ((message as { type?: string })?.type !== 'journal' || !entry) {
            return;
        }
        journal.write({
            source,
            level: entry.level,
            event: entry.event,
            message: entry.message,
            stack: entry.stack,
        });
    }) as (...args: never[]) => void);
}

export interface RendererConsoleMessage {
    level: string;
    message: string;
    lineNumber: number;
    sourceId: string;
}

export function handleRendererConsoleMessage(
    journal: ErrorJournal,
    details: RendererConsoleMessage
): void {
    if (details.level !== 'error') return;
    journal.write({
        source: 'renderer',
        level: 'error',
        event: 'console-error',
        message: details.message,
        stack: details.sourceId
            ? `${details.sourceId}:${details.lineNumber}`
            : undefined,
    });
}
