# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

AGENTS.md is the canonical guidance for every agent; it is imported below. Keep
this file thin (repo limit: 30 lines / 2 KiB, one import) and put shared rules there.

@AGENTS.md

## Quick reference

- Setup: Node from `.nvmrc`, pnpm from `packageManager`; `pnpm install --frozen-lockfile`.
- Dev: `pnpm run serve:frontend` (Angular web) and `pnpm run serve:backend` (Electron).
- Single test: `pnpm nx test <project> --runInBand --testPathPatterns=<pattern>`; one Electron E2E suite: `pnpm nx run electron-backend-e2e:e2e-ci--src/<file>.e2e.ts` (add `--output-style=static` if Nx prints nothing).
- Lint / types: `pnpm nx lint <project>`, `pnpm run typecheck:ci`.
- Before a PR: `pnpm run pr:check "$review_base"`; guidance edits: `pnpm run agents:validate`.
- Local installer: `pnpm nx run electron-backend:make --arch=x64 --publishPolicy=never --parallel=1` (parallel web builds flake; on Windows put System32 `tar` or 7-Zip before Git Bash on PATH, or embedded MPV staging cannot unpack its 7z archive).
- Isolate test runs: `IPTVNATOR_E2E_DATA_DIR`; the DB lives in `~/.iptvnator/databases`, not under `--user-data-dir`.

## Architecture in one paragraph

Nx monorepo. `apps/web` is the Angular UI shared by the Electron shell
(`apps/electron-backend`: IPC, SQLite worker, players) and the self-hosted PWA
(`apps/web-backend` is its proxy). `apps/tv` is a separate Preact client for
webOS/Tizen TVs (`libs/tv`, phone setup in `apps/tv-setup`), without Angular or
Electron. `apps/remote-control-web` is the phone remote served by Electron;
`apps/website` is the Astro site. Features live in `libs/` by domain
(playlist/m3u, portal/xtream and stalker, epg, playback, workspace, ui,
shared/database). Mock servers in `apps/*-mock-server` back E2E suites.
An M3U source is one JSON row (`playlists.payload`), read and written whole.
