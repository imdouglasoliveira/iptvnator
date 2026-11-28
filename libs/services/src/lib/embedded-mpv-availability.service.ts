import { Injectable, signal } from '@angular/core';
import { watchEmbeddedMpvSupport } from '@iptvnator/shared/interfaces';

/** Whether the embedded MPV runtime exists on this machine; false on the web. */
@Injectable({ providedIn: 'root' })
export class EmbeddedMpvAvailability {
    private readonly state = signal(false);
    readonly supported = this.state.asReadonly();

    constructor() {
        const electron =
            typeof window === 'undefined' ? undefined : window.electron;
        if (!electron?.getEmbeddedMpvSupport) return;
        const stop = watchEmbeddedMpvSupport(
            () => electron.getEmbeddedMpvSupport(),
            (support) => {
                this.state.set(support.supported === true);
                if (!support.inconclusive) stop();
            },
            () => undefined
        );
    }
}
