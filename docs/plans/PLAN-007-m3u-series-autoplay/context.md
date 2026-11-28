---
plan_id: PLAN-007-m3u-series-autoplay
generated_at: 2026-11-26T23:30:00-03:00
---

# Contexto  -  Autoplay de series M3U e base do build proprio

> Caminhos relativos a raiz do repositorio. Linhas conferidas em `chore/local-build-m3u` (aad23ec43); depois da T-007-01 conferir de novo em `pr/2216-latest`.

## Arquivos relevantes

| Path | Função |
|------|--------|
| `libs/playlist/m3u/feature-player/src/lib/m3u-series-detail/m3u-series-detail-route.component.ts` | Tela da serie M3U; em `pr/2216-latest`: `playback()` 207-241, `onPanelEpisodeSelected` 421, `openEpisode` 461-480, `play` 491-520, `playsExternally` 554; 399 linhas de codigo |
| `libs/playlist/m3u/feature-player/src/lib/m3u-series-detail/m3u-series-detail-route.component.html` | Bindings do `app-portal-inline-player` (46-60) |
| `libs/playlist/m3u/feature-player/src/lib/m3u-series-detail/m3u-series-episode.adapter.ts` | Converte a serie M3U para `XtreamSerieEpisode` (id, season, episode_num) |
| `libs/playlist/m3u/feature-player/src/lib/m3u-series-detail/m3u-episode-access.service.ts` | PIN de grupo retido (`isWithheld`, `requestAccess`) |
| `libs/ui/playback/src/lib/portal-inline-player/portal-inline-player.component.ts` | Entradas `seriesNavigation`/`upNextEpisodes`; `onPlaybackEnded` (401-418); `playAutoplaySuccessor` com `autoplaySignal` (420-435) |
| `libs/ui/playback/src/lib/portal-inline-player/series-playback-navigation.ts` | `inlineSeriesEpisodeState`, `getSeriesPlaybackNavigation`, `getSeriesEpisodeMetadata` |
| `libs/ui/playback/src/lib/portal-inline-player/up-next-rail.util.ts` | `buildUpNextRailItems` (achata temporadas em ordem) |
| `libs/ui/playback/src/lib/portal-inline-player/autoplay-streak.service.ts` | Sequencia do autoplay (#2245) |
| `libs/portal/xtream/feature/src/lib/serial-details/serial-details-playback.service.ts` | Referencia: `inlineSeriesNavigation` (163-168), `playNextEpisode`, `handleInlinePlaybackEnded` (308-325) |
| `libs/portal/xtream/feature/src/lib/serial-details/serial-details.component.ts` | Referencia: `upNextEpisodes` (178-184) |
| `apps/electron-backend/src/app/events/external-player-playback-request.ts` | `EffectiveExternalPlaybackRequest` (pedido de reproducao externa) |
| `apps/electron-backend/src/app/events/vlc-session.service.ts` | Sessao VLC: lanca, RC, snapshots de posicao (805 linhas; so chamar o modulo novo) |
| `apps/electron-backend/src/app/events/vlc-rc.ts` | `buildVlcEnqueueCommands` (23), `status`/`get_time`/`get_length` (171-419) |
| `apps/electron-backend/src/app/events/vlc-reusable-process.ts` | Enfileirar na instancia reaproveitada (296) |
| `apps/electron-backend/src/app/events/vlc-guide-playlist.ts` | Precedente: casar a entrada atual do VLC com uma lista (`matchesVlcInput`) |
| `apps/electron-backend/src/app/events/external-player-runtime.ts` | `sendPlaybackPositionUpdate` (105-120) |
| `apps/electron-backend/src/app/services/app-update.service.ts` | `checkForUpdatesOnStartup` (300-306) |
| `apps/electron-backend/src/main.ts` | Chamada da checagem no startup (~195) |
| `apps/electron-backend/src/app/events/settings.events.ts` | Persistencia de settings do main (109-117) |
| `apps/electron-backend/src/app/services/store.service.ts` | Chaves do electron-store (`VLC_REUSE_INSTANCE` 18) |
| `libs/shared/interfaces/src/lib/settings.interface.ts` | `VideoPlayer` (11-18), `Settings` (~200-220) |
| `libs/services/src/lib/settings-store.defaults.ts` | `player: VideoJs` (26), `seriesAutoplay: true` (30), `vlcReuseInstance: false` (56) |
| `apps/web/src/app/settings/settings-app-update.facade.ts` | Bloco de atualizacao nas Configuracoes |
| `apps/web-e2e/src/xtream-series-playback.e2e.ts` | Referencia de E2E de serie (web-e2e) |
| `apps/electron-backend-e2e/src/vlc-polling-ownership.e2e.ts` | Harness de VLC sintetico com RC TCP |
| `apps/electron-backend-e2e/src/performance/synthetic-m3u-server.ts` | Servidor M3U sintetico para os E2E |
| `apps/web/src/app/services/electron.service.ts` | Repasse de eventos do main |
| `libs/shared/interfaces/src/lib/electron-api.interface.ts` | Tipos da ponte |
| `libs/portal/stalker/feature/src/lib/stalker-catalog-positions.ts` | Modelo de assinante `onPlaybackPositionUpdate` (103) |
| `.changes/README.md` | Formato da release note |
| `docs/architecture/player-controls-contract.md` | Contrato de controles e autoplay; atualizar |

## Componentes do DS já em uso (próximos)

- `app-portal-inline-player`, `player-up-next-card`, `up-next-rail`  -  usados em `serial-details.component.html` (Xtream) e `stalker-series-view.component.html`.
- `app-season-container`  -  usado na serie M3U e no Xtream.

## Endpoints / regras-de-negócio referenciados

- IPC de reproducao externa: `player.events.ts` (canal existente); evento `playback-position-update` (main → renderer).
- IPC de settings: `settings.events.ts`.

## Decisões tomadas durante o planejamento

- Servico irmao para o autoplay (motivo: limite de linhas; discovery X-005).
- Fila do VLC calculada no renderer (que conhece temporadas e PIN) e enviada no pedido; o main so enfileira e acompanha (motivo: o main nao tem o catalogo M3U).
- Setting de atualizacao separado do canal (`updateChannel`), para nao mexer no fluxo de canal.

## Riscos abertos

- O PR #2216 pode mudar de novo antes da execucao; a T-007-01 usa a cabeca do dia.
- A versao do VLC do usuario pode nao aceitar `enqueue` pelo RC; fallback documentado.

## Notas curtas (livre)

- Projetos Nx: `playlist-m3u-feature-player`, `ui-playback`, `portal-xtream-feature`, `services`, `electron-backend`, `web`, `m3u-utils`, `m3u-state`.
- Comandos pesados em prioridade baixa (`cmd //c "start /low /b /wait ..."`), `--runInBand`, um por vez.
- Instalador: `pnpm nx run electron-backend:make --arch=x64 --publishPolicy=never --parallel=1`.
