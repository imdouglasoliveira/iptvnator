/** Single source of the EPG refresh window, read by the renderer and the main. */
export const EPG_REFRESH_HOURS_DEFAULT = 24;
export const EPG_REFRESH_HOURS_MIN = 6;
export const EPG_REFRESH_HOURS_MAX = 720;
/** A source whose last import failed or was interrupted waits this long. */
export const EPG_FAILURE_RETRY_HOURS = 6;

export interface EpgRefreshOptions {
    epgRefreshHours?: number;
    /** Import only channels found in the user's lists; absent means on. */
    epgOnlyPlaylistChannels?: boolean;
}

/** Clamps a saved or typed value to whole hours; anything else is the default. */
export function normalizeEpgRefreshHours(value: unknown): number {
    const hours =
        typeof value === 'number'
            ? value
            : typeof value === 'string' && value.trim() !== ''
              ? Number(value)
              : NaN;
    if (!Number.isFinite(hours)) return EPG_REFRESH_HOURS_DEFAULT;
    return Math.min(
        EPG_REFRESH_HOURS_MAX,
        Math.max(EPG_REFRESH_HOURS_MIN, Math.round(hours))
    );
}
