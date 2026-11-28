---
plan_id: PLAN-008-m3u-favoritos-por-tipo
checklist_schema: v3
manual_schema: v1
generated_at: 2026-11-26T23:50:00-03:00
---

# Checklist  -  Favoritos M3U por tipo

> Fonte unica do criterio de aceite. Comandos na worktree da task (ou na `local-build` no fechamento), em prioridade baixa e um por vez.

## Automatizavel

- [ ] C-01 · Rodar `pnpm nx test electron-backend --runInBand --testPathPatterns=m3u-catalog-favorites` → exit 0 com casos: upsert de serie e de filme
      com `content_id` NULL; segunda gravacao igual nao duplica (1 linha); desfavoritar apaga a linha e a URL de filme do JSON;
      copia do JSON rodada 2 vezes gera as mesmas linhas e o JSON mantem as URLs (contagem igual antes e depois)
- [ ] C-02 · Rodar `pnpm nx test electron-backend --runInBand --testPathPatterns=m3u-catalog-favorites-migrated` (spec sqlite no padrao de `m3u-activity.sqlite.spec.ts`) → exit 0: banco migrado com linha M3U (`content_id` NULL) sobrevive a `ensureDurableFavorites` e a reabertura; copia rodada 2x mantem a contagem (controle: banco sem a marca copia N)
- [ ] C-03 · Rodar `pnpm nx test portal-shared-data-access --runInBand --testPathPatterns=unified-favorites` e `pnpm nx test workspace-dashboard-data-access --runInBand --testPathPatterns=dashboard-data` → exit 0 com casos:
      linha de playlist M3U vira item `sourceType: m3u` (0 chamadas ao mapeador Xtream; hoje 1 por linha); remover e limpar pela pagina apagam a linha e a entrada do JSON (contagem 1 → 0);
      ordem salva grava `position` da linha M3U; com bloqueio parental, item de grupo retido some e o de grupo livre aparece; rail do dashboard mostra a serie M3U com rota de serie
- [ ] C-04 · Rodar `pnpm nx test playlist-m3u-feature-player --runInBand --testPathPatterns="m3u-catalog|m3u-series-detail|m3u-vod-detail"` → exit 0 com casos:
      grupo "Favoritos" e o primeiro item e filtra a grade; selecionado na abertura so com itens (controle: sem itens, seleciona o primeiro grupo do provedor);
      coracao da serie alterna; filme grava pela operacao nova, na tabela e no JSON
      grupo "Favoritos" e o primeiro item e filtra a grade; coracao da serie alterna; filme grava pela operacao nova (0 despachos de `updateFavorites` para filme)
- [ ] C-05 · Rodar `pnpm nx test m3u-state --runInBand --testPathPatterns=m3u-catalog-index` e `pnpm nx test workspace-shell-feature --runInBand --testPathPatterns=workspace-shell-route-state`
      → exit 0 com casos: secoes lembradas lidas do `localStorage` antes do indice; lista so ao vivo grava `{movies:false, series:false}`
- [ ] C-06 · Rodar `pnpm nx lint playlist-m3u-feature-player`, `pnpm nx lint portal-shared-data-access` e `pnpm nx lint electron-backend` → exit 0 sem aviso de limite de linhas [fechamento]
- [ ] C-07 · Rodar `pnpm run release:notes:validate` → exit 0 com a nota de favoritos M3U por tipo [fechamento]

## Automatizavel por agente

- [ ] C-08 · Rodar `pnpm nx run electron-backend-e2e:e2e-ci--src/m3u-favorites-by-type.e2e.ts --output-style=static` (mock com filmes e 2 series)
      → exit 0; o teste favorita 1 serie e 1 filme, ve "Favoritos" com 1 item em cada secao, ve as abas Filmes e Series na pagina Favoritos
      e, depois de reiniciar o app, ve Filmes e Series no trilho antes da lista terminar de carregar [fechamento]

## Visual gate

- [ ] C-09 · Na secao Series do mock, olhar a lista de grupos → "Favoritos" e o primeiro item, com contagem, no mesmo estilo de um grupo
- [ ] C-10 · Na tela da serie do mock, clicar no coracao → icone preenchido; na pagina Favoritos, aba Series → card com titulo e poster; clicar no card → abre a tela da serie
- [ ] C-11 · Clicar em "Favoritos" sem nenhuma serie favorita → empty state "Nenhuma serie favorita" com a dica do coracao
- [ ] C-12 · Reiniciar o app e abrir o trilho logo em seguida → Filmes e Series aparecem antes de a lista terminar de carregar (skeleton da grade ja existe: `app-grid-list [isLoading]`)
- [ ] C-13 · Navegar a lista de grupos so pelo teclado ate "Favoritos" e apertar Enter → foco visivel e a grade filtra

## Manual

- [ ] C-14 · No app instalado do usuario, favoritar 2 series e 1 filme e usar "Favoritos" nas secoes → so os favoritados aparecem em cada secao
      [humano: credencial: lista paga so roda no app do usuario]
- [ ] C-15 · No app instalado, abrir a pagina Favoritos → aba Filmes → os filmes favoritados antes da atualizacao aparecem
      [humano: credencial: dados reais do usuario]

## Regressao

- [ ] C-16 · Rodar `pnpm nx run electron-backend-e2e:e2e-ci--src/favorites.e2e.ts --output-style=static` e o mesmo para `favorites-legacy.e2e.ts` → exit 0 nos dois (favoritos Xtream e legados intactos)
- [ ] C-17 · Favoritar um canal ao vivo M3U do mock → aparece na aba Ao vivo e continua gravado no JSON `playlists.favorites` (1 URL a mais)
- [ ] C-18 · Excluir a playlist M3U do mock com favoritos de serie → linhas dela somem da tabela `favorites` (contagem 0; antes 2)
- [ ] C-19 · Abrir uma lista so de canais ao vivo do mock → trilho sem Filmes e Series, como hoje

## Nao e defeito

- Episodio favoritado solto continua como card de episodio na aba Series  -  OD-02 default.
- Series e filmes favoritos nao sincronizam com a PWA/servidor  -  D-07, usuario so usa Electron.
- Serie favorita que sumiu do provedor continua listada com titulo e poster  -  snapshot intencional; ao abrir mostra indisponivel.
- URL de filme favoritado continua no JSON depois da copia  -  rollback seguro (D-03).
