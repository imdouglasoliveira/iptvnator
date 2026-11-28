---
plan_id: PLAN-007-m3u-series-autoplay
checklist_schema: v3
manual_schema: v1
generated_at: 2026-11-26T23:30:00-03:00
---

# Checklist  -  Autoplay de series M3U e base do build proprio

> Fonte unica do criterio de aceite. Comandos rodam na worktree da task (ou na `local-build` no fechamento), em prioridade baixa e um por vez.

## Automatizavel

- [x] C-01 · Rodar `git merge-base --is-ancestor <sha> chore/local-build-m3u; echo $?` para 2b388ab4a (#2216), 83fe1e1da (upstream/master), 61cfc0243 (#2353) e 5912b5213 (#2112)
      → `0` nos quatro (hoje `1` no primeiro: a base tem 5ad92e6c3); se o PR andar, atualizar o SHA aqui antes de executar
- [x] C-02 · Rodar `pnpm run typecheck:ci` na worktree da base depois dos merges → exit 0
- [x] C-03 · Rodar `pnpm nx test playlist-m3u-feature-player --runInBand --testPathPatterns=m3u-series` → exit 0 com
      `m3u-series-autoplay.service.spec.ts` cobrindo: fim do episodio toca o seguinte; ultimo da temporada toca o 1o da seguinte;
      `seriesAutoplay=false` nao avanca; PIN cancelado nao toca; clique manual zera a sequencia
- [x] C-04 · Rodar `pnpm nx test electron-backend --runInBand --testPathPatterns=external-playback-ended` e `pnpm nx test playlist-m3u-feature-player --runInBand --testPathPatterns=m3u-series-external-positions` → exit 0 com casos:
      `stopped` com posicao >= duracao - 5 s emite 1 evento de fim; `stopped` no meio (usuario fechou) emite 0 (controle: no fim emite 1);
      canal ao vivo emite 0; posicao externa grava `playback_positions` do episodio
- [x] C-05 · Rodar `pnpm nx test electron-backend --runInBand --testPathPatterns=app-update` e
      `pnpm nx test services --runInBand --testPathPatterns=settings-store` → exit 0; com `appUpdateCheckOnStartup` falso o spy de
      `updater.checkForUpdates` no startup conta 0 chamadas (com verdadeiro, 1)
- [x] C-06 · Rodar `pnpm nx lint playlist-m3u-feature-player` e `pnpm nx lint electron-backend` → exit 0, sem aviso de limite de linhas nos arquivos novos [fechamento]
- [x] C-07 · Rodar `pnpm run release:notes:validate` → exit 0 com as notas novas de autoplay M3U/VLC e da checagem de atualizacao [fechamento]

## Automatizavel por agente

- [x] C-08 · Rodar `pnpm nx run electron-backend-e2e:e2e-ci--src/m3u-series-autoplay.e2e.ts --output-style=static` (servidor mock, 2 temporadas de videos curtos)
      → exit 0; o teste registra S01E02 tocando sozinho depois de S01E01 e S02E01 depois de S01E02 [fechamento]

## Visual gate

- [x] C-09 · Na rota da serie M3U do mock, deixar o episodio terminar → cartao "A seguir" mostra contagem e o rotulo `S01E02` antes de trocar (coberto pelo E2E m3u-series-autoplay)
- [ ] C-10 · Em Configuracoes, bloco de atualizacao → linha "Verificar atualizacoes ao iniciar" aparece desligada, ao lado de "Verificar agora"
- [ ] C-11 · Navegar ate o toggle novo so pelo teclado (Tab) e apertar Espaco → foco visivel no toggle e o estado alterna

## Manual

- [ ] C-12 · No app instalado do usuario, assistir um episodio de serie M3U ate o fim no player do app → o seguinte toca sozinho;
      no ultimo da temporada toca o 1o da seguinte [humano: credencial: lista paga so roda no app do usuario]
- [ ] C-13 · No app instalado com VLC como player, abrir um episodio e deixar terminar → o VLC passa ao seguinte e, de volta ao app,
      o episodio anterior aparece como assistido [humano: credencial: lista paga so roda no app do usuario]
- [ ] C-18 · No app instalado, escolher o player do app (Video.js) em Configuracoes e repetir o roteiro de C-12 → mesmo resultado [humano: credencial: lista paga so roda no app do usuario]

## Regressao

- [x] C-14 · Rodar `pnpm nx run web-e2e:e2e-ci--src/xtream-series-playback.e2e.ts --output-style=static` → exit 0 (autoplay Xtream intacto)
- [x] C-15 · Na serie M3U do mock, clicar num episodio com posicao salva → retoma no segundo salvo; "Reproduzir do inicio" comeca em 0 (coberto pelo E2E m3u-series-autoplay)
- [x] C-16 · Na serie M3U do mock com o grupo sob PIN, deixar o autoplay chegar no episodio bloqueado → dialogo de PIN aparece; cancelar → o player fica parado no fim do episodio anterior (coberto pelo E2E m3u-series-autoplay)
      (controle: com o grupo sem PIN, o mesmo roteiro toca o episodio seguinte)
- [x] C-17 · Rodar o E2E `vlc-series-autoplay.e2e.ts` no caso de canal ao vivo → o VLC sintetico recebe 1 `add` e nenhum outro depois do fim

## Nao e defeito

- Stream HLS de VOD sem `#EXT-X-ENDLIST` nao dispara o autoplay no player do app  -  o player nunca recebe `ended`.
- MPV externo (fora da janela) nao tem autoplay  -  sem canal de fim de episodio; fora do escopo.
- A sequencia nao tem limite nem "Ainda esta assistindo?"  -  decisao D-06, fica para #2245.
- O padrao do player nao muda neste plano  -  VLC como padrao vem com o modo leve (PLAN-009 tarefa 05).
