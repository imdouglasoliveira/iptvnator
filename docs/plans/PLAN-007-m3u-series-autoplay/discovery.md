---
plan_id: PLAN-007-m3u-series-autoplay
discovery_schema: v2
impact_class: feature
modo: delta
generated_at: 2026-11-26T20:45:00-03:00
---

# Discovery  -  Autoplay de episodios nas series M3U

> Gerado por `skills/discovery`. Insumo do `*create-plan m3u-series-autoplay`; nao e o plano. Staging: `docs/discovery/m3u-series-autoplay/`.

## Demanda

"As series, quando eu estou assistindo um episodio, ele nao pula de um automaticamente para o proximo. Ele fica esperando que eu clique no proximo. As vezes eu so quero deitar, relaxar e que ele fique pulando de um para o outro tranquilamente. [...] Entenda se nao tem outro repositorio de IPTV que faz a mesma coisa, que a gente pode se basear [...] E implementar."

Evidencia do usuario: `E:/Github/monorepo-others/tmp/iptvnator/referencias/2026-11-26/01-player-m3u-serie-sem-autoplay.png` (serie de lista M3U, player inline, build local).

## Modo detectado

Delta, confirmado pelo usuario em 2026-11-26 (classe `feature`). Brownfield nas bordas: player inline compartilhado (`libs/ui/playback`), setting `seriesAutoplay`, servico de PIN de grupo, posicoes de reproducao. Nada de dado novo, migration ou contrato novo.

Base de codigo: `chore/local-build-m3u` (aad23ec43) = upstream 525adb045 + PR #2216 (cabeca 5ad92e6c3) + PRs #2200, #2217, #2256, #2319, #2336 + PLAN-001/003/004/006. A tela de serie M3U so existe no PR #2216 (autor mahmutyum, aberto). O PR tem 16 commits novos (`pr/2216-latest`, 2b388ab4a), 6 deles em `m3u-series-detail/`.

## Problema

A tela de serie M3U (`libs/playlist/m3u/feature-player/src/lib/m3u-series-detail/`) monta o `app-portal-inline-player` sem as entradas que ligam o autoplay. Ao fim de um episodio o player emite `playbackEnded` e ninguem escuta; o cartao "A seguir" e a contagem regressiva nao aparecem.

Criterio de sucesso observavel: com `seriesAutoplay` ligado (padrao), ao terminar um episodio M3U no player inline o proximo comeca sozinho, inclusive na virada de temporada; com o setting desligado, nada muda em relacao a hoje; escolher outro episodio, Proximo ou o cartao reinicia a sequencia do autoplay.

## Achados

