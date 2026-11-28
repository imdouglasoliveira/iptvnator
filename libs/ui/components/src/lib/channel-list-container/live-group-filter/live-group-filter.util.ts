import { Channel } from '@iptvnator/shared/interfaces';

/** `?group=` value for the Favorites chip; a real group title never has this shape. */
export const LIVE_FAVORITES_GROUP = '__favorites__';

export interface LiveGroupCount {
    title: string;
    count: number;
}

/** Groups in playlist order (first appearance) with their channel counts. */
export function buildLiveGroupCounts(channels: Channel[]): LiveGroupCount[] {
    const counts = new Map<string, number>();
    for (const channel of channels) {
        const title = channel.group?.title;
        if (title) {
            counts.set(title, (counts.get(title) ?? 0) + 1);
        }
    }
    return Array.from(counts, ([title, count]) => ({ title, count }));
}

export function filterChannelsByLiveGroup(
    channels: Channel[],
    selected: string | null,
    favoriteIds: Set<string>
): Channel[] {
    if (selected === null) {
        return channels;
    }
    if (selected === LIVE_FAVORITES_GROUP) {
        return channels.filter((channel) => favoriteIds.has(channel.url));
    }
    return channels.filter((channel) => channel.group?.title === selected);
}
