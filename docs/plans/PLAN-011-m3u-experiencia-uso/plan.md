---
id: PLAN-011-m3u-experiencia-uso
plan_schema: v2
tela: Experiencia de uso M3U no build do usuario - registro de erros, favorito resistente, filme sem autoplay, coracao no card, MPV embutido com escolha automatica de reprodutor, VLC desligado, EPG sem reimportar a cada abertura, playlist padrao, ao vivo por grupos e favoritos por tipo
objetivo: fix
plan_kind: ui
impact_class: cross-cutting
executor: interno
source: codigo
figma_url: null
demand_id: null
demand_type: fix
status: pendente
abandon_reason: null
parent_plan: PLAN-008-m3u-favoritos-por-tipo
children_plans: []
stack_ref: docs/stack.md@PENDENTE
arch_change: false
work_branch: feat/plan-011-m3u-experiencia-uso
created_at: 2026-11-28T14:00:00-03:00
validated_at: null
---

# Experiencia de uso M3U no build do usuario

## Contexto (POR QUE)

O teste do instalador do PLAN-008 em 2026-11-28 mostrou estas falhas no notebook do usuario (N4020 com 4 GB, lista de cerca de 366 mil entradas e 6 fontes de EPG):

- O favorito de serie e de filme falha durante a importacao do EPG.
- O filme comeca a tocar antes do usuario decidir.
- O VLC abre fora do app.
- O EPG reimporta a cada abertura.
- As secoes Filmes e Series demoram a aparecer.
- Nenhum erro fica gravado.

Discovery com evidencias: [discovery/README.md](./discovery/README.md).

Decisoes do usuario em 2026-11-28:

- Erros vao para arquivo local; Sentry fica fora.
- O filme abre o detalhe sem tocar.
- O MPV embutido entra no build.
- O app escolhe o reprodutor pelo formato, para o usuario nao trocar a configuracao a cada lista.
- O VLC fica desativado.

O usuario tambem pediu para manter a estrutura do upstream, para continuar absorvendo PRs. Por isso cada mudanca reaproveita os servicos existentes e fica atras de configuracao quando altera um padrao.

Base: `feat/plan-008-m3u-favoritos-por-tipo` (44dc7b138), que ja contem os PLANs 007, 009 e 008 e e a base do instalador em teste. Este plano roda antes do PLAN-010, porque corrige o que o usuario usa hoje; o PLAN-010 continua com a estrutura de linhas.

## Por que o EPG importa a cada abertura (resposta ao usuario)

O EPG e a grade de programacao, ou seja, o que passa em cada canal e em que horario. O app baixa os arquivos XMLTV das fontes configuradas e grava cada programa no banco. Hoje o banco tem 6 fontes, 4,7 milhoes de programas e cerca de 6 GB de EPG.

Na abertura, `checkEpgFreshness` (`apps/electron-backend/src/app/events/epg-fetch.service.ts`) considera velha toda fonte atualizada ha mais de 12 horas e baixa tudo de novo. Medido no banco do usuario:

| fonte | canais | ultima atualizacao |
|---|---|---|
| 1 | 1523 | ha 25 h |
| 2 | 178 | ha 2 h |
| 3 | 2 | ha 2 h |
| 4 | 28362 | ha 834 h |
| 5 | 82 | ha 25 h |
| 6 | 54 | ha 25 h |

As fontes 1, 4, 5 e 6 estao sempre vencidas quando o app abre, entao reimportam toda vez. A fonte 4 nao atualiza ha 35 dias, provavelmente porque a importacao nao termina antes do app fechar, e por isso recomeca a cada abertura. Ela traz 28 mil canais, quase todos fora das listas do usuario.

A importacao grava tudo numa transacao so, para nao deixar uma grade pela metade. Enquanto isso, outras escritas esperam no maximo 5 s e desistem. Daí a falha do favorito.

As tarefas T-011-08 e T-011-09 tratam disso.

## Decisoes

