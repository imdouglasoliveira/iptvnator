import { ipcRenderer } from 'electron';
import type { ErrorJournalWriteRequest } from '@iptvnator/shared/interfaces';
import { ERROR_JOURNAL_WRITE } from '@iptvnator/shared/interfaces/ipc-commands';

export const preloadErrorJournal = {
    errorJournalWrite: (entry: ErrorJournalWriteRequest): void => {
        ipcRenderer.send(ERROR_JOURNAL_WRITE, entry);
    },
};
