import { isSqliteBusy, withBusyRetry } from './busy-retry';
import {
    catalogFavoritesPrelude,
    runCatalogFavoritesScript,
} from './testing/m3u-catalog-favorites-run';

function busyError(): Error {
    return Object.assign(new Error('database is locked'), {
        code: 'SQLITE_BUSY',
    });
}

function fakeDb(initial = 5000) {
    const calls: string[] = [];
    let timeout = initial;
    return {
        calls,
        timeout: () => timeout,
        db: {
            $client: {
                pragma: (text: string) => {
                    calls.push(text);
                    if (text.includes('='))
                        timeout = Number(text.split('=')[1]);
                    return timeout;
                },
            },
        },
    };
}

describe('withBusyRetry', () => {
    it('runs each attempt with the short timeout and restores the previous one', async () => {
        const { db, calls, timeout } = fakeDb();
        let seen = 0;
        const result = await withBusyRetry(db as never, () => {
            seen = timeout();
            return 'ok';
        });
        expect(result).toBe('ok');
        expect(seen).toBe(250);
        expect(timeout()).toBe(5000);
        expect(calls).toContain('busy_timeout = 5000');
    });

    it('restores the timeout when the attempt throws', async () => {
        const { db, timeout } = fakeDb();
        await expect(
            withBusyRetry(db as never, () => {
                throw new Error('boom');
            })
        ).rejects.toThrow('boom');
        expect(timeout()).toBe(5000);
    });

    it('does not retry errors other than busy or locked', async () => {
        const { db } = fakeDb();
        const op = jest.fn(() => {
            throw Object.assign(new Error('constraint'), {
                code: 'SQLITE_CONSTRAINT',
            });
        });
        await expect(withBusyRetry(db as never, op)).rejects.not.toHaveProperty(
            'retried'
        );
        expect(op).toHaveBeenCalledTimes(1);
        expect(isSqliteBusy({ code: 'SQLITE_BUSY_SNAPSHOT' })).toBe(true);
        expect(isSqliteBusy({ code: 'SQLITE_LOCKED' })).toBe(true);
    });

    it('waits on a timer so other work runs before the retry', async () => {
        const { db } = fakeDb();
        const order: string[] = [];
        let attempts = 0;
        const pending = withBusyRetry(
            db as never,
            () => {
                attempts += 1;
                order.push(`attempt${attempts}`);
                if (attempts < 3) throw busyError();
                return attempts;
            },
            { firstDelayMs: 40, maxDelayMs: 40, random: () => 1 }
        );
        const read = new Promise<void>((resolve) =>
            setTimeout(() => {
                order.push('read');
                resolve();
            }, 10)
        );
        await Promise.all([pending, read]);
        expect(order.slice(0, 2)).toEqual(['attempt1', 'read']);
        await expect(pending).resolves.toBe(3);
    });

    it('throws the last error with the retry count once the budget is spent', async () => {
        const { db } = fakeDb();
        let clock = 0;
        const error = await withBusyRetry(
            db as never,
            () => {
                throw busyError();
            },
            {
                budgetMs: 1000,
                now: () => clock,
                sleep: async (ms) => {
                    clock += ms;
                },
                random: () => 1,
            }
        ).catch((e) => e);
        expect(error.code).toBe('SQLITE_BUSY');
        expect(error.retried).toBeGreaterThan(0);
    });
});

interface LockOutput {
    heldWrite: { favoriteId: number | null; ms: number };
    rowsAfterHeld: number;
    readDuringWaitMs: number;
    readRows: number;
    overBudget: { code: string; retried: number };
    rowsAfterOverBudget: number;
    snapshotRanAfterCommit: boolean;
    statementsInsideTransaction: string[];
}

