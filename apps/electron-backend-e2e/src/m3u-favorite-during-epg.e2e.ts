import { createServer } from 'node:http';
import {
    closeElectronApp,
    expect,
    importM3uPlaylistFromNativeDialog,
    launchElectronApp,
    test,
    waitForM3uCatalog,
    writeTemporaryM3uFile,
} from './electron-test-fixtures';

const CHANNEL_COUNT = 4000;
const PROGRAMMES_PER_CHANNEL = 3;

const channelId = (index: number) => `synthetic-${index}.example.test`;

function xmltvDate(offsetMs: number): string {
    return (
        new Date(Date.now() + offsetMs)
            .toISOString()
            .replace(/[-:T]/g, '')
            .slice(0, 14) + ' +0000'
    );
}

function buildLargeXmltv(): string {
    const parts: string[] = ['<tv>'];
    for (let index = 0; index < CHANNEL_COUNT; index++) {
        parts.push(
            `<channel id="${channelId(index)}"><display-name>Synthetic ${index}</display-name></channel>`
        );
    }
    for (let index = 0; index < CHANNEL_COUNT; index++) {
        for (let slot = 0; slot < PROGRAMMES_PER_CHANNEL; slot++) {
            const start = 60_000 + slot * 3_600_000;
            parts.push(
                `<programme channel="${channelId(index)}" start="${xmltvDate(start)}" stop="${xmltvDate(start + 3_600_000)}"><title>Show ${index}-${slot}</title></programme>`
            );
        }
    }
    parts.push('</tv>');
    return parts.join('');
}

test.describe('Electron M3U favorite during the EPG commit', () => {
    test('@m3u @epg @electron saves a movie favorite while a large XMLTV import is running', async ({
        dataDir,
    }) => {
        const xml = buildLargeXmltv();
        const server = createServer((_request, response) => {
            response.writeHead(200, { 'Content-Type': 'application/xml' });
            response.end(xml);
        });
        await new Promise<void>((resolve) =>
            server.listen(0, '127.0.0.1', resolve)
        );
        const address = server.address();
        if (!address || typeof address === 'string')
            throw new Error('No fixture port');
        const source = `http://127.0.0.1:${address.port}/guide.xml`;

        // Channels share their tvg-id with the feed, so the playlist-only filter keeps them.
        const filePath = writeTemporaryM3uFile(
            dataDir,
            'favorite-during-epg.m3u',
            Array.from({ length: CHANNEL_COUNT }, (_, index) => ({
                groupTitle: 'Synthetic',
                name: `Synthetic ${index}`,
                tvgId: channelId(index),
                url: `https://streams.example.test/live/${index}.m3u8`,
            }))
        );
        const app = await launchElectronApp(dataDir);
        let pending: Promise<unknown> | undefined;
        try {
            await importM3uPlaylistFromNativeDialog(app, filePath);
            await waitForM3uCatalog(app.mainWindow);
            const playlistId = new URL(app.mainWindow.url()).pathname.match(
                /\/workspace\/playlists\/([^/]+)\//
            )?.[1];
            expect(playlistId).toBeTruthy();

            await app.mainWindow.evaluate((url) => {
                document.documentElement.dataset['epgStatus'] = '';
                window.electron.onEpgProgress?.((progress) => {
                    if (progress.url === url)
                        document.documentElement.dataset['epgStatus'] =
                            progress.status;
                });
            }, source);
            pending = app.mainWindow.evaluate(
                (url) => window.electron.forceFetchEpg(url),
                source
            );
            void pending.catch(() => undefined);
            await expect
                .poll(() =>
                    app.mainWindow.evaluate(
                        () => document.documentElement.dataset['epgStatus']
                    )
                )
                .toBe('loading');

            // Keep writing until the import ends, so some writes meet the commit lock.
            const outcome = await app.mainWindow.evaluate(
                async ({ id }) => {
                    let finished = false;
                    void new Promise<void>((resolve) => {
                        const timer = setInterval(() => {
                            const status =
                                document.documentElement.dataset['epgStatus'];
                            if (status && status !== 'loading') {
                                finished = true;
                                clearInterval(timer);
                                resolve();
                            }
                        }, 20);
                    });
                    const errors: string[] = [];
                    let writes = 0;
                    let stable = 1;
                    while (!finished && writes < 400) {
                        try {
                            await window.electron.dbSetM3uCatalogFavorite?.({
                                playlistId: id,
                                type: 'movie',
                                stableId: stable,
                                title: `Synthetic Movie ${stable}`,
                                url: `https://streams.example.test/movie/u/p/${stable}.mp4`,
                                favorite: true,
                            });
                            writes++;
                            stable++;
                        } catch (error) {
                            errors.push(String((error as Error).message));
                            break;
                        }
                    }
                    return { errors, writes };
                },
                { id: playlistId as string }
            );

            expect(outcome.errors).toEqual([]);
            expect(outcome.writes).toBeGreaterThan(0);
            await expect(pending).resolves.toMatchObject({ success: true });

            const ids = await app.mainWindow.evaluate(
                (id) =>
                    window.electron.dbGetM3uCatalogFavoriteIds?.({
                        playlistId: id,
                        type: 'movie',
                    }),
                playlistId as string
            );
            expect(ids?.length).toBe(outcome.writes);
        } finally {
            await pending?.catch(() => undefined);
            await closeElectronApp(app);
            server.closeAllConnections();
            await new Promise<void>((resolve) => server.close(() => resolve()));
        }
    });
});
