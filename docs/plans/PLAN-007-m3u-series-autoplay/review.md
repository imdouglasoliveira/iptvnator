---
plan_id: PLAN-007-m3u-series-autoplay
selado_em: 2026-11-27T00:40:35.058Z
revisor: orquestrador
outra_sessao: true
motivo: "revisor independente Claude Sonnet em outra sessao; sem outro provedor nesta rodada"
docs_sha256: 28963b3e8cb8930f8257b19fbc9421f161880359cfdbccdcba04dbdfd47297b7
---
# Revisao do PLAN-007 (2026-11-27, antes da execucao)

Revisor: orquestrador (Claude Opus) + revisor independente em outra sessao (Claude Sonnet, sem a conclusao do orquestrador). Sem outro provedor nesta rodada: `--agents` nao foi pedido; registrado como `outra_sessao`.

## Conferencia de simbolos (git grep em `chore/local-build-m3u`)

| trecho | existe? | assinatura bate? |
|---|---|---|
| `inlineSeriesEpisodeState`, `getSeriesPlaybackNavigation`, `getSeriesEpisodeMetadata` (`series-playback-navigation.ts:50, 120, 141`) | sim | sim; exportados por `@iptvnator/ui/playback` |
| `buildUpNextRailItems` (`up-next-rail.util.ts:50`) | sim | sim |
| `AutoplayStreakService.beginAutoplay` | sim | sim |
| `buildVlcEnqueueCommands` (`vlc-rc.ts:23`) | sim | gera `clear`+`add`+`seek` (troca a faixa), nao enfileira: plano ajustado |
| `EffectiveExternalPlaybackRequest` | sim | e o resultado dos headers, nao o pedido: plano ajustado |
| `checkForUpdatesOnStartup` (`app-update.service.ts:300`) | sim | sim |
| `seriesAutoplay`, `vlcReuseInstance` (defaults 30, 56) | sim | sim |
| `xtream-series-playback.e2e.ts` | sim, em `apps/web-e2e` | alvo corrigido para `web-e2e` |

## Achados

| origem | arquivo | achado | acao | motivo |
|---|---|---|---|---|
| revisor | T-007-03 | `buildVlcEnqueueCommands` troca a faixa; fila por item apagaria a fila | aplicado | desenho trocado para "app manda o proximo" (D-03, decisao do usuario) |
| revisor | T-007-03 | episodio M3U externo sai sem `contentInfo`: sem RC, polling, posicao | aplicado | T-007-03 passa `contentInfo`, assina posicao e detecta fim |
| revisor | T-007-03 | ninguem grava posicao do episodio externo no renderer | aplicado | `m3u-series-external-positions.ts` |
| revisor | C-14, context | E2E Xtream esta em `web-e2e` | aplicado | ponteiro corrigido |
| revisor | D-02, T-007-04 | instalacao com `player` salvo nao vira VLC; `DEFAULT_SETTINGS` compartilhado com web/PWA e fallback do MPV | perguntado | usuario escolheu "VLC so com modo leve" (2026-11-27); padrao saiu deste plano para o PLAN-009 tarefa 05 |
| revisor | T-007-03 | cadeia de IPC incompleta | aplicado | arquivos da ponte listados |
| revisor | T-007-02/03 | componente da serie com 399 linhas | aplicado | D-08: mover `openEpisode`/`play` para o servico |
| revisor | progress | dependencia de T-007-03 | aplicado | depende de T-007-02 |
| revisor | T-007-03 | falta E2E de VLC | aplicado | `vlc-series-autoplay.e2e.ts` com VLC sintetico |
| revisor | D-03 | fila no VLC nao foi decisao do usuario | perguntado | usuario escolheu "app manda o proximo" em 2026-11-27 |
| revisor | T-007-01 | DoD sem testes; SHAs moveis | aplicado | SHAs fixados em C-01; testes no DoD |
| revisor | context | ancoras velhas para `pr/2216-latest` | aplicado | reancorado |
| revisor | T-007-05 | nao existe mock M3U em `apps/*-mock-server` | aplicado | `synthetic-m3u-server.ts` |
| revisor | commits, notas | fora do formato global e de `.changes/README.md` | aplicado | D-09 |

## Parecer

Executavel. Decisoes humanas respondidas em 2026-11-27.
