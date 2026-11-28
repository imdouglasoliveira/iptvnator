import {
    PlaybackDiagnosticCode,
    PlaybackDiagnosticSource,
    type PlaybackDiagnostic,
} from '@iptvnator/playback/util';
import { VideoPlayer } from '@iptvnator/shared/interfaces';
import {
    WebPlayerAutoFallback,
    type WebPlayerAutoFallbackDeps,
} from './web-player-auto-fallback';

function issue(
    code: PlaybackDiagnosticCode,
    nativeErrorCode?: number
): PlaybackDiagnostic {
    return {
        code,
        source: PlaybackDiagnosticSource.Native,
        sourceUrl: 'https://example.test/secret-token/a.mkv',
        container: 'mkv',
        audioCodecs: [],
        videoCodecs: [],
        nativeErrorCode,
    };
}

function setup(overrides: Partial<WebPlayerAutoFallbackDeps> = {}) {
    const learned: string[] = [];
    const logs: string[] = [];
    const deps: WebPlayerAutoFallbackDeps = {
        autoActive: () => true,
        embeddedMpvSupported: () => true,
        selectedPlayer: () => VideoPlayer.VideoJs,
        playlistId: () => 'pl-1',
        streamUrl: () => 'https://example.test/secret-token/a.MKV?x=1',
        transferable: () => true,
        switchToEmbeddedMpv: jest.fn(() => true),
        learn: (key) => learned.push(key),
        log: (line) => logs.push(line),
        ...overrides,
    };
    return { fallback: new WebPlayerAutoFallback(deps), deps, learned, logs };
}

describe('WebPlayerAutoFallback', () => {
    it.each([
        [PlaybackDiagnosticCode.UnsupportedContainer, 4],
        [PlaybackDiagnosticCode.UnsupportedCodec, 4],
        [PlaybackDiagnosticCode.MediaDecodeError, 3],
    ])('switches once and learns the format on %s', (code, native) => {
        const { fallback, deps, learned } = setup();
        expect(fallback.tryFallback(issue(code, native))).toBe(true);
        expect(deps.switchToEmbeddedMpv).toHaveBeenCalledTimes(1);
        expect(learned).toEqual(['pl-1:mkv']);
    });

    it.each([
        PlaybackDiagnosticCode.NetworkError,
        PlaybackDiagnosticCode.ConnectionInterrupted,
        PlaybackDiagnosticCode.BrowserAccessError,
        PlaybackDiagnosticCode.DrmOrEncryption,
        PlaybackDiagnosticCode.UnknownPlaybackError,
    ])('does not switch nor learn on %s', (code) => {
        const { fallback, deps, learned } = setup();
        expect(fallback.tryFallback(issue(code))).toBe(false);
        expect(deps.switchToEmbeddedMpv).not.toHaveBeenCalled();
        expect(learned).toEqual([]);
    });

    it('stays out when the setting is not Auto', () => {
        const { fallback, deps } = setup({ autoActive: () => false });
        expect(
            fallback.tryFallback(issue(PlaybackDiagnosticCode.UnsupportedCodec))
        ).toBe(false);
        expect(deps.switchToEmbeddedMpv).not.toHaveBeenCalled();
    });

    it('stays out without the Embedded MPV runtime', () => {
        const { fallback } = setup({ embeddedMpvSupported: () => false });
        expect(
            fallback.tryFallback(issue(PlaybackDiagnosticCode.UnsupportedCodec))
        ).toBe(false);
    });

    it('stays out when Embedded MPV is already the engine', () => {
        const { fallback } = setup({
            selectedPlayer: () => VideoPlayer.EmbeddedMpv,
        });
        expect(
            fallback.tryFallback(issue(PlaybackDiagnosticCode.UnsupportedCodec))
        ).toBe(false);
    });

    it('stays out for a source that cannot leave the web player', () => {
        const { fallback } = setup({ transferable: () => false });
        expect(
            fallback.tryFallback(issue(PlaybackDiagnosticCode.UnsupportedCodec))
        ).toBe(false);
    });

    it('follows the session refusal of a second switch', () => {
        const { fallback, learned } = setup({
            switchToEmbeddedMpv: jest
                .fn()
                .mockReturnValueOnce(true)
                .mockReturnValue(false),
        });
        const codec = issue(PlaybackDiagnosticCode.UnsupportedCodec);
        expect(fallback.tryFallback(codec)).toBe(true);
        expect(fallback.tryFallback(codec)).toBe(false);
        expect(learned).toHaveLength(1);
    });

    it('does not learn when the switch was refused', () => {
        const { fallback, learned } = setup({
            switchToEmbeddedMpv: () => false,
        });
        expect(
            fallback.tryFallback(issue(PlaybackDiagnosticCode.UnsupportedCodec))
        ).toBe(false);
        expect(learned).toEqual([]);
    });

    it('switches without learning when the playlist is unknown', () => {
        const { fallback, deps, learned } = setup({ playlistId: () => null });
        expect(
            fallback.tryFallback(issue(PlaybackDiagnosticCode.UnsupportedCodec))
        ).toBe(true);
        expect(deps.switchToEmbeddedMpv).toHaveBeenCalled();
        expect(learned).toEqual([]);
    });

    it('logs a redacted event without URL or key', () => {
        const { fallback, logs } = setup();
        fallback.tryFallback(
            issue(PlaybackDiagnosticCode.UnsupportedContainer, 4)
        );
        expect(logs).toHaveLength(1);
        const entry = JSON.parse(logs[0]);
        expect(entry).toMatchObject({
            event: 'player-auto-fallback',
            from: 'videojs',
            to: 'embedded-mpv',
            reason: 'unsupported-container',
            extension: 'mkv',
        });
        expect(logs[0]).not.toContain('example.test');
        expect(logs[0]).not.toContain('secret-token');
        expect(logs[0]).not.toContain('pl-1');
    });
});
