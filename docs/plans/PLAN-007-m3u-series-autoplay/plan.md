---
id: PLAN-007-m3u-series-autoplay
plan_schema: v2
tela: Build proprio - base atualizada, autoplay de series M3U (player do app, MPV embutido e VLC) e checagem de atualizacao do app desligada
objetivo: implantacao
plan_kind: ui
impact_class: feature
executor: interno
source: codigo
figma_url: null
demand_id: null
demand_type: feature
status: pendente
abandon_reason: null
parent_plan: null
children_plans: []
stack_ref: docs/stack.md@PENDENTE
arch_change: false
work_branch: chore/local-build-m3u
created_at: 2026-11-26T23:30:00-03:00
validated_at: null
---

# Autoplay de series M3U e base do build proprio

## Contexto (POR QUE)

O usuario assiste series de uma lista M3U (exportacao Xtream, ~380 mil entradas) no Electron e quer que o proximo episodio comece sozinho, de episodio para episodio e de temporada para temporada, inclusive no VLC, que passa a ser o player padrao do build. Hoje a tela de serie M3U do PR #2216 nao liga o mecanismo de autoplay que Xtream e Stalker ja usam, e o VLC nao tem autoplay em nenhuma fonte. Discovery: [discovery.md](./discovery.md) (X-001 a X-011, D-01, D-02, OD-01 a OD-04).

No mesmo plano entram os itens rapidos combinados em 2026-11-26: atualizar o PR #2216 para a cabeca nova (pre-requisito: muda os arquivos da serie e o id estavel), absorver #2353 (busca M3U), #2112 (episodio aleatorio) e o upstream/master, e desligar a checagem de atualizacao do app ao iniciar, para um clique nao trocar o build proprio pela versao oficial. Triagem: `E:/Github/monorepo-others/tmp/iptvnator/referencias/2026-11-26/triagem-prs-upstream.md`.

Base atual: `chore/local-build-m3u` (aad23ec43) = upstream 525adb045 + #2216 (5ad92e6c3) + #2200, #2217, #2256, #2319, #2336 + PLAN-001/003/004/006.

## Decisoes

