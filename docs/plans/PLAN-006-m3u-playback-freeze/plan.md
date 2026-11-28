---
id: PLAN-006-m3u-playback-freeze
plan_schema: v2
tela: Reproducao e lista M3U grande no Electron (historico, favoritos, gravacao da playlist, player mpegts, EPG da lista, refresh Xtream)
objetivo: correcao
plan_kind: fullstack
impact_class: cross-cutting
executor: externo
source: codigo
demand_id: null
demand_type: fix
status: pendente
parent_plan: PLAN-005-m3u-open-perf-research
children_plans: []
arch_change: false
work_branch: chore/merge-pr-2216
created_at: 2026-11-24T15:40:00-03:00
validated_at: null
---

# Tocar um canal sem congelar o app

## Contexto (POR QUE)

Com a lista de 380.373 entradas, tocar um canal congela o app inteiro por cerca de 100 s (M-09: 110 s e 98 s, um por canal tocado). Cada canal tocado grava "vistos recentemente"; favoritar faz o mesmo caminho. As duas acoes leem a playlist inteira e a regravam com `dbUpsertAppPlaylist(playlist)`, e o `contextBridge` copia o objeto de 380 mil itens propriedade a propriedade. Com o renderer parado, o player nao le o stream, a conexao HTTP/2 cai e a tela mostra "could not decode". Nada disso depende de favoritar: basta tocar um canal.

Outros custos medidos: o EPG da lista consulta o catalogo inteiro no processo principal (consultas de 9 a 99 s); o #2217 atualiza canais Xtream no startup, quando nenhum canal esta aberto. Evidencias: [PLAN-005 discovery](../PLAN-005-m3u-open-perf-research/discovery/README.md) (M-05 a M-10). Desenho tecnico: [discovery/desenho-codex.md](./discovery/desenho-codex.md).

Base: `chore/merge-pr-2216` (master do upstream `525adb045` + PRs #2216, #2256, #2200, #2336, #2319, #2217). Instalador final: `chore/local-build-m3u` + esta base + as branches das tasks.

## Decisoes

| ID | Decisao | Motivo |
|---|---|---|
| D-01 | Recentes e favoritos M3U gravam so as colunas `playlists.recently_viewed` e `playlists.favorites` (e os sidecars), numa operacao nova do worker, sem ler nem regravar o `payload` | E a causa dos congelamentos de ~100 s; o codec ja sobrepoe as colunas ao documento, entao os leitores continuam corretos |
| D-02 | A gravacao do documento inteiro que restar (refresh, metadados) atravessa a ponte como texto JSON, com o `JSON.stringify` antes de `window.electron` | Mesmo padrao da A-01; tira a copia propriedade a propriedade |
| D-03 | Stream ao vivo mpegts reconecta sozinho ate 3 vezes (1, 2, 4 s) quando o loader cai; so depois mostra erro, como "conexao interrompida" | O canal nao esta quebrado; hoje uma queda vira "could not decode" |
| D-04 | EPG automatico da lista M3U so do canal ativo; um dono so (fim das duas instancias); metadata so quando falta `tvg-logo`; timer de 60 s so do canal ativo | Decisao do usuario: quase ninguem usa o guia completo; corta as consultas de 380k chaves |
| D-05 | Refresh de canais ao vivo Xtream (#2217) sai do startup e passa a rodar ao abrir a playlist/lista ao vivo ou ao tocar um canal ao vivo, com intervalo minimo | Decisao do usuario: no startup nao ha canal aberto |
| D-06 | Cada mudanca atras de kill switch proprio, removido em ate duas releases; cada task e candidata a PR upstream separado | Regra de performance do AGENTS.md |

## Tasks

| ID | Branch (base) | Entrega | Contador de aceite |
|---|---|---|---|
| T-006-00 | `test/m3u-activity-perf` (merge-2216) | Instrumentacao sintetica: chamadas de documento inteiro por toque de historico e por favorito; estender J3 para depois de `playing` | mede o atual (> 0) |
| T-006-01 | `fix/m3u-history-partial` (merge-2216) | C-1 recentes: `DB_MUTATE_M3U_ACTIVITY` (history.touch/remove/clear), protecao contra refresh concorrente; kill switch `IPTVNATOR_DISABLE_M3U_ACTIVITY_PARTIAL_WRITE` | documento inteiro por toque = 0 |
| T-006-02 | `fix/m3u-favorites-partial` (T-006-01) | C-1 favoritos: setMembership/reorder, ordem e sync | documento inteiro por favorito = 0 |
| T-006-03 | `perf/playlist-json-write` (perf/playlist-json-read; portar para merge-2216) | C-2 upsert como texto JSON; kill switch `IPTVNATOR_DISABLE_JSON_PLAYLIST_WRITE` | upsert com objeto pela ponte = 0 |
| T-006-04 | `fix/mpegts-live-reconnect` (merge-2216) | C-3 reconexao mpegts ao vivo e classificacao "conexao interrompida"; kill switch `IPTVNATOR_DISABLE_MPEGTS_LIVE_RECONNECT` | falha terminal por queda recuperavel = 0 |
| T-006-05 | `perf/m3u-active-only-epg` (merge-2216) | C-4 EPG so do canal ativo, inclui o fallback do #2319; kill switch `IPTVNATOR_DISABLE_M3U_ACTIVE_ONLY_EPG` | chaves por lote automatico <= 1 |
| T-006-06 | `perf/xtream-refresh-on-use` (merge-2216) | C-5 refresh Xtream no uso; kill switch `IPTVNATOR_DISABLE_XTREAM_LIVE_REFRESH_ON_USE` | refresh Xtream no startup = 0 |
| T-006-07 | `chore/local-build-m3u` | Juntar merge-2216 + T-006-01..06, gerar o instalador (`make --parallel=1`), medir com uma instancia | M-09 repetida: nenhum congelamento > 2 s ao tocar canal |

Ordem: T-006-00, 01, 02, 04, 05, 03, 06, 07. T-006-01 e 02 primeiro porque removem o congelamento; 04 resolve a tela de erro; 05 e 06 tiram carga do main.

## Fora do escopo

- A-03 (canais em linhas no SQLite) e indice leve de abertura: plano proprio.
- Gravacao em lote (`dbUpsertAppPlaylists` plural) como texto: divida registrada em T-006-03.
- Revisao das outras listas do usuario: outro momento (pedido do usuario).

## Riscos

- Refresh concorrente repor favoritos/recentes antigos ao regravar o documento: T-006-01 separa escrita de catalogo (preserva atividade vigente) de restore explicito.
- Perfis com atividade so no `payload` (formato historico): normalizar na hidratacao, com teste de schema historico real.
- Reconexao em loop: orcamento por sessao e invalidacao por troca de canal.
- Lista sem programa nas linhas nao ativas: comportamento pedido pelo usuario; as linhas mantem altura.

## Validacao

Por task: testes unitarios do projeto dono, spec de regressao que falha antes, typecheck, lint, Electron E2E quando houver (favoritos/historico, `mpegts-stalled-stream.e2e.ts`, `xtream-startup-refresh.e2e.ts`), nota em `.changes/`, doc canonica. Medicao final com uma instancia so e o usuario sem outra janela do app aberta.
