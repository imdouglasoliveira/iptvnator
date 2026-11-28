import type { M3uCatalogFavoriteInput } from '@iptvnator/shared/interfaces';
import type { M3uCatalogCard } from './m3u-catalog-card.util';
import { m3uCardFavoriteId } from './m3u-catalog-favorites-group.util';

/** The write a card's heart makes: same shape as the detail pages' toggle. */
export function m3uCardHeartRequest(
    card: Record<string, unknown>,
    playlistId: string
): M3uCatalogFavoriteInput | null {
    const stableId = m3uCardFavoriteId(card as M3uCatalogCard);
    if (stableId === null || !playlistId) {
        return null;
    }
    const series = typeof card['seriesId'] === 'number';
    const poster = card['poster_url'];
    const url = card['channelUrl'];
    return {
        playlistId,
        type: series ? 'series' : 'movie',
        stableId,
        title: String(card['title'] ?? card['name'] ?? ''),
        posterUrl: typeof poster === 'string' ? poster : null,
        backdropUrl: null,
        ...(series ? {} : { url: typeof url === 'string' ? url : null }),
    };
}

/** Cards with the key the grid's heart reads. */
export function withHeartIds(
    cards: readonly M3uCatalogCard[]
): (M3uCatalogCard & { favoriteId?: number })[] {
    return cards.map((card) => {
        const favoriteId = m3uCardFavoriteId(card);
        return favoriteId === null ? card : { ...card, favoriteId };
    });
}