| ID | Decisao | Motivo |
|---|---|---|
| D-01 | Autoplay M3U liga a tela de serie ao mecanismo existente (`seriesNavigation`, `upNextEpisodes`, `playbackEnded`, `AutoplayStreakService`) por um servico irmao; o componente nao cresce | Discovery X-001, X-003, X-005 (componente com 397 de 400 linhas) |
| D-02 | Autoplay vale para player do app, MPV embutido e VLC. VLC como padrao so com o modo leve ligado (decisao do usuario em 2026-11-27), entregue no PLAN-009 tarefa 05; este plano nao muda o padrao do player | Pedido do usuario; revisao de 2026-11-27 |
| D-03 | No VLC, o app acompanha o episodio (posicao e assistido) e, ao fim, manda o seguinte para a mesma janela pela RC; PIN pedido antes de mandar | Escolha do usuario em 2026-11-27 (OD-04 b), depois da revisao mostrar que hoje o episodio externo nem e acompanhado |
| D-04 | Novo setting "Verificar atualizacoes ao iniciar", padrao desligado; "Verificar agora" nas Configuracoes continua | Pedido do usuario: atualizacao manual do build proprio |
| D-05 | Absorver #2216 (cabeca 2b388ab4a), #2353, #2112 e upstream/master numa branch de base antes do autoplay | Regra "absorver upstream primeiro"; #2216 novo muda `m3u-series-detail` (discovery X-008) |
| D-06 | Sequencia sem limite ("Ainda esta assistindo?" fica para #2245) | OD-03 default; igual ao Xtream |
| D-07 | Cada task em worktree e branch proprias, mesclada em `chore/local-build-m3u` com `git merge --no-ff`; sem push no upstream | Regras do projeto e memoria identidade-github |
| D-08 | A logica de abrir episodio (`openEpisode`/`play`) sai do componente da serie para o servico novo antes de acrescentar o autoplay | Componente com 397 linhas (399 em `pr/2216-latest`); revisao de 2026-11-27 |
| D-09 | Commits no formato `feat(PLAN-007): T-007-NN <descricao>`; notas em `.changes/<area>-<slug>.md` | Regra global de commits e `.changes/README.md` |
| D-10 | OD-05 resolvida: VLC padrao so com modo leve, com migracao unica do player salvo naquela maquina (PLAN-009 tarefa 05) | Decisao do usuario em 2026-11-27 |

## Componentes mapeados

> Storybook nao configurado (`dirs.storybook: null`): coluna Story fica vazia e o visual gate e degradado para inspecao na rota.

| Elemento | Componente do DS | Story (path) | Variant | Props | Comportamento |
|----------|------------------|--------------|---------|-------|---------------|
| Player inline da serie M3U | `app-portal-inline-player` (`libs/ui/playback`) | - | serie | `seriesNavigation`, `upNextEpisodes`, `episodeMetadata`, `seriesEpisodes` | Ao fim do episodio toca o proximo (`episode-end-autoplay-inline`); Proximo/Anterior (`next-prev-buttons`) |
| Cartao "A seguir" | `player-up-next-card` | - | com contagem quando `autoplayEnabled` | `showCountdown` | Clique toca o proximo e zera a sequencia (`up-next-card-click`) |
| Trilho "Up next" | `up-next-rail` | - | - | `upNextEpisodes` | Clique em episodio troca a reproducao (`up-next-card-click`) |
| Lista de episodios | `app-season-container` | - | - | `playingEpisodeId` | Destaca o episodio que o autoplay iniciou (`episode-end-autoplay-inline`) |
| Toggle "Autoplay de series" | setting existente `seriesAutoplay` | - | - | - | Desligado, nada avanca (`autoplay-setting-off`) |
| Toggle "Verificar atualizacoes ao iniciar" | linha de setting do kit em Configuracoes > Sobre/Atualizacoes | - | - | novo `appUpdateCheckOnStartup` | `update-check-toggle` |
| Janela do VLC | processo externo controlado por RC (`vlc-rc.ts`) | - | - | episodio atual + proximo pela RC | `vlc-open-episode-queue`, `pin-group-stop` |

## Interações & Estados

Fluxos por trigger:

1. `episode-end-autoplay-inline`: Serie M3U → episodio termina no player do app ou no MPV embutido com `seriesAutoplay` ligado → cartao "A seguir" com contagem → proximo episodio toca; no ultimo da temporada toca o 1o da temporada seguinte; a lista de episodios marca o novo como em reproducao.
2. `up-next-card-click`: Durante a reproducao → clicar no cartao "A seguir", no botao Proximo ou num item do trilho → o episodio escolhido toca e a sequencia do autoplay recomeca do zero.
3. `next-prev-buttons`: Player da serie M3U → botoes Anterior/Proximo aparecem habilitados conforme a posicao do episodio → trocam de episodio, atravessando temporada pelo trilho.
4. `autoplay-setting-off`: Configuracoes → desligar "Autoplay de series" → episodio M3U termina → nada toca; cartao "A seguir" sem contagem.
5. `vlc-open-episode-queue`: Player VLC → abrir episodio M3U → o app acompanha a posicao → ao fim, o app manda o episodio seguinte (inclusive o 1o da proxima temporada) para a mesma janela do VLC → o anterior fica como assistido.
6. `pin-group-stop`: Proximo episodio pertence a grupo com PIN → o PIN e pedido antes de tocar, no player do app e antes de mandar ao VLC; cancelar para o autoplay.
7. `update-check-toggle`: Configuracoes → "Verificar atualizacoes ao iniciar" desligado (padrao) → abrir o app → nenhuma consulta a releases no startup; "Verificar agora" continua consultando.

Estados visuais por componente (skeleton / empty / error / loading):

- Cartao "A seguir": oculto quando nao ha proximo (ultimo episodio da ultima temporada); com contagem so quando `autoplayEnabled`.
- Player: estado de carregamento existente entre um episodio e outro; erro de stream usa o diagnostico existente e interrompe o autoplay (sem pular episodios em cascata).
- VLC: se o RC nao responder, o episodio toca como hoje, o autoplay nao dispara e o log redigido registra o motivo.
- Toggle de atualizacao: sem estado de carregamento; muda na hora.

## Componentes ausentes

- Servico `m3u-series-autoplay.service.ts` (estado do episodio, navegacao, trilho e reacao ao fim), irmao do componente da serie.
- Detector de fim de reproducao externa no main (`external-playback-ended.ts`) e evento ao renderer.
- Assinante de posicao para episodio M3U externo (`m3u-series-external-positions.ts`).
- Setting `appUpdateCheckOnStartup` (interface, defaults, persistencia no main, toggle).

## Aderência à Stack

- **Dados consumidos**: catalogo de series M3U em memoria (`M3uSeriesCatalogService`, PR #2216); posicoes em `playback_positions` via `PlaybackPositionService`; settings no store do renderer e no electron-store do main.
- **Padrão de fetching**: signals/computed no renderer; IPC existente de reproducao externa (`player.events.ts`) e de settings (`settings.events.ts`).
- **Auth requerida**: nao; PIN de grupo via `M3uEpisodeAccessService`.
- **Restrições aplicáveis**: aliases `@iptvnator/*`; limite de 400 linhas de TS de producao; log redigido (nunca URL com credencial); runtime pelo contrato de capacidade, nao por `window.electron`; release note em `.changes/` para mudanca visivel.

## Fluxo de navegação

- Rota: `/workspace/playlists/:id/series/:seriesId` (catalogo M3U do #2216).
- Entrada: secao Series → card da serie; ou dashboard/recentes.
- Saída: botao voltar para a grade de Series; fechar o player volta a lista de episodios.

## Fluxo de dados

```
playback() da serie M3U ── inlineSeriesEpisodeState(seasons) ──► estado do episodio
estado ── getSeriesPlaybackNavigation(seriesAutoplay) ──► seriesNavigation ──► player inline
estado ── buildUpNextRailItems(seasons, posicoes) ──► upNextEpisodes ──► cartao/trilho
player.playbackEnded ──► AutoplayStreakService.beginAutoplay() ──► openEpisode(proximo) (PIN se preciso)

VLC: openEpisode(externo) -- pedido {url, contentInfo} --> main: lanca VLC com RC + polling
main: status/get_time --> playback-position-update --> renderer grava posicao
main: fim detectado --> evento ao renderer --> autoplay (PIN se preciso) --> RC clear+add do proximo na mesma janela
```

## Plano de execução

1. **Base** (T-007-01): branch `chore/build-base-2026-11` a partir de `chore/local-build-m3u`; merge de `pr/2216-latest`, `upstream/master`, PR #2353 e PR #2112; resolver conflitos; typecheck e testes dos projetos afetados; merge na `chore/local-build-m3u`.
2. **Autoplay no app** (T-007-02): servico irmao + bindings no template da serie M3U + repasse do `autoplaySignal` + specs.
3. **Autoplay no VLC** (T-007-03): `contentInfo` no lancamento externo, assinante de posicao, detector de fim no main, proximo pela RC + E2E com VLC sintetico.
4. **Checagem de atualizacao** (T-007-04): setting `appUpdateCheckOnStartup` desligado, com toggle e checagem no `main.ts`.
5. **Fechamento** (T-007-05): release notes, docs de contrato, E2E da serie M3U, merge final e instalador local.

## Criterios de aceite

> Fonte unica: [`./checklist.md`](./checklist.md). Contratos tecnicos: [`./specs.md`](./specs.md).

## Backend pendings

| gap-key | Gap | Bypass frontend | Endpoint/Coleção esperada | ClickUp ID | Status | Bloqueia tasks |
|---------|-----|-----------------|---------------------------|------------|--------|----------------|

Nenhum: tudo local (renderer, main e SQLite existentes).

## Knowledge mapped

- **Regras de negócio**: nao ha `docs/regras-de-negocio/`; contratos em `docs/architecture/player-controls-contract.md`, `docs/architecture/m3u-playlist-module.md`, `docs/architecture/embedded-mpv-native.md`.
- **Postman**: nao se aplica.
- **Stack ref**: `docs/stack.md` (local, fora do git; `PENDENTE`, mesmo padrao dos PLAN-001 a 006).

## Tabela de regressão

- Serie M3U: clique em episodio, retomar do ponto salvo e "reproduzir do inicio" continuam iguais.
- PIN de grupo bloqueado continua sendo pedido antes de tocar (inclusive vindo do autoplay).
- Posicao e marca de assistido da serie M3U continuam gravadas (`M3uSeriesPositionsService`).
- Autoplay de series Xtream e Stalker continua igual (player inline compartilhado).
- VLC para canal ao vivo e filme continua abrindo como hoje (proximo so para episodio de serie).
- Busca M3U (#2353) e episodio aleatorio (#2112) entram sem quebrar a busca e a lista de episodios.
- "Verificar agora" nas Configuracoes continua consultando releases.

## Anti-padrões

- ❌ Colocar a logica de autoplay dentro de `m3u-series-detail-route.component.ts` (limite de 400 linhas).
- ❌ Adicionar codigo em `vlc-session.service.ts` alem da chamada ao detector e da troca de `contentInfo`.
- ❌ Logar URL de stream, usuario ou senha; usar o logger redigido.
- ❌ Usar a lista paga ou `M3U_URL` em qualquer teste; so mock e listas gratuitas do backup.
- ❌ Abrir uma segunda instancia do Electron enquanto o usuario testa.
- ❌ `gh` com escrita sem `GH_TOKEN=$(gh auth token -u imdouglasoliveira)`; push no upstream.
- ❌ Reescrever o mecanismo de autoplay do Xtream; so reutilizar.

## Riscos & Rollback

- Conflitos do merge de base (T-007-01) em i18n e `ui/playback`; mitigacao: resolver na branch de base com testes antes de qualquer task de feature.
- VLC com RC instavel: o episodio continua tocando; o autoplay so nao dispara (log redigido).
- Stream VOD sem evento `ended` (HLS sem ENDLIST): autoplay inline nao dispara; aceitavel, registrado em `## Nao e defeito`.
- Rollback: `git -C <worktree local-build> revert -m 1 <merge>` por task; a branch `chore/local-build-m3u` antes do plano fica marcada como `pre-plan-007` (tag local).
