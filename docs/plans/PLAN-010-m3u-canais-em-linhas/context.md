---
plan_id: PLAN-010-m3u-canais-em-linhas
generated_at: 2026-11-27T02:00:00-03:00
---

# Contexto  -  Canais M3U em linhas no SQLite

> Caminhos conferidos em `chore/local-build-m3u` (aad23ec43). Executar depois do PLAN-009. A busca do #2353 (`apps/electron-backend/src/app/database/operations/m3u-global-search.ts`) so existe apos o PLAN-007 tarefa 01; o gancho `afterM3uDocumentWrite` e a `itemsRevision` vem do PLAN-009 T-009-02.

## Arquivos relevantes

| Path | Função |
|------|--------|
| `libs/shared/database/src/lib/schema.ts` | `categories`/`content` (70-145) como modelo |
| `libs/shared/database/src/lib/content-title-fts.ts` | Padrao de FTS |
| `libs/shared/database/src/lib/connection.ts` | DDL e upgrades |
| `libs/shared/database/README.md` | Regras de migracao |
| `libs/shared/interfaces/src/lib/channel.interface.ts` | `Channel` (7-37) a reconstruir |
| `apps/electron-backend/src/app/database/operations/playlist.operations.ts` | escritores e leitura do documento |
| `apps/electron-backend/src/app/database/operations/m3u-activity.operations.ts` | `upsertAppPlaylistKeepingActivity` |
| `apps/electron-backend/src/app/database/operations/content.operations.ts` | Paginacao e busca do Xtream (modelo); ponto de entrada da busca global |
| `apps/electron-backend/src/app/workers/database.worker.ts` | Despacho (baseline; nao crescer) |
| `apps/electron-backend/src/app/workers/database-worker.types.ts` | Mensagens |
| `apps/electron-backend/src/app/events/database/playlist.events.ts` | IPC de playlist |
| `apps/electron-backend/src/app/api/main.preload.ts` | Ponte |
| `apps/electron-backend/src/app/api/main.preload.spec-data.ts` | `DB_WORKER_OPERATIONS` |
| `apps/electron-backend/src/app/events/database/worker-ipc-contract.spec-data.ts` | Contrato do worker |
| `libs/services/src/lib/playlist-storage-backend.ts` | Leitura do documento no renderer |
| `libs/services/src/lib/playlists.service.ts` | Escritas do documento |
| `libs/m3u-state/src/lib/selectors.ts` | `selectChannels` e derivados (consumidores do array) |
| `libs/m3u-state/src/lib/effects.ts` | Efeitos que leem o array (588) |
| `libs/m3u-state/src/lib/adjacent-channel.util.ts` | Zapping sobre o array |
| `libs/m3u-state/src/lib/m3u-catalog-source.ts` | Fonte do catalogo |
| `libs/m3u-state/src/lib/m3u-catalog-index.service.ts` | Catalogo no renderer |
| `libs/ui/components/src/lib/channel-list-container/channel-list-container.component.ts` | Container (baseline; agrupa e indexa sobre a lista toda) |
| `libs/ui/components/src/lib/channel-list-container/all-channels-view/all-channels-view.component.ts` | Lista com `cdkVirtualFor` |
| `libs/ui/components/src/lib/channel-list-container/groups-view/groups-view.component.ts` | Grupos |
| `libs/playlist/m3u/feature-player/src/lib/video-player/video-player.component.ts` | Player; `liveChannels` (271, 318-347) |
| `libs/playlist/m3u/feature-player/src/lib/video-player/fullscreen-channel-list/m3u-fullscreen-channel-list.component.ts` | Lista em tela cheia |
| `libs/playlist/m3u/feature-player/src/lib/m3u-workspace-route-session.service.ts` | Abertura da lista |
| `apps/electron-backend/src/app/database/parental-lock-state.ts` | Bloqueio parental no worker |

## Componentes do DS já em uso (próximos)

- `cdkVirtualFor` nas views `all` e `groups`; skeleton e empty state da lista e da grade.

## Endpoints / regras-de-negócio referenciados

- IPC novos em specs.md; todos listados em `DB_WORKER_OPERATIONS`.

## Decisões tomadas durante o planejamento

- Corte completo em duas etapas (A entregavel sozinha); decisao registrada no doc de arquitetura do modulo M3U.

## Riscos abertos

- Consumidores do array nao listados aparecerem no inventario da T-010-01: viram itens da etapa B.

## Notas curtas (livre)

- Projetos Nx: `database`, `electron-backend`, `services`, `components`, `m3u-state`, `playlist-m3u-feature-player`, `electron-backend-e2e`.
- Journey: `IPTVNATOR_JOURNEY_OPEN_M3U=1 pnpm nx run electron-backend-e2e:journeys-open-m3u` (criado no PLAN-009).
