import {
    InlinePlaybackPlayer,
    PlaybackDiagnosticCode,
    PlaybackDiagnosticSource,
    type PlaybackDiagnostic,
} from './diagnostics/playback-diagnostics.model';
import {
    PlaybackRecommendationReason,
    PlaybackSourceKind,
    type PlaybackRecommendationContext,
} from './playback-recommendation.model';
import { recommendPlaybackRecovery } from './playback-recommendation-policy';
import { createPlaybackTargetCapabilities } from './playback-target-capabilities';

function diagnostic(code: PlaybackDiagnosticCode): PlaybackDiagnostic {
    return {
        code,
        source: PlaybackDiagnosticSource.Source,
        sourceUrl: 'https://example.test/stream',
        container: '',
        audioCodecs: [],
        videoCodecs: [],
    };
}

function context(options: {
    code: PlaybackDiagnosticCode;
    embeddedMpvAvailable?: boolean;
    externalTransferable?: boolean;
    managedExternalPlayersAvailable?: boolean;
}): PlaybackRecommendationContext {
    return {
        diagnostic: diagnostic(options.code),
        activeTarget: InlinePlaybackPlayer.VideoJs,
        attemptedTargets: new Set(),
        targetCapabilities: createPlaybackTargetCapabilities({
            sourceKind: PlaybackSourceKind.Hls,
            managedExternalPlayersAvailable:
                options.managedExternalPlayersAvailable ?? false,
            embeddedMpvAvailable: options.embeddedMpvAvailable,
        }),
        source: {
            kind: PlaybackSourceKind.Hls,
            isLive: false,
            drm: 'none',
            externalTransferable: options.externalTransferable ?? true,
        },
        alternativeSourceCount: 0,
    };
}

describe('Embedded MPV recovery target', () => {
    it('adds the target to the capabilities only when asked', () => {
        const base = {
            sourceKind: PlaybackSourceKind.Hls,
            managedExternalPlayersAvailable: false,
        };
        expect(
            createPlaybackTargetCapabilities(base).map((c) => c.target)
        ).not.toContain('embedded-mpv');
        expect(
            createPlaybackTargetCapabilities({
                ...base,
                embeddedMpvAvailable: true,
            })
        ).toContainEqual({
            kind: 'embedded',
            target: 'embedded-mpv',
            available: true,
        });
    });

    it.each([
        PlaybackDiagnosticCode.UnsupportedCodec,
        PlaybackDiagnosticCode.UnsupportedContainer,
        PlaybackDiagnosticCode.MediaDecodeError,
    ])('recommends it first for %s when the runtime exists', (code) => {
        const result = recommendPlaybackRecovery(
            context({ code, embeddedMpvAvailable: true })
        );
        expect(
            result.filter((item) => item.action === 'player')
        ).toContainEqual({
            action: 'player',
            target: 'embedded-mpv',
            reason: PlaybackRecommendationReason.ExternalCodecOrContainerSupport,
            priority: expect.any(String),
        });
    });

    it('is the primary recommendation for an unsupported container', () => {
        const [first] = recommendPlaybackRecovery(
            context({
                code: PlaybackDiagnosticCode.UnsupportedContainer,
                embeddedMpvAvailable: true,
                managedExternalPlayersAvailable: true,
            })
        );
        expect(first).toMatchObject({
            action: 'player',
            target: 'embedded-mpv',
            priority: 'primary',
        });
    });

    it('is not offered without the runtime', () => {
        const result = recommendPlaybackRecovery(
            context({
                code: PlaybackDiagnosticCode.UnsupportedCodec,
                embeddedMpvAvailable: false,
            })
        );
        expect(
            result.some(
                (item) => 'target' in item && item.target === 'embedded-mpv'
            )
        ).toBe(false);
    });

    it('is not offered when it was never reported at all', () => {
        const result = recommendPlaybackRecovery(
            context({ code: PlaybackDiagnosticCode.UnsupportedCodec })
        );
        expect(
            result.some(
                (item) => 'target' in item && item.target === 'embedded-mpv'
            )
        ).toBe(false);
    });

    it('is not offered when the source cannot leave the web player', () => {
        const result = recommendPlaybackRecovery(
            context({
                code: PlaybackDiagnosticCode.MediaDecodeError,
                embeddedMpvAvailable: true,
                externalTransferable: false,
            })
        );
        expect(
            result.some(
                (item) => 'target' in item && item.target === 'embedded-mpv'
            )
        ).toBe(false);
    });

    it('is not offered for a network failure', () => {
        const result = recommendPlaybackRecovery(
            context({
                code: PlaybackDiagnosticCode.NetworkError,
                embeddedMpvAvailable: true,
            })
        );
        expect(
            result.some(
                (item) => 'target' in item && item.target === 'embedded-mpv'
            )
        ).toBe(false);
    });
});
