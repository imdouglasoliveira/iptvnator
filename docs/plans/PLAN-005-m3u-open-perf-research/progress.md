---
plan_id: PLAN-005-m3u-open-perf-research
fase: discovery
---

# Progress: PLAN-005 (discovery de performance, sem plano e sem execucao)

## Linha do tempo

- 12:20 briefing comum em discovery/briefing.md. Prompts e relatorios em E:/Github/monorepo-others/tmp/iptvnator/plan-005/.
- Trilhas: codex (rastreio no codigo, -s read-only) -> report-codex.md; opencode plan (mercado e boas praticas) -> report-opencode.md; opencode plan (opcoes de desenho, trilha que era do antigravity) -> report-design-opencode.md.
- antigravity (agy 1.5.16) falhou: "backend returned an empty conversation id" (tambem num teste simples). gemini CLI recusou: cliente nao suportado para Code Assist individual. Precisa de login/ajuste do usuario.
- 12:25 app do build local (d6fb709d9) aberto para o usuario, banco isolado em E:/Github/monorepo-others/tmp/iptvnator/app-usuario, lista importada como "Lista teste (380k)" (380.373 itens, 11,1 s). Trace IPC/DB ligado em app-usuario/main-trace.log (so ler agregado).

## Retomada

1. Ler os 3 relatorios, validar cada afirmacao contra o codigo, consolidar em discovery/README.md.
2. Medir com o trace do app-usuario (tempo por metodo IPC e operacao do worker na abertura).
3. Entregar overview ao usuario; plano so depois da escolha dele.

## Medicao M-01: linha do tempo da abertura (12:35, build d6fb709d9, banco isolado novo, lista real, so tempos)

| t (s) | evento |
|---:|---|
| 0,00 | clique na playlist |
| 0,08 | dbGetAppPlaylistJson start / DB_GET_APP_PLAYLIST dispatch |
| 3,02 | DB_GET_APP_PLAYLIST resolvido no worker (2.943 ms) |
| 3,67 | dbGetAppPlaylistJson success (3.587 ms) |
| 5,76 | getCurrentProgramsBatch start |
| 20,81 | getEpgChannelMetadata start |
| 35,80 | EPG worker: parse completo (1.797 canais, 119.990 programas) |
| 36,50 | getCurrentProgramsBatch success (15.295 ms); getEpgChannelMetadata success (30.256 ms) |
| 37,10 | fetchEpg success (42.266 ms) e PRIMEIRO CANAL VISIVEL |
| 39,75 | segundo getCurrentProgramsBatch start; sem resposta ate 107 s (> 67 s) |

Leitura: a playlist chega ao renderer em 3,7 s. O primeiro canal so aparece quando as consultas de EPG (programa atual e metadata dos ids) respondem, e elas so respondem depois que o download e o parse do EPG terminam (35,8 s). A espera restante e o EPG no caminho critico da primeira pintura, nao a playlist.

