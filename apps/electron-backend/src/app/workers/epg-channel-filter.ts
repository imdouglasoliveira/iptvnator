import type BetterSqlite3 from 'better-sqlite3';
import { foldEpgKey } from '../events/epg-channel-candidate-index.util';
import type { ParsedChannel } from './epg-streaming-parser';

/** Decides which XMLTV channels an import may write. */
export interface EpgChannelFilter {
    readonly size: number;
    keep(channel: Pick<ParsedChannel, 'id' | 'displayName'>): boolean;
}

type MaybeText = string | null | undefined;

/** An empty set means no filter: a user without lists keeps every channel. */
export function createEpgChannelFilter(
    lookupKeys: Iterable<MaybeText>,
    mappedEpgIds: Iterable<MaybeText>
): EpgChannelFilter | null {
    const keys = new Set<string>();
    for (const key of lookupKeys) {
        const trimmed = key?.trim();
        if (trimmed) keys.add(foldEpgKey(trimmed));
    }
    const mapped = new Set<string>();
    for (const id of mappedEpgIds) if (id) mapped.add(id);
    const size = keys.size + mapped.size;
    if (size === 0) return null;
    return {
        size,
        keep: (channel) =>
            mapped.has(channel.id) ||
            keys.has(foldEpgKey(channel.id)) ||
            channel.displayName.some((name) =>
                keys.has(foldEpgKey(name.value.trim()))
            ),
    };
}

const PLAYLIST_KEYS_SQL = `
    SELECT json_extract(item.value, '$.tvg.id'),
           json_extract(item.value, '$.tvg.name'),
           json_extract(item.value, '$.name')
    FROM playlists AS p,
         json_each(CASE WHEN json_valid(p.payload) THEN p.payload END,
                   '$.playlist.items') AS item
    WHERE p.type LIKE 'm3u%'`;

/** Reads keys inside SQLite, never parsing the payload in JS; null on error so a failure imports all. */
export function loadEpgChannelFilter(
    db: BetterSqlite3.Database
): EpgChannelFilter | null {
    try {
        const keys: MaybeText[] = [];
        for (const row of db
            .prepare(PLAYLIST_KEYS_SQL)
            .raw()
            .iterate() as Iterable<MaybeText[]>)
            keys.push(...row);
        const mapped = db
            .prepare('SELECT epg_channel_id FROM epg_channel_mappings')
            .pluck()
            .all() as MaybeText[];
        keys.push(...readXtreamEpgIds(db));
        return createEpgChannelFilter(keys, mapped);
    } catch {
        return null;
    }
}

/** Xtream rows carry the XMLTV id the portal assigned to each channel. */
function readXtreamEpgIds(db: BetterSqlite3.Database): MaybeText[] {
    try {
        return db
            .prepare(
                'SELECT DISTINCT epg_channel_id FROM content WHERE epg_channel_id IS NOT NULL'
            )
            .pluck()
            .all() as MaybeText[];
    } catch {
        return [];
    }
}
