import { app, type IpcMain, type WebContents } from 'electron';
import { join } from 'node:path';
import { ERROR_JOURNAL_WRITE } from '@iptvnator/shared/interfaces/ipc-commands';
import type {
    ErrorJournalSource,
    ErrorJournalWriteRequest,
} from '@iptvnator/shared/interfaces';
import {
    attachWorkerJournal,
    createErrorJournal,
    describeError,
    handleRendererConsoleMessage,
    type ErrorJournal,
    type WorkerLike,
} from './error-journal';

const NOOP_JOURNAL: ErrorJournal = {
    write: () => undefined,
    flush: () => Promise.resolve(),
};

let journal: ErrorJournal | null = null;

/** The single writer: lazy so a missing `app` (unit tests) degrades to a no-op. */
export function getErrorJournal(): ErrorJournal {
    if (!journal) {
        try {
            journal = createErrorJournal({
                dir: join(app.getPath('userData'), 'logs'),
            });
        } catch {
            return NOOP_JOURNAL;
        }
    }
    return journal;
}

export function journalWorker(
    worker: WorkerLike,
    source: ErrorJournalSource,
    label?: string
): void {
    attachWorkerJournal(worker, source, getErrorJournal(), label);
}

export function journalRendererConsole(webContents: WebContents): void {
    webContents.on('console-message', (event) => {
        handleRendererConsoleMessage(getErrorJournal(), event);
    });
}

/** `uncaughtExceptionMonitor` observes without replacing Electron's own dialog. */
export function installMainProcessErrorJournal(
    target: NodeJS.Process = process
): void {
    target.on('uncaughtExceptionMonitor', (error) => {
        const log = getErrorJournal();
        log.write({
            source: 'main',
            level: 'error',
            event: 'uncaught-exception',
            ...describeError(error),
        });
        void log.flush();
    });
    target.on('unhandledRejection', (reason) => {
        getErrorJournal().write({
            source: 'main',
            level: 'error',
            event: 'unhandled-rejection',
            ...describeError(reason),
        });
        console.error('Unhandled promise rejection in the main process');
    });
}

export function registerErrorJournalHandler(ipcMain: IpcMain): void {
    ipcMain.on(ERROR_JOURNAL_WRITE, (_event, request: ErrorJournalWriteRequest) => {
        if (!request || typeof request !== 'object') return;
        getErrorJournal().write({
            source: 'renderer',
            level: request.level === 'warn' ? 'warn' : 'error',
            event: request.event,
            message: request.message,
            stack: request.stack,
            route: request.route,
        });
    });
}
