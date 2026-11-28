export type ErrorJournalSource =
    | 'main'
    | 'renderer'
    | 'db-worker'
    | 'epg-worker'
    | 'player';

export interface ErrorJournalEntry {
    t: string;
    source: ErrorJournalSource;
    level: 'error' | 'warn';
    event: string;
    message: string;
    stack?: string;
    route?: string;
    dropped?: number;
}

/** What the renderer sends: the main process stamps `t`. */
export type ErrorJournalWriteRequest = Omit<ErrorJournalEntry, 't' | 'dropped'>;
