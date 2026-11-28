import {
    EPG_REFRESH_HOURS_DEFAULT,
    normalizeEpgRefreshHours,
} from './epg-refresh.util';

describe('normalizeEpgRefreshHours', () => {
    it.each([
        [undefined, EPG_REFRESH_HOURS_DEFAULT],
        [null, EPG_REFRESH_HOURS_DEFAULT],
        ['', EPG_REFRESH_HOURS_DEFAULT],
        [NaN, EPG_REFRESH_HOURS_DEFAULT],
        [2, 6],
        [6, 6],
        ['12', 12],
        [24.4, 24],
        [100000, 720],
    ])('%p becomes %p', (input, expected) => {
        expect(normalizeEpgRefreshHours(input)).toBe(expected);
    });
});
