import { ErrorHandler, Injectable, Injector, inject } from '@angular/core';
import { ActivatedRouteSnapshot, Router } from '@angular/router';
import type { ErrorJournalWriteRequest } from '@iptvnator/shared/interfaces';

type JournalBridge = {
    errorJournalWrite?: (entry: ErrorJournalWriteRequest) => void;
};

/** Route pattern with the `:id` placeholders, never the concrete ids. */
function routePattern(injector: Injector): string | undefined {
    try {
        const router = injector.get(Router, null);
        let snapshot: ActivatedRouteSnapshot | null | undefined =
            router?.routerState.snapshot.root;
        const parts: string[] = [];
        while (snapshot) {
            const path = snapshot.routeConfig?.path;
            if (path) parts.push(path);
            snapshot = snapshot.firstChild;
        }
        return parts.length ? `/${parts.join('/')}` : undefined;
    } catch {
        return undefined;
    }
}

/** Forwards to the Electron journal when the bridge exists; the PWA only logs. */
@Injectable()
export class ErrorJournalErrorHandler implements ErrorHandler {
    private readonly injector = inject(Injector);

    handleError(error: unknown): void {
        const bridge = (
            typeof window === 'undefined' ? undefined : window.electron
        ) as JournalBridge | undefined;
        if (typeof bridge?.errorJournalWrite !== 'function') {
            console.error(error);
            return;
        }
        try {
            bridge.errorJournalWrite({
                source: 'renderer',
                level: 'error',
                event: 'angular-error',
                message: error instanceof Error ? error.message : String(error),
                stack: error instanceof Error ? error.stack : undefined,
                route: routePattern(this.injector),
            });
        } catch {
            // The journal is best effort.
        }
        // console.error is journaled by the main process already; warn avoids a duplicate line.
        console.warn(error);
    }
}
