---
plan_id: PLAN-009-m3u-carga-fase1
checklist_schema: v3
manual_schema: v1
generated_at: 2026-11-27T00:30:00-03:00
---

# Checklist  -  Carregamento M3U, fase 1

> Fonte unica do criterio de aceite. Comandos na worktree da task (ou na `local-build` no fechamento), em prioridade baixa e um por vez.

## Automatizavel

- [ ] C-01 · Rodar `pnpm nx run electron-backend-e2e:test-performance-harness` e `pnpm run typecheck:spec electron-backend-e2e` → exit 0 com os specs do probe e do record do J5 `open-m3u`
- [ ] C-02 · Rodar `pnpm nx test database --runInBand --testPathPatterns=m3u-catalog-snapshots.schema` → exit 0; a tabela nasce em banco novo e em schema historico (fixture `v019-schema.sql` ou equivalente), e o upgrade rodado 2 vezes nao falha
- [ ] C-03 · Rodar `pnpm nx test electron-backend --runInBand --testPathPatterns=m3u-catalog-snapshot` e `pnpm nx test m3u-state --runInBand --testPathPatterns=m3u-catalog` → exit 0 com casos:
      retrato gravado por cada um dos 4 escritores; escrita so de metadados nao invalida o retrato; `classifierVersion` diferente invalida;
      canal `radio="true"` aparece na lista ao vivo pelo retrato; renderer com retrato valido faz 0 chamadas a `buildM3uCatalogIndex` (hoje 1 por abertura); kill switch → 0 leituras do retrato
- [ ] C-04 · Rodar `pnpm nx test playlist-m3u-feature-player --runInBand --testPathPatterns=m3u-priority-open` e `pnpm nx test electron-backend --runInBand --testPathPatterns=m3u-favorites-snapshot` → exit 0;
      favoritos pintados a partir do retrato de favoritos antes do pedido do documento (ordem dos eventos); retrato de favoritos atualizado ao alternar um favorito (contagem 3 → 4)
      `startupBehavior` salvo como `FirstView` e nunca alterado → vira `RestoreLastView` uma vez (controle: alterado pelo usuario → fica)
- [ ] C-05 · Rodar `pnpm nx test electron-backend --runInBand --testPathPatterns="m3u-refresh-state|playlist-auto-update|playlist.events"` → exit 0 com casos:
      304 → resultado `unchanged`, 0 parses e 0 gravacoes (hoje 1 e 1); corpo com hash igual → `unchanged`; corpo diferente → 1 parse; lista mudada por outra via → estado descartado; falha → `nextCheckAt` 180 s depois
- [ ] C-06 · Rodar `pnpm nx test services --runInBand --testPathPatterns="low-end|settings-store"` e `pnpm nx test electron-backend --runInBand --testPathPatterns=low-end` → exit 0;
      4 GB ou 2 nucleos com `auto` → modo efetivo ligado; 8 GB e 4 nucleos → desligado; `on`/`off` vencem a deteccao
      com modo leve efetivo e VLC instalado, `player` vira `vlc` uma vez (`lowEndPlayerMigrated`); trocar de volta depois e respeitado (controle: modo leve off nao migra)
- [ ] C-07 · Rodar `pnpm nx lint electron-backend`, `pnpm nx lint m3u-state` e `pnpm nx lint web` → exit 0 sem aviso de limite de linhas [fechamento]
- [ ] C-08 · Rodar `pnpm run release:notes:validate` → exit 0 com a nota da fase 1 [fechamento]

## Automatizavel por agente

- [ ] C-09 · Rodar `IPTVNATOR_JOURNEY_OPEN_M3U=1 pnpm nx run electron-backend-e2e:journeys-open-m3u` antes e depois (5 medidas + 1 aquecimento; no depois, perfil com retratos ja gravados)
      → tabela no `progress.md` com p50 de clique ate o primeiro favorito, clique ate a lista completa e `renderer.catalogBuildsOnOpen` (hoje 1, depois 0); o p50 ate o primeiro favorito cai, senao o contador fica declarado so como guarda [fechamento]
- [ ] C-10 · Rodar `pnpm nx run electron-backend-e2e:e2e-ci--src/playlist-auto-refresh.e2e.ts --output-style=static` → exit 0 (atualizacao automatica intacta)

## Visual gate

- [ ] C-11 · Abrir a lista sintetica de 380k com 3 favoritos ao vivo → os 3 favoritos aparecem com skeleton nos grupos antes da lista inteira
- [ ] C-12 · Configuracoes > Aparencia → "Modo leve" com Automatico/Ligado/Desligado; escolher Ligado → cards sem desfoque e sem imagem de fundo no detalhe
- [ ] C-13 · Navegar ate "Modo leve" so pelo teclado e trocar a opcao com as setas → foco visivel e a interface muda na hora
- [ ] C-14 · Atualizar a lista do mock sem mudar o arquivo → notificacao "Lista sem mudancas"

## Manual

- [ ] C-15 · No notebook do usuario (N4020), instalar o build e abrir a lista → modo leve ligado sozinho e favoritos aparecem antes da lista inteira
      [humano: credencial: lista paga e maquina do usuario]

## Regressao

- [ ] C-16 · Rodar `IPTVNATOR_PERF_M3U_CATALOG=1 pnpm nx run electron-backend-e2e:benchmark-m3u-import` antes e depois → tempo de import do cenario de 380k no depois ate 1,5x o do antes (registrado no `progress.md`)
- [ ] C-17 · Rodar `pnpm nx build web && pnpm run perf:initial-bytes:check` e `node tools/performance/check-journey-ratchet.mjs --summary <saida dos journeys J1-J4>` → exit 0 nos dois [fechamento]
- [ ] C-18 · Abrir uma lista so ao vivo do mock com modo leve `off` → mesma interface e mesmo trilho de hoje (sem Filmes/Series)

## Nao e defeito

- O documento inteiro ainda e lido na abertura  -  fim disso e a fase 2 (PLAN-010).
- Com 304 a lista nao e conferida por hash  -  o download completo forcado a cada 7 dias cobre servidor com validador errado.
- Em modo leve as transicoes sao instantaneas  -  intencional.
