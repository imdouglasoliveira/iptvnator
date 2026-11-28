---
plan_id: PLAN-011-m3u-experiencia-uso
checklist_schema: v3
manual_schema: v1
generated_at: 2026-11-28T14:00:00-03:00
---

# Checklist - Experiencia de uso M3U no build do usuario

> Fonte unica do criterio de aceite. Comandos na worktree da task, ou na worktree da integracao no fechamento, um por vez, pelo `pesado.mjs`.

## Automatizavel

- [ ] C-01 · Rodar `pnpm nx test electron-backend --runInBand --testPathPatterns=error-journal` → exit 0 com estes casos:
      - Erro do main, de worker e do renderer vira 1 linha JSON cada.
      - Uma URL sintetica com credencial sai redigida (controle: sem a redacao, o teste falha).
      - O arquivo gira em 2 MB e mantem 3 arquivos.
      - 500 erros em 1 minuto gravam 200 linhas e 1 linha `journal-throttled`.
- [ ] C-02 · Rodar `pnpm nx test electron-backend --runInBand --testPathPatterns=busy-retry --testPathPatterns=m3u-catalog-favorites` → exit 0 com estes casos:
      - Outro `worker_thread` segura `BEGIN IMMEDIATE` por 1,5 s e o orcamento injetado e de 3 s: o favorito grava (com `busy_timeout` de 5 s e sem nova tentativa, o mesmo cenario com 6 s falha).
      - Lock segurado alem do orcamento: falha com `retried > 0`.
      - Uma leitura enviada ao worker durante a espera responde antes do fim da espera.
      - O snapshot roda depois do commit, e a transacao do favorito nao le o payload (lista sintetica de 50 mil itens).
- [ ] C-03 · Rodar `pnpm nx test playlist-m3u-feature-player --runInBand --testPathPatterns=video-player-movie-gate --testPathPatterns=m3u-vod-detail` e `pnpm nx test m3u-state --runInBand --testPathPatterns=effects` → exit 0. O detalhe monta parado e nenhum player inicia antes de Assistir (hoje inicia); o despacho do filme aberto no detalhe nao leva `startPlayback`; Assistir inicia o player escolhido.
- [ ] C-04 · Rodar `pnpm nx test playlist-m3u-feature-player --runInBand --testPathPatterns=m3u-catalog-route --testPathPatterns=m3u-catalog-favorite-ids` e `pnpm nx test portal-shared-ui --runInBand --testPathPatterns=grid-list` → exit 0:
      - Sem `favoriteIds`, o grid renderiza igual a hoje (Xtream e Stalker).
      - O clique no coracao do card grava com tipo e `stableId` corretos e nao navega.
      - Enter e Espaco no coracao focado fazem o mesmo.
      - O coracao fica visivel quando o item e favorito.
- [ ] C-05 · Rodar `pnpm embedded-mpv:windows-runtime-pin:check`, `pnpm embedded-mpv:stage-runtime:windows-archive`, `pnpm nx run electron-backend:build-embedded-mpv` e `pnpm nx run electron-backend:make --arch=x64 --publishPolicy=never --parallel=1` → exit 0 nos quatro. Depois disso:
      - Existe `apps/electron-backend/native/build/Release/embedded_mpv.node`.
      - O pacote gerado nao contem `embedded-mpv-unavailable.txt` e tem a DLL referenciada pelo PE import do helper.
- [ ] C-06 · Rodar `pnpm nx test services --runInBand --testPathPatterns=auto-player --testPathPatterns=settings-store`, `pnpm nx test playback-util --runInBand --testPathPatterns=playback-recommendation` e `pnpm nx test ui-playback --runInBand --testPathPatterns=web-player-recovery` → exit 0:
      - A tabela de `resolveAutoPlayer` cobre formato aprendido e nao aprendido, com e sem runtime.
      - Com Automatico, um erro de codec no Video.js troca uma vez para o MPV embutido e ensina `<lista>:<extensao>`; o proximo arquivo igual ja abre no MPV embutido; erro de rede nao ensina.
- [ ] C-07 · Rodar `pnpm nx test web --runInBand --testPathPatterns=settings`, `pnpm nx test services --runInBand --testPathPatterns=low-end-mode --testPathPatterns=runtime-capabilities` e `pnpm nx test workspace-shell-feature --runInBand --testPathPatterns=workspace-player-commands` → exit 0:
      - Com a chave de externos desligada, VLC e MPV externo nao aparecem; ligada, aparecem.
      - `supportsManagedExternalPlayers` fica falso com a chave desligada, e os menus "Abrir no MPV/VLC" e o command palette somem.
      - A migracao troca `vlc` por `auto` uma vez, com a marca nas settings, e rodar 2 vezes nao altera de novo.
      - O modo leve nao define mais VLC.
- [ ] C-08 · Rodar `pnpm nx test electron-backend --runInBand --testPathPatterns=epg-fetch` e `pnpm nx test web --runInBand --testPathPatterns=app.component` → exit 0:
      - Uma fonte de 13 h nao importa com 24 h configurado (hoje importa).
      - Uma tentativa com falha ha 2 h nao repete, e ha 7 h repete.
      - A importacao so comeca depois do sinal de lista aberta.
