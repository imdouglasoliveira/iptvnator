import { Injectable, Injector, inject, signal } from '@angular/core';
import {
    DatabaseService,
    NotificationService,
    RuntimeCapabilitiesService,
} from '@iptvnator/services';
import { redactSensitiveData } from '@iptvnator/shared/logging';
import type {
    M3uCatalogFavoriteInput,
    M3uCatalogFavoriteType,
} from '@iptvnator/shared/interfaces';

/**
 * The stable ids the playlist's favorites table holds for one catalog type,
 * which the "Favoritos" group filters the grid by. Without the bridge (PWA)
 * the group does not exist and the ids stay empty.
 */
@Injectable()
export class M3uCatalogFavoriteIdsService {
    private readonly injector = inject(Injector);
    private readonly capabilities = inject(RuntimeCapabilitiesService);
    private requests = 0;
    private readonly writing = new Set<number>();

    readonly ids = signal<ReadonlySet<number>>(new Set());
    /** False until the ids of the current playlist and type have arrived. */
    readonly ready = signal(false);

    get supported(): boolean {
        return this.capabilities.supportsM3uCatalogFavorites;
    }

    async load(
        playlistId: string | undefined,
        type: M3uCatalogFavoriteType
    ): Promise<void> {
        const request = ++this.requests;
        this.ready.set(false);
        this.ids.set(new Set());
        if (!playlistId || !this.supported) {
            this.ready.set(true);
            return;
        }
        const ids = await this.injector
            .get(DatabaseService)
            .getM3uCatalogFavoriteIds({
                playlistId,
                type,
            });
        if (request === this.requests) {
            this.ids.set(new Set(ids));
            this.ready.set(true);
        }
    }

    /** Marks or unmarks one id at once, writes it, and undoes the mark if the write fails. */
    async toggle(request: M3uCatalogFavoriteInput): Promise<void> {
        const id = request.stableId;
        if (this.writing.has(id) || !request.playlistId || !this.supported) {
            return;
        }
        const favorite = !this.ids().has(id);
        this.writing.add(id);
        this.mark(id, favorite);
        try {
            await this.injector
                .get(DatabaseService)
                .setM3uCatalogFavorite({ ...request, favorite });
        } catch (error) {
            console.error(
                JSON.stringify(
                    redactSensitiveData({
                        event: 'm3u-catalog-card-favorite-failed',
                        error:
                            error instanceof Error
                                ? error.message
                                : String(error),
                    })
                )
            );
            this.mark(id, !favorite);
            this.injector
                .get(NotificationService)
                .error('PORTALS.FAVORITE_SAVE_FAILED');
        } finally {
            this.writing.delete(id);
        }
    }

    private mark(id: number, favorite: boolean): void {
        this.ids.update((current) => {
            const next = new Set(current);
            if (favorite) {
                next.add(id);
            } else {
                next.delete(id);
            }
            return next;
        });
    }
}
