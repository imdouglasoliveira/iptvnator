import { VideoPlayer } from '@iptvnator/shared/interfaces';
import {
    AUTO_LEARNED_LIMIT,
    appendAutoLearned,
    autoLearnKey,
    resolveAutoPlayer,
    urlExtension,
} from './auto-player.util';

describe('urlExtension', () => {
    it.each([
        ['https://example.test/a/b/Movie.MKV?token=1#x', 'mkv'],
        ['https://example.test/live/stream.m3u8', 'm3u8'],
        ['https://example.test/live/stream', ''],
        ['https://example.test/dir.v2/stream', ''],
        ['/local/file.Ts', 'ts'],
        ['not a url.mp4', 'mp4'],
        ['', ''],
    ])('%s -> %s', (url, expected) => {
        expect(urlExtension(url)).toBe(expected);
    });
});

describe('resolveAutoPlayer', () => {
    const learned = new Set(['pl-1:mkv']);
    const base = {
        playlistId: 'pl-1',
        url: 'https://example.test/v/a.mkv',
        embeddedMpvSupported: true,
        learned,
    };

    it('starts on Video.js when nothing is learned', () => {
        expect(
            resolveAutoPlayer({ ...base, url: 'https://example.test/a.mp4' })
        ).toBe(VideoPlayer.VideoJs);
    });

    it('opens a learned format in Embedded MPV', () => {
        expect(resolveAutoPlayer(base)).toBe(VideoPlayer.EmbeddedMpv);
    });

    it('stays on Video.js for a learned format without the runtime', () => {
        expect(
            resolveAutoPlayer({ ...base, embeddedMpvSupported: false })
        ).toBe(VideoPlayer.VideoJs);
    });

    it('does not leak a learned format to another playlist', () => {
        expect(resolveAutoPlayer({ ...base, playlistId: 'pl-2' })).toBe(
            VideoPlayer.VideoJs
        );
    });

    it('learns the empty extension too', () => {
        expect(
            resolveAutoPlayer({
                ...base,
                url: 'https://example.test/stream',
                learned: new Set(['pl-1:']),
            })
        ).toBe(VideoPlayer.EmbeddedMpv);
    });

    it('ignores learning when the playlist is unknown', () => {
        expect(resolveAutoPlayer({ ...base, playlistId: null })).toBe(
            VideoPlayer.VideoJs
        );
    });
});

describe('appendAutoLearned', () => {
    it('adds a key once and keeps the newest last', () => {
        expect(appendAutoLearned(['a:mkv', 'b:avi'], 'a:mkv')).toEqual([
            'b:avi',
            'a:mkv',
        ]);
    });

    it('drops the oldest keys past the limit', () => {
        const current = Array.from(
            { length: AUTO_LEARNED_LIMIT },
            (_, i) => `p:${i}`
        );
        const next = appendAutoLearned(current, 'p:new');
        expect(next).toHaveLength(AUTO_LEARNED_LIMIT);
        expect(next[0]).toBe('p:1');
        expect(next[next.length - 1]).toBe('p:new');
    });

    it('treats a missing list as empty', () => {
        expect(appendAutoLearned(undefined, 'a:mkv')).toEqual(['a:mkv']);
    });
});

describe('autoLearnKey', () => {
    it('joins playlist and lowercase extension', () => {
        expect(autoLearnKey('pl-1', 'https://example.test/a.MKV?x=1')).toBe(
            'pl-1:mkv'
        );
    });
});
