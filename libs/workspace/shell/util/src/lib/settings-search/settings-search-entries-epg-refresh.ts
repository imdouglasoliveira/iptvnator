import { SettingsSearchEntry } from './settings-search.types';

export const EPG_REFRESH_SETTINGS_SEARCH_ENTRIES: readonly SettingsSearchEntry[] =
    [
        {
            id: 'epg-refresh-hours',
            fallbackId: 'epg-enabled',
            section: 'epg',
            labelKey: 'SETTINGS.EPG_REFRESH_HOURS_TITLE',
            descriptionKey: 'SETTINGS.EPG_REFRESH_HOURS_HINT',
            keywords: ['epg', 'refresh', 'update', 'interval', 'daily', 'hours'],
            requires: ['epg'],
        },
        {
            id: 'epg-only-playlist-channels',
            fallbackId: 'epg-enabled',
            section: 'epg',
            labelKey: 'SETTINGS.EPG_ONLY_PLAYLIST_CHANNELS_TITLE',
            descriptionKey: 'SETTINGS.EPG_ONLY_PLAYLIST_CHANNELS_HINT',
            keywords: ['epg', 'xmltv', 'channels', 'playlist', 'filter', 'size'],
            requires: ['epg'],
        },
    ];
