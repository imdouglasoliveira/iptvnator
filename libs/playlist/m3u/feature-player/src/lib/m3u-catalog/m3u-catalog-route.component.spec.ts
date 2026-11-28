import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { Store } from '@ngrx/store';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { MockPipe } from 'ng-mocks';
import { BehaviorSubject, Subject, of } from 'rxjs';
import { M3uCatalogIndexService } from '@iptvnator/m3u-state/catalog-index';
import { M3uSeriesCatalogService } from '@iptvnator/m3u-state/series-catalog';
import {
    DatabaseService,
    NotificationService,
    RuntimeCapabilitiesService,
    SettingsStore,
} from '@iptvnator/services';
import { Channel } from '@iptvnator/shared/interfaces';
import {
    buildM3uCatalogIndex,
    m3uMovieStableId,
} from '@iptvnator/shared/m3u-utils/catalog';
import { buildM3uSeriesCatalog } from '@iptvnator/shared/m3u-utils/series';
import {
    M3uCatalogViewMemory,
    type M3uCatalogView,
} from './m3u-catalog-view-memory';
import type { M3uCatalogRouteComponent as M3uCatalogRouteComponentType } from './m3u-catalog-route.component';

// The shared portal-UI barrel reaches video.js (unified collection ->
// ui/playback -> Video.js); its CJS bundle cannot be evaluated under the ESM
// jest environment, so it is mocked before the dynamic import below pulls
// the chain in.
jest.unstable_mockModule('video.js', () => ({ default: jest.fn() }));
jest.unstable_mockModule('@yangkghjh/videojs-aspect-ratio-panel', () => ({}));
jest.unstable_mockModule('videojs-contrib-quality-levels', () => ({}));
jest.unstable_mockModule('videojs-quality-selector-hls', () => ({}));

const channel = (url: string, name: string, group: string) =>
    ({ url, name, group: { title: group }, tvg: {} }) as unknown as Channel;

const SANDLINE = channel(
    'http://h.example/movie/u/p/1.mkv',
    'Sandline',
    'Films'
);
const GRIDLOCK = channel(
    'http://h.example/movie/u/p/2.mkv',
    'Gridlock',
    'Classics'
);
const EPISODE = channel(
    'http://h.example/series/u/p/3.mp4',
    'Hollow S01E01',
    'Shows'
);
const LIVE = channel(
    'http://h.example/live/u/p/4.ts',
    'KANAL ORNEK 1',
    'Ulusal'
);

