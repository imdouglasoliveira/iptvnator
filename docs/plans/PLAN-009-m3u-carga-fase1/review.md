---
plan_id: PLAN-009-m3u-carga-fase1
selado_em: 2026-11-27T00:40:35.176Z
revisor: orquestrador
outra_sessao: true
motivo: "revisor independente Claude Sonnet em outra sessao; sem outro provedor nesta rodada"
docs_sha256: 6c60cdf28929367ede4bd30641afaf91cc8d16d224c255131b21efc8b83e83a9
---
# Revisao do PLAN-009 (2026-11-27, antes da execucao)

Revisor: orquestrador (Claude Opus) + revisor independente em outra sessao (Claude Sonnet). Sem outro provedor nesta rodada (`outra_sessao`).

## Conferencia de simbolos

| trecho | existe? | assinatura bate? |
|---|---|---|
| alvos `electron-backend-e2e:journeys`, `benchmark-m3u-import`, `test-performance-harness` | sim | sim |
| `tools/performance/check-journey-ratchet.mjs` | sim | exige `--summary`: criterio ajustado |
| `DB_GET_APP_PLAYLIST_FAVORITE_CHANNELS` (`playlist.operations.ts:329-357`) | sim | parseia o payload inteiro: desenho trocado |
| `buildM3uCatalogIndex`, `buildM3uSeriesCatalog` fora do Angular | sim | sim (importam so `shared/interfaces`) |
| FTS5/trigram no better-sqlite3 do build | sim | sim |
| fixture 380k (`synthetic-m3u-catalog.ts`) | sim, ja no build | sem series realistas: ajustado |

## Achados

| origem | arquivo | achado | acao | motivo |
|---|---|---|---|---|
| revisor | T-009-03 | leitura "rapida" de favoritos parseia 96 MB no worker | aplicado | retrato pequeno de favoritos (D-03) |
| revisor | specs, T-009-02 | retrato perdia `radio` | aplicado | tipo `r` e contagem |
| revisor | specs, T-009-02 | validade por hash do payload: fragil (metadados, classificador) | aplicado | `itemsRevision` + `classifierVersion` |
| revisor | T-009-02 | gancho cobria 1 de 4 escritores | aplicado | `afterM3uDocumentWrite` nos 4 |
| revisor | T-009-04 | refresh condicional mirava o import; faltava `unchanged`, 304 no axios, estado ao worker | aplicado | fluxos reais e arquivos listados |
| revisor | J5 | entraria no CI; "depois" mediria fallback | aplicado | gate por env, target proprio, perfil com retratos |
| revisor | J5 | contadores inexistentes | aplicado | duas fronteiras e eventos de fase na T-009-01 |
| revisor | C-02 | criterio vacuo | aplicado | spec de schema no projeto `database` |
| revisor | C-16 | benchmark sem limiar e sem 380k | aplicado | env de 380k e limite 1,5x |
| revisor | C-03/C-09 | prova roteamento, nao ganho | aplicado | p50 precisa cair, senao contador so de guarda |
| revisor | T-009-04 | dependencia falsa com o retrato | aplicado | depende so de T-009-01 |
| revisor | T-009-02 | calculo sincrono bloqueia o worker | aplicado | depois da resposta, em fatias |
| revisor | specs | series sem grupos (PIN) | aplicado | `groups`/`primaryGroup` |
| revisor | C-17 | ratchet nao cobre `renderer.initialBytes` | aplicado | `perf:initial-bytes:check` |
| revisor | T-009-03 | padrao `RestoreLastView` nao muda valor ja salvo | perguntado | usuario escolheu migrar 1x (D-08) |
| revisor | ordem | 008 e 009 editam os mesmos servicos; retrato pode substituir T-008-04 | aplicado | D-09 (ordem); T-008-04 mantida: a lembranca no `localStorage` vale antes do retrato existir |
| revisor | D-06 | kill switch por env nao serve ao usuario no Windows | perguntado | usuario escolheu Configuracoes > Otimizacoes (D-06) |
| revisor | X-003 | fixture ja mesclada; caminho errado | aplicado | passo de merge removido |
| revisor | T-009-02 | contratos do preload | aplicado | `main.preload.spec-data.ts`, `worker-ipc-contract.spec-data.ts` |

## Parecer

Executavel na ordem D-09. Decisoes humanas respondidas em 2026-11-27; VLC no modo leve entrou na T-009-05 (decisao do usuario no PLAN-007).
