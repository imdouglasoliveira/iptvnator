---
plan_id: PLAN-010-m3u-canais-em-linhas
checklist_schema: v3
manual_schema: v1
generated_at: 2026-11-27T02:00:00-03:00
---

# Checklist  -  Canais M3U em linhas no SQLite

> Fonte unica do criterio de aceite. Comandos na worktree da task (ou na `local-build` no fechamento), em prioridade baixa e um por vez.

## Automatizavel

- [ ] C-01 · Rodar `pnpm nx test database --runInBand --testPathPatterns=m3u-entries.schema` → exit 0; tabelas, indices e triggers nascem em banco novo e em schema historico; upgrade 2x nao falha
- [ ] C-02 · Rodar `pnpm nx test m3u-utils --runInBand --testPathPatterns=m3u-entry-row` e `pnpm nx test electron-backend --runInBand --testPathPatterns=m3u-entries-writer` → exit 0 com casos:
      ida e volta do `Channel` sem perda (radio, catchup, drm, http, timeshift, epgParams); token rotativo mantem a chave;
      atualizacao com 1 alterado e 1 removido reescreve 1 e apaga 1 (hoje reescreveria N); escrita so de metadados reescreve 0 (controle: mudar 1 item reescreve 1)
- [ ] C-03 · Rodar `pnpm nx test electron-backend --runInBand --testPathPatterns=m3u-rows-backfill` → exit 0; interrompido em 50% retoma e termina com N linhas; com `complete` escreve 0 (controle: `pending` escreve N); parse do documento 1 vez por execucao
- [ ] C-04 · Rodar `pnpm nx test electron-backend --runInBand --testPathPatterns=m3u-entries-read` → exit 0; pagina com offset no meio do grupo devolve as linhas certas e `total`; grupos na ordem de primeira aparicao;
      grupo retido pelo bloqueio parental nao aparece (controle: desbloqueado aparece); pedido acima de 500 vira 500; vizinho anterior/proximo correto e `null` nas pontas
- [ ] C-05 · Rodar `pnpm nx test playlist-m3u-feature-player --runInBand --testPathPatterns="m3u-workspace-route-session|m3u-rows-open"` → exit 0; com `complete`, favoritos e ultima secao pintam antes de qualquer `dbGetAppPlaylistJson` (ordem dos eventos); com a chave `m3uRows` desligada, abre pelo documento
- [ ] C-06 · Rodar `pnpm nx test m3u-state --runInBand --testPathPatterns="m3u-catalog-rows|m3u-catalog"` → exit 0 com o catalogo lido das linhas (0 leituras do documento com `complete`; hoje 1)
- [ ] C-07 · Rodar `pnpm nx test electron-backend --runInBand --testPathPatterns="m3u-entries-search|m3u-global-search"` → exit 0; os casos do spec do #2353 dao o mesmo resultado pela FTS; termo de 2 letras cai para prefixo; ocultos excluidos
- [ ] C-08 · Rodar `pnpm nx test electron-backend --runInBand --testPathPatterns=m3u-diff-summary` e o spec do aviso no renderer → exit 0; atualizacao com 1 alterado e 1 removido devolve `{ changed: 1, removed: 1, added: 0 }` e o aviso mostra os dois numeros
- [ ] C-09 · Rodar `pnpm nx test components --runInBand --testPathPatterns="m3u-paged-channels|all-channels-view|groups-view"` → exit 0; pular para o meio de 60 mil itens pede so as paginas daquela regiao (2 pedidos, nao 150); nenhum pedido duplicado
- [ ] C-10 · Rodar `pnpm nx test m3u-state --runInBand --testPathPatterns=adjacent-channel` e `pnpm nx test playlist-m3u-feature-player --runInBand --testPathPatterns=video-player` → exit 0; zapping pelo banco devolve o mesmo canal que o array devolveria nos casos existentes
- [ ] C-11 · Rodar `pnpm nx test playlist-m3u-feature-player --runInBand --testPathPatterns="m3u-fullscreen-channel-list|m3u-workspace-route-session"` → exit 0; com `complete` e etapa B, 0 chamadas a `dbGetAppPlaylistJson` na sessao inteira (etapa A: 1, depois da pintura)
- [ ] C-12 · Rodar `pnpm nx lint electron-backend`, `pnpm nx lint components`, `pnpm nx lint m3u-state` e `pnpm nx lint playlist-m3u-feature-player` → exit 0 sem aviso de limite de linhas [fechamento]
- [ ] C-13 · Rodar `pnpm run release:notes:validate` → exit 0 com a nota da fase 2 [fechamento]

## Automatizavel por agente

- [ ] C-14 · Rodar `IPTVNATOR_JOURNEY_OPEN_M3U=1 pnpm nx run electron-backend-e2e:journeys-open-m3u` no fim do PLAN-009 (antes), no fim da etapa A e no fim da etapa B
      → tabela no `progress.md` com p50 ate o primeiro favorito e ate a lista completa; o p50 ate o primeiro favorito cai na etapa A em relacao ao antes [fechamento]
- [ ] C-15 · Rodar `pnpm nx run electron-backend-e2e:e2e-ci--src/m3u-rows.e2e.ts --output-style=static` (servidor sintetico) → exit 0; importa, converte, atualiza com 1 alterado, busca, favorita, faz zapping e reinicia o app; favoritos e posicoes continuam [fechamento]

## Visual gate

- [ ] C-16 · Abrir a lista sintetica de 380k convertida → favoritos e ultima secao aparecem; arrastar a barra da lista ate o meio de um grupo de 60 mil → skeleton so na regiao que ainda nao chegou
- [ ] C-17 · Abrir a lista existente na primeira vez apos a atualizacao → aviso "Otimizando a lista (NN%)" sem bloquear o uso
- [ ] C-18 · Navegar a lista paginada so pelo teclado (setas e PageDown) → foco segue nas linhas novas sem pular

## Manual

- [ ] C-19 · No notebook do usuario, instalar o build, esperar a conversao e reabrir a lista → abre mais rapido que na fase 1, rolagem e zapping sem travar
      [humano: credencial: lista paga e maquina do usuario]

## Regressao

- [ ] C-20 · Rodar `IPTVNATOR_PERF_M3U_CATALOG=1 pnpm nx run electron-backend-e2e:benchmark-m3u-import` → tempo de import no depois ate 1,5x o do antes (registrado no `progress.md`)
- [ ] C-21 · Rodar `pnpm nx run electron-backend-e2e:e2e-ci--src/playlist-auto-refresh.e2e.ts --output-style=static` e `pnpm nx run electron-backend-e2e:e2e-ci--src/favorites.e2e.ts --output-style=static` → exit 0 nos dois
- [ ] C-22 · Com "Lista em linhas" desligada em Configuracoes > Otimizacoes, abrir a lista convertida → abre pelo documento (1 chamada a `dbGetAppPlaylistJson`)
- [ ] C-23 · Excluir a lista sintetica → `SELECT COUNT(*) FROM m3u_entries WHERE playlist_id = ?` devolve 0 (antes 380000)
- [ ] C-24 · Rodar `pnpm nx build web && pnpm run perf:initial-bytes:check` → exit 0 [fechamento]

## Nao e defeito

- O documento continua sendo gravado e o banco cresce  -  escrita dupla ate a remocao da chave (D-02).
- Primeira abertura apos a atualizacao ainda usa o documento  -  conversao em segundo plano (D-06).
- Na etapa A a lista inteira ainda carrega depois da pintura  -  ao vivo e zapping so saem dela na etapa B (D-09).
