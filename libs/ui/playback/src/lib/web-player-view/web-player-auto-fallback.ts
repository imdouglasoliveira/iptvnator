import {
    PlaybackDiagnosticCode,
    type PlaybackDiagnostic,
} from '@iptvnator/playback/util';
import { autoLearnKey, urlExtension } from '@iptvnator/services';
import { VideoPlayer } from '@iptvnator/shared/interfaces';
import { redactSensitiveData } from '@iptvnator/shared/logging';

const FORMAT_ERRORS: ReadonlySet<PlaybackDiagnosticCode> = new Set([
    PlaybackDiagnosticCode.UnsupportedCodec,
    PlaybackDiagnosticCode.UnsupportedContainer,
    PlaybackDiagnosticCode.MediaDecodeError,
]);

export interface WebPlayerAutoFallbackDeps {
    /** The saved player is Auto and the host did not force an engine. */
    readonly autoActive: () => boolean;
    readonly embeddedMpvSupported: () => boolean;
    readonly selectedPlayer: () => VideoPlayer;
    readonly playlistId: () => string | null;
    readonly streamUrl: () => string;
    readonly transferable: () => boolean;
    /** Refuses once this playback session already switched. */
    readonly switchToEmbeddedMpv: () => boolean;
    readonly learn: (key: string) => void;
    readonly log: (line: string) => void;
}

/** Auto mode: one switch from Video.js to Embedded MPV on a format error. */
export class WebPlayerAutoFallback {
    constructor(private readonly deps: WebPlayerAutoFallbackDeps) {}

    tryFallback(issue: PlaybackDiagnostic): boolean {
        const { deps } = this;
        const from = deps.selectedPlayer();
        if (
            !FORMAT_ERRORS.has(issue.code) ||
            !deps.autoActive() ||
            !deps.embeddedMpvSupported() ||
            from === VideoPlayer.EmbeddedMpv ||
            !deps.transferable() ||
            !deps.switchToEmbeddedMpv()
        ) {
            return false;
        }
        const url = deps.streamUrl();
        const playlistId = deps.playlistId();
        if (playlistId) deps.learn(autoLearnKey(playlistId, url));
        deps.log(
            JSON.stringify(
                redactSensitiveData({
                    event: 'player-auto-fallback',
                    from,
                    to: VideoPlayer.EmbeddedMpv,
                    reason: issue.code,
                    nativeErrorCode: issue.nativeErrorCode,
                    extension: urlExtension(url)
                        .replace(/[^a-z0-9]/g, '')
                        .slice(0, 8),
                })
            )
        );
        return true;
    }
}