| ID | Decisao | Motivo |
|---|---|---|
| D-01 | Erros em `userData/logs/errors.jsonl`, com rotacao de 3 arquivos de 2 MB, sempre redigidos por `@iptvnator/shared/logging`. Fontes: main, workers e renderer (`ErrorHandler` e `console-message`). Sem Sentry | Escolha do usuario; X-003, X-004 |
| D-02 | Escrita de favorito com nova tentativa quando o SQLite responde `SQLITE_BUSY`: cada tentativa usa `busy_timeout` de 250 ms e transacao `immediate`, e entre elas o worker espera de forma assincrona, sem bloquear as outras mensagens. O orcamento total e de 60 s. O snapshot dos favoritos roda depois do commit. O coracao fica otimista ate a resposta, e a falha vai para o journal | X-001, X-002; revisao (o `busy_timeout` de 5 s bloquearia o worker) |
| D-03 | O clique no filme abre o detalhe sem tocar; Assistir inicia. O coracao aparece no card (`app-grid-list`, input opcional para nao mudar Xtream e Stalker) com hover e foco, e a escrita sai do `M3uCatalogFavoriteIdsService` com mutacao otimista | Escolha do usuario; X-007, X-008 |
| D-04 | MPV embutido no instalador Windows pelo pin existente (`tools/embedded-mpv/windows-runtime-pin.json`, `stage-windows-runtime-archive.mjs`), sem script novo | Escolha do usuario; X-005 |
| D-05 | Novo modo "Automatico" no seletor de reprodutor, padrao no fork. Regra: tudo comeca no Video.js. Uma falha de decodificacao ou formato troca uma vez para o MPV embutido, estendendo a recuperacao existente: o alvo `embedded-mpv` entra em `playback-util`, e a troca automatica fica no `web-player-recovery-controller` (precedente `tryAutoLiveFormat`). Um `effectivePlayer` unico no `SettingsStore` resolve o Automatico para os cerca de 35 leitores de `settings.player`. O app lembra a troca por lista e extensao do arquivo (ex.: `.mkv`), e da proxima vez ja abre esse formato no MPV embutido. Revisado em 2026-11-28 pela medicao: o Video.js tocou 2 episodios de 21 min sem perder quadro, com cerca de 1,7 GB no total, e o MPV embutido so entra quando e necessario | Pedido do usuario ("trocou de lista e mudou o formato, troque o reprodutor"); X-006; medicao em `progress.md` |
| D-06 | VLC e MPV externo saem do seletor e das recomendacoes de recuperacao. A chave "Players externos" em Configuracoes > Reproducao fica desligada por padrao. A migracao unica troca `player = vlc` ou `mpv` por "Automatico" e substitui o "VLC padrao no modo leve" da tarefa 05 do PLAN-009 | Pedido do usuario ("quero ate desativar ele") |
| D-07 | EPG: uma fonte atualiza no maximo a cada 24 h, valor configuravel. Uma importacao interrompida ou com falha espera 6 h antes de tentar de novo. A importacao comeca depois que a lista abre, e nao durante a abertura | X-010; explicacao acima |
| D-08 | EPG so dos canais presentes nas listas do usuario, pela mesma regra que o app usa para achar a grade de um canal. Configuravel, ligado por padrao; ao desligar, volta o comportamento de hoje | X-010; tamanho do banco |
| D-09 | Playlist padrao: "Abrir sempre esta lista" no menu da fonte, com a marca nas settings. Na abertura, o app vai direto para ela, e o rail mostra Filmes e Series pelas secoes lembradas ate a lista carregar. O tempo de carga da lista em si so cai no PLAN-010 | Proposta do usuario; X-009; revisao (o retrato so vale com a lista carregada) |
| D-10 | Barra de filtro na visao "Todos os canais" (Favoritos, Todos e os grupos da lista), filtrando a lista existente ao lado do player, com o grupo na URL. Sem tela nova: "Todos os canais" e "Grupos" sao visoes do player, e uma tela separada perderia player e EPG | X-011; revisao |
| D-11 | Favoritos globais: o seletor Ao vivo/Filmes/Series ja existe (`UnifiedCollectionPageComponent`); so passa a abrir pela query `?tipo=` | OD-01 da discovery; revisao |
| D-12 | Commits `fix(PLAN-011)` ou `feat(PLAN-011): T-011-NN <descricao>`, uma branch por task, merge `--no-ff` na `feat/plan-011-m3u-experiencia-uso`; nota em `.changes/` por mudanca visivel | Regra global; `.changes/README.md` |

