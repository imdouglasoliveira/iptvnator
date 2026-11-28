import { VideoPlayer } from '@iptvnator/shared/interfaces';

export const AUTO_LEARNED_LIMIT = 200;

/** Lowercase extension of the URL path, without query or fragment; '' when none. */
export function urlExtension(url: string): string {
    const path = url.split(/[?#]/, 1)[0] ?? '';
    const name = path.slice(path.lastIndexOf('/') + 1);
    const dot = name.lastIndexOf('.');
    return dot < 0 ? '' : name.slice(dot + 1).toLowerCase();
}

export function autoLearnKey(playlistId: string, url: string): string {
    return `${playlistId}:${urlExtension(url)}`;
}

/** Auto starts on Video.js and only a learned format opens in Embedded MPV. */
export function resolveAutoPlayer(options: {
    playlistId: string | null | undefined;
    url: string;
    embeddedMpvSupported: boolean;
    learned: ReadonlySet<string>;
}): VideoPlayer {
    return options.playlistId &&
        options.embeddedMpvSupported &&
        options.learned.has(autoLearnKey(options.playlistId, options.url))
        ? VideoPlayer.EmbeddedMpv
        : VideoPlayer.VideoJs;
}

/** Newest key last; the oldest leave first once past the limit. */
export function appendAutoLearned(
    current: readonly string[] | undefined,
    key: string
): string[] {
    const next = [...(current ?? []).filter((item) => item !== key), key];
    return next.slice(-AUTO_LEARNED_LIMIT);
}
