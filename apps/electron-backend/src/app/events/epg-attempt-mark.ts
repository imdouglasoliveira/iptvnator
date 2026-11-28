import { createHash } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { EPG_FAILURE_RETRY_HOURS } from '@iptvnator/shared/interfaces';
import { getDatabase } from '../database/connection';
import * as schema from '../database/schema';

export interface EpgAttemptMark {
    at: string;
    ok: boolean;
}

type Database = Awaited<ReturnType<typeof getDatabase>>;

/** The key carries a digest of the source, never the source itself. */
export function epgAttemptKey(url: string): string {
    const digest = createHash('sha256').update(url.trim()).digest('hex');
    return `epg-attempt:${digest.slice(0, 32)}`;
}

export async function readEpgAttempt(
    db: Database,
    url: string
): Promise<EpgAttemptMark | null> {
    const rows = await db
        .select({ value: schema.appState.value })
        .from(schema.appState)
        .where(eq(schema.appState.key, epgAttemptKey(url)))
        .limit(1);
    if (rows.length === 0) return null;
    try {
        const mark = JSON.parse(rows[0].value) as Partial<EpgAttemptMark>;
        return typeof mark.at === 'string' && typeof mark.ok === 'boolean'
            ? { at: mark.at, ok: mark.ok }
            : null;
    } catch {
        return null;
    }
}

export async function writeEpgAttempt(
    url: string,
    ok: boolean
): Promise<void> {
    const record = {
        key: epgAttemptKey(url),
        value: JSON.stringify({ at: new Date().toISOString(), ok }),
        updatedAt: new Date().toISOString(),
    };
    const db = await getDatabase();
    await db
        .insert(schema.appState)
        .values(record)
        .onConflictDoUpdate({ target: schema.appState.key, set: record });
}

/** A failed or interrupted attempt blocks the source for a few hours. */
export function isRecentFailure(
    mark: EpgAttemptMark | null,
    now = Date.now()
): boolean {
    if (!mark || mark.ok) return false;
    const at = Date.parse(mark.at);
    return (
        Number.isFinite(at) &&
        at >= now - EPG_FAILURE_RETRY_HOURS * 60 * 60 * 1000
    );
}
