---
id: PLAN-008-m3u-favoritos-por-tipo
plan_schema: v2
tela: Favoritar series e filmes M3U na tabela de favoritos, "Favoritos" nas secoes Filmes e Series e secoes do trilho desde a abertura
objetivo: implantacao
plan_kind: ui
impact_class: structural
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
created_at: 2026-11-26T23:50:00-03:00
validated_at: null
---

# Favoritos M3U por tipo

## Contexto (POR QUE)

O usuario quer favoritar series inteiras (e filmes) e ver so os favoritos de cada tipo: na pagina Favoritos (abas Ao vivo / Filmes / Series, que ja existem) e como primeiro item "Favoritos" na lista de grupos das secoes Filmes e Series. Tambem quer que as secoes Filmes e Series aparecam no trilho logo ao abrir o app, com carregamento visivel, em vez de surgirem depois que a lista carrega. Escolha do usuario em 2026-11-26: gravar series e filmes favoritos na tabela `favorites` do SQLite (titulo e poster gravados), reusando a tabela das listas Xtream. Discovery: [discovery/README.md](./discovery/README.md) (X-001 a X-017, D-01 a D-05).

Depende da PLAN-007 tarefa 01 (base com o PR #2216 novo: id estavel de serie e arquivos da tela de serie).

## Decisoes

| ID | Decisao | Motivo |
|---|---|---|
| D-01 | Serie e filme M3U favoritos viram linhas da tabela `favorites`: `playlist_id` da playlist M3U, `type` `series`/`movie`, `xtream_id` = id estavel (serie: id de 48 bits do catalogo; filme: id do stream no caminho `/movie/.../<id>.<ext>` ou id de 48 bits da URL sem query), `content_id` NULL, `title`, `poster_url` | Escolha do usuario; discovery X-010 a X-012 (sem migration de schema) |
| D-02 | "Favoritos" e o primeiro item da lista de grupos de Filmes e de Series, no formato dos grupos (COMEDIA) | Pedido do usuario |
| D-03 | Escrita dupla permanente: serie e filme favoritos vao para a tabela (titulo, poster) e tambem para o JSON `playlists.favorites` (filme: URL; serie: chave `m3u-series:<id>`); a copia inicial leva os filmes ja favoritados do JSON para a tabela; desfavoritar remove dos dois | Escolha do usuario em 2026-11-27: backup M3U e volta de versao continuam valendo e o card do filme acha o link no JSON |
| D-04 | O renderer separa linhas da tabela pelo tipo da playlist (`m3u-file`, `m3u-text`, `m3u-url`) e as mapeia como `m3u`; a ordem salva grava `position` tambem para elas | Discovery X-014 |
| D-05 | Com bloqueio parental ativo, o renderer confere o grupo de cada favorito M3U no catalogo (serie: grupo principal; filme: grupo da entrada) e esconde os retidos; o worker deixa passar linhas de playlist M3U | Escolha do usuario em 2026-11-27; hoje `categories.locked` NULL esconde tudo (falha fechada) |
| D-06 | Secoes do trilho lembradas por playlist no `localStorage` do renderer (OD-01 default) e skeleton no catalogo enquanto o indice monta | Discovery X-005, X-007 |
| D-07 | Sync de favoritos (PWA/servidor) fora do escopo | Discovery X-016; usuario so usa Electron |
| D-08 | Logica nova em arquivos irmaos: `unified-favorites-data.service.ts` (1052 linhas) e `m3u-catalog-route.component.ts` (381) nao crescem | Limite de 400 linhas |
| D-09 | Clique no card: serie abre `/workspace/playlists/:id/series/:seriesId`; filme abre pela URL do JSON (navegacao M3U existente) | `workspace-portal-navigation.ts:459-482` devolve null sem URL (revisao de 2026-11-27) |
| D-10 | Ao abrir Filmes/Series, "Favoritos" so fica selecionado se tiver itens; senao o primeiro grupo do provedor, como hoje | Revisao de 2026-11-27 (o efeito atual seleciona `groups[0]`) |
| D-11 | O rail de favoritos do dashboard separa as linhas pelo tipo da playlist, como a pagina Favoritos | `dashboard-data.service.ts:652-657` trata toda linha como Xtream |
| D-12 | Commits `feat(PLAN-008): T-008-NN <descricao>`; nota `.changes/<area>-<slug>.md` ate 400 caracteres; roteiro de rollback em `docs/architecture/sqlite-db-worker.md` | Regra global de commits; `.changes/README.md` |

## Componentes mapeados

> Storybook nao configurado (`dirs.storybook: null`): visual gate degradado para inspecao na rota.

| Elemento | Componente do DS | Story (path) | Variant | Props | Comportamento |
|----------|------------------|--------------|---------|-------|---------------|
| Botao favoritar na tela da serie M3U | botao de favorito do detalhe (`favoriteIcon`, `tone="favorite"`, como em `serial-details.component.html:132-138`) | - | - | `isFavorite` | Alterna serie favorita (`series-favorite-toggle`) |
| Botao favoritar no detalhe do filme M3U | mesmo botao, ja existente | - | - | `isFavorite` | Passa a gravar na tabela (`movie-favorite-toggle`) |
| Lista de grupos de Filmes/Series | `app-category-view` | - | - | `items`, `selectedCategoryId` | Item "Favoritos" no topo filtra a grade (`catalog-favorites-group`) |
| Pagina Favoritos | `app-unified-collection-page` | - | aba Series/Filmes | `mode="favorites"` | Abas por tipo mostram series e filmes da tabela (`favorites-page-type-tabs`) |
| Trilho do workspace | itens Filmes/Series | - | - | secoes lembradas | Aparecem na abertura (`rail-sections-on-startup`) |
| Grade do catalogo | skeleton da colecao unificada | - | - | - | Skeleton ate o indice montar (`catalog-skeleton`) |

## Interações & Estados

Fluxos por trigger:

1. `series-favorite-toggle`: Tela da serie M3U → clicar no coracao → icone preenchido e linha `type=series` na tabela; clicar de novo → icone vazio e linha removida.
2. `movie-favorite-toggle`: Detalhe do filme M3U → clicar no coracao → linha `type=movie` na tabela (nao mais URL no JSON); desfavoritar remove.
3. `catalog-favorites-group`: Secao Series (ou Filmes) → clicar "Favoritos" no topo da lista de grupos → grade mostra so as series (filmes) favoritadas da playlist, com contagem no item.
4. `favorites-page-type-tabs`: Pagina Favoritos → aba Series → cards das series favoritadas (titulo e poster gravados) sem montar o catalogo; clicar abre a serie.
5. `rail-sections-on-startup`: Abrir o app numa playlist que ja teve filmes/series → itens Filmes e Series no trilho na hora; lista so de ao vivo continua sem esses itens.
6. `catalog-skeleton`: Clicar em Series logo apos abrir → skeleton da grade ate o indice montar, depois os cards.
7. `favorites-migration`: Primeira abertura apos a atualizacao → filmes favoritados antes aparecem na aba Filmes; repetir a abertura nao duplica.
8. `parental-lock-favorites`: Bloqueio parental ativo → favoritos M3U de grupo nao retido aparecem; de grupo retido, ocultos.

Estados visuais por componente (skeleton / empty / error / loading):

- Grupo "Favoritos" vazio: grade com empty state "Nenhuma serie favorita" (copy do kit) e dica para usar o coracao.
- Aba Series da pagina Favoritos: some se nao houver serie favorita (comportamento atual das abas).
- Grade do catalogo: skeleton com a geometria da grade existente (`unified-collection-skeleton.ts`).
- Serie favorita que sumiu da lista apos refresh: card continua com titulo e poster gravados; ao abrir, mensagem "indisponivel nesta lista" e opcao de remover.
- Falha ao gravar favorito: notificacao de erro do servico unico de notificacoes; icone volta ao estado anterior.

## Componentes ausentes

- Operacoes do worker para favorito M3U de catalogo (`add`, `remove`, `isFavorite`, `listByPlaylist`) e o IPC delas.
- Rotina idempotente de migracao dos filmes favoritados no JSON.
- Mapeador de linhas M3U da tabela para `UnifiedCollectionItem`.
- Item "Favoritos" na lista de grupos do catalogo (util irmao do componente).
- Lembranca persistida das secoes por playlist.
- Util do id estavel de filme M3U.

## Aderência à Stack

- **Dados consumidos**: tabela `favorites` (`libs/shared/database/src/lib/schema.ts:172-214`); `playlists.type`; catalogo M3U do #2216.
- **Padrão de fetching**: IPC do worker de banco (`favorites.events.ts`, `database.worker.ts`), signals no renderer.
- **Auth requerida**: nao; bloqueio parental pelo contrato existente.
- **Restrições aplicáveis**: migracao segura em startup repetido e em versoes puladas (AGENTS.md); dados sinteticos nos testes; log redigido; limite de 400 linhas; release note.

## Fluxo de navegação

- Rotas: `/workspace/playlists/:id/series`, `/workspace/playlists/:id/vod`, `/workspace/playlists/:id/series/:seriesId`, pagina Favoritos (`favorites`).
- Entrada: trilho (Filmes/Series/Favoritos) ou dashboard.
- Saída: card abre a serie/filme; voltar retorna a grade com o grupo selecionado.

## Fluxo de dados

```
coracao (serie/filme) ── IPC favoritos M3U ──► worker: upsert/delete em favorites (playlist_id, type, xtream_id)
pagina Favoritos ── getAllGlobalFavorites ──► linhas ──► separa por playlists.type ──► mapeador m3u | mapeador xtream
grupo "Favoritos" ── listByPlaylist(type) ──► ids ──► filtra a grade do catalogo
startup ── localStorage(secoes por playlist) ──► trilho ; indice montado ──► atualiza a lembranca
```

## Plano de execução

1. **Worker e migracao** (T-008-01): operacoes novas, IPC, preload, id estavel de filme, rotina idempotente + specs com schema historico.
2. **Pagina Favoritos** (T-008-02): mapeador M3U, separacao por tipo de playlist, `position`, bloqueio parental M3U.
3. **Botoes e grupo "Favoritos"** (T-008-03): coracao na serie, filme gravando na tabela, item "Favoritos" no topo dos grupos.
4. **Trilho e skeleton** (T-008-04): lembranca persistida das secoes e skeleton do catalogo.
5. **Fechamento** (T-008-05): E2E, notas, docs, merge e instalador.

## Criterios de aceite

> Fonte unica: [`./checklist.md`](./checklist.md). Contratos tecnicos: [`./specs.md`](./specs.md).

## Backend pendings

| gap-key | Gap | Bypass frontend | Endpoint/Coleção esperada | ClickUp ID | Status | Bloqueia tasks |
|---------|-----|-----------------|---------------------------|------------|--------|----------------|

Nenhum: o "backend" e o worker SQLite local, coberto pela T-008-01.

## Knowledge mapped

- **Regras de negócio**: sem `docs/regras-de-negocio/`; contratos em `docs/architecture/sqlite-db-worker.md`, `libs/shared/database/README.md` (migracoes), `docs/architecture/m3u-playlist-module.md`.
- **Postman**: nao se aplica.
- **Stack ref**: `docs/stack.md` (local, `PENDENTE`).

## Tabela de regressão

- Favoritos Xtream: adicionar, remover, ordenar e refresh esparso (`identity_conflict`) continuam iguais.
- Favoritos de canal ao vivo M3U continuam no JSON, com a escrita parcial do PLAN-006.
- Episodio favoritado solto continua aparecendo na aba Series.
- Excluir a playlist M3U remove tambem as linhas dela na tabela (cascade).
- Lista so de canais ao vivo nao ganha Filmes/Series no trilho.
- Ordem manual da pagina Favoritos se mantem para itens antigos.

## Anti-padrões

- ❌ Criar tabela nova ou mudar o schema de `favorites`.
- ❌ Fazer o renderer chamar API Xtream para linha de playlist M3U.
- ❌ Gravar URL com credencial em `title`, `poster_url` ou log.
- ❌ Migracao que roda mais de uma vez com efeito (duplicar linhas) ou que apaga URLs do JSON.
- ❌ Sonda de id (id+1) para filme: mesmo id = mesmo favorito (versoes HD/FHD do mesmo stream viram um so).
- ❌ Crescer `unified-favorites-data.service.ts` ou `m3u-catalog-route.component.ts`.
- ❌ Testar com a lista paga; so mock e listas gratuitas.

## Riscos & Rollback

- Duas entradas com o mesmo `/movie/.../<id>` (HD/FHD) viram um favorito so; aceito (sem sonda, que quebraria o determinismo do coracao).
- Id do filme muda se o provedor trocar o caminho; card continua pelo snapshot e oferece remover.
- Versao antiga depois do rollback ve os favoritos pelo JSON (D-03) e mapearia as linhas M3U da tabela como Xtream; o roteiro de rollback (em `docs/architecture/sqlite-db-worker.md`) apaga so as linhas M3U da tabela: `DELETE FROM favorites WHERE playlist_id IN (SELECT id FROM playlists WHERE type IN ('m3u-file','m3u-text','m3u-url'))`. Nenhum favorito se perde, porque o JSON tem todos.
- Rollback: reverter os merges do plano em `chore/local-build-m3u` e rodar o DELETE acima no banco do usuario so com aprovacao dele.
