import { computed, inject, type Signal } from '@angular/core';
import { EMBEDDED_MPV_TARGET } from '@iptvnator/playback/util';
import {
    EmbeddedMpvAvailability,
    resolveAutoPlayer,
    SettingsStore,
} from '@iptvnator/services';
import {
    VideoPlayer,
    type ResolvedPortalPlayback,
} from '@iptvnator/shared/interfaces';
import type { PlaybackRecoverySession } from './playback-recovery-session';
import { WebPlayerAutoFallback } from './web-player-auto-fallback';
import type { WebPlayerRecoveryControllerDeps } from './web-player-recovery-controller';

/** What the web player view exposes to its Auto mode; read lazily. */
export interface WebPlayerAutoHost {
    readonly playerOverride: Signal<VideoPlayer | null>;
    readonly playlistId: Signal<string | null>;
    readonly playback: Signal<ResolvedPortalPlayback | null>;
    readonly streamUrl: Signal<string>;
    readonly selectedPlayer: Signal<VideoPlayer>;
    readonly playbackExternallyTransferable: Signal<boolean>;
    readonly resolvedIsLive: Signal<boolean>;
}

/** Auto mode of the web player view: the starting engine and the one-way fallback. */
export function createWebPlayerAutoPlayer(
    host: WebPlayerAutoHost,
    session: PlaybackRecoverySession
) {
    const settings = inject(SettingsStore);
    const availability = inject(EmbeddedMpvAvailability);
    const configured = computed(
        () =>
            host.playerOverride() ?? settings.player?.() ?? VideoPlayer.VideoJs
    );
    const playlistId = computed(
        () => host.playlistId() ?? host.playback()?.contentInfo?.playlistId
    );
    const url = () => host.playback()?.streamUrl ?? host.streamUrl();
    const fallback = new WebPlayerAutoFallback({
        autoActive: () => configured() === VideoPlayer.Auto,
        embeddedMpvSupported: availability.supported,
        selectedPlayer: () => host.selectedPlayer(),
        playlistId: () => playlistId() ?? null,
        streamUrl: url,
        transferable: () => host.playbackExternallyTransferable(),
        switchToEmbeddedMpv: () =>
            !session.attemptedTargets().has(EMBEDDED_MPV_TARGET) &&
            session.beginPlayerSwitch(
                EMBEDDED_MPV_TARGET,
                host.resolvedIsLive()
            ),
        learn: (key) =>
            void settings.learnAutoPlayerFormat(key).catch(() => undefined),
        log: (line) => console.error(line),
    });
    const recovery: Pick<
        WebPlayerRecoveryControllerDeps,
        'embeddedMpvAvailable' | 'tryAutoEmbeddedMpv'
    > = {
        embeddedMpvAvailable: () =>
            availability.supported() ? true : undefined,
        tryAutoEmbeddedMpv: (issue) => fallback.tryFallback(issue),
    };
    return {
        recovery,
        /** The saved player, with Auto resolved for the stream on screen. */
        start: computed(() =>
            configured() === VideoPlayer.Auto
                ? resolveAutoPlayer({
                      playlistId: playlistId() ?? null,
                      url: url(),
                      embeddedMpvSupported: availability.supported(),
                      learned: new Set(settings.playerAutoLearned?.() ?? []),
                  })
                : configured()
        ),
    };
}
