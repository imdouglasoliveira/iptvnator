---
plan_id: PLAN-011-m3u-experiencia-uso
selado_em: 2026-11-28T18:23:09.119Z
revisor: orquestrador
outra_sessao: true
motivo: "revisor independente Claude Sonnet (effort medium) em outro contexto; achados aplicados"
docs_sha256: 306057923c844a5346c776686d3b39ac5e7bc21ffd00480b55b19e9ebce1cf4f
---
# Revisao do PLAN-011 (2026-11-28, antes da execucao)

Revisores:

- O orquestrador (Claude Opus).
- Um revisor independente (Claude Sonnet, effort medium, em outro contexto), que conferiu as 13 tasks contra `feat/plan-008-m3u-favoritos-por-tipo` (44dc7b138). Nao houve validador de outro provedor nesta rodada.

## Conferencia feita pelo orquestrador

| fato | resultado |
|---|---|
| Esquema das URLs da lista do usuario (CA ausente na libmpv) | 366.822 de 366.822 sao `http:` |
| Smart App Control nesta maquina | desligado (`VerifiedAndReputablePolicyState = 0`) |
| Toolchain nativo | Visual Studio 2019 e 2022 instalados |
| Arquivos na baseline de linhas tocados | `app.ts`, `effects.ts`, `video-player.component.ts`, `channel-list-container.component.ts`, `groups-view.component.ts`, `main.preload.ts`, `electron-api.interface.ts` |

## Achados

| origem | task | achado | acao | motivo |
|---|---|---|---|---|
| revisor | 01 | `console-message` fica em `app.ts` (baseline); ha um terceiro worker, o `playlist-refresh`; faltava o lado main das pontes | aplicado | arquivos incluidos; canal em `ipc-commands.ts` e `preload-error-journal.ts` |
| revisor | 01 | nao existe `ErrorHandler`, e a PWA nao tem a ponte | aplicado | detecta a ponte; na PWA, so console |
| revisor | 02 | repetir com `busy_timeout` de 5 s bloqueia a thread do worker; a transacao deferida sofre `SQLITE_BUSY_SNAPSHOT` | aplicado | D-02: timeout de 250 ms por tentativa, `immediate`, espera assincrona |
| revisor | 02 | o snapshot le o payload dentro da transacao | aplicado | snapshot depois do commit, pelo agendamento existente |
| revisor | 02 | C-02 com lock de 70 s na mesma thread era inviavel | aplicado | lock em outro `worker_thread`, orcamento injetado |
| revisor | 03 | o autoplay vem do detalhe montado ativo e do `startPlayback` no despacho | aplicado | escopo trocado para `m3u-vod-detail` e `effects.ts` |
| revisor | 04 | o card e o `app-grid-list` compartilhado; o toggle serve a um item so | aplicado | input opcional e mutacao no servico de ids |
| revisor | 05 | CA ausente, Smart App Control, pin vencido, C-05 sem `make` | aplicado | fatos conferidos acima; `make` no C-05; estimativa de 1,5 d |
| revisor | 06 | a recuperacao nao tem alvo `embedded-mpv` nem troca automatica; cerca de 35 leitores; switches exaustivos | aplicado | `effectivePlayer`, alvo no `playback-util`, troca no controller; estimativa de 2,5 d |
| revisor | 06 | o fluxo de dados contradizia o D-05 revisado | aplicado | fluxo, T-06 e C-19 alinhados |
| revisor | 07 | o ponto unico e `supportsManagedExternalPlayers`; faltavam o palette e a marca nas settings | aplicado | getter condicionado; palette; marca nas settings |
| revisor | 08 | o valor de 12 h aparece em 3 lugares; o gatilho e do renderer | aplicado | `app.component.ts`, bridge e `effects.ts` incluidos |
| revisor | 09 | a regra de casamento fica em `channel-epg-lookup` e `resolveEpgChannelCandidate`; faltavam os mapeamentos manuais | aplicado | reuso da regra; filtro no staging; medir o custo do conjunto |
| revisor | 10 | o retrato exige a lista carregada; o rail ja lembra as secoes | aplicado | diagnostico primeiro; secoes lembradas; o limite fica para o PLAN-010 |
| revisor | 11 | o ao vivo e visao do player; uma tela nova perderia player e EPG | aplicado | D-10 virou uma barra de filtro em "Todos os canais"; estimativa de 3 d |
| revisor | 12 | o seletor por tipo ja existe | aplicado | reduzido a `?tipo=` em `portal-shared-ui` |
| revisor | transversal | i18n em 20 linguas, notas por task, E2E sem mock de EPG | aplicado | `I18N` e nota em cada task; C-24 `i18n:validate`; XMLTV gerado no teste |
| revisor | dependencias | 02 e 06 dependem da 01; a 04 nao depende da 03 | aplicado | `progress.md` e plan.md |
| orquestrador | ordem | a medicao mostrou 3,35 GB na abertura com o EPG | aplicado | T-011-08 adiantada para a quinta posicao |

## Parecer

Executavel com as correcoes aplicadas, na ordem do `plan.md`. O instalador intermediario sai depois da T-011-07, a oitava na ordem.