| id | achado | evidencia | estado atual | risco | consequencia para o plano | classe | status |
|---|---|---|---|---|---|---|---|
| X-001 | O app ja tem autoplay completo para series Xtream e Stalker: setting `seriesAutoplay` (padrao `true`), cartao "A seguir" com contagem, trilho "Up next", virada de temporada e `AutoplayStreakService` (gancho do "Ainda esta assistindo?", #2245) | `libs/services/src/lib/settings-store.defaults.ts:30`; `libs/ui/playback/src/lib/portal-inline-player/portal-inline-player.component.ts:242-256, 328-350, 401-435`; `libs/portal/xtream/feature/src/lib/serial-details/serial-details-playback.service.ts:163-168, 308-325` | funciona em Xtream/Stalker | baixo | A referencia a copiar e interna; outro repositorio IPTV nao e necessario | in-scope | aberto |
| X-002 | A serie M3U nao passa `seriesNavigation`, `upNextEpisodes` nem `episodeMetadata` ao player e nao trata `playbackEnded`, `nextEpisodeRequested`, `previousEpisodeRequested` | `m3u-series-detail-route.component.html:46-60` (comparar com `serial-details.component.html:154-176`) | causa raiz do pedido | baixo | Ligar a tela ao mecanismo existente | blocking | resolvido no plano: T-007-02 |
| X-003 | O formato de episodio M3U ja e o do Xtream (`XtreamSerieEpisode`, `contentXtreamId`, `contentType: 'episode'`), entao `inlineSeriesEpisodeState`, `getSeriesPlaybackNavigation`, `getSeriesEpisodeMetadata` e `buildUpNextRailItems` servem sem adaptador | `m3u-series-episode.adapter.ts:35-47`; `m3u-series-detail-route.component.ts:212-215, 346-347`; `series-playback-navigation.ts:50-70` | pronto para uso | baixo | Implementacao pequena | in-scope | aberto |
| X-004 | `onPanelEpisodeSelected` ignora o `autoplaySignal` que o player manda na virada de temporada; trata como clique manual, o que zera a sequencia | `m3u-series-detail-route.component.ts:402-404`; `portal-inline-player.component.ts:420-435` | divergente do Xtream | medio | Repassar o sinal e cancelar o autoplay se o PIN ou a leitura de posicoes desistir | in-scope | aberto |
| X-005 | O componente da tela ja tem 397 linhas de codigo, no limite duro de 400 do repositorio | contagem sem comentarios/brancos; `AGENTS.md` (Implementation invariants) | no limite | alto | A logica nova vai num servico ou util irmao (ex.: `m3u-series-autoplay.service.ts`), nao no componente | blocking | resolvido no plano: T-007-02 |
| X-006 | Episodio em grupo com PIN passa por `M3uEpisodeAccessService.requestAccess`; o autoplay tem que respeitar isso (pedir PIN ou parar), nunca tocar o grupo bloqueado sem pergunta | `m3u-series-detail-route.component.ts:442-461` | regra de acesso existente | alto | Autoplay chama o mesmo `openEpisode`; teste dedicado | in-scope | aberto |
| X-007 | Player externo (MPV/VLC fora da janela) nao devolve fim de episodio ao renderer; hoje o autoplay so vale para player inline e MPV embutido, como no Xtream | `m3u-series-detail-route.component.ts:540` (`playsExternally`) | mesmo limite do Xtream | medio | Para VLC ver X-010; MPV externo fica fora | in-scope | aberto |
| X-008 | O PR #2216 nao e do usuario; os 16 commits novos mexem em `m3u-series-detail` (55 linhas no componente). Implementar sobre 5ad92e6c3 gera conflito na proxima atualizacao do PR | `git diff --stat 5ad92e6c3 pr/2216-latest -- .../m3u-series-detail/` | divergencia | medio | Base da branch: `pr/2216-latest` mesclada no build, nao a cabeca antiga | in-scope | aberto |
| X-010 | O usuario quer VLC como player padrao (2026-11-26). VLC roda fora da janela; o app ja o controla pela interface RC: instancia reaproveitada (`vlcReuseInstance`), `enqueue` de itens, consulta de `status`/`get_time`/`get_length` e casamento da entrada atual com uma playlist (usado no guia ao vivo) | `apps/electron-backend/src/app/events/vlc-rc.ts:23, 171-179, 274, 415-419`; `vlc-reusable-process.ts:296`; `vlc-guide-playlist.ts`; `settings.events.ts:109` | autoplay inexistente no VLC para qualquer fonte | medio | Autoplay no VLC: ao abrir o episodio, enfileirar os seguintes (inclusive a proxima temporada) no proprio VLC; o app acompanha a entrada atual para gravar posicao e assistido | in-scope | aberto |
| X-011 | A virada de temporada ja esta no mecanismo: `buildUpNextRailItems` achata as temporadas em ordem numerica e o player usa o item seguinte do trilho no ultimo episodio da temporada | `up-next-rail.util.ts:50-100`; `portal-inline-player.component.ts:401-415` | pronto | baixo | Episodio a episodio e temporada a temporada saem do mesmo trabalho | in-scope | aberto |
| X-009 | Existe E2E de serie Xtream no Electron, nenhum de serie M3U com autoplay | `apps/electron-backend-e2e/src/xtream-series-playback.e2e.ts` | lacuna de teste | medio | Unitario do servico novo + spec do componente; E2E M3U com servidor mock se o custo couber | in-scope | aberto |

## Alternativas

| Alternativa | A favor | Contra | Custo aprox. |
|---|---|---|---|
| A-01 Ligar a tela M3U ao mecanismo existente (mesmo contrato do Xtream), num servico irmao | Reaproveita setting, cartao, contagem, virada de temporada e streak; comportamento igual nas tres fontes; cabe no limite de linhas | Depende da evolucao do PR #2216 (rebase quando ele mudar) | P: 1 servico (~80 linhas) + bindings no template + specs |
| A-02 Escutar `ended` no componente M3U e chamar `onEpisodeClicked(proximo)` | Minimo de codigo | Sem cartao, sem contagem, sem streak, sem virada de temporada correta; diverge do Xtream; estoura o limite de 400 linhas | P, mas divida |
| A-03 Copiar a logica de outro player IPTV (hipotese do usuario) | Referencia externa | Os players abertos pesquisados nao trazem nada que o app ja nao tenha (X-001); o codigo interno ja e o melhor encaixe | M, sem ganho |

## Decisoes

| id | decisao | motivo | estado |
|---|---|---|---|
| D-01 | Seguir A-01 | X-001, X-003, X-005 | tomada (recomendacao; confirmar no plano) |
| OD-01 | Onde entra: branch propria `feat/m3u-series-autoplay` a partir de `pr/2216-latest`, mesclada em `chore/local-build-m3u`; oferecer ao autor do #2216 como sugestao (comentario com diff) ou PR de follow-up depois do merge | O PR e de terceiro | aberta; default: branch propria + PR de follow-up no upstream depois que o #2216 entrar |
| OD-02 | Atualizar o build para `pr/2216-latest` antes (traz 16 correcoes do autor) | X-008 | aberta; default: sim, no mesmo plano, como primeira task |
| D-02 | VLC como player padrao no build proprio; autoplay vale para player inline, MPV embutido e VLC | pedido do usuario em 2026-11-26 | tomada |
| OD-04 | Como o VLC avanca: (a) enfileirar os proximos N episodios no VLC ao abrir (VLC avanca sozinho, app so acompanha); (b) app detecta o fim pelo `status` e manda o proximo | (a) nao depende do app estar livre e e o comportamento nativo do VLC; (b) respeita PIN e "ainda esta assistindo" episodio a episodio | aberta; default: (a) com N = resto da temporada + 1a da seguinte, recalculado a cada troca de entrada; grupo com PIN nao entra na fila |
| OD-03 | Sequencia do "Ainda esta assistindo?": hoje sem limite (#2245 aberto no upstream) | Ninguem implementou o limite | aberta; default: sem limite, como Xtream |

## Nao pode quebrar

- Clique em episodio, retomar do ponto salvo e "reproduzir do inicio" na serie M3U.
- Pedido de PIN em grupo bloqueado (X-006), inclusive vindo do autoplay.
- Gravacao de posicao e marca de assistido (`M3uSeriesPositionsService`).
- Autoplay de Xtream e Stalker (player inline compartilhado nao muda).
- `seriesAutoplay = false` desliga tambem na M3U.
- Abertura com player externo (MPV/VLC) segue igual.

## Baseline

- Unitario: `pnpm nx test playlist-m3u-feature-player --runInBand --testPathPatterns=m3u-series-detail` (8 specs na pasta; rodar antes para registrar o estado).
- Player compartilhado: `pnpm nx test ui-playback --runInBand --testPathPatterns=portal-inline-player`.
- E2E de referencia: `pnpm nx run electron-backend-e2e:e2e-ci--src/xtream-series-playback.e2e.ts`.
- Nomes de projeto Nx a confirmar com `pnpm nx show projects` na worktree.
- Comandos pesados em prioridade baixa e um por vez (memoria subagentes-limite).

## Incertezas

| Incerteza | Como resolver | Bloqueia o plano? |
|---|---|---|
| O autor do #2216 aceitaria o autoplay dentro do PR dele ou prefere follow-up | Perguntar no PR depois do plano (pela conta imdouglasoliveira) | nao |
| Stream M3U de VOD com duracao desconhecida ou que nao emite `ended` (MKV via proxy, HLS VOD sem ENDLIST) | Testar com lista gratuita do backup e servidor mock; o usuario valida na lista paga no app instalado | nao |
| Nomes exatos dos projetos Nx e se `getSeriesPlaybackNavigation` / `getSeriesEpisodeMetadata` sao exportados pelo indice publico de `@iptvnator/ui/playback` ou ficam no pacote do Xtream | Conferir `libs/ui/playback/src/index.ts` e o import usado em `serial-details-playback.service.ts` | nao |
| Release note: o build proprio nao publica release; para o PR upstream vale `.changes/` | Decidir junto com OD-01 | nao |
