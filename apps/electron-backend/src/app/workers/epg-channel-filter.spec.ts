import Database from 'better-sqlite3';
import {
    createEpgChannelFilter,
    loadEpgChannelFilter,
} from './epg-channel-filter';
import { EpgImportStaging } from './epg-import-staging';
import type { ParsedChannel, ParsedProgram } from './epg-streaming-parser';

const xmltvChannel = (id: string, ...names: string[]): ParsedChannel => ({
    id,
    displayName: names.map((value) => ({ lang: '', value })),
    icon: [],
    url: [],
});

const xmltvProgramme = (channel: string): ParsedProgram =>
    ({
        channel,
        start: '2099-01-01T00:00:00Z',
        stop: '2099-01-01T01:00:00Z',
        title: [{ lang: '', value: `Show ${channel}` }],
    }) as ParsedProgram;

function seedDatabase(items: unknown[], mappedIds: string[] = []) {
    const db = new Database(':memory:');
    db.exec(`
        CREATE TABLE playlists (id TEXT PRIMARY KEY, type TEXT, payload TEXT);
        CREATE TABLE epg_channel_mappings (
            id INTEGER PRIMARY KEY, channel_key TEXT, epg_channel_id TEXT
        );
    `);
    db.prepare('INSERT INTO playlists VALUES (?, ?, ?)').run(
        'p1',
        'm3u-url',
        JSON.stringify({ playlist: { items } })
    );
    const insert = db.prepare(
        'INSERT INTO epg_channel_mappings (channel_key, epg_channel_id) VALUES (?, ?)'
    );
    mappedIds.forEach((id, index) => insert.run(`key-${index}`, id));
    return db;
}

describe('createEpgChannelFilter', () => {
    it('imports everything when there is nothing to match against', () => {
        expect(createEpgChannelFilter([], [])).toBeNull();
        expect(createEpgChannelFilter(['  ', ''], [undefined])).toBeNull();
    });

    it('keeps a channel matched only by a manual mapping', () => {
        const filter = createEpgChannelFilter(['other'], ['mapped.example.test']);
        expect(filter?.keep(xmltvChannel('mapped.example.test', 'Unrelated'))).toBe(
            true
        );
    });

    it('keeps a channel matched by normalized id or display name', () => {
        const filter = createEpgChannelFilter(
            ['News.Example.Test', ' Sports One '],
            []
        );
        expect(filter?.keep(xmltvChannel('news.example.TEST', 'x'))).toBe(true);
        expect(filter?.keep(xmltvChannel('s1', 'Other', 'SPORTS ONE'))).toBe(
            true
        );
    });

    it('drops a channel that is not in any list', () => {
        const filter = createEpgChannelFilter(['kept'], ['mapped']);
        expect(filter?.keep(xmltvChannel('stranger', 'Stranger'))).toBe(false);
    });
});

describe('loadEpgChannelFilter', () => {
    it('collects tvg.id, tvg.name, name and mappings', () => {
        const db = seedDatabase(
            [
                { name: 'Plain Name', tvg: { id: '', name: '' } },
                { name: 'x', tvg: { id: 'by-id.example.test', name: '' } },
                { name: 'y', tvg: { id: '', name: 'By Tvg Name' } },
            ],
            ['only-mapped.example.test']
        );
        const filter = loadEpgChannelFilter(db);
        for (const id of [
            'by-id.example.test',
            'only-mapped.example.test',
        ])
            expect(filter?.keep(xmltvChannel(id))).toBe(true);
        for (const name of ['Plain Name', 'by tvg name'])
            expect(filter?.keep(xmltvChannel('z', name))).toBe(true);
        expect(filter?.keep(xmltvChannel('nope', 'Nope'))).toBe(false);
        db.close();
    });

    it('ignores a malformed payload and fails open without playlists', () => {
        const db = seedDatabase([]);
        db.prepare('INSERT INTO playlists VALUES (?, ?, ?)').run(
            'p2',
            'm3u-text',
            '{not json'
        );
        expect(loadEpgChannelFilter(db)).toBeNull();
        db.close();
        const bare = new Database(':memory:');
        expect(loadEpgChannelFilter(bare)).toBeNull();
        bare.close();
    });

    it('builds the set from 366 thousand channels in under 2 s', () => {
        const items = Array.from({ length: 366_000 }, (_, index) => ({
            name: `Channel ${index}`,
            tvg: { id: `ch-${index}.example.test`, name: `Channel ${index}` },
        }));
        const db = seedDatabase(items);
        const started = performance.now();
        const filter = loadEpgChannelFilter(db);
        const elapsedMs = performance.now() - started;
        expect(filter?.keep(xmltvChannel('ch-365999.example.test'))).toBe(true);
        expect(elapsedMs).toBeLessThan(2000);
        db.close();
    });
});

describe('EpgImportStaging with a channel filter', () => {
    function runImport(filterEnabled: boolean) {
        const db = new Database(':memory:');
        const channels: ParsedChannel[] = [];
        const programmes: ParsedProgram[] = [];
        const filter = filterEnabled
            ? createEpgChannelFilter(
                  Array.from({ length: 10 }, (_, i) => `in-list-${i}`),
                  ['manual-only']
              )
            : null;
        const staging = new EpgImportStaging(
            db,
            (rows) => channels.push(...rows),
            (rows) => programmes.push(...rows),
            filter
        );
        const feed = [
            ...Array.from({ length: 10 }, (_, i) => `in-list-${i}`),
            'manual-only',
            ...Array.from({ length: 989 }, (_, i) => `outside-${i}`),
        ];
        staging.insertChannels(feed.map((id) => xmltvChannel(id)));
        staging.insertPrograms(feed.map(xmltvProgramme));
        staging.commit();
        db.close();
        return { channels: channels.length, programmes: programmes.length };
    }

    it('writes only the 11 channels in the lists and their programmes', () => {
        expect(runImport(true)).toEqual({ channels: 11, programmes: 11 });
    });

    it('writes all 1000 channels when the filter is off', () => {
        expect(runImport(false)).toEqual({ channels: 1000, programmes: 1000 });
    });
});
