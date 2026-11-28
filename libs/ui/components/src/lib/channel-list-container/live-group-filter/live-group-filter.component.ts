import {
    ChangeDetectionStrategy,
    Component,
    computed,
    effect,
    ElementRef,
    inject,
    input,
    output,
} from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { Channel } from '@iptvnator/shared/interfaces';
import {
    LIVE_FAVORITES_GROUP,
    buildLiveGroupCounts,
} from './live-group-filter.util';

@Component({
    selector: 'app-live-group-filter',
    templateUrl: './live-group-filter.component.html',
    styleUrl: './live-group-filter.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [TranslatePipe],
})
export class LiveGroupFilterComponent {
    private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

    readonly channels = input.required<Channel[]>();
    readonly favoriteIds = input<Set<string>>(new Set());
    /** `null` is All, `LIVE_FAVORITES_GROUP` is Favorites, else a group title. */
    readonly selected = input<string | null>(null);
    readonly selectedChange = output<string | null>();

    readonly favoritesGroup = LIVE_FAVORITES_GROUP;
    // Once per playlist, not per render: lists have tens of thousands of channels.
    readonly groups = computed(() => buildLiveGroupCounts(this.channels()));
    readonly favoriteCount = computed(() => {
        const favorites = this.favoriteIds();
        return this.channels().reduce(
            (total, channel) => total + (favorites.has(channel.url) ? 1 : 0),
            0
        );
    });

    constructor() {
        effect(() => {
            this.selected();
            queueMicrotask(() =>
                this.host.nativeElement
                    .querySelector('[aria-pressed="true"]')
                    ?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
            );
        });
    }
}
