import {
    EpgSourceSettingsService,
    epgSourceUrlsChanged,
    normalizeEpgSourceUrls,
} from './epg-source-settings.service';
import { appendAutoLearned } from './auto-player.util';
import { resolveDefaultOnSettings } from './settings-opt-out.util';
import { computed, DestroyRef, inject } from '@angular/core';
import { EpgPreferencesService } from './epg-preferences.service';
import {
    getState,
    patchState,
    signalStore,
    withComputed,
    withHooks,
    withMethods,
    withState,
} from '@ngrx/signals';
import { StorageMap } from '@ngx-pwa/local-storage';
import { firstValueFrom } from 'rxjs';
import {
    DEFAULT_TMDB_SETTINGS,
    ElectronBridgeTrustOptions,
    EpgRefreshOptions,
    EpgViewMode,
    Settings,
    STORE_KEY,
    VideoPlayer,
    normalizeAppLanguage,
    normalizeTheme,
    normalizeEpgOffsetMinutes,
    normalizeEpgRefreshHours,
    normalizeDashboardRailsSettings,
    normalizeParentalLockRelockMinutes,
} from '@iptvnator/shared/interfaces';

import {
    DEFAULT_SETTINGS,
    needsStartupViewMigration,
    normalizeSettingsPatch,
    notifyTmdbKeyChange,
    SettingsStorageState,
    snapshotSettings,
    TMDB_KEY_CHANGE,
} from './settings-store.defaults';

export type { SettingsStorageFailure } from './settings-store.defaults';

export interface SettingsUpdateOptions {
    retryEpgCleanup?: boolean;
    /** Merge the form draft with sources that actually reached storage. */
    mergeEpgUrls?: (saved: Settings['epgUrl'] | undefined) => string[];
}

const pickEpg = ({ epgUrl, epgEnabled }: Settings) => ({ epgUrl, epgEnabled });
const settingsStorage = () => import('./settings-storage');

