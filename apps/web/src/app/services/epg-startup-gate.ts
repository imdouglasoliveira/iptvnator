import { Actions, ofType } from '@ngrx/effects';
import { ChannelActions } from '@iptvnator/m3u-state';
import { filter, firstValueFrom, map, merge, take, timer } from 'rxjs';

/** Idle fallback for starts that open no M3U list (portals, dashboard). */
export const EPG_STARTUP_IDLE_MS = 20_000;

/**
 * Resolves once a playlist's channels are on screen, or after the idle
 * fallback, so the EPG check never competes with the list for the opening.
 */
export function whenListOpened(
    actions$: Actions,
    idleMs = EPG_STARTUP_IDLE_MS
): Promise<void> {
    const opened$ = actions$.pipe(
        ofType(ChannelActions.setChannels),
        filter((action) => action.channels.length > 0)
    );
    return firstValueFrom(
        merge(opened$, timer(idleMs)).pipe(
            take(1),
            map(() => undefined)
        )
    );
}
