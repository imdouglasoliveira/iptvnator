import { type DestroyableInjector, Injector } from '@angular/core';
import { StorageMap } from '@ngx-pwa/local-storage';
import { of } from 'rxjs';
import { Settings, VideoPlayer } from '@iptvnator/shared/interfaces';
import { AUTO_LEARNED_LIMIT } from './auto-player.util';
import { EpgPreferencesService } from './epg-preferences.service';
import { EpgSourceSettingsService } from './epg-source-settings.service';
import { SettingsStore } from './settings-store.service';

describe('SettingsStore automatic player', () => {
    let stored: Partial<Settings> | null;
    let injector: DestroyableInjector;
    let storage: { get: jest.Mock; set: jest.Mock };

    const create = () => {
        storage = {
            get: jest.fn(() => of(stored)),
            set: jest.fn(() => of(undefined)),
        };
        injector = Injector.create({
            providers: [
                EpgPreferencesService,
                SettingsStore,
                EpgSourceSettingsService,
                { provide: StorageMap, useValue: storage },
            ],
        });
        return injector.get(SettingsStore);
    };

    beforeEach(() => {
        stored = null;
    });
    afterEach(() => injector.destroy());

    it('defaults a new profile to Auto with nothing learned', async () => {
        const store = create();
        await store.loadSettings();
        expect(store.player()).toBe(VideoPlayer.Auto);
        expect(store.playerAutoLearned?.()).toEqual([]);
    });

    it('keeps the stored choice of an existing user', async () => {
        stored = { player: VideoPlayer.VLC };
        const store = create();
        await store.loadSettings();
        expect(store.player()).toBe(VideoPlayer.VLC);
        expect(store.effectivePlayer()).toBe(VideoPlayer.VLC);
    });

    it('resolves Auto to Video.js for readers without a playlist', async () => {
        const store = create();
        await store.loadSettings();
        expect(store.effectivePlayer()).toBe(VideoPlayer.VideoJs);
        expect(store.isEmbeddedPlayer()).toBe(true);
        expect(store.getPlayer()).toBe(VideoPlayer.VideoJs);
    });

    it('persists a learned format and keeps the newest keys', async () => {
        stored = {
            playerAutoLearned: Array.from(
                { length: AUTO_LEARNED_LIMIT },
                (_, i) => `p:${i}`
            ),
        };
        const store = create();
        await store.loadSettings();
        await store.learnAutoPlayerFormat('p:new');
        const learned = store.playerAutoLearned?.() ?? [];
        expect(learned).toHaveLength(AUTO_LEARNED_LIMIT);
        expect(learned[0]).toBe('p:1');
        expect(learned[learned.length - 1]).toBe('p:new');
        expect(storage.set).toHaveBeenCalledWith(
            expect.anything(),
            expect.objectContaining({ playerAutoLearned: learned })
        );
    });

    it('does not write again for an already learned key', async () => {
        stored = { playerAutoLearned: ['p:mkv'] };
        const store = create();
        await store.loadSettings();
        await store.learnAutoPlayerFormat('p:mkv');
        expect(storage.set).not.toHaveBeenCalled();
    });
});