## Componentes mapeados

> Storybook nao configurado: o gate visual vira inspecao na rota pelo CDP 9223, com o app aberto pelo usuario.

| Elemento | Componente do DS | Story (path) | Variant | Props | Comportamento |
|----------|------------------|--------------|---------|-------|---------------|
| Coracao do detalhe | `m3u-vod-detail`, `m3u-series-detail-route` | - | - | `active` | `fav-busy-retry` |
| Card de filme ou serie | `app-grid-list` (portal-shared-ui) | - | hover/foco | `favorite` | `card-heart` |
| Detalhe do filme | `m3u-vod-detail` na rota `vod/play` | - | - | canal | `movie-detail-first` |
| Seletor de reprodutor | `settings-playback-section` | - | - | opcoes | `player-auto`, `external-off` |
| Player | `video-player` / web player / MPV embutido | - | - | alvo | `player-auto` |
| Menu da fonte | `source-row` (menu vertical) | - | - | `isDefault` | `default-playlist` |
| Ao vivo | barra nova `live-group-filter` sobre `all-channels-view` | - | - | grupo | `live-groups` |
| Favoritos globais | `unified-collection-page` | - | seletor | tipo | `global-fav-tabs` |
| Painel de importacao do EPG | painel existente | - | - | fila | `epg-daily` |

## Interações & Estados

Fluxos por trigger:

1. `fav-busy-retry`: o usuario favorita uma serie enquanto o EPG importa. O coracao fica marcado e a escrita espera o lock e grava. Se passar de 60 s, o coracao volta, aparece o aviso e o erro vai para o journal.
2. `movie-detail-first`: o usuario clica no card do filme. O detalhe abre com Assistir e o coracao, e nada toca ate clicar em Assistir.
3. `card-heart`: hover ou foco no card mostra o coracao. Clique, Enter ou Espaco favorita sem abrir o filme, e o grupo Favoritos atualiza a contagem.
4. `player-auto`: um item toca no Video.js. Se o formato falhar, o app troca sozinho para o MPV embutido dentro da janela e lembra a troca para aquela lista e extensao; o proximo arquivo igual ja abre no MPV embutido.
5. `external-off`: em Configuracoes > Reprodutor, VLC e MPV externo nao aparecem, e a chave "Players externos" desligada os traz de volta.
6. `epg-daily`: abrir o app duas vezes no mesmo dia nao inicia importacao de EPG na segunda vez. Uma importacao interrompida so tenta de novo depois de 6 h.
7. `epg-filter`: importar uma fonte de 28 mil canais grava so os canais das listas do usuario.
8. `default-playlist`: o usuario marca "Abrir sempre esta lista" e reabre o app. A lista abre direto, e Filmes e Series aparecem no rail antes da lista inteira carregar.
9. `live-groups`: em "Todos os canais", a barra no topo da lista mostra Favoritos, Todos e os grupos; a selecao filtra a lista ao lado do player. Voltar mantem o grupo e a rolagem.
10. `global-fav-tabs`: `/workspace/global-favorites?tipo=movie` abre direto em Filmes; trocar o seletor atualiza a query.
11. `error-journal`: um erro no main, num worker ou no renderer vira uma linha JSON redigida em `errors.jsonl`.

Estados visuais por componente (skeleton / empty / error / loading):

