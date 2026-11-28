import { Injector, runInInjectionContext, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { CollectionContentType } from '@iptvnator/portal/shared/util';
import { BehaviorSubject } from 'rxjs';
import {
    parseContentTypeQuery,
    setupContentTypeQuery,
} from './unified-collection-tab-query';

describe('unified collection tab query', () => {
    const route = {} as ActivatedRoute;
    let query$: BehaviorSubject<ReturnType<typeof convertToParamMap>>;
    let router: { navigate: jest.Mock };

    function setup(initialQuery: Record<string, string>, fallback = 'live') {
        query$ = new BehaviorSubject(convertToParamMap(initialQuery));
        Object.assign(route, {
            queryParamMap: query$.asObservable(),
            snapshot: { queryParamMap: query$.value },
        });
        router = { navigate: jest.fn().mockResolvedValue(true) };
        TestBed.configureTestingModule({
            providers: [
                { provide: Router, useValue: router },
                { provide: ActivatedRoute, useValue: route },
            ],
        });
        const selected = signal<CollectionContentType>(
            fallback as CollectionContentType
        );
        const api = runInInjectionContext(TestBed.inject(Injector), () =>
            setupContentTypeQuery(route, () => selected)
        );
        return { selected, api };
    }

    it('opens on the tab named by ?tipo=movie', () => {
        const { selected, api } = setup({ tipo: 'movie' });
        expect(api.initial).toBe('movie');
        TestBed.tick();
        expect(selected()).toBe('movie');
    });

    it('writes the query with replaceUrl when the selector changes', () => {
        const { selected, api } = setup({});
        api.select('series');
        expect(selected()).toBe('series');
        expect(router.navigate).toHaveBeenCalledWith([], {
            relativeTo: route,
            queryParams: { tipo: 'series' },
            queryParamsHandling: 'merge',
            replaceUrl: true,
        });
    });

    it('falls back to live for an invalid ?tipo', () => {
        const { selected, api } = setup({ tipo: 'bogus' }, 'movie');
        expect(api.initial).toBe('live');
        TestBed.tick();
        expect(selected()).toBe('live');
        expect(parseContentTypeQuery('bogus')).toBe('live');
        expect(parseContentTypeQuery(null)).toBeNull();
    });

    it('follows later query changes', () => {
        const { selected } = setup({});
        query$.next(convertToParamMap({ tipo: 'series' }));
        TestBed.tick();
        expect(selected()).toBe('series');
    });
});
