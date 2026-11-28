---
id: PLAN-010-m3u-canais-em-linhas
plan_schema: v2
tela: Canais, filmes e episodios M3U em linhas no SQLite - abertura, favoritos, catalogo, busca e atualizacao pelas linhas (etapa A) e lista ao vivo, zapping e tela cheia paginados (etapa B)
objetivo: refactor
plan_kind: ui
impact_class: structural
executor: interno
source: codigo
figma_url: null
demand_id: null
demand_type: refactor
status: pendente
abandon_reason: null
parent_plan: PLAN-005-m3u-open-perf-research
children_plans: []
stack_ref: docs/stack.md@PENDENTE
arch_change: true
work_branch: chore/local-build-m3u
created_at: 2026-11-27T01:10:00-03:00
validated_at: null
---

# Canais M3U em linhas no SQLite (fase 2)

## Contexto (POR QUE)

Mesmo com a fase 1 (PLAN-009), o app le e parseia a lista inteira (~96 MB, ~380 mil itens) e a mantem na memoria do renderer, o que pesa nos 4 GB do notebook do usuario; atualizar regrava tudo quando algo muda; a busca percorre a lista. Esta fase guarda cada entrada como linha indexada e pede so o que aparece na tela, como o Xtream ja faz no app e como open-tv e StreamVault fazem. Discovery: [discovery/README.md](./discovery/README.md). Revisao: [review.md](./review.md).

Escopo escolhido em 2026-11-27 pelo criterio "melhor experiencia do usuario": corte completo, entregue em duas etapas. A etapa A (T-010-01 a T-010-08) ja deixa abertura, favoritos, catalogo, busca e atualizacao pelas linhas, com a lista inteira carregada so depois da tela pintar; a etapa B (T-010-09 a T-010-12) leva lista ao vivo, zapping e tela cheia para paginas, e a lista inteira deixa de ir para a memoria.

