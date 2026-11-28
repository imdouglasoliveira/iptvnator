import { TestBed } from '@angular/core/testing';
import { EmbeddedMpvAvailability } from './embedded-mpv-availability.service';

type Win = { electron?: { getEmbeddedMpvSupport?: jest.Mock } };

describe('EmbeddedMpvAvailability', () => {
    const win = window as unknown as Win;

    afterEach(() => {
        delete win.electron;
        TestBed.resetTestingModule();
    });

    it('is unavailable without the Electron bridge', () => {
        expect(TestBed.inject(EmbeddedMpvAvailability).supported()).toBe(false);
    });

    it('follows a supported answer from the main process', async () => {
        win.electron = {
            getEmbeddedMpvSupport: jest
                .fn()
                .mockResolvedValue({ supported: true, platform: 'win32' }),
        };
        const availability = TestBed.inject(EmbeddedMpvAvailability);
        await Promise.resolve();
        await Promise.resolve();
        expect(availability.supported()).toBe(true);
    });

    it('stays unavailable on a final unsupported answer', async () => {
        win.electron = {
            getEmbeddedMpvSupport: jest
                .fn()
                .mockResolvedValue({ supported: false, platform: 'win32' }),
        };
        const availability = TestBed.inject(EmbeddedMpvAvailability);
        await Promise.resolve();
        await Promise.resolve();
        expect(availability.supported()).toBe(false);
    });

    it('stays unavailable when the check fails', async () => {
        win.electron = {
            getEmbeddedMpvSupport: jest.fn().mockRejectedValue(new Error('x')),
        };
        const availability = TestBed.inject(EmbeddedMpvAvailability);
        await Promise.resolve();
        await Promise.resolve();
        expect(availability.supported()).toBe(false);
    });
});
