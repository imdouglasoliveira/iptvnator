import { effect, inject, untracked, WritableSignal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import {
    CollectionContentType,
    queryParamSignal,
} from '@iptvnator/portal/shared/util';

const TYPES: readonly CollectionContentType[] = ['live', 'movie', 'series'];

/** Absent query yields null (keep the current tab); an invalid one yields live. */
export function parseContentTypeQuery(
    value: string | null
): CollectionContentType | null {
    if (value === null) {
        return null;
    }
    return TYPES.find((type) => type === value) ?? 'live';
}

/** Keeps the Live/Movies/Series tab and the `?tipo=` query in step. */
export function setupContentTypeQuery(
    route: ActivatedRoute,
    selected: () => WritableSignal<CollectionContentType>,
    fallback: CollectionContentType = 'live'
) {
    const router = inject(Router);
    const tipo = queryParamSignal(route, 'tipo', parseContentTypeQuery);
    effect(() => {
        const type = tipo();
        if (type) {
            untracked(() => selected().set(type));
        }
    });
    return {
        initial: tipo() ?? fallback,
        select: (type: CollectionContentType): void => {
            selected().set(type);
            void router.navigate([], {
                relativeTo: route,
                queryParams: { tipo: type },
                queryParamsHandling: 'merge',
                replaceUrl: true,
            });
        },
    };
}