describe('M3uCatalogRouteComponent', () => {
    let M3uCatalogRouteComponent: typeof M3uCatalogRouteComponentType;

    beforeAll(async () => {
        ({ M3uCatalogRouteComponent } =
            await import('./m3u-catalog-route.component'));
    });

    const channels = signal<Channel[]>([]);
    const queryParams = new BehaviorSubject(
        new Map<string, string>() as unknown as {
            get(key: string): string | null;
        }
    );
    const dispatch = jest.fn();
    const loading = signal(false);
    const rowsPlaylistId = signal<string | null>('pl-1');
    const hiddenGroupTitles = signal<string[]>([]);
    const playlistKnown = signal(true);
    const navigate = jest.fn();
    let navigationState: Record<string, unknown> | undefined;
    let remembered: M3uCatalogView | undefined;
    const favoritesSupported = signal(false);
    const readFavoriteIds = jest.fn();
    const writeFavorite = jest.fn();
    const notifyError = jest.fn();

    const params = (q?: string) => ({ get: () => q ?? null });

    async function render(
        kind: 'movie' | 'episode'
    ): Promise<ComponentFixture<M3uCatalogRouteComponentType>> {
        TestBed.configureTestingModule({
            imports: [M3uCatalogRouteComponent],
            providers: [
                {
                    provide: Store,
                    useValue: {
                        dispatch,
                        selectSignal: () => () =>
                            playlistKnown()
                                ? {
                                      _id: 'pl-1',
                                      hiddenGroupTitles: hiddenGroupTitles(),
                                  }
                                : undefined,
                    },
                },
                {
                    provide: Router,
                    useValue: {
                        navigate,
                        currentNavigation: () => ({
                            extras: { state: navigationState },
                        }),
                    },
                },
                {
                    provide: M3uCatalogViewMemory,
                    useFactory: () => {
                        const memory = new M3uCatalogViewMemory();
                        if (remembered) {
                            memory.remember('pl-1', kind, remembered);
                        }
                        return memory;
                    },
                },
                {
                    provide: ActivatedRoute,
                    useValue: {
                        snapshot: {
                            data: { kind },
                            paramMap: { get: () => 'pl-1' },
                        },
                        queryParamMap: queryParams,
                    },
                },
                {
                    provide: M3uCatalogIndexService,
                    useValue: {
                        index: () => buildM3uCatalogIndex(channels()),
                        loading,
                        rowsPlaylistId,
                        hasNonLiveContent: () => true,
                    },
                },
                {
                    provide: M3uSeriesCatalogService,
                    useValue: {
                        series: () =>
                            buildM3uSeriesCatalog(
                                buildM3uCatalogIndex(channels()).byKind.episode,
                                'pl-1'
                            ),
                    },
                },
                {
                    provide: RuntimeCapabilitiesService,
                    useValue: {
                        get supportsM3uCatalogFavorites() {
                            return favoritesSupported();
                        },
                    },
                },
                {
                    provide: DatabaseService,
                    useValue: {
                        getM3uCatalogFavoriteIds: readFavoriteIds,
                        setM3uCatalogFavorite: writeFavorite,
                    },
                },
                {
                    provide: NotificationService,
                    useValue: { error: notifyError },
                },
                {
                    provide: SettingsStore,
                    useValue: { stripCountryPrefix: () => false },
                },
                {
                    provide: TranslateService,
                    // The grid's own empty state, shown while the ids are
                    // still on their way, runs the real pipe.
                    useValue: {
                        instant: (key: string) => key,
                        get: (key: string) => of(key),
                        onTranslationChange: new Subject(),
                        onLangChange: new Subject(),
                        onDefaultLangChange: new Subject(),
                    },
                },
            ],
        }).overrideComponent(M3uCatalogRouteComponent, {
            add: { imports: [MockPipe(TranslatePipe, (value) => `${value}`)] },
            remove: { imports: [TranslatePipe] },
        });

        const fixture = TestBed.createComponent(M3uCatalogRouteComponent);
        fixture.detectChanges();
        await fixture.whenStable();
        return fixture;
    }

    beforeEach(() => {
        TestBed.resetTestingModule();
        channels.set([]);
        loading.set(false);
        rowsPlaylistId.set('pl-1');
        hiddenGroupTitles.set([]);
        playlistKnown.set(true);
        queryParams.next(params());
        dispatch.mockReset();
        navigate.mockReset();
        navigationState = undefined;
        remembered = undefined;
        favoritesSupported.set(false);
        readFavoriteIds.mockReset().mockResolvedValue([]);
        writeFavorite.mockReset().mockResolvedValue({ favoriteId: 1 });
        notifyError.mockReset();
    });

    it('lists only the groups of its own kind', async () => {
        channels.set([SANDLINE, GRIDLOCK, EPISODE, LIVE]);
        const fixture = await render('movie');
        const component = fixture.componentInstance as unknown as {
            categoryItems(): { name: string }[];
        };

        expect(component.categoryItems().map((item) => item.name)).toEqual([
            'Films',
            'Classics',
        ]);
    });

    it('scrolls the grid back to the top when the visible set changes', async () => {
        channels.set([SANDLINE, GRIDLOCK]);
        const fixture = await render('movie');
        const pane: HTMLElement =
            fixture.nativeElement.querySelector('.catalog__content');
        const component = fixture.componentInstance as unknown as {
            onGroupSelected(item: { id: string }): void;
        };
        pane.scrollTop = 900;

        component.onGroupSelected({ id: 'Classics' });
        fixture.detectChanges();

        expect(pane.scrollTop).toBe(0);

        pane.scrollTop = 400;
        queryParams.next(params('gri'));
        fixture.detectChanges();

        expect(pane.scrollTop).toBe(0);

        // Another playlist under the same group and search is another set.
        pane.scrollTop = 250;
        rowsPlaylistId.set('pl-2');
        fixture.detectChanges();

        expect(pane.scrollTop).toBe(0);
    });

    it('names the group of rows that state no group-title', async () => {
        channels.set([
            SANDLINE,
            channel('http://h.example/movie/u/p/9.mkv', 'Loose Film', ''),
        ]);
        const fixture = await render('movie');
        const component = fixture.componentInstance as unknown as {
            categoryItems(): { id: string; name: string }[];
        };

        expect(component.categoryItems()).toEqual([
            expect.objectContaining({ id: 'Films', name: 'Films' }),
            expect.objectContaining({ id: '', name: 'CHANNELS.UNGROUPED' }),
        ]);
    });

    it('selects the first group so the grid is never empty on arrival', async () => {
        channels.set([SANDLINE, GRIDLOCK]);
        const fixture = await render('movie');
        const component = fixture.componentInstance as unknown as {
            selectedGroup(): string | null;
            cards(): { name: string }[];
        };

        expect(component.selectedGroup()).toBe('Films');
        expect(component.cards().map((card) => card.name)).toEqual([
            'Sandline',
        ]);
    });

    it('leaves the groups hidden in the Groups view out of the rail', async () => {
        // A group hidden before the catalog existed must not come back here.
        hiddenGroupTitles.set(['Films']);
        channels.set([SANDLINE, GRIDLOCK]);
        const fixture = await render('movie');
        const component = fixture.componentInstance as unknown as {
            categoryItems(): { name: string }[];
            selectedGroup(): string | null;
            cards(): { name: string }[];
        };

        expect(component.categoryItems().map((item) => item.name)).toEqual([
            'Classics',
        ]);
        expect(component.selectedGroup()).toBe('Classics');
        expect(component.cards().map((card) => card.name)).toEqual([
            'Gridlock',
        ]);
    });

    it('leaves a hidden group out of the series rail too', async () => {
        hiddenGroupTitles.set(['Shows']);
        channels.set([
            EPISODE,
            channel(
                'http://h.example/series/u/p/5.mp4',
                'Quiet Archive S01E01',
                'Drama'
            ),
        ]);
        const fixture = await render('episode');
        const component = fixture.componentInstance as unknown as {
            categoryItems(): { name: string }[];
        };

        expect(component.categoryItems().map((item) => item.name)).toEqual([
            'Drama',
        ]);
    });

    it('searches across the whole kind rather than the selected group', async () => {
        // A viewer does not know which of a provider's groups holds the film
        // they are after, so narrowing search to the open group would make
        // it useless on exactly the playlists this feature exists for.
        channels.set([SANDLINE, GRIDLOCK]);
        queryParams.next(params('gridlock'));
        const fixture = await render('movie');
        const component = fixture.componentInstance as unknown as {
            selectedGroup(): string | null;
            cards(): { name: string }[];
        };

        expect(component.selectedGroup()).toBe('Films');
        expect(component.cards().map((card) => card.name)).toEqual([
            'Gridlock',
        ]);
    });

    it('reports empty when the playlist has none of its kind', async () => {
        channels.set([LIVE]);
        const fixture = await render('movie');
        const component = fixture.componentInstance as unknown as {
            isEmpty(): boolean;
        };

        expect(component.isEmpty()).toBe(true);
    });

    it('opens an activated film under its own section, as navigation state', async () => {
        // Not a dispatch: the route session resets the active channel.
        channels.set([SANDLINE]);
        const fixture = await render('movie');
        const component = fixture.componentInstance as unknown as {
            cards(): { id: string }[];
            onCardActivated(card: { id: string }): void;
        };

        component.onCardActivated({ id: component.cards()[0].id });

        expect(dispatch).not.toHaveBeenCalled();
        expect(navigate).toHaveBeenCalledWith(
            ['play'],
            expect.objectContaining({
                state: {
                    openM3uChannelUrl: SANDLINE.url,
                    openM3uChannelId: undefined,
                },
            })
        );
        expect(navigate).not.toHaveBeenCalledWith(
            ['../all'],
            expect.anything()
        );
    });

    describe('returning from a detail page', () => {
        const CLASSICS_VIEW: M3uCatalogView = {
            group: 'Classics',
            search: '',
            windowSize: 120,
            scrollTop: 640,
        };

        it('remembers the group, search and scroll when a film opens', async () => {
            channels.set([SANDLINE, GRIDLOCK]);
            queryParams.next(params('gri'));
            const fixture = await render('movie');
            const pane: HTMLElement =
                fixture.nativeElement.querySelector('.catalog__content');
            const component = fixture.componentInstance as unknown as {
                onGroupSelected(item: { id: string }): void;
                onCardActivated(card: { id: string }): void;
            };
            component.onGroupSelected({ id: 'Classics' });
            pane.scrollTop = 480;

            component.onCardActivated({ id: GRIDLOCK.url });

            expect(
                TestBed.inject(M3uCatalogViewMemory).recall('pl-1', 'movie')
            ).toEqual({
                group: 'Classics',
                search: 'gri',
                windowSize: 60,
                scrollTop: 480,
            });
        });

        it('reopens on the group the viewer left, not the first one', async () => {
            channels.set([SANDLINE, GRIDLOCK]);
            remembered = CLASSICS_VIEW;
            const fixture = await render('movie');
            const component = fixture.componentInstance as unknown as {
                selectedGroup(): string | null;
                cards(): { name: string }[];
            };

            expect(component.selectedGroup()).toBe('Classics');
            expect(component.cards().map((card) => card.name)).toEqual([
                'Gridlock',
            ]);
        });

        it('puts the grid back at the scroll position it was left at', async () => {
            const frames: FrameRequestCallback[] = [];
            const spy = jest
                .spyOn(window, 'requestAnimationFrame')
                .mockImplementation((callback) => frames.push(callback));
            try {
                channels.set([SANDLINE, GRIDLOCK]);
                remembered = CLASSICS_VIEW;
                const fixture = await render('movie');
                const pane: HTMLElement =
                    fixture.nativeElement.querySelector('.catalog__content');

                while (frames.length > 0) {
                    frames.shift()?.(0);
                }

                expect(pane.scrollTop).toBe(640);
            } finally {
                spy.mockRestore();
            }
        });

        it('falls back to the first group when the remembered one is gone', async () => {
            channels.set([SANDLINE, GRIDLOCK]);
            remembered = { ...CLASSICS_VIEW, group: 'Removed' };
            const fixture = await render('movie');
            const component = fixture.componentInstance as unknown as {
                selectedGroup(): string | null;
            };

            expect(component.selectedGroup()).toBe('Films');
        });

        it('opens the series of an episode named by navigation state', async () => {
            channels.set([EPISODE]);
            navigationState = {
                openM3uChannelUrl: EPISODE.url,
                openM3uChannelId: EPISODE.id,
            };
            const fixture = await render('episode');
            const component = fixture.componentInstance as unknown as {
                cards(): { seriesId?: number }[];
            };

            expect(navigate).toHaveBeenCalledWith(
                ['..', 'series', component.cards()[0].seriesId],
                expect.objectContaining({ replaceUrl: true })
            );
        });

        it('stays on the grid when navigation state names no episode', async () => {
            channels.set([EPISODE]);
            await render('episode');

            expect(navigate).not.toHaveBeenCalled();
        });
    });

    it('names the clicked row when two films share one URL', async () => {
        // Providers list one stream under several titles; a URL alone would
        // make the player open whichever of them comes first.
        const first = { ...SANDLINE, id: 'row-1', name: 'Sandline' } as Channel;
        const second = {
            ...SANDLINE,
            id: 'row-2',
            name: 'Sandline (Director Cut)',
        } as Channel;
        channels.set([first, second]);
        const fixture = await render('movie');
        const component = fixture.componentInstance as unknown as {
            onCardActivated(card: { id: string }): void;
        };

        component.onCardActivated({ id: 'row-2' });

        expect(navigate).toHaveBeenCalledWith(
            ['play'],
            expect.objectContaining({
                state: {
                    openM3uChannelUrl: SANDLINE.url,
                    openM3uChannelId: 'row-2',
                },
            })
        );
    });

    it('shows the loading skeleton rather than an empty section while rows load', async () => {
        channels.set([SANDLINE]);
        const fixture = await render('movie');
        const component = fixture.componentInstance as unknown as {
            showEmptyState(): boolean;
        };
        channels.set([]);
        loading.set(true);

        expect(component.showEmptyState()).toBe(false);

        loading.set(false);

        expect(component.showEmptyState()).toBe(true);
    });

    it('ignores a card whose row is no longer in the catalog', async () => {
        channels.set([SANDLINE]);
        const fixture = await render('movie');
        const component = fixture.componentInstance as unknown as {
            onCardActivated(card: { id: string }): void;
        };

        component.onCardActivated({ id: 'http://h.example/gone.mkv' });

        expect(dispatch).not.toHaveBeenCalled();
        expect(navigate).not.toHaveBeenCalled();
    });

    it('shows series rather than episode rows in the series section', async () => {
        // The whole point of aggregating: a viewer sees the show, not the
        // forty rows it occupies.
        channels.set([
            SANDLINE,
            EPISODE,
            channel(
                'http://h.example/series/u/p/5.mp4',
                'Hollow S01E02',
                'Shows'
            ),
        ]);
        const fixture = await render('episode');
        const component = fixture.componentInstance as unknown as {
            cards(): { name: string; seriesId?: number }[];
        };

        expect(component.cards()).toHaveLength(1);
        expect(component.cards()[0].name).toBe('Hollow');
        expect(typeof component.cards()[0].seriesId).toBe('number');
    });

    it('names the language when two dubs share a title', async () => {
        // The aggregator keeps `TR:` and `DE:` apart on purpose — they are
        // two audio tracks. Dropping the tag produced two cards with the
        // same name and poster and no way to tell which one a click gets.
        channels.set([
            channel(
                'http://h.example/series/u/p/6.mp4',
                'TR:HAPPY HOUSEHOLD S01E01',
                'Shows'
            ),
            channel(
                'http://h.example/series/u/p/7.mp4',
                'DE:HAPPY HOUSEHOLD S01E01',
                'Shows'
            ),
        ]);
        const fixture = await render('episode');
        const component = fixture.componentInstance as unknown as {
            cards(): { name: string }[];
        };

        expect(
            component
                .cards()
                .map((card) => card.name)
                .sort()
        ).toEqual(['HAPPY HOUSEHOLD (DE)', 'HAPPY HOUSEHOLD (TR)']);
    });

    it('leaves a single card unqualified', async () => {
        // The common case is one show, one card; a tag on every card would
        // be noise on a playlist that prefixes everything.
        channels.set([
            channel(
                'http://h.example/series/u/p/8.mp4',
                'TR:HAPPY HOUSEHOLD S01E01',
                'Shows'
            ),
        ]);
        const fixture = await render('episode');
        const component = fixture.componentInstance as unknown as {
            cards(): { name: string }[];
        };

        expect(component.cards()[0].name).toBe('HAPPY HOUSEHOLD');
    });

    it('leaves remakes to the year the provider wrote', async () => {
        // Remakes are separate series for the same reason dubs are, but
        // they need no qualifier: the year is part of the title, so the
        // cards already read differently.
        channels.set([
            channel(
                'http://h.example/series/u/p/9.mp4',
                'HOLLOW 2017 S01E01',
                'Shows'
            ),
            channel(
                'http://h.example/series/u/p/10.mp4',
                'HOLLOW 2024 S01E01',
                'Shows'
            ),
        ]);
        const fixture = await render('episode');
        const component = fixture.componentInstance as unknown as {
            cards(): { name: string }[];
        };

        expect(
            component
                .cards()
                .map((card) => card.name)
                .sort()
        ).toEqual(['HOLLOW 2017', 'HOLLOW 2024']);
    });

    it('opens the detail route for a series card', async () => {
        channels.set([EPISODE]);
        const fixture = await render('episode');
        const component = fixture.componentInstance as unknown as {
            cards(): { seriesId?: number }[];
            onCardActivated(card: { seriesId?: number }): void;
        };
        const id = component.cards()[0].seriesId;

        component.onCardActivated({ seriesId: id });

        expect(navigate).toHaveBeenCalledWith(
            ['..', 'series', id],
            expect.objectContaining({})
        );
        expect(dispatch).not.toHaveBeenCalled();
    });

    it('lists every group while the active playlist is not known yet', async () => {
        playlistKnown.set(false);
        hiddenGroupTitles.set(['Classics']);
        channels.set([SANDLINE, GRIDLOCK]);
        const fixture = await render('movie');
        const component = fixture.componentInstance as unknown as {
            categoryItems(): { name: string }[];
        };

        expect(component.categoryItems().map((item) => item.name)).toEqual([
            'Films',
            'Classics',
        ]);
    });

    it('points an empty movie section at the series the playlist holds', async () => {
        channels.set([EPISODE, LIVE]);
        const fixture = await render('movie');
        const component = fixture.componentInstance as unknown as {
            emptyTitleKey(): string;
            emptyHintKey(): string;
        };

        expect(component.emptyTitleKey()).toBe('CHANNELS.CATALOG.NO_MOVIES');
        expect(component.emptyHintKey()).toBe(
            'CHANNELS.CATALOG.EMPTY_HINT_SERIES'
        );
    });

    it('points an empty series section at the films the playlist holds', async () => {
        channels.set([SANDLINE, LIVE]);
        const fixture = await render('episode');
        const component = fixture.componentInstance as unknown as {
            emptyTitleKey(): string;
            emptyHintKey(): string;
        };

        expect(component.emptyTitleKey()).toBe('CHANNELS.CATALOG.NO_SERIES');
        expect(component.emptyHintKey()).toBe(
            'CHANNELS.CATALOG.EMPTY_HINT_MOVIES'
        );
    });

    it('says the playlist is live-only when neither section has rows', async () => {
        channels.set([LIVE]);
        const movies = (await render('movie')).componentInstance as unknown as {
            emptyHintKey(): string;
        };

        expect(movies.emptyHintKey()).toBe('CHANNELS.CATALOG.EMPTY_HINT');

        TestBed.resetTestingModule();
        const series = (await render('episode'))
            .componentInstance as unknown as { emptyHintKey(): string };

        expect(series.emptyHintKey()).toBe('CHANNELS.CATALOG.EMPTY_HINT');
    });

    it('selects the ungrouped rows when the rail item carries no id', async () => {
        channels.set([
            SANDLINE,
            channel('http://h.example/movie/u/p/9.mkv', 'Loose Film', ''),
        ]);
        const fixture = await render('movie');
        const component = fixture.componentInstance as unknown as {
            cards(): { name: string }[];
            onGroupSelected(item: { id?: string }): void;
        };

        component.onGroupSelected({});
        fixture.detectChanges();

        expect(component.cards().map((card) => card.name)).toEqual([
            'Loose Film',
        ]);
    });

    it('shows one window of cards and grows it on load more', async () => {
        channels.set(
            Array.from({ length: 130 }, (_, index) =>
                channel(
                    `http://h.example/movie/u/p/${1000 + index}.mkv`,
                    `Film ${1000 + index}`,
                    'Films'
                )
            )
        );
        const fixture = await render('movie');
        const component = fixture.componentInstance as unknown as {
            cards(): unknown[];
            hasMore(): boolean;
            onLoadMore(): void;
        };

        expect(component.cards()).toHaveLength(60);
        expect(component.hasMore()).toBe(true);

        component.onLoadMore();

        expect(component.cards()).toHaveLength(120);
        expect(component.hasMore()).toBe(true);

        component.onLoadMore();

        expect(component.cards()).toHaveLength(130);
        expect(component.hasMore()).toBe(false);
    });

    it('ignores a card that carries neither a series id nor a row id', async () => {
        channels.set([SANDLINE]);
        const fixture = await render('movie');
        const component = fixture.componentInstance as unknown as {
            onCardActivated(card: Record<string, unknown>): void;
        };

        component.onCardActivated({ id: 42 });

        expect(dispatch).not.toHaveBeenCalled();
        expect(navigate).not.toHaveBeenCalled();
    });

    describe('Favoritos group', () => {
        interface Page {
            categoryItems(): { id: string; name: string; count: number }[];
            selectedGroup(): string | null;
            cards(): { id: string }[];
            onGroupSelected(item: { id: string }): void;
        }
        const seriesId = () =>
            buildM3uSeriesCatalog(
                buildM3uCatalogIndex([EPISODE]).byKind.episode,
                'pl-1'
            )[0].id;

        async function renderPage(kind: 'movie' | 'episode') {
            favoritesSupported.set(true);
            const fixture = await render(kind);
            return {
                fixture,
                page: fixture.componentInstance as unknown as Page,
            };
        }

        it('lists Favoritos first, with the count of favorited movies', async () => {
            channels.set([SANDLINE, GRIDLOCK]);
            readFavoriteIds.mockResolvedValue([
                m3uMovieStableId(GRIDLOCK.url),
            ]);
            const { page } = await renderPage('movie');

            expect(readFavoriteIds).toHaveBeenCalledWith({
                playlistId: 'pl-1',
                type: 'movie',
            });
            expect(page.categoryItems().map((item) => item.id)).toEqual([
                '__favorites__',
                'Films',
                'Classics',
            ]);
            expect(page.categoryItems()[0]).toEqual({
                id: '__favorites__',
                name: 'PORTALS.FAVORITES',
                count: 1,
            });
        });

        it('opens on Favoritos when it has items and filters the grid by them', async () => {
            channels.set([SANDLINE, GRIDLOCK]);
            readFavoriteIds.mockResolvedValue([
                m3uMovieStableId(GRIDLOCK.url),
            ]);
            const { fixture, page } = await renderPage('movie');
            fixture.detectChanges();

            expect(page.selectedGroup()).toBe('__favorites__');
            expect(page.cards().map((card) => card.id)).toEqual([
                GRIDLOCK.id || GRIDLOCK.url,
            ]);
        });

        it('opens on the first provider group when nothing is favorited', async () => {
            channels.set([SANDLINE, GRIDLOCK]);
            const { fixture, page } = await renderPage('movie');
            fixture.detectChanges();

            expect(page.selectedGroup()).toBe('Films');
            expect(page.categoryItems()[0].count).toBe(0);
        });

        it('filters the series grid by the favorited series', async () => {
            channels.set([EPISODE]);
            readFavoriteIds.mockResolvedValue([seriesId()]);
            const { fixture, page } = await renderPage('episode');
            fixture.detectChanges();

            expect(readFavoriteIds).toHaveBeenCalledWith({
                playlistId: 'pl-1',
                type: 'series',
            });
            expect(page.categoryItems()[0].count).toBe(1);
            expect(page.selectedGroup()).toBe('__favorites__');
            expect(page.cards().map((card) => card.id)).toEqual([
                `series:${seriesId()}`,
            ]);
        });

        it('shows the empty state with the heart hint for an empty Favoritos', async () => {
            channels.set([EPISODE]);
            const { fixture, page } = await renderPage('episode');

            page.onGroupSelected({ id: '__favorites__' });
            fixture.detectChanges();

            const text = fixture.nativeElement.textContent as string;
            expect(text).toContain('CHANNELS.CATALOG.NO_FAVORITE_SERIES');
            expect(text).toContain('CHANNELS.CATALOG.FAVORITES_HINT');
            expect(
                fixture.nativeElement.querySelector('app-grid-list')
            ).toBeNull();
        });

        it('leaves Favoritos out when the runtime cannot store favorites', async () => {
            channels.set([SANDLINE]);
            const fixture = await render('movie');
            const page = fixture.componentInstance as unknown as Page;

            expect(readFavoriteIds).not.toHaveBeenCalled();
            expect(page.categoryItems().map((item) => item.id)).toEqual([
                'Films',
            ]);
        });
        describe('card heart', () => {
            const heartOf = (
                fixture: ComponentFixture<M3uCatalogRouteComponentType>,
                index = 0
            ): HTMLButtonElement =>
                fixture.nativeElement.querySelectorAll('.card-heart')[index];
            const flush = async (
                fixture: ComponentFixture<M3uCatalogRouteComponentType>
            ) => {
                fixture.detectChanges();
                await fixture.whenStable();
                fixture.detectChanges();
            };

            it('favorites a movie from its card and counts it in Favoritos', async () => {
                channels.set([SANDLINE, GRIDLOCK]);
                const { fixture, page } = await renderPage('movie');
                fixture.detectChanges();
                expect(heartOf(fixture).classList).not.toContain(
                    'card-heart--active'
                );

                heartOf(fixture).click();
                await flush(fixture);

                expect(writeFavorite).toHaveBeenCalledWith({
                    playlistId: 'pl-1',
                    type: 'movie',
                    stableId: m3uMovieStableId(SANDLINE.url),
                    title: 'Sandline',
                    posterUrl: null,
                    backdropUrl: null,
                    url: SANDLINE.url,
                    favorite: true,
                });
                expect(page.categoryItems()[0].count).toBe(1);
                expect(heartOf(fixture).classList).toContain(
                    'card-heart--active'
                );
                expect(navigate).not.toHaveBeenCalled();
            });

            it('unfavorites a movie that is already in Favoritos', async () => {
                channels.set([SANDLINE]);
                readFavoriteIds.mockResolvedValue([
                    m3uMovieStableId(SANDLINE.url),
                ]);
                const { fixture, page } = await renderPage('movie');
                fixture.detectChanges();

                heartOf(fixture).click();
                await flush(fixture);

                expect(writeFavorite).toHaveBeenCalledWith(
                    expect.objectContaining({ favorite: false })
                );
                expect(page.categoryItems()[0].count).toBe(0);
            });

            it('favorites a series by its series id', async () => {
                channels.set([EPISODE]);
                const { fixture, page } = await renderPage('episode');
                fixture.detectChanges();

                heartOf(fixture).click();
                await flush(fixture);

                expect(writeFavorite).toHaveBeenCalledWith(
                    expect.objectContaining({
                        playlistId: 'pl-1',
                        type: 'series',
                        stableId: seriesId(),
                        favorite: true,
                    })
                );
                expect(page.categoryItems()[0].count).toBe(1);
            });

            it('undoes the mark and says so when the write fails', async () => {
                const logged = jest
                    .spyOn(console, 'error')
                    .mockImplementation(() => undefined);
                writeFavorite.mockRejectedValue(new Error('disk full'));
                channels.set([SANDLINE]);
                const { fixture, page } = await renderPage('movie');
                fixture.detectChanges();

                heartOf(fixture).click();
                await flush(fixture);

                expect(page.categoryItems()[0].count).toBe(0);
                expect(heartOf(fixture).classList).not.toContain(
                    'card-heart--active'
                );
                expect(notifyError).toHaveBeenCalledWith(
                    'PORTALS.FAVORITE_SAVE_FAILED'
                );
                expect(logged).toHaveBeenCalledTimes(1);
                expect(String(logged.mock.calls[0][0])).not.toContain(
                    SANDLINE.url
                );
                logged.mockRestore();
            });

            it('draws no heart when the runtime cannot store favorites', async () => {
                channels.set([SANDLINE]);
                const fixture = await render('movie');
                fixture.detectChanges();

                expect(heartOf(fixture)).toBeUndefined();
            });
        });
    });
});
