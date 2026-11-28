import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { PlaylistsService, SettingsStore } from '@iptvnator/services';
import { StartupBehavior } from '@iptvnator/shared/interfaces';
import { WorkspaceStartupPreferencesService } from './workspace-startup-preferences.service';

describe('WorkspaceStartupPreferencesService', () => {
    let service: WorkspaceStartupPreferencesService;
    let playlistsService: { getAllPlaylists: jest.Mock };
    let settingsStore: {
        loadSettings: jest.Mock;
        showDashboard: ReturnType<typeof signal<boolean>>;
        startupBehavior: ReturnType<typeof signal<StartupBehavior | undefined>>;
        defaultPlaylistId: ReturnType<typeof signal<string | null>>;
        updateSettings: jest.Mock;
    };

    beforeEach(() => {
        localStorage.clear();

        playlistsService = {
            getAllPlaylists: jest.fn().mockReturnValue(
                of([{ _id: 'playlist-1' }])
            ),
        };
        settingsStore = {
            loadSettings: jest.fn().mockResolvedValue(undefined),
            showDashboard: signal(true),
            startupBehavior: signal<StartupBehavior | undefined>(undefined),
            defaultPlaylistId: signal<string | null>(null),
            updateSettings: jest.fn().mockResolvedValue(undefined),
        };

        TestBed.configureTestingModule({
            providers: [
                WorkspaceStartupPreferencesService,
                {
                    provide: PlaylistsService,
                    useValue: playlistsService,
                },
                {
                    provide: SettingsStore,
                    useValue: settingsStore,
                },
            ],
        });

        service = TestBed.inject(WorkspaceStartupPreferencesService);
    });

    it('resolves the first view to dashboard when dashboard is enabled', async () => {
        await expect(service.resolveInitialWorkspacePath()).resolves.toBe(
            '/workspace/dashboard'
        );
    });

    it('resolves the first view to sources when dashboard is hidden', async () => {
        settingsStore.showDashboard.set(false);

        await expect(service.resolveInitialWorkspacePath()).resolves.toBe(
            '/workspace/sources'
        );
    });

    it('restores the last route when restore-last-view is enabled', async () => {
        settingsStore.startupBehavior.set(StartupBehavior.RestoreLastView);
        service.persistLastRestorablePath('/workspace/global-recent?q=matrix');

        await expect(service.resolveInitialWorkspacePath()).resolves.toBe(
            '/workspace/global-recent'
        );
    });

    it('restores the last M3U section by default', async () => {
        service.persistLastRestorablePath('/workspace/playlists/playlist-1/series');
        await expect(service.resolveInitialWorkspacePath()).resolves.toBe(
            '/workspace/playlists/playlist-1/series'
        );
    });

    it('honors an explicit choice to open the first view', async () => {
        settingsStore.startupBehavior.set(StartupBehavior.FirstView);
        service.persistLastRestorablePath('/workspace/playlists/playlist-1/series');
        await expect(service.resolveInitialWorkspacePath()).resolves.toBe(
            '/workspace/dashboard'
        );
    });

    it('falls back to sources when the stored dashboard route is hidden', async () => {
        settingsStore.showDashboard.set(false);
        settingsStore.startupBehavior.set(StartupBehavior.RestoreLastView);
        service.persistLastRestorablePath('/workspace/dashboard');

        await expect(service.resolveInitialWorkspacePath()).resolves.toBe(
            '/workspace/sources'
        );
    });

    it('canonicalizes detail routes to their section root', () => {
        expect(
            service.getRestorablePath(
                '/workspace/xtreams/playlist-1/vod/123/456?q=matrix'
            )
        ).toBe('/workspace/xtreams/playlist-1/vod');
    });

    it('ignores non-restorable routes', () => {
        expect(service.getRestorablePath('/workspace/settings')).toBeNull();
        expect(service.getRestorablePath('/workspace')).toBeNull();
        expect(service.getRestorablePath('/unknown')).toBeNull();
    });

    it('falls back to the first available view when the stored playlist no longer exists', async () => {
        settingsStore.startupBehavior.set(StartupBehavior.RestoreLastView);
        playlistsService.getAllPlaylists.mockReturnValue(of([]));
        service.persistLastRestorablePath('/workspace/xtreams/missing/live');

        await expect(service.resolveInitialWorkspacePath()).resolves.toBe(
            '/workspace/dashboard'
        );
    });

    describe('default playlist', () => {
        beforeEach(() => {
            settingsStore.defaultPlaylistId.set('playlist-1');
        });

        it('opens the marked playlist on its last section', async () => {
            service.persistLastRestorablePath(
                '/workspace/playlists/playlist-1/series'
            );

            await expect(service.resolveInitialWorkspacePath()).resolves.toBe(
                '/workspace/playlists/playlist-1/series'
            );
        });

        it('opens the marked playlist on all channels without a remembered section', async () => {
            await expect(service.resolveInitialWorkspacePath()).resolves.toBe(
                '/workspace/playlists/playlist-1/all'
            );
        });

        it('wins over the last route of another view', async () => {
            service.persistLastRestorablePath('/workspace/global-recent');

            await expect(service.resolveInitialWorkspacePath()).resolves.toBe(
                '/workspace/playlists/playlist-1/all'
            );
        });

        it('wins over the first-view startup choice', async () => {
            settingsStore.startupBehavior.set(StartupBehavior.FirstView);

            await expect(service.resolveInitialWorkspacePath()).resolves.toBe(
                '/workspace/playlists/playlist-1/all'
            );
        });

        it('ignores the last section of another playlist', async () => {
            service.persistLastRestorablePath(
                '/workspace/playlists/playlist-2/series'
            );

            await expect(service.resolveInitialWorkspacePath()).resolves.toBe(
                '/workspace/playlists/playlist-1/all'
            );
        });

        it('clears the mark and keeps the current rule once the playlist is gone', async () => {
            playlistsService.getAllPlaylists.mockReturnValue(of([]));

            await expect(service.resolveInitialWorkspacePath()).resolves.toBe(
                '/workspace/dashboard'
            );
            expect(settingsStore.updateSettings).toHaveBeenCalledWith({
                defaultPlaylistId: null,
            });
        });

        it('keeps the mark when the playlists cannot be read', async () => {
            playlistsService.getAllPlaylists.mockReturnValue(
                throwError(() => new Error('db offline'))
            );

            await expect(service.resolveInitialWorkspacePath()).resolves.toBe(
                '/workspace/dashboard'
            );
            expect(settingsStore.updateSettings).not.toHaveBeenCalled();
        });
    });
});
