const HOUR_MS = 3_600_000;
const SOURCE = 'https://epg.example.test/guide.xml';

const state: {
    updatedAt: string | null;
    marks: Map<string, string>;
} = { updatedAt: null, marks: new Map() };

const fetchEpgFromUrl = jest.fn();
const hasFetchedUrl = jest.fn();

function hoursAgo(hours: number): string {
    return new Date(Date.now() - hours * HOUR_MS).toISOString();
}

jest.mock('../database/connection', () => ({
    getDatabase: async () => ({
        select: () => ({
            from: (table: { _: { name?: string } } | unknown) => ({
                where: () => ({
                    limit: async () => {
                        const { appState } = jest.requireActual(
                            '../database/schema'
                        );
                        if (table === appState) {
                            const value = [...state.marks.values()][0];
                            return value ? [{ value }] : [];
                        }
                        return state.updatedAt
                            ? [{ updatedAt: state.updatedAt }]
                            : [];
                    },
                }),
            }),
        }),
        insert: () => ({
            values: (row: { key: string; value: string }) => ({
                onConflictDoUpdate: async () => {
                    state.marks.set(row.key, row.value);
                },
            }),
        }),
    }),
}));

jest.mock('../util/epg-logger', () => ({
    epgLogger: { log: jest.fn(), error: jest.fn(), warn: jest.fn() },
}));

jest.mock('./epg-worker.service', () => ({
    epgWorkerService: {
        markFetchedUrl: jest.fn(),
        hasFetchedUrl: (...args: unknown[]) => hasFetchedUrl(...args),
        waitForGlobalClear: () => undefined,
        sendProgressToRenderer: jest.fn(),
        fetchEpgFromUrl: (...args: unknown[]) => fetchEpgFromUrl(...args),
    },
}));

import { handleFetchEpg } from './epg-fetch.service';

function seedMark(ok: boolean, hours: number): void {
    state.marks.set(
        'epg-attempt:seed',
        JSON.stringify({ at: hoursAgo(hours), ok })
    );
}

describe('handleFetchEpg refresh rule', () => {
    beforeEach(() => {
        state.updatedAt = null;
        state.marks.clear();
        fetchEpgFromUrl.mockReset().mockResolvedValue(undefined);
        hasFetchedUrl.mockReset().mockReturnValue(false);
    });

    it('does not import a 13 h old source with 24 h configured', async () => {
        state.updatedAt = hoursAgo(13);

        const result = await handleFetchEpg([SOURCE], {
            epgRefreshHours: 24,
        });

        expect(fetchEpgFromUrl).not.toHaveBeenCalled();
        expect(result.skipped).toEqual([SOURCE]);
    });

    it('imports a 13 h old source when 6 h is configured', async () => {
        state.updatedAt = hoursAgo(13);

        await handleFetchEpg([SOURCE], { epgRefreshHours: 6 });

        expect(fetchEpgFromUrl).toHaveBeenCalledTimes(1);
    });

    it('defaults to 24 h without a configured value', async () => {
        state.updatedAt = hoursAgo(13);

        await handleFetchEpg([SOURCE]);

        expect(fetchEpgFromUrl).not.toHaveBeenCalled();
    });

    it('does not retry a source that failed 2 h ago', async () => {
        state.updatedAt = hoursAgo(50);
        seedMark(false, 2);

        await handleFetchEpg([SOURCE]);

        expect(fetchEpgFromUrl).not.toHaveBeenCalled();
    });

    it('retries a source that failed 7 h ago', async () => {
        state.updatedAt = hoursAgo(50);
        seedMark(false, 7);

        await handleFetchEpg([SOURCE]);

        expect(fetchEpgFromUrl).toHaveBeenCalledTimes(1);
    });

    it('keeps the manual refresh forcing the import after a failure', async () => {
        state.updatedAt = hoursAgo(1);
        seedMark(false, 1);

        await handleFetchEpg([SOURCE], {}, true);

        expect(fetchEpgFromUrl).toHaveBeenCalledTimes(1);
    });

    it('marks a failed import with ok false and no URL in the key', async () => {
        fetchEpgFromUrl.mockRejectedValue(new Error('boom'));

        await handleFetchEpg([SOURCE]);

        const [[key, value]] = [...state.marks.entries()];
        expect(key).toMatch(/^epg-attempt:[0-9a-f]{16,}$/);
        expect(key).not.toContain('example.test');
        expect(JSON.parse(value).ok).toBe(false);
    });

    it('marks an import that completed with ok true', async () => {
        fetchEpgFromUrl.mockImplementation(async () => {
            hasFetchedUrl.mockReturnValue(true);
        });

        await handleFetchEpg([SOURCE]);

        const [[, value]] = [...state.marks.entries()];
        expect(JSON.parse(value).ok).toBe(true);
    });

    it('writes the attempt before the import ends, so an interruption stays ok false', async () => {
        let during: string | undefined;
        fetchEpgFromUrl.mockImplementation(async () => {
            await new Promise((resolve) => setImmediate(resolve));
            during = [...state.marks.values()][0];
        });

        await handleFetchEpg([SOURCE]);

        expect(JSON.parse(during as string).ok).toBe(false);
    });
});
