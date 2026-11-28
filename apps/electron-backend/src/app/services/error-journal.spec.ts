import { EventEmitter } from 'node:events';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
    attachWorkerJournal,
    createErrorJournal,
    handleRendererConsoleMessage,
    ErrorJournal,
} from './error-journal';

const SECRET_URL = 'http://alice:s3cr3t@example.test:8080/get.php?username=alice&password=s3cr3t&token=abc123';

function readLines(dir: string, file = 'errors.jsonl'): Record<string, unknown>[] {
    return readFileSync(join(dir, file), 'utf8')
        .split('\n')
        .filter(Boolean)
        .map((line) => JSON.parse(line));
}

describe('error journal', () => {
    let dir: string;
    let now: number;
    let journal: ErrorJournal;

    beforeEach(() => {
        dir = mkdtempSync(join(tmpdir(), 'error-journal-'));
        now = Date.parse('2026-11-28T10:00:00.000Z');
        journal = createErrorJournal({ dir, now: () => now });
    });

    afterEach(() => {
        rmSync(dir, { recursive: true, force: true });
    });

    it('writes one JSON line each for main, worker and renderer errors', async () => {
        journal.write({ source: 'main', level: 'error', event: 'uncaught', message: 'boom' });
        const worker = new EventEmitter();
        attachWorkerJournal(worker, 'db-worker', journal);
        worker.emit('error', new Error('worker down'));
        handleRendererConsoleMessage(journal, {
            level: 'error',
            message: 'renderer failed',
            lineNumber: 3,
            sourceId: 'app://x',
        });
        await journal.flush();

        const lines = readLines(dir);
        expect(lines.map((l) => l['source'])).toEqual(['main', 'db-worker', 'renderer']);
        expect(lines[0]).toMatchObject({ t: '2026-11-28T10:00:00.000Z', level: 'error' });
    });

    it('ignores renderer console messages below error level', async () => {
        handleRendererConsoleMessage(journal, { level: 'warning', message: 'meh', lineNumber: 1, sourceId: '' });
        await journal.flush();
        expect(readdirSync(dir)).toEqual([]);
    });

    it('redacts credentials in message, stack and worker messages', async () => {
        journal.write({
            source: 'renderer',
            level: 'error',
            event: 'fetch',
            message: `failed ${SECRET_URL}`,
            stack: `Error: ${SECRET_URL}\n at x`,
        });
        const worker = new EventEmitter();
        attachWorkerJournal(worker, 'epg-worker', journal);
        worker.emit('message', {
            type: 'journal',
            entry: { source: 'epg-worker', level: 'error', event: 'fetch', message: SECRET_URL },
        });
        await journal.flush();

        const raw = readFileSync(join(dir, 'errors.jsonl'), 'utf8');
        expect(raw.trim().split('\n')).toHaveLength(2);
        for (const leak of ['s3cr3t', 'abc123', 'alice']) {
            expect(raw).not.toContain(leak);
        }
    });

    it('rotates past the size limit keeping three files', async () => {
        const small = createErrorJournal({ dir, now: () => now, maxBytes: 20_000 });
        const big = 'x'.repeat(1_500);
        for (let i = 0; i < 60; i++) {
            now += 61_000;
            small.write({ source: 'main', level: 'error', event: 'big', message: big });
            await small.flush();
        }
        expect(readdirSync(dir).sort()).toEqual(['errors.1.jsonl', 'errors.2.jsonl', 'errors.jsonl']);
    });

    it('caps 500 errors in a minute at 200 lines plus one throttled line', async () => {
        for (let i = 0; i < 500; i++) {
            journal.write({ source: 'main', level: 'error', event: 'e', message: `m${i}` });
        }
        await journal.flush();
        now += 61_000;
        journal.write({ source: 'main', level: 'error', event: 'e', message: 'after' });
        await journal.flush();

        const lines = readLines(dir);
        expect(lines.filter((l) => l['event'] === 'e')).toHaveLength(201);
        const throttled = lines.filter((l) => l['event'] === 'journal-throttled');
        expect(throttled).toHaveLength(1);
        expect(throttled[0]).toMatchObject({ dropped: 300 });
    });

    it('swallows its own write failures', async () => {
        writeFileSync(join(dir, 'blocker'), '');
        const broken = createErrorJournal({ dir: join(dir, 'blocker', 'sub'), now: () => now });
        broken.write({ source: 'main', level: 'error', event: 'e', message: 'm' });
        await expect(broken.flush()).resolves.toBeUndefined();
    });
});