export const SettingsStore = signalStore(
    { providedIn: 'root' },
    withState<Settings>(DEFAULT_SETTINGS),
    withState<SettingsStorageState>({
        storageFailure: null,
        savedTmdbApiKey: undefined,
    }),
    withComputed((store) => ({
        /**
         * Live EPG panel layout with the `'timeline'` default applied — the
         * single source of truth for the four live hosts, so the fallback is
         * not duplicated per call-site.
         */
        resolvedEpgViewMode: computed<EpgViewMode>(
            () => store.epgViewMode?.() ?? 'timeline'
        ),
        resolvedEpgOffsetMinutes: computed(() =>
            normalizeEpgOffsetMinutes(store.epgOffsetMinutes?.())
        ),
        resolvedEpgRefreshHours: computed(() =>
            normalizeEpgRefreshHours(store.epgRefreshHours?.())
        ),
        /** The saved player with Auto resolved to its starting engine. */
        effectivePlayer: computed(() =>
            store.player() === VideoPlayer.Auto
                ? VideoPlayer.VideoJs
                : store.player()
        ),
    })),
    withMethods((store, storage = inject(StorageMap)) => {
        const epgSources = inject(EpgSourceSettingsService);
        const epgPreferences = inject(EpgPreferencesService);
        let settingsLoadPromise: Promise<void> | undefined;
        let tmdbKeyRevision = 0;
        let epgSaveRevision = 0;
        let pendingSettingsWrites = 0;
        let pendingStorageWrite: Promise<void> | undefined;
        let committedEpg = pickEpg(DEFAULT_SETTINGS);

        return {
            loadSettings() {
                if (settingsLoadPromise) {
                    return settingsLoadPromise;
                }

                epgPreferences.beginLoad();
                settingsLoadPromise = (async () => {
                    const stored = await firstValueFrom(
                        storage.get(STORE_KEY.Settings)
                    );
                    patchState(store, { storageFailure: null });
                    if (stored) {
                        const storedSettings = stored as Partial<Settings>;
                        patchState(store, {
                            ...DEFAULT_SETTINGS,
                            ...storedSettings,
                            optimizations: {
                                ...DEFAULT_SETTINGS.optimizations,
                                ...storedSettings.optimizations,
                            },
                            epgUrl: normalizeEpgSourceUrls(
                                storedSettings.epgUrl
                            ),
                            language: normalizeAppLanguage(
                                storedSettings.language
                            ),
                            theme: normalizeTheme(storedSettings.theme),
                            epgOffsetMinutes: normalizeEpgOffsetMinutes(
                                storedSettings.epgOffsetMinutes
                            ),
                            epgRefreshHours: normalizeEpgRefreshHours(
                                storedSettings.epgRefreshHours
                            ),
                            ...resolveDefaultOnSettings(storedSettings),
                            dashboardRails: normalizeDashboardRailsSettings(
                                storedSettings.dashboardRails
                            ),
                            parentalLockEnabled:
                                storedSettings.parentalLockEnabled === true,
                            parentalLockRelockMinutes:
                                normalizeParentalLockRelockMinutes(
                                    storedSettings.parentalLockRelockMinutes
                                ),
                        });
                        committedEpg = pickEpg(this.getSettings());
                        if (needsStartupViewMigration(storedSettings)) {
                            if (storage.backingEngine === 'indexedDB') {
                                try {
                                    const { migrateStartupView } =
                                        await settingsStorage();
                                    const migrated =
                                        await migrateStartupView(storage);
                                    if (
                                        store.startupBehaviorMigrated?.() !== true
                                    ) {
                                        patchState(store, migrated);
                                    }
                                } catch {
                                    patchState(store, {
                                        ...(store.startupBehaviorMigrated?.() !==
                                            true && {
                                            startupBehavior:
                                                DEFAULT_SETTINGS.startupBehavior,
                                        }),
                                        storageFailure: 'save',
                                    });
                                }
                            } else {
                                await this.updateSettings({
                                    startupBehavior:
                                        DEFAULT_SETTINGS.startupBehavior,
                                }).catch(() => undefined);
                            }
                        }
                        void this.sanitizeEmbeddedMpvSelection().catch(
                            (error) => {
                                console.warn(
                                    'Failed to verify embedded MPV support while loading settings.',
                                    error
                                );
                            }
                        );
                    }
                    await epgSources
                        .synchronize(
                            this.getSettings().epgUrl,
                            this.getSettings().epgEnabled !== false
                        )
                        .catch((error) => {
                            console.warn(
                                'Could not reconcile cached EPG sources on startup.',
                                error
                            );
                        });
                })()
                    .catch((error) => {
                        settingsLoadPromise = undefined;
                        console.error('Failed to load settings:', error);
                        // Keep default settings if loading fails, but remember
                        // that they are defaults-by-failure rather than by choice
                        // so the settings UI can warn about it.
                        patchState(store, { storageFailure: 'load' });
                    })
                    .finally(() =>
                        epgPreferences.apply(store.epgEnabled?.() !== false)
                    );

                return settingsLoadPromise;
            },

            /** Calls onPersisted after storage succeeds, before runtime side effects. */
            async updateSettings(
                settings: Partial<Settings>,
                options: SettingsUpdateOptions = {},
                onPersisted?: () => void
            ) {
                if (!pendingSettingsWrites++)
                    committedEpg = pickEpg(getState(store));
                patchState(store, {
                    ...normalizeSettingsPatch(settings),
                    ...(settings.tmdb && {
                        tmdb: { ...store.tmdb?.(), ...settings.tmdb },
                    }),
                });
                // Save the complete settings object, not just the partial update
                const completeSettings = this.getSettings();
                const mergeEpgUrls =
                    options.mergeEpgUrls ??
                    (settings.epgUrl === undefined
                        ? normalizeEpgSourceUrls
                        : undefined);
                let storageFailure: 'save' | null = null;
                let previousEpgUrls: Settings['epgUrl'];
                try {
                    const preserveTmdbKey = settings.tmdb?.apiKey === undefined;
                    let apiKey = completeSettings.tmdb?.apiKey ?? '';
                    if (storage.backingEngine === 'indexedDB') {
                        const { writeSettings } = await settingsStorage();
                        apiKey = await writeSettings(
                            storage,
                            completeSettings,
                            preserveTmdbKey,
                            mergeEpgUrls
                        );
                    } else {
                        const previousWrite = pendingStorageWrite;
                        const write = async () => {
                            if (previousWrite)
                                await previousWrite.catch(() => undefined);
                            if (mergeEpgUrls)
                                completeSettings.epgUrl = mergeEpgUrls(
                                    committedEpg.epgUrl
                                );
                            await firstValueFrom(
                                storage.set(
                                    STORE_KEY.Settings,
                                    completeSettings
                                )
                            );
                        };
                        pendingStorageWrite = write();
                        await pendingStorageWrite;
                    }
                    this.applySavedTmdbKey(apiKey);
                    if (!preserveTmdbKey) notifyTmdbKeyChange();
                    previousEpgUrls = committedEpg.epgUrl;
                    committedEpg = pickEpg(completeSettings);
                } catch (error) {
                    console.error('Failed to save settings:', error);
                    storageFailure = 'save';
                    throw error;
                } finally {
                    // Keep a newer write visible while it is pending. Once
                    // writes settle, roll back to the last committed values.
                    patchState(store, {
                        storageFailure,
                        ...(--pendingSettingsWrites === 0 && committedEpg),
                    });
                }
                const epgSave = ++epgSaveRevision;
                onPersisted?.();
                if (completeSettings.player === VideoPlayer.EmbeddedMpv) {
                    const { scheduleEmbeddedMpvPrepare } =
                        await import('./settings-store.embedded-mpv');
                    scheduleEmbeddedMpvPrepare();
                }
                const enableEpg = completeSettings.epgEnabled !== false;
                if (!enableEpg) await epgPreferences.apply(false);
                if (
                    epgSourceUrlsChanged(
                        previousEpgUrls,
                        completeSettings.epgUrl
                    ) ||
                    options.retryEpgCleanup ||
                    (enableEpg && !epgPreferences.enabled())
                ) {
                    // A native acknowledgement may arrive after a newer save.
                    await epgSources.synchronize(committedEpg.epgUrl);
                }
                if (enableEpg && epgSave === epgSaveRevision)
                    await epgPreferences.apply(true);
            },

            applySavedTmdbKey(apiKey: string): void {
                tmdbKeyRevision++;
                patchState(store, {
                    savedTmdbApiKey: apiKey,
                    tmdb: {
                        ...(store.tmdb?.() ?? DEFAULT_TMDB_SETTINGS),
                        apiKey,
                    },
                });
            },

            async refreshSavedTmdbKey(): Promise<void> {
                const revision = ++tmdbKeyRevision;
                const { readSavedTmdbKey } = await settingsStorage();
                const key = await readSavedTmdbKey(storage);
                if (revision === tmdbKeyRevision) this.applySavedTmdbKey(key);
            },

            async saveTransferredTmdbKey(
                apiKey: string,
                expectedKey: string,
                isCurrent: () => boolean
            ): Promise<boolean> {
                const { saveTransferredTmdbKey } = await settingsStorage();
                return saveTransferredTmdbKey(
                    storage,
                    this,
                    apiKey,
                    expectedKey,
                    isCurrent
                );
            },

            getCommittedEpgUrls() {
                return committedEpg.epgUrl;
            },

            getSettings() {
                return snapshotSettings(getState(store));
            },

            getDownloadFolder() {
                return (
                    store.downloadFolder?.() ?? DEFAULT_SETTINGS.downloadFolder
                );
            },

            getRecordingFolder() {
                return (
                    store.recordingFolder?.() ??
                    DEFAULT_SETTINGS.recordingFolder
                );
            },

            getTrustOptions(): ElectronBridgeTrustOptions & EpgRefreshOptions {
                const settings = this.getSettings();
                return {
                    epgOnlyPlaylistChannels:
                        settings.epgOnlyPlaylistChannels !== false,
                    epgRefreshHours: normalizeEpgRefreshHours(
                        settings.epgRefreshHours
                    ),
                    trustedPrivateNetworkEpgUrls:
                        settings.trustedPrivateNetworkEpgUrls ?? [],
                    trustedInsecureTlsHosts:
                        settings.trustedInsecureTlsHosts ?? [],
                };
            },

            getPlayer() {
                return store.effectivePlayer();
            },

            isEmbeddedPlayer() {
                const player = store.effectivePlayer();
                return (
                    player === VideoPlayer.VideoJs ||
                    player === VideoPlayer.Html5Player ||
                    player === VideoPlayer.ArtPlayer ||
                    player === VideoPlayer.EmbeddedMpv
                );
            },

            async learnAutoPlayerFormat(key: string) {
                const current = store.playerAutoLearned?.() ?? [];
                if (current[current.length - 1] === key) return;
                await this.updateSettings({
                    playerAutoLearned: appendAutoLearned(current, key),
                });
            },

            async sanitizeEmbeddedMpvSelection() {
                const isSaved = () =>
                    store.player() === VideoPlayer.EmbeddedMpv;
                if (isSaved()) {
                    const { verifySavedEmbeddedMpvPlayer } =
                        await import('./settings-store.embedded-mpv');
                    if (!isSaved()) return;
                    await verifySavedEmbeddedMpvPlayer(isSaved, () =>
                        this.updateSettings({
                            player: DEFAULT_SETTINGS.player,
                        })
                    );
                }
            },
        };
    }),
    withHooks({
        onInit(store) {
            store.loadSettings();
            const refresh = (event: StorageEvent) => {
                if (event.key === TMDB_KEY_CHANGE && event.newValue !== null)
                    void store.refreshSavedTmdbKey().catch(() => undefined);
            };
            globalThis.addEventListener?.('storage', refresh);
            inject(DestroyRef).onDestroy(() =>
                globalThis.removeEventListener?.('storage', refresh)
            );
        },
    })
);
