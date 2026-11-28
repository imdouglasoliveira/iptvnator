import { computed, Signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormGroup } from '@angular/forms';
import { VideoPlayer } from '@iptvnator/shared/interfaces';
import { map, startWith, tap } from 'rxjs';

/**
 * VLC and MPV are offered when the desktop can launch them and the staged
 * switch is on, so they appear before the save. Turning it off drops an
 * external pick back to Automatic.
 */
export function externalPlayersOf(
    form: FormGroup,
    runtime: { supportsExternalPlayerBridge: boolean }
): { bridge: boolean; offered: Signal<boolean> } {
    const control = form.controls['externalPlayersEnabled'];
    const player = form.controls['player'];
    const staged = toSignal(
        control.valueChanges.pipe(
            startWith(control.value),
            map((value) => value === true),
            tap((enabled) => {
                const external =
                    player.value === VideoPlayer.VLC ||
                    player.value === VideoPlayer.MPV;
                if (!enabled && external) player.setValue(VideoPlayer.Auto);
            })
        ),
        { initialValue: false }
    );
    const bridge = runtime.supportsExternalPlayerBridge;
    return { bridge, offered: computed(() => bridge && staged()) };
}
