import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { By } from '@angular/platform-browser';
import {
    PlaybackDiagnosticCode,
    PlaybackDiagnosticSource,
    type PlaybackDiagnostic,
} from '@iptvnator/playback/util';
import {
    appendAutoLearned,
    EmbeddedMpvAvailability,
    RuntimeCapabilitiesService,
    SettingsStore,
} from '@iptvnator/services';
import { VideoPlayer } from '@iptvnator/shared/interfaces';
import { ElectronStreamHeadersService } from './electron-stream-headers.service';
import {
    StubEmbeddedMpvPlayerComponent,
    StubVjsPlayerComponent,
} from './web-player-view.spec-stubs';
import { configureWebPlayerViewTest } from './web-player-view.spec-setup';
import type { WebPlayerViewComponent as WebPlayerViewComponentInstance } from './web-player-view.component';

jest.unstable_mockModule('video.js', () => ({ default: jest.fn() }));
jest.unstable_mockModule('@yangkghjh/videojs-aspect-ratio-panel', () => ({}));
jest.unstable_mockModule('videojs-contrib-quality-levels', () => ({}));
jest.unstable_mockModule('videojs-quality-selector-hls', () => ({}));

const MKV = 'https://example.test/media/episode-1.mkv';

describe('WebPlayerViewComponent automatic player', () => {
    let WebPlayerViewComponent: typeof import('./web-player-view.component').WebPlayerViewComponent;
    let fixture: ComponentFixture<WebPlayerViewComponentInstance>;
    let player: ReturnType<typeof signal<VideoPlayer>>;
    let learned: ReturnType<typeof signal<string[]>>;
    let embeddedSupported: ReturnType<typeof signal<boolean>>;
    let learn: jest.Mock;
    let consoleError: jest.SpyInstance;

    beforeAll(async () => {
        ({ WebPlayerViewComponent } =
            await import('./web-player-view.component'));
    });

    beforeEach(async () => {
        player = signal(VideoPlayer.Auto);
        learned = signal<string[]>([]);
        embeddedSupported = signal(true);
        learn = jest.fn(async (key: string) =>
            learned.update((current) => appendAutoLearned(current, key))
        );
        consoleError = jest.spyOn(console, 'error').mockImplementation();
        await configureWebPlayerViewTest(WebPlayerViewComponent, [
            {
                provide: RuntimeCapabilitiesService,
                useValue: { supportsManagedExternalPlayers: false },
            },
            {
                provide: ElectronStreamHeadersService,
                useValue: { apply: jest.fn(() => null), clear: jest.fn() },
            },
            {
                provide: SettingsStore,
                useValue: {
                    showCaptions: () => false,
                    webPlayerSharedControls: () => false,
                    player,
                    playerAutoLearned: learned,
                    learnAutoPlayerFormat: learn,
                },
            },
            {
                provide: EmbeddedMpvAvailability,
                useValue: { supported: embeddedSupported },
            },
        ]);
        fixture = TestBed.createComponent(WebPlayerViewComponent);
        fixture.componentRef.setInput('streamUrl', MKV);
        fixture.componentRef.setInput('playlistId', 'pl-1');
        fixture.componentRef.setInput('playbackSessionKey', 'episode-1');
    });

    afterEach(() => {
        consoleError.mockRestore();
        fixture.destroy();
    });

    it('starts on Video.js and moves once to Embedded MPV on a format error', async () => {
        await render();
        expect(vjs()).not.toBeNull();

        emit(PlaybackDiagnosticCode.UnsupportedContainer);
        await render();

        expect(embedded()).not.toBeNull();
        expect(vjsElement()).toBeNull();
        expect(learn).toHaveBeenCalledTimes(1);
        expect(learn).toHaveBeenCalledWith('pl-1:mkv');
        const line = String(consoleError.mock.calls[0]?.[0]);
        expect(JSON.parse(line)).toMatchObject({
            event: 'player-auto-fallback',
        });
        expect(line).not.toContain('example.test');
    });

    it('opens the next file of a learned format straight in Embedded MPV', async () => {
        await render();
        emit(PlaybackDiagnosticCode.MediaDecodeError);
        await render();

        fixture.componentRef.setInput(
            'streamUrl',
            'https://example.test/media/episode-2.mkv'
        );
        fixture.componentRef.setInput('playbackSessionKey', 'episode-2');
        await render();

        expect(embedded()).not.toBeNull();
        expect(vjsElement()).toBeNull();
    });

    it('keeps another extension on Video.js', async () => {
        learned.set(['pl-1:mkv']);
        fixture.componentRef.setInput(
            'streamUrl',
            'https://example.test/media/episode-1.mp4'
        );
        await render();
        expect(vjs()).not.toBeNull();
        expect(embedded()).toBeNull();
    });

    it('does not teach a format from a network error', async () => {
        await render();
        emit(PlaybackDiagnosticCode.NetworkError);
        await render();

        expect(learn).not.toHaveBeenCalled();
        expect(embedded()).toBeNull();
        expect(
            fixture.componentInstance.visiblePlaybackDiagnostic()
        ).not.toBeNull();
    });

    it('stays on Video.js without the Embedded MPV runtime', async () => {
        embeddedSupported.set(false);
        await render();
        emit(PlaybackDiagnosticCode.UnsupportedCodec);
        await render();

        expect(learn).not.toHaveBeenCalled();
        expect(embedded()).toBeNull();
        expect(
            fixture.componentInstance.visiblePlaybackDiagnostic()
        ).not.toBeNull();
    });

    it('does not switch when a fixed player is saved', async () => {
        player.set(VideoPlayer.VideoJs);
        await render();
        emit(PlaybackDiagnosticCode.UnsupportedCodec);
        await render();

        expect(learn).not.toHaveBeenCalled();
        expect(embedded()).toBeNull();
    });

    async function render(): Promise<void> {
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();
    }

    function emit(code: PlaybackDiagnosticCode): void {
        vjs()?.playbackIssue.emit(issue(code));
    }

    function vjsElement() {
        return fixture.debugElement.query(By.directive(StubVjsPlayerComponent));
    }

    function vjs(): StubVjsPlayerComponent | null {
        return (
            (vjsElement()?.componentInstance as StubVjsPlayerComponent) ?? null
        );
    }

    function embedded() {
        return fixture.debugElement.query(
            By.directive(StubEmbeddedMpvPlayerComponent)
        );
    }
});

function issue(code: PlaybackDiagnosticCode): PlaybackDiagnostic {
    return {
        code,
        source: PlaybackDiagnosticSource.Native,
        sourceUrl: MKV,
        container: 'mkv',
        player: 'videojs',
        audioCodecs: [],
        videoCodecs: [],
    };
}
