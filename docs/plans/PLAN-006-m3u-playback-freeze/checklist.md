---
plan_id: PLAN-006-m3u-playback-freeze
---

# Checklist: PLAN-006

Comandos de regressao das tasks T-006-01 a T-006-06, declarados no fechamento (2026-11-28). Os E2E da T-006-07 (mpegts-stalled-stream, favorites, recent, xtream-startup-refresh) rodaram no build de 2026-11-24 e estao no `progress.md`.

## Regressao

- [ ] C-01 · Rodar `pnpm nx test electron-backend --runInBand --testPathPatterns=m3u-activity.sqlite --testPathPatterns=app-playlist-json-write --testPathPatterns=playlist-json-read --testPathPatterns=playlist-json-write` → exit 0 [fechamento]
- [ ] C-02 · Rodar `pnpm nx test services --runInBand --testPathPatterns=playlists.service.m3u-activity --testPathPatterns=playlist-storage-backend.json-write` → exit 0 [fechamento]
- [ ] C-03 · Rodar `pnpm nx test ui-playback --runInBand --testPathPatterns=vjs-mpegts` → exit 0 [fechamento]
- [ ] C-04 · Rodar `pnpm nx test playback-util --runInBand --testPathPatterns=mpegts-playback-evidence --testPathPatterns=playback-diagnostics.util` → exit 0 [fechamento]
- [ ] C-05 · Rodar `pnpm nx test shared-interfaces --runInBand --testPathPatterns=mpegts-live-reconnect --testPathPatterns=m3u-active-only-epg --testPathPatterns=xtream-live-refresh-on-use` → exit 0 [fechamento]
- [ ] C-06 · Rodar `pnpm nx test components --runInBand --testPathPatterns=m3u-active-channel-epg --testPathPatterns=channel-list-container.component` → exit 0 [fechamento]
- [ ] C-07 · Rodar `pnpm nx test portal-xtream-feature --runInBand --testPathPatterns=xtream-tune-requests --testPathPatterns=xtream-live-refresh-on-use --testPathPatterns=xtream-workspace-route-session` → exit 0 [fechamento]
- [ ] C-08 · Rodar `pnpm nx test web --runInBand --testPathPatterns=xtream-startup-sources` → exit 0 [fechamento]
