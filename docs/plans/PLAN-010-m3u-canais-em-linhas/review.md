---
plan_id: PLAN-010-m3u-canais-em-linhas
selado_em: 2026-11-27T00:49:07.962Z
revisor: orquestrador
outra_sessao: true
motivo: "revisor independente Claude Sonnet em outra sessao na primeira versao; achados aplicados na reescrita"
docs_sha256: d47bd71e0952fa1c8a4a903ad230df600c710d8902546d5f15d6fcc11d9b6433
---
# Revisao do PLAN-010 (2026-11-27, antes da execucao)

Revisor: orquestrador (Claude Opus) + revisor independente em outra sessao (Claude Sonnet) na primeira versao. Sem outro provedor nesta rodada (`outra_sessao`). O plano foi reescrito depois da revisao e da escolha de escopo; os achados abaixo foram conferidos contra a versao nova.

## Conferencia de simbolos (git grep em `chore/local-build-m3u`)

| trecho | existe? | assinatura bate? |
|---|---|---|
| `Channel` (`channel.interface.ts:7-37`) | sim | campos cobertos por `attrs` + colunas (D-04) |
| `adjacent-channel.util.ts`, `video-player.component.ts`, `m3u-fullscreen-channel-list.component.ts`, `effects.ts`, `groups-view.component.ts` | sim | caminhos conferidos |
| `content-title-fts.ts`; FTS5/trigram no better-sqlite3 do build | sim | sim |
| `main.preload.spec-data.ts`, `worker-ipc-contract.spec-data.ts` | sim | listados na T-010-04 |
| `afterM3uDocumentWrite`, `itemsRevision`, secao Otimizacoes | nao (criados no PLAN-009) | dependencia declarada (B-01) |

## Achados

| origem | arquivo | achado | acao | motivo |
|---|---|---|---|---|
| revisor | escopo | store e player consomem o array completo | perguntado | usuario pediu o melhor para a experiencia; corte completo em duas etapas (D-09; discovery D-04) |
| revisor | specs | linha nao reconstruia `Channel`; favoritos por URL sem indice | aplicado | D-03, D-04; `url_hash`; teste de ida e volta |
| revisor | T-010-04/09 | keyset sem pulo; sem total; ordem de grupos | aplicado | D-07; `m3u_groups.first_position` |
| revisor | T-010-02/03 | escritores; diff em edicao de metadado; parse por retomada | aplicado | gancho do PLAN-009, `itemsRevision`, parse 1x por execucao |
| revisor | T-010-07 | FTS so em nome regredia o #2353 | aplicado | D-08; spec de equivalencia |
| revisor | interacoes | alvos sem task; ADR em pasta inexistente | aplicado | T-010-08 (aviso); D-10 (decisao no doc do modulo) |
| revisor | estimativa | 8 tarefas otimista | aplicado | 12 tarefas, etapa A entregavel sozinha |
| revisor | chave | kill switch por env | aplicado | chave `m3uRows` em Configuracoes > Otimizacoes |

## Parecer

Executavel depois do PLAN-009, na ordem do `progress.md`; a etapa B so comeca com a etapa A mesclada e medida.
