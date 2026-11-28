---
plan_id: PLAN-011-m3u-experiencia-uso
generated_at: 2026-11-28T14:00:00-03:00
---

# Contexto - Experiencia de uso M3U no build do usuario

> Caminhos conferidos em `feat/plan-008-m3u-favoritos-por-tipo` (44dc7b138), na worktree `E:/Github/monorepo-others/worktrees/iptvnator/plan-008`. O `check-plan` roda com essa worktree como cwd, porque varios arquivos so existem nela e nao no `master`.

## Arquivos relevantes

| Path | Função |
|------|--------|
| `apps/electron-backend/src/main.ts` | bootstrap do main; ponto do journal e dos handlers globais |
| `apps/electron-backend/src/app/workers/database.worker.ts` | despacho `DB_M3U_CATALOG_FAVORITE_SET` (linhas ~1191) |
| `apps/electron-backend/src/app/workers/database.worker-connection.ts` | `busy_timeout = 5000` (linha 101) |
| `apps/electron-backend/src/app/database/operations/m3u-catalog-favorites.operations.ts` | `setM3uCatalogFavorite` |
| `apps/electron-backend/src/app/database/operations/m3u-favorites-snapshot.operations.ts` | `updateM3uFavoritesSnapshot`, `json_each` sobre o payload dentro da transacao |
| `apps/electron-backend/src/app/workers/epg-import-staging.ts` | commit do EPG numa transacao unica |
| `apps/electron-backend/src/app/workers/epg-database.ts` | conexao do EPG, `busy_timeout = 5000` |
| `apps/electron-backend/src/app/events/epg-fetch.service.ts` | `checkEpgFreshness` (12 h vindo de `epg.events.ts:186`) |
| `libs/playlist/m3u/feature-player/src/lib/m3u-catalog/m3u-catalog-favorite-toggle.service.ts` | toggle otimista com `catch {}` sem log |
| `libs/playlist/m3u/feature-player/src/lib/video-player/video-player.component.ts` | rota `vod/play`, `isMoviePlayRoute`, efeito que ativa o canal |
| `libs/playlist/m3u/feature-player/src/lib/m3u-vod-detail/m3u-vod-detail.component.ts` | detalhe do filme com coracao |
| `libs/playlist/m3u/feature-player/src/lib/m3u-catalog/m3u-catalog-route.component.html` | grade de cards de Filmes e Series |
| `libs/shared/interfaces/src/lib/settings.interface.ts` | `enum VideoPlayer` |
| `apps/web/src/app/settings/settings-options.ts` | `SETTINGS_OS_PLAYER_OPTIONS` (VLC, MPV) e opcao do MPV embutido condicionada a `supportsEmbeddedMpv` |
| `libs/services/src/lib/low-end-mode.service.ts` | migracao "VLC padrao no modo leve" (tarefa 05 do PLAN-009) |
| `libs/ui/playback/src/lib/web-player-view/web-player-recovery-policy.ts` | recomendacoes de recuperacao por diagnostico |
| `apps/electron-backend/src/app/services/embedded-mpv-runtime-policy.util.ts` | MPV embutido ligado por padrao no build empacotado |
| `apps/electron-backend/build-embedded-mpv.js` | procura `vendor/embedded-mpv/win32-x64/{bin,lib}/libmpv-2.dll` |
| `tools/embedded-mpv/windows-runtime-pin.json` | pin zhongfly/mpv-winbuild de 2026-11-07, retencao de 30 dias |
| `tools/embedded-mpv/stage-windows-runtime-archive.mjs` | prepara o runtime Windows a partir do pin |
| `libs/workspace/shell/util/src/lib/workspace-startup-preferences.service.ts` | rota inicial (`FirstView`, restaurar ultima rota) |
| `libs/m3u-state/src/lib/m3u-catalog-index.service.ts` | `splitsCatalog` e `hasNonLiveContent` a partir do retrato |
| `libs/ui/components/src/lib/channel-list-container/all-channels-view/all-channels-view.component.ts` | lista Todos os canais |
| `libs/ui/components/src/lib/channel-list-container/groups-view/groups-view.component.ts` | lista por grupos |
| `libs/workspace/shell/feature/src/lib/global-favorites/global-favorites.service.ts` | favoritos globais |
| `libs/shared/logging/src/lib/redact-sensitive-data.ts` | redacao para o journal |

## Estado no banco do usuario (2026-11-28, somente leitura)

- 6,9 GB, `journal_mode = wal`. `epg_programs` ocupa 2182 MB, o FTS 842 MB e os indices cerca de 2,9 GB; `playlists` ocupa 285 MB.
- Payload da lista principal: 272 MB, tipo `m3u-url`.
- Escrita do favorito sem concorrencia: 2054 ms para serie e 3575 ms para filme (em BEGIN/ROLLBACK).
- EPG: 6 fontes e 4,7 milhoes de programas; as fontes 1, 4, 5 e 6 estavam vencidas.
- Instalador atual sem MPV embutido (`embedded-mpv-unavailable.txt`).

## Restricoes do usuario

- Sempre pt-BR; so a conta imdouglasoliveira; nunca push no upstream 4gray.
- O agente nunca abre a lista paga nem o executavel instalado; o usuario abre pelo `abrir-com-monitor.cmd` e o agente observa pelo CDP 9223. Nao abrir stream da lista paga.
- So dados sinteticos em teste e commit; commit sem coautoria de IA; `docs/plans` nao e commitado.
- Uma instancia do Electron por vez; controle de RAM e CPU (`pesado.mjs`); subagentes Sonnet com effort medium ou low, um por vez.