Depende do PLAN-009 (journey J5, retrato, gancho `afterM3uDocumentWrite`, `itemsRevision`, Configuracoes > Otimizacoes) e do PLAN-007 tarefa 01 (#2353 na base).

## Decisoes

| ID | Decisao | Motivo |
|---|---|---|
| D-01 | Tabelas novas `m3u_entries`, `m3u_groups` e `m3u_entries_fts` (com triggers); nao reusar `content` | Discovery X-001, X-002 |
| D-02 | Escrita dupla com o `payload` ate a remocao da chave `m3uRows` de Configuracoes > Otimizacoes (duas versoes) | Rollback seguro; decisao do usuario sobre chaves (2026-11-27) |
| D-03 | Chave estavel: `tvg:<tvg-id>` > `xt:<tipo>:<id>` do caminho Xtream > hash de `grupo+nome+caminho sem query`; repeticao com sufixo `#n`; `url_hash` indexado para favoritos/recentes por URL | Discovery X-004; revisao (favoritos sao por URL) |
| D-04 | A linha guarda tudo para reconstruir o `Channel` (id, radio, catchup, http, drm, timeshift, epgParams, tvg completo, raw em `attrs`); teste de ida e volta | Revisao de 2026-11-27 |
| D-05 | Escrita pelo gancho `afterM3uDocumentWrite` do PLAN-009 (4 escritores); diff so quando `itemsRevision` muda; hash por linha | Revisao (escritores, metadados) |
| D-06 | Backfill no worker: parse do documento uma vez por execucao, lotes de 5.000 com yield, progresso persistido, pico de memoria medido | Discovery X-005, X-007; revisao |
| D-07 | Paginas por `rank` (posicao) com offset e contagem por grupo, permitindo pular na rolagem; grupos na ordem de primeira aparicao (`m3u_groups.first_position`) | Revisao (keyset nao pula; ordem de grupos) |
| D-08 | Busca FTS5 em nome, `tvg_name` e grupo, respeitando ocultos, com equivalencia aos casos do #2353; termo de 1-2 letras cai para prefixo | Revisao (regressao de busca) |
| D-09 | Etapa A antes da etapa B; a etapa A sozinha ja e entregavel (lista inteira carregada depois da pintura) | Escopo completo com risco controlado |
| D-10 | Decisao de arquitetura registrada em `docs/architecture/m3u-playlist-module.md` (secao "Entradas em linhas"), sem criar `docs/adr/` | `docs/adr/` nao existe no repositorio |
| D-11 | Commits `refactor(PLAN-010): T-010-NN <descricao>`; nota `.changes/<area>-<slug>.md` | Regra global; `.changes/README.md` |

## Componentes mapeados

> Storybook nao configurado: visual gate degradado para inspecao na rota.

| Elemento | Componente do DS | Story (path) | Variant | Props | Comportamento |
|----------|------------------|--------------|---------|-------|---------------|
| Abertura da lista | sessao da rota M3U | - | - | linhas | Favoritos, recentes e ultima secao sem ler o documento (`rows-open`) |
| Grade Filmes/Series | catalogo M3U | - | - | paginas por tipo/grupo | `rows-catalog` |
| Busca global M3U | busca (#2353) | - | - | FTS5 | `rows-search` |
| Aviso de atualizacao | notificacao unica | - | - | contagens | "N alterados, M removidos" (`rows-diff-refresh`) |
| Aviso de conversao | notificacao discreta | - | - | percentual | `rows-backfill` |
| Lista de canais ao vivo | `all-channels-view`/`groups-view` (`cdkVirtualFor`) | - | fonte paginada | pagina por grupo | Rolar e pular sem travar (`rows-paged-list`) |
| Zapping no player | controles anterior/proximo | - | - | consulta de vizinho | `rows-zapping` |
| Lista em tela cheia | `m3u-fullscreen-channel-list` | - | fonte paginada | - | `rows-fullscreen-list` |

## Interações & Estados

Fluxos por trigger:

1. `rows-backfill`: Primeira abertura da lista existente apos a atualizacao → o app funciona como hoje enquanto converte em segundo plano; aviso "Otimizando a lista (NN%)"; ao terminar, a proxima abertura usa as linhas.
2. `rows-open`: Abrir lista convertida → favoritos, recentes e a ultima secao aparecem sem ler o documento; na etapa A o documento carrega depois da pintura para ao vivo e zapping.
3. `rows-catalog`: Abrir Filmes ou Series → grupos e grade por pagina, do banco.
4. `rows-search`: Digitar na busca global → resultados do indice do banco, mesmos que o #2353 daria.
5. `rows-diff-refresh`: Atualizar lista com 1 canal alterado e 1 removido → "1 alterado, 1 removido"; favoritos e posicoes preservados.
6. `rows-paged-list`: Rolar um grupo de 60 mil canais ou arrastar a barra ate o meio → as linhas daquela regiao chegam sem travar.
7. `rows-zapping`: No player, canal anterior/proximo → vizinho do grupo pelo banco, sem a lista inteira na memoria.
8. `rows-fullscreen-list`: Abrir a lista em tela cheia → paginas do banco.
9. `rows-toggle`: Configuracoes > Otimizacoes → desligar "Lista em linhas" → tudo volta a ler o documento.

Estados visuais por componente (skeleton / empty / error / loading):

- Lista e grade paginadas: skeleton so nas linhas cuja pagina nao chegou; empty state existente.
- Conversao: aviso com percentual; falha → aviso de erro, status `failed`, uso pelo documento (nada perdido).
- Busca: carregamento e empty state existentes.
- Zapping: sem vizinho → botao desabilitado como hoje.

## Componentes ausentes

- Tabelas, triggers FTS, migration e operacoes do worker.
- Codificador de linhas (chave, `url_hash`, ida e volta do `Channel`).
- Backfill retomavel com medicao de memoria.
- Leitores: paginas por rank, contagens, grupos, chaves/URL, vizinho, busca, status.
- Fontes paginadas no renderer (lista, catalogo, tela cheia) e zapping pelo banco.
- Avisos de conversao e de diferenca.

## Aderência à Stack

- **Dados consumidos**: `m3u_entries`, `m3u_groups`, `m3u_entries_fts`, `playlists` (documento mantido), `favorites`, `recently_viewed`, `app_state`.
- **Padrão de fetching**: worker de banco por IPC; respostas grandes em texto JSON; nada de SQLite no main.
- **Auth requerida**: nao; bloqueio parental por grupo aplicado na consulta.
- **Restrições aplicáveis**: migracao segura (schemas historicos, startup repetido, versoes puladas); contratos do preload (`DB_WORKER_OPERATIONS`); chave em Configuracoes > Otimizacoes; limite de 400 linhas; journey antes/depois; release note.

## Fluxo de navegação

- Rotas inalteradas (`/workspace/playlists/:id`, `/vod`, `/series`, busca global, player).

## Fluxo de dados

```
escritores do documento --> afterM3uDocumentWrite (PLAN-009) --> itemsRevision mudou? --> diff por chave/hash --> m3u_entries + m3u_groups + fts (triggers)
abertura --> status complete? -- sim --> favoritos/recentes por url_hash + ultima secao por pagina --> pinta
                              -- nao --> documento (hoje) + backfill em segundo plano
etapa A: documento carrega depois da pintura para ao vivo/zapping
etapa B: lista ao vivo, zapping e tela cheia por consulta; documento nao vai para a memoria
```

## Plano de execução

Etapa A:
1. **Schema e inventario** (T-010-01).
2. **Codificador e escrita** (T-010-02).
3. **Backfill** (T-010-03).
4. **Leituras** (T-010-04).
5. **Abertura pelas linhas** (T-010-05).
6. **Catalogo pelas linhas** (T-010-06).
7. **Busca FTS5** (T-010-07).
8. **Aviso de diferenca na atualizacao** (T-010-08).

Etapa B:
9. **Lista ao vivo paginada** (T-010-09).
10. **Zapping pelo banco** (T-010-10).
11. **Tela cheia e fim da lista na memoria** (T-010-11).
12. **Fechamento** (T-010-12).

## Criterios de aceite

> Fonte unica: [`./checklist.md`](./checklist.md). Contratos tecnicos: [`./specs.md`](./specs.md).

## Backend pendings

| gap-key | Gap | Bypass frontend | Endpoint/Coleção esperada | ClickUp ID | Status | Bloqueia tasks |
|---------|-----|-----------------|---------------------------|------------|--------|----------------|

Nenhum: worker local.

## Knowledge mapped

- **Regras de negócio**: `docs/architecture/m3u-playlist-module.md`, `docs/architecture/sqlite-db-worker.md`, `libs/shared/database/README.md`, `docs/architecture/performance-journeys.md`.
- **Postman**: nao se aplica.
- **Stack ref**: `docs/stack.md` (local, `PENDENTE`).

## Tabela de regressão

- Abrir, buscar, favoritar, recentes, EPG do canal ativo, PIN e catalogo de listas M3U pequenas e grandes.
- Zapping, lista em tela cheia e radio.
- Import por URL/arquivo/texto, atualizacao automatica, exclusao de lista.
- Xtream e Stalker (tabelas proprias); journeys J1-J4 e `renderer.initialBytes` no ratchet.
- Versao anterior do app abre a lista pelo documento.

## Anti-padrões

- ❌ Parar de gravar o `payload` antes da remocao da chave `m3uRows`.
- ❌ Migration nao idempotente ou rodando no main.
- ❌ Consulta sem limite de pagina na lista, no catalogo ou na busca.
- ❌ Chave de linha com credencial da URL; log de URL.
- ❌ Crescer arquivos da baseline de linhas.
- ❌ Comecar a etapa B antes de a etapa A estar mesclada e medida.
- ❌ Mudar probe ou journey para o numero passar.

## Riscos & Rollback

- Banco cresce (380k linhas + FTS): medir; FTS sem trigram se passar de ~2x o documento.
- Divergencia entre linhas e documento na escrita dupla: teste que compara contagens e hashes por playlist.
- Zapping pelo banco mais lento que o array: medir latencia; cache dos vizinhos do grupo atual.
- Rollback: desligar "Lista em linhas" em Configuracoes > Otimizacoes; reverter merges; tabelas inertes (excluir lista apaga por cascade).
