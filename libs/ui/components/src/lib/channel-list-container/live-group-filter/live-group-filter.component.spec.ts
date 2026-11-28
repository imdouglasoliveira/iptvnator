import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslateModule } from '@ngx-translate/core';
import { Channel } from '@iptvnator/shared/interfaces';
import { LiveGroupFilterComponent } from './live-group-filter.component';
import {
    LIVE_FAVORITES_GROUP,
    buildLiveGroupCounts,
    filterChannelsByLiveGroup,
} from './live-group-filter.util';

function ch(id: string, group: string): Channel {
    return {
        id,
        name: `Channel ${id}`,
        url: `https://example.test/${id}.m3u8`,
        group: { title: group },
    } as Channel;
}

const CHANNELS = [
    ch('1', 'Sports'),
    ch('2', 'News'),
    ch('3', 'Sports'),
    ch('4', 'Kids'),
    ch('5', 'News'),
    ch('6', 'Sports'),
];

describe('live group filter util', () => {
    it('lists groups in playlist order with their counts', () => {
        expect(buildLiveGroupCounts(CHANNELS)).toEqual([
            { title: 'Sports', count: 3 },
            { title: 'News', count: 2 },
            { title: 'Kids', count: 1 },
        ]);
    });

    it('skips channels without a group title', () => {
        expect(buildLiveGroupCounts([ch('1', ''), ch('2', 'News')])).toEqual([
            { title: 'News', count: 1 },
        ]);
    });

    it('filters by group, by favorites, and keeps the input for no filter', () => {
        const favorites = new Set([CHANNELS[1].url, CHANNELS[3].url]);
        expect(filterChannelsByLiveGroup(CHANNELS, null, favorites)).toBe(
            CHANNELS
        );
        expect(
            filterChannelsByLiveGroup(CHANNELS, 'Sports', favorites).map(
                (c) => c.id
            )
        ).toEqual(['1', '3', '6']);
        expect(
            filterChannelsByLiveGroup(
                CHANNELS,
                LIVE_FAVORITES_GROUP,
                favorites
            ).map((c) => c.id)
        ).toEqual(['2', '4']);
    });
});

describe('LiveGroupFilterComponent', () => {
    let fixture: ComponentFixture<LiveGroupFilterComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [LiveGroupFilterComponent, TranslateModule.forRoot()],
        }).compileComponents();
        fixture = TestBed.createComponent(LiveGroupFilterComponent);
        fixture.componentRef.setInput('channels', CHANNELS);
        fixture.componentRef.setInput(
            'favoriteIds',
            new Set([CHANNELS[0].url])
        );
        fixture.componentRef.setInput('selected', null);
        fixture.detectChanges();
    });

    function chips(): HTMLButtonElement[] {
        return Array.from(
            fixture.nativeElement.querySelectorAll('button.live-group-chip')
        );
    }

    it('renders Favorites, All, then the groups in playlist order with counts', () => {
        const text = chips().map((b) =>
            b.textContent?.replace(/\s+/g, ' ').trim()
        );
        expect(text).toEqual([
            'CHANNELS.LIVE_GROUP_FILTER.FAVORITES 1',
            'CHANNELS.LIVE_GROUP_FILTER.ALL 6',
            'Sports3',
            'News2',
            'Kids1',
        ]);
    });

    it('marks All as pressed when nothing is selected', () => {
        expect(chips().map((b) => b.getAttribute('aria-pressed'))).toEqual([
            'false',
            'true',
            'false',
            'false',
            'false',
        ]);
    });

    it('emits the group title, the favorites sentinel, or null', () => {
        const emitted: (string | null)[] = [];
        fixture.componentInstance.selectedChange.subscribe((v) =>
            emitted.push(v)
        );
        chips()[2].click();
        chips()[0].click();
        chips()[1].click();
        expect(emitted).toEqual(['Sports', LIVE_FAVORITES_GROUP, null]);
    });
});