- [ ] C-09 · Rodar `pnpm nx test electron-backend --runInBand --testPathPatterns=epg-channel-filter --testPathPatterns=epg-import-atomicity` → exit 0:
      - De uma fonte sintetica de 1000 canais, 10 estao na lista (por `tvg.id`, `tvg.name` ou `name`) e 1 so por mapeamento manual; os 11 sao gravados.
      - Com a chave desligada, os 1000 sao gravados.
      - A atomicidade continua.
- [ ] C-10 · Rodar `pnpm nx test workspace-shell-util --runInBand --testPathPatterns=workspace-startup-preferences` → exit 0:
      - Com a playlist padrao marcada, a rota inicial e a dessa lista.
      - Com a lista excluida, a marca e limpa e vale a regra atual.
      - O rail mostra Filmes e Series pelas secoes lembradas antes da lista carregar (`pnpm nx test m3u-state --runInBand --testPathPatterns=m3u-catalog-index`).
- [ ] C-11 · Rodar `pnpm nx test components --runInBand --testPathPatterns=live-group-filter --testPathPatterns=all-channels-view --testPathPatterns=channel-list-container` → exit 0:
      - O filtro Favoritos mostra so favoritos.
      - Selecionar um grupo filtra a lista.
      - O grupo vai para `?group=` e Voltar restaura grupo e rolagem.
      - A visao "Grupos" segue igual a hoje.
- [ ] C-12 · Rodar `pnpm nx test portal-shared-ui --runInBand --testPathPatterns=unified-collection` → exit 0: `?tipo=movie` abre em Filmes, trocar o seletor atualiza a query, e query invalida cai em Ao vivo.
- [ ] C-13 · Rodar `pnpm run typecheck:ci` e `pnpm nx lint` em electron-backend, web, services, components, playback-util, ui-playback, portal-shared-ui, m3u-state, playlist-m3u-feature-player e workspace-shell-feature → exit 0, sem aviso de limite de linhas [fechamento]
- [ ] C-14 · Rodar `pnpm run release:notes:validate` → exit 0 com as notas do plano [fechamento]

## Automatizavel por agente

- [ ] C-15 · Rodar `pnpm nx run electron-backend-e2e:e2e-ci--src/favorites.e2e.ts --output-style=static` e um E2E novo `m3u-favorite-during-epg.e2e.ts` (XMLTV sintetico grande gerado no proprio teste e servido localmente, favorito durante o commit) → exit 0 nos dois [fechamento]

## Visual gate

- [ ] C-16 · No app instalado (CDP 9223), passar o mouse ou o foco num card de filme, clicar no coracao e depois no card → coracao aparece e marca sem navegar; o card abre o detalhe sem tocar, com o coracao marcado
- [ ] C-17 · Abrir Configuracoes > Reproducao no app instalado → Automatico selecionado, MPV embutido disponivel, sem VLC e sem MPV externo, chave "Players externos" desligada
- [ ] C-18 · Navegar Ao vivo so pelo teclado (Tab ate a barra de grupos, setas, Tab ate a lista) → o grupo troca com as setas e o foco segue na lista sem pular

## Manual

- [ ] C-19 · No notebook do usuario, com o EPG importando, favoritar uma serie e um filme e tocar um episodio curto → os dois favoritos gravam sem erro, o episodio toca no Video.js, um arquivo de formato que o Video.js nao toca troca sozinho para o MPV embutido dentro da janela, e o RSS do monitor fica no `progress.md` [humano: credencial: lista paga e maquina do usuario]
- [ ] C-20 · No notebook do usuario, abrir o app duas vezes no mesmo dia com a playlist padrao marcada → a segunda abertura nao importa EPG, a lista abre direto com Filmes e Series no rail e `errors.jsonl` existe sem dado sensivel [humano: credencial: lista paga e maquina do usuario]

## Regressao

- [ ] C-21 · Rodar `pnpm nx run electron-backend-e2e:e2e-ci--src/playlist-auto-refresh.e2e.ts --output-style=static` → exit 0 [fechamento]
- [ ] C-22 · Rodar `pnpm nx test playlist-m3u-feature-player --runInBand` e `pnpm nx test m3u-state --runInBand` → exit 0, com o PLAN-007 (autoplay) e o PLAN-008 (favoritos, voltar com categoria) verdes [fechamento]
- [ ] C-23 · Rodar `pnpm nx build web && pnpm run perf:initial-bytes:check` → exit 0 [fechamento]
- [ ] C-24 · Rodar `pnpm run i18n:validate` → exit 0, com as chaves novas nas 20 linguas [fechamento]

## Nao e defeito

- Stream https nao toca no MPV embutido: a libmpv do mpv-winbuild nao traz CA. A lista do usuario e toda http, e o Video.js segue tocando https.
- O favorito pode demorar ate 60 s para confirmar durante a importacao do EPG. O coracao ja aparece marcado, e o atraso vem da espera pelo lock (D-02).
- A primeira abertura depois da atualizacao ainda importa as fontes vencidas. A regra de 24 h passa a valer da gravacao seguinte em diante (D-07).
- Canais sem `tvg-id` nem nome igual ao do XMLTV ficam sem grade com o filtro ligado. A chave desliga o filtro, e mapeamento manual mantem a grade (D-08).
- VLC e MPV externo nao aparecem no seletor. Estao escondidos pela chave, nao removidos (D-06).