- Coracao: estado otimista durante a espera, com `aria-busy`. Erro: volta ao estado anterior e mostra o aviso existente.
- Card: coracao oculto ate hover ou foco; sempre visivel quando ja e favorito.
- Detalhe do filme: skeleton do poster existente; erro de reproducao dentro do detalhe (PLAN-008).
- Ao vivo: skeleton da lista existente. Empty: "Nenhum favorito ainda" no grupo Favoritos vazio.
- Favoritos globais: empty state por aba.

## Componentes ausentes

- Journal de erros (escritor no main, ponte para workers e renderer, rotacao).
- Politica de nova tentativa para escrita no worker de banco.
- Botao de coracao do card.
- Modo "Automatico" do reprodutor e a regra por tipo e formato.
- Chave "Players externos" e a migracao do player salvo.
- Politica de frescor do EPG com marca de tentativa.
- Filtro de canais do EPG pelas listas.
- Marca de playlist padrao.
- Barra de grupos do ao vivo.
- Abas dos favoritos globais.

## Aderência à Stack

- **Dados consumidos**: `favorites`, `playlists.favorites`, `app_state` (marcas de EPG e playlist padrao), `epg_channel_sources`, `epg_programs`, retrato do PLAN-009, configuracoes (`settings-store`).
- **Padrão de fetching**: IPC para o worker de banco e para o worker do EPG; nada de SQLite no main nem no renderer.
- **Auth requerida**: nao; o bloqueio parental continua aplicado no catalogo e no ao vivo.
- **Restrições aplicáveis**: logs redigidos (AGENTS.md); migracao de configuracao unica e idempotente; limite de 400 linhas sem crescer a baseline; dados sinteticos nos testes; nota em `.changes/`; nenhum dado da lista paga em commit, teste ou log.

## Fluxo de navegação

- Clique no card de filme → `vod/play` mostra o detalhe sem tocar → Assistir toca no mesmo lugar.
- Abertura do app com playlist padrao → `/workspace/playlists/:id/<ultima secao>`, sem passar pelo dashboard.
- "Todos os canais" → `?group=<nome>|__favorites__` na URL atual do player.
- Favoritos globais → `?tipo=live|movie|series`.

## Fluxo de dados

```
erro (main | worker | renderer) --> redactSensitiveData --> errors.jsonl (rotacao 3 x 2 MB)
coracao --> otimista --> IPC --> worker: tentativa (busy_timeout 250 ms, immediate) --> SQLITE_BUSY? -- sim --> setTimeout (backoff, ate 60 s) --> nova tentativa
                                                                                              -- nao --> commit --> snapshot depois do commit
play(item) --> effectivePlayer: Automatico? -- sim --> <lista>:<extensao> aprendido e runtime? -- sim --> MPV embutido
                                                                                              -- nao --> Video.js
                                         -- nao --> player escolhido (sem externos se a chave estiver desligada)
erro de formato no Video.js --> web-player-recovery-controller --> trocar 1x para MPV embutido --> aprender <lista>:<extensao>
abertura --> fontes EPG com mais de 24 h, e sem falha nas ultimas 6 h --> depois da pintura --> importar so canais das listas
```

## Plano de execução

1. **Journal de erros** (T-011-01): vem antes de tudo, para o resto ter diagnostico.
2. **Favorito com banco ocupado** (T-011-02), depende da 01.
3. **Filme abre o detalhe sem tocar** (T-011-03).
4. **Coracao no card** (T-011-04).
5. **EPG uma vez por dia** (T-011-08): adiantada pela medicao (a abertura com EPG chega a 3,35 GB).
6. **MPV embutido no instalador** (T-011-05).
7. **Reprodutor automatico** (T-011-06), depende da 01 e da 05.
8. **Players externos desligados** (T-011-07), depende da 06. Instalador intermediario.
9. **EPG so dos canais das listas** (T-011-09), depende da 08.
10. **Playlist padrao** (T-011-10), depende da 01 (diagnostico).
11. **Filtro de grupos no ao vivo** (T-011-11).
12. **Favoritos globais pela query** (T-011-12).
13. **Fechamento** (T-011-13): instalador e sessao monitorada com o usuario.

