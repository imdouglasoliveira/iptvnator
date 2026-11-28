---
plan_id: PLAN-008-m3u-favoritos-por-tipo
generated_at: 2026-11-26T23:50:00-03:00
---

# Contexto  -  Favoritos M3U por tipo

> Caminhos relativos a raiz do repositorio, conferidos em `chore/local-build-m3u` (aad23ec43). Executar depois da PLAN-007 tarefa 01.

## Arquivos relevantes

| Path | Função |
|------|--------|
| `libs/shared/database/src/lib/schema.ts` | Tabela `favorites` (172-214) |
| `libs/shared/database/src/lib/favorites-table.ts` | DDL, CHECK de `type` (9), FK cascade (20), precedente `content_id` NULL (57-58) |
| `apps/electron-backend/src/app/database/operations/favorites.operations.ts` | `addFavorite` exige `content` (21-29); `removeFavorite`/`isFavorite` (64-83); `getAllGlobalFavorites` com `limit(500)` (121) |
| `apps/electron-backend/src/app/database/operations/favorite-queries.ts` | `selectFavoriteRows` (13-86); filtro de bloqueio parental (78) |
| `libs/portal/shared/util/src/lib/navigation/workspace-portal-navigation.ts` | Navegacao do card (459-482) |
| `libs/workspace/dashboard/data-access/src/lib/dashboard-data.service.ts` | Rail de favoritos (652-657) |
| `libs/services/src/lib/database-electron.service.ts` | Wrapper da ponte (820-835) |
| `libs/services/src/lib/runtime-capabilities.service.ts` | Capacidades (262, 330) |
| `libs/shared/interfaces/src/lib/electron-api.interface.ts` | `ElectronBridgeGlobalFavoriteItem` (1264) |
| `libs/services/src/lib/playlist-backup.service.ts` | Backup M3U so do JSON (344-378) |
| `apps/electron-backend/src/app/database/operations/playlist-delete.operations.ts` | Limpeza ao excluir playlist |
| `apps/electron-backend/src/app/database/operations/favorite-catalog.ts` | Reconciliacao Xtream (nao toca M3U) |
| `apps/electron-backend/src/app/database/operations/m3u-activity.operations.ts` | Favoritos/recentes M3U no JSON com CAS (82-178) |
| `apps/electron-backend/src/app/database/parental-lock-state.ts` | Estado do bloqueio parental no worker |
| `apps/electron-backend/src/app/events/database/favorites.events.ts` | IPC de favoritos |
| `apps/electron-backend/src/app/workers/database.worker.ts` | Despacho das operacoes do worker |
| `apps/electron-backend/src/app/workers/database-worker.types.ts` | Tipos das mensagens do worker |
| `apps/electron-backend/src/app/api/main.preload.ts` | Ponte do renderer |
| `libs/portal/shared/data-access/src/lib/collection/unified-favorites-data.service.ts` | `getAllFavorites` (427-434), `mapXtreamRow` (~728), `buildXtreamPositionUpdates` (~972); 1052 linhas, nao crescer |
| `libs/portal/shared/ui/src/lib/components/unified-collection/unified-collection-content-type.ts` | Abas por tipo da pagina Favoritos |
| `libs/portal/shared/ui/src/lib/components/unified-collection/unified-collection-skeleton.ts` | Skeleton reaproveitado |
| `libs/playlist/m3u/feature-player/src/lib/m3u-catalog/m3u-catalog-route.component.ts` | Grade e grupos do catalogo (381 linhas) |
| `libs/playlist/m3u/feature-player/src/lib/m3u-catalog/m3u-catalog-route.component.html` | `app-category-view` (9-14) |
| `libs/playlist/m3u/feature-player/src/lib/m3u-vod-detail/m3u-vod-detail.component.ts` | Favorito do filme hoje via `FavoritesActions.updateFavorites` (234-241) |
| `libs/playlist/m3u/feature-player/src/lib/m3u-series-detail/m3u-series-menu.service.ts` | Menu da serie (so assistido hoje) |
| `libs/m3u-state/src/lib/m3u-catalog-index.service.ts` | `sectionsOf` com `knownSections` em memoria (117-126) |
| `libs/workspace/shell/feature/src/lib/workspace-shell/services/workspace-shell-route-state.service.ts` | Secoes do trilho (55-80) |
| `libs/shared/m3u-utils/src/lib/m3u-stable-id.util.ts` | Id deterministico de 48 bits |
| `libs/shared/m3u-utils/src/lib/m3u-content-kind.util.ts` | Classificacao live/movie/episode (252-263) |
| `libs/portal/xtream/feature/src/lib/serial-details/serial-details.component.html` | Referencia do botao favorito (132-138) |

## Componentes do DS já em uso (próximos)

- Botao de favorito do detalhe (`favoriteIcon`, `tone="favorite"`)  -  Xtream e filme M3U.
- `app-category-view`  -  grupos do catalogo M3U e do Xtream.
- `app-unified-collection-page`  -  Favoritos e Recentes.

## Endpoints / regras-de-negócio referenciados

- IPC de favoritos (`favorites.events.ts`) ganha canais para favorito M3U de catalogo.
- Migracoes: `libs/shared/database/README.md` (ordem, idempotencia, schemas historicos).

## Decisões tomadas durante o planejamento

- JSON preservado na migracao (rollback seguro; D-03 do plano).
- Marca `m3u-catalog-favorites-v1` em `app_state` para a rotina de copia rodar uma vez por playlist.

## Riscos abertos

- `playlists.type` das fontes M3U (`m3u-file`, `m3u-text`, `m3u-url`) confirmado em `app-playlist-codec.ts:9-15`; conferir se ha outro valor legado.
- Limite de 500 linhas em `getAllGlobalFavorites` compartilhado entre fontes.

## Notas curtas (livre)

- Projetos Nx: `electron-backend`, `database`, `portal-shared-data-access`, `portal-shared-ui`, `playlist-m3u-feature-player`, `m3u-state`, `m3u-utils`, `workspace-shell-feature`.
- Testes de migracao com schema historico: `libs/shared/database/src/lib/testing/connection-upgrade.ts` como referencia.