const LOCK_SCRIPT = `
    ${catalogFavoritesPrelude()}
    const fs = await import('node:fs');
    const os = await import('node:os');
    const path = await import('node:path');
    const { Worker } = await import('node:worker_threads');
    const { createRequire } = await import('node:module');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'busy-retry-'));
    const file = path.join(dir, 'lock.db');
    const log = [];
    const sqlite = new Database(file, { verbose: (text) => log.push(String(text)) });
    sqlite.pragma('foreign_keys = ON');
    sqlite.pragma('journal_mode = WAL');
    hooks.createTables(sqlite);
    hooks.runMigrations(sqlite);
    const db = drizzle(sqlite, { schema });
    const bigItems = Array.from({ length: 50000 }, (_, i) =>
        entry('id' + i, base + 'movie/u/p/' + (1000 + i) + '.mp4', 'Film ' + i, ''));
    const payload = JSON.stringify({ playlist: { items: bigItems } });
    sqlite.prepare('INSERT INTO playlists (id, name, type, payload, favorites) VALUES (?, ?, ?, ?, ?)')
        .run('big', 'Synthetic big', 'm3u-text', payload, '[]');
    ops.getM3uCatalogFavoriteIds(db, { playlistId: 'big', type: 'movie' });
    const sqlitePath = createRequire(process.cwd() + '/package.json').resolve('better-sqlite3');
    const holdLock = (holdMs) => new Promise((resolveLocked) => {
        const worker = new Worker(\`
            const { workerData, parentPort } = require('node:worker_threads');
            const Database = require(workerData.sqlitePath);
            const other = new Database(workerData.file);
            other.pragma('busy_timeout = 0');
            other.exec('BEGIN IMMEDIATE');
            parentPort.postMessage('locked');
            setTimeout(() => { other.exec('COMMIT'); other.close(); parentPort.postMessage('released'); }, workerData.holdMs);
        \`, { eval: true, workerData: { file, holdMs, sqlitePath } });
        const released = new Promise((resolve) => worker.on('message', (m) => {
            if (m === 'locked') resolveLocked({ released });
            if (m === 'released') resolve();
        }));
    });
    const request = (stableId) => ({ playlistId: 'big', type: 'movie', stableId, title: 'Film', url: movieUrl(stableId, 'x'), favorite: true });
    const count = () => sqlite.prepare('SELECT COUNT(*) AS n FROM favorites WHERE playlist_id = ?').get('big').n;
    const out = {};

    let lock = await holdLock(1500);
    const started = Date.now();
    let readAt = 0;
    let readRows = -1;
    setTimeout(() => { readAt = Date.now(); readRows = count(); }, 400);
    const heldWrite = await ops.setM3uCatalogFavoriteWithRetry(db, request(1001), (task) => task(), { budgetMs: 3000 });
    const finished = Date.now();
    out.heldWrite = { favoriteId: heldWrite.favoriteId, ms: finished - started };
    out.readDuringWaitMs = finished - readAt;
    out.readRows = readRows;
    out.rowsAfterHeld = count();
    await lock.released;

    lock = await holdLock(1500);
    try {
        await ops.setM3uCatalogFavoriteWithRetry(db, request(1002), (task) => task(), { budgetMs: 500 });
        out.overBudget = { code: 'none', retried: 0 };
    } catch (error) {
        out.overBudget = { code: error.code, retried: error.retried };
    }
    await lock.released;
    out.rowsAfterOverBudget = count();

    log.length = 0;
    ops.setM3uCatalogFavorite(db, request(1003));
    const begin = log.findIndex((text) => text.startsWith('BEGIN IMMEDIATE'));
    const commit = log.findIndex((text, index) => index > begin && text.startsWith('COMMIT'));
    const readsPayload = (text) => /json_each|payload/.test(text);
    out.statementsInsideTransaction = log.slice(begin, commit + 1).filter(readsPayload);
    out.snapshotRanAfterCommit = begin >= 0 && commit > begin && log.slice(commit + 1).some(readsPayload);
    console.log(JSON.stringify(out));
    sqlite.close();
    fs.rmSync(dir, { recursive: true, force: true });
`;

describe('favorite write against a lock held by another worker_thread', () => {
    let out: LockOutput;

    beforeAll(() => {
        out = runCatalogFavoritesScript<LockOutput>(LOCK_SCRIPT);
    }, 90_000);

    it('writes once a 1.5 s lock is released inside a 3 s budget', () => {
        expect(out.heldWrite.favoriteId).toEqual(expect.any(Number));
        expect(out.heldWrite.ms).toBeGreaterThanOrEqual(1400);
        expect(out.rowsAfterHeld).toBe(1);
    });

    it('answers a read sent during the wait before the wait ends', () => {
        expect(out.readRows).toBe(0);
        expect(out.readDuringWaitMs).toBeGreaterThan(500);
    });

    it('fails with a retry count when the lock outlasts the budget', () => {
        expect(out.overBudget.code).toBe('SQLITE_BUSY');
        expect(out.overBudget.retried).toBeGreaterThan(0);
        expect(out.rowsAfterOverBudget).toBe(1);
    });

    it('keeps the payload read out of the transaction and runs the snapshot after commit', () => {
        expect(out.statementsInsideTransaction).toEqual([]);
        expect(out.snapshotRanAfterCommit).toBe(true);
    });
});