Um instalador intermediario sai depois da T-011-07 (oitava na ordem), para o usuario testar favorito, filme e player antes das tasks de EPG e de navegacao.

## Criterios de aceite

> Fonte unica: [`./checklist.md`](./checklist.md). Contratos tecnicos: [`./specs.md`](./specs.md).

## Backend pendings

| gap-key | Gap | Bypass frontend | Endpoint/Coleção esperada | ClickUp ID | Status | Bloqueia tasks |
|---------|-----|-----------------|---------------------------|------------|--------|----------------|

Nenhum: worker local.

## Knowledge mapped

- **Regras de negócio**: `docs/architecture/m3u-playlist-module.md`, `docs/architecture/sqlite-db-worker.md`, `docs/architecture/embedded-mpv-native.md`, `docs/architecture/player-controls-contract.md`, `docs/architecture/embedded-inline-playback.md`, `docs/development/electron-debugging.md`, `tools/embedded-mpv/README.md`.
- **Postman**: nao se aplica.
- **Stack ref**: `docs/stack.md` (local, `PENDENTE`).

## Tabela de regressão

- Favoritos de ao vivo, de filme e de serie (PLAN-008), a copia do JSON e o grupo Favoritos de Filmes e Series.
- Voltar mantendo categoria e rolagem; busca global abrindo filme em Filmes e episodio na serie.
- Autoplay de episodio e temporada (PLAN-007) no MPV embutido e no Video.js.
- Atomicidade do import do EPG (`epg-import-atomicity.spec.ts`) e a grade do canal ativo.
- Restaurar a ultima rota para quem nao marca playlist padrao.
- Xtream e Stalker com o modo Automatico (mesma regra por tipo).
- Journeys J1 a J5 e `renderer.initialBytes` sem regressao.

## Anti-padrões

- ❌ Logar URL de stream, credencial ou titulo bruto no journal.
- ❌ Aumentar o `busy_timeout` global em vez da nova tentativa por operacao (bloquearia a fila do worker).
- ❌ Quebrar a transacao unica do EPG para resolver o lock.
- ❌ Remover VLC e MPV externo do codigo: so escondem atras da chave, para manter o diff pequeno com o upstream.
- ❌ Criar script proprio de download da libmpv no lugar do pin.
- ❌ Crescer arquivos da baseline de linhas.
- ❌ Usar dados da lista paga em fixture, teste ou commit.

## Riscos & Rollback

- MPV embutido instavel no Windows do usuario (#1408 no upstream): o modo Automatico cai para Video.js quando o runtime falha; rollback e escolher Video.js no seletor.
- O pin da libmpv expira (retencao de 30 dias, pin de 2026-11-07): rodar `pnpm embedded-mpv:windows-runtime-pin:refresh -- --force` antes do build.
- A libmpv do mpv-winbuild nao traz CA: stream https falha no MPV embutido. A lista do usuario e toda `http:` (366.822 de 366.822), entao fica como limite registrado, e o Video.js continua tocando https.
- Smart App Control bloqueia o helper nao assinado; esta maquina esta com ele desligado (`VerifiedAndReputablePolicyState = 0`).
- Arquivos na baseline de linhas (`app.ts`, `effects.ts`, `video-player.component.ts`, `channel-list-container.component.ts`, `groups-view.component.ts`, `main.preload.ts`, `electron-api.interface.ts`) so recebem ligacao, sem crescer; a logica nova vai para modulos novos.
- O filtro do EPG esconde grade de canal com `tvg-id` diferente do nome: usar a mesma regra de casamento do app e desligar pela chave.
- Toolchain nativo ausente na maquina (node-gyp, MSVC): o build do addon falha e o plano registra o gap na T-011-05.
- Rollback geral: cada task e um merge `--no-ff`, revertido com `git revert -m 1 <merge>`; as chaves de configuracao (Automatico, Players externos, filtro do EPG e frescor) voltam ao comportamento de hoje.