- 12:50 codex concluiu (report-codex.md, 34 KB). Discovery consolidado em discovery/README.md (F-10..F-16, B-01..B-07, medicoes M-02..M-04 pendentes).
- 12:55 agy funciona com `--new-project` (sem ele: "empty conversation id"). Trilha nova do antigravity: validar F-10..F-13, achar o que segura a primeira pintura, desenhar B-01/B-02/B-03 -> report-agy.md.
- Usuario esta testando o app (uma instancia, porta 9337). Nao abrir outra instancia ate ele fechar; M-02/M-03 esperam.
- 13:05 agy headless sem saida duas vezes: precisa da permissao "command" e o allow-rule `command(<bin>)` nao bastou; `--dangerously-skip-permissions` bloqueado pelo classificador do Claude Code. Trilha de validacao foi para um segundo codex (-s read-only) -> report-codex2.md.
- 13:20 codex2 (revisor) e opencode mercado concluidos; consolidados no discovery/README.md. Falta o opencode de desenho. M-02 desenhada, espera o usuario fechar o app.
- 13:45 monitor M-05 (10 min) concluido: renderer congela ~90 s depois de cada resposta de EPG (objeto com uma chave por canal, null incluso) e o video trava junto. Registrado no discovery/README.md. Segundo monitor de 25 min rodando (playback-monitor-2.json).
- 13:50 usuario pediu monitoramento continuo da reproducao. Rodando: playback-monitor-2.json (video, renderer, RTT, EPG; 25 min) e network-monitor.json (rede do player por CDP: tempo, tamanho, status, host anonimizado h1/h2; erros de console redigidos; 40 min). Scripts no scratchpad: monitor-playback.cjs, monitor-network.cjs, analyze-playback.cjs.
- 14:05 RESULTADOS.md (antes/depois) criado; snapshot de docs/plans publicado no fork: branch docs/resultados-performance (commit 2093586b9, worktree worktrees/iptvnator/docs-resultados). Caminho temporario com usuario do Windows trocado por <temp>; varredura de credenciais/hosts do info.md: 0 vazamentos (3 falsos positivos de parametros genericos).
- 14:10 Triagem de PRs abertos do upstream delegada: codex A (2216, 2319, 2256, 2217) -> report-prs-codex.md; opencode (2200, 2336, 2341, 1201, 1164, 2344, 2338 + erro de decodificacao mpegts) -> report-prs-opencode.md; codex C (o que o app grava sobre falhas de reproducao, modelo transitoria x persistente) -> report-errors-codex.md. Diffs em tmp/iptvnator/plan-005/upstream-prs/.
- Erro relatado: media-decode-error, engine mpegts, player videojs, stage loader, container ts, avc1.64001f/mp4a.40.2, depois de tocar normalmente.
- 14:25 memoria do app aberto (lista 380k, ~1 h de uso, reproduzindo): renderer 1.895 MB, main 1.659 MB, GPU 197 MB, audio 104 MB, rede 61 MB; total 3.915 MB (working set). Usuario pediu para fechar o app ao fim do monitoramento; fecho depois do perfil do renderer (5 min).
- 14:35 perfil do renderer (5 min): 93 s ocupado, 87 s nativo sob database-electron.service. Trace: 11 dbUpsertAppPlaylist de 25-31 s. Causa dos congelamentos de ~90 s: historyMutation/favoriteMutation regravam o documento inteiro pelo contextBridge. App fechado a pedido do usuario (taskkill /T /F). Harness do PR 2216 rodando com a lista real -> pr2216-real-result.json.

