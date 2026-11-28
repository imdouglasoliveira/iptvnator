---
plan_id: PLAN-009-m3u-carga-fase1
generated_at: 2026-11-27T00:30:00-03:00
---

# Contexto  -  Carregamento M3U, fase 1

> Caminhos conferidos em `chore/local-build-m3u` (aad23ec43). Executar depois do PLAN-007 tarefa 01.

## Arquivos relevantes

| Path | Função |
|------|--------|
| `docs/architecture/performance-journeys.md` | Contrato de journeys, contadores, ratchet; "Adding a journey" (2104-2136) |
| `apps/electron-backend-e2e/src/journeys/open-source.journey.ts` | Modelo de journey iniciado por clique |
| `apps/electron-backend-e2e/src/journeys/open-source-journey-app.ts` | Modelo do lado app do journey |
| `apps/electron-backend-e2e/src/journeys/journey-run.ts` | `writeJourneyRunEntry` |
| `apps/electron-backend-e2e/src/performance/synthetic-m3u-catalog.ts` | Fixture de 380k (ja no build) |
| `apps/electron-backend/src/app/events/playlist-auto-update.ts` | Atualizacao automatica (fluxo real do refresh) |
| `apps/electron-backend/src/app/util/validated-axios.ts` | `validateStatus` (304) |
| `libs/services/src/lib/playlists.service.ts` | `persistPlaylistMutation`, `updatePlaylistMeta` (escritas do documento) |
| `tools/performance/journey-baselines.json` | Baselines do ratchet |
| `libs/m3u-state/src/lib/m3u-catalog-index.service.ts` | Indice do catalogo no renderer (`storedIndex` 129-131, `sectionsOf` 117-126) |
| `libs/m3u-state/src/lib/m3u-series-catalog.service.ts` | Catalogo de series no renderer |
| `libs/shared/m3u-utils/src/lib/m3u-catalog-index.util.ts` | `buildM3uCatalogIndex` (reusado no worker) |
| `libs/shared/m3u-utils/src/lib/m3u-series-aggregate.util.ts` | `buildM3uSeriesCatalog` (reusado no worker) |
| `apps/electron-backend/src/app/workers/database.worker.ts` | Worker de banco; leitura em texto (804-809) |
| `apps/electron-backend/src/app/workers/database-worker.types.ts` | Mensagens do worker |
| `apps/electron-backend/src/app/events/database/playlist.events.ts` | IPC de playlist, inclusive `DB_GET_APP_PLAYLIST_FAVORITE_CHANNELS` |
| `libs/shared/database/src/lib/schema.ts` | Tabelas (`playlists` 27, `app_state` 63) |
| `libs/shared/database/src/lib/connection.ts` | DDL e upgrades |
| `libs/shared/database/README.md` | Regras de migracao |
| `libs/services/src/lib/playlist-storage-backend.ts` | Leitura do documento no renderer (`dbGetAppPlaylistJson`) |
| `libs/ui/components/src/lib/channel-list-container/channel-list-container.component.ts` | Lista de canais (baseline de linhas; nao crescer) |
| `libs/workspace/shell/util/src/lib/workspace-startup-preferences.service.ts` | "Abrir na ultima tela" |
| `libs/services/src/lib/settings-store.defaults.ts` | Defaults (`startupBehavior` 42) |
| `apps/electron-backend/src/app/events/playlist-source.ts` | Download da lista (timeout 120 s) |
| `apps/electron-backend/src/app/events/playlist-url-import.ts` | Import por URL no main |
| `apps/electron-backend/src/app/workers/playlist-refresh.worker.ts` | Atualizacao em segundo plano |
| `libs/services/src/lib/runtime-capabilities.service.ts` | Capacidades do runtime no renderer |
| `apps/electron-backend/src/app/api/main.preload.ts` | Ponte |
| `apps/web/src/app/settings/settings-appearance-section.component.html` | Configuracoes > Aparencia |
| `apps/web/src/styles.scss` | Estilos globais (classe `low-end`) |
| `apps/electron-backend-e2e/src/playlist-auto-refresh.e2e.ts` | Regressao da atualizacao automatica |

## Componentes do DS já em uso (próximos)

- Linha de setting com seletor no kit (Configuracoes > Aparencia).
- Skeleton da colecao unificada (`unified-collection-skeleton.ts`).

## Endpoints / regras-de-negócio referenciados

- IPC novo `DB_GET_M3U_CATALOG_SNAPSHOT` (texto JSON) e escrita interna do worker.
- Capacidade nova `lowEndHardware` no preload.

## Decisões tomadas durante o planejamento

- Retrato versionado pelo hash do documento (mesmo hash usado na atualizacao condicional).
- Estado de atualizacao em `app_state`, chave `m3u-refresh-state:<playlistId>`.

## Riscos abertos

- Tamanho do retrato com 48k filmes; incerteza registrada no discovery.
- Interacao com o PLAN-008 (secoes lembradas): a abertura por prioridade usa a mesma lembranca.

## Notas curtas (livre)

- Projetos Nx: `electron-backend-e2e`, `electron-backend`, `database`, `m3u-state`, `m3u-utils`, `services`, `web`, `workspace-shell-util`.
- Harness: `pnpm nx run electron-backend-e2e:test-performance-harness`; tipos de spec: `pnpm run typecheck:spec electron-backend-e2e`.