## Observacoes do usuario (14:45)
- O travamento acontece mesmo sem favoritar e sem trocar de canal: basta deixar um canal tocando. A causa "historyMutation/favoriteMutation" explica parte, nao tudo.
- EPG: carregar so o programa do canal ativo (ao vivo: so o canal tocando; trocou, consulta o novo). Quase ninguem usa o guia completo.
- Trazer o PR 2216 (ao vivo/filmes/series) para o fork e testar com a lista; mandar ao PR as correcoes que a lista mostrar.
- Pedido: rever se algum outro PR upstream da para absorver.
- Pedido: medicao controlada de 5 a 10 min, um canal so, sem acao do usuario, com o computador livre (so dois VS Code abertos), antes de planejar.
- 14:55 comentario com os numeros agregados da lista real postado no PR upstream #2216 (issuecomment-7139648832; texto em discovery/fontes/pr2216-comentario-upstream.md). Classificador e catalogo de series ja sao computed preguicosos; sugestao so como dado (5 filmes com codigo de episodio).
- 14:50 merge do PR 2216 sobre o master do fork: 5 conflitos (mudancas do upstream depois da base c76a60991, nao das nossas branches). Worktree worktrees/iptvnator/merge-2216, branch chore/merge-pr-2216, merge --no-commit; codex resolvendo os conflitos -> report-merge-2216.md. Decisao: levar ao master do fork e a chore/local-build-m3u; NAO nas branches que viram PR upstream (fix/playlist-slow-m3u-download e o PR #2347 aberto; perf/*), para nao misturar 197 arquivos do 2216 nesses PRs.
- 14:47 medicao controlada M-09 rodando (8 min, um canal, sem interacao; perfis de CPU do renderer e do main; trace com horario; rede/console) -> controlled-run.json.
- 14:58 M-09: o clique automatico nao abriu o canal; o usuario abriu um canal favoritado a mao durante a janela (conta como "tocar um favorito"). Proxima rodada M-10: o usuario clica num canal ao vivo NAO favoritado; script controlled-run-manual.cjs espera o video tocar e mede 8 min.
- 15:00 codex resolveu os 5 conflitos do merge 2216 (report-merge-2216.md); revisei os diffs: estado vazio do kit com `[description]="emptyHint()"`, condicao do groups-view com `!hasManageableGroups()`, SCSS antigo removido como no master, unified-collection com NotificationService/StateView + abertura de filme/episodio. Inputs usados existem. Arquivos em stage, merge sem commit. Falta: pnpm install na worktree, typecheck e testes dos projetos afetados (depois da medicao M-10, para nao disputar CPU), commit do merge, master do fork, merge na chore/local-build-m3u e make do instalador.
- 15:05 usuario: PRs upstream que trazem outras melhorias tambem podem entrar no build do app (chore/local-build-m3u), nao so os que atacam gargalo. Dry-run de merge contra o master do fork: #2256 0 conflitos, #2200 0, #2336 0, #2319 1, #2217 3. Proposta: entrar no build #2216 + #2256 + #2200 + #2336; segurar #2319 (mais consulta de EPG por nome no main) e #2217 (refresh Xtream no startup) ate a mudanca de EPG so do canal ativo. Aguardando relatorio opencode dos PRs de reproducao.
- 14:52 decisao do usuario: #2319 e #2217 tambem entram no build; a correcao "EPG so do canal ativo" vem por cima e depois vira sugestao nos PRs deles. Sobre #2217: atualizar canais ao vivo no startup nao faz sentido (nenhum canal aberto); atualizar quando o usuario abre a lista ou clica num canal ao vivo. Build alvo: 2216 + 2256 + 2200 + 2336 + 2319 + 2217.
- 14:51 durante a M-09 o canal favoritado tocou, caiu e mostrou de novo "could not decode" (avc1.640029, mp4a.40.2); capturado pela medicao em curso.
- 15:00 M-09 analisada: dois congelamentos de 110 s e 98 s, cada um e a copia do dbUpsertAppPlaylist (historico de recentes) pelo contextBridge; queda do stream 1,4 s depois do primeiro. EPG sem papel nesta rodada. Registrado no discovery/README.md.
- 15:10 M-10: o usuario tocou um canal ao vivo nao favoritado; o app inteiro travou e ele fechou a janela. Processos que sobraram e o script encerrados (taskkill /F /T). Sem perfil salvo (o renderer travado nao devolve o perfil). Comportamento igual ao M-09: um clique em canal basta para congelar (gravacao de recentes regravando a playlist).
- 15:15 usuario escolheu a opcao 2: corrigir primeiro (recentes/favoritos sem regravar a playlist e o resto da lista) e gerar um instalador unico com tudo. Proximo plano: PLAN-006.
- 15:20 branch chore/merge-pr-2216 (worktree merge-2216): merges commitados de #2216 (b48b13355), #2256 (0bb3091e0), #2200 (fb4b9a3c4), #2336 (7469d0db3), #2319 (conflito em 1 spec resolvido pelo codex). #2217 em andamento: 3 conflitos (m3u-state actions/reducer, xtream with-favorites) com o codex. Sem pnpm install, typecheck ou testes ainda.
- 15:30 #2217 mesclado (54de0c2c6): 3 conflitos resolvidos pelo codex + app.component/xtream-startup-refresh adaptados ao NotificationService (conferido: error(key) existe). Branch chore/merge-pr-2216 com os 6 PRs, sem pendencias. pnpm install rodando nela (merge-2216-install.log). Desenho do PLAN-006 (C-1 recentes/favoritos sem regravar, C-2 upsert como JSON, C-3 reconexao mpegts, C-4 EPG so do canal ativo, C-5 refresh do #2217 no uso) delegado ao codex -> report-plan006-design.md.
