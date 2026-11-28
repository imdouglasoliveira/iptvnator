---
plan_id: PLAN-008-m3u-favoritos-por-tipo
discovery_schema: v2
impact_class: structural
modo: delta
generated_at: 2026-11-26T22:10:00-03:00
---

# Discovery  -  Favoritar series M3U, favoritos por tipo e secoes do trilho desde a abertura

> Gerado por `skills/discovery`. Insumo do `*create-plan m3u-favoritos-por-tipo`; nao e o plano. Staging: `docs/discovery/m3u-favoritos-por-tipo/`.

## Demanda

"Favoritar as series que a gente gosta de assistir e nos favoritos a gente poder dividir entre canais e series e filmes. [...] Quando eu clico aqui em series [...] ele ja pega e exibe primeiro as favoritos [...] Talvez uma lista aqui que eu clico assim, como se fosse comedia [...] eu cliquei tá favoritos [...] Nao precisa inventar moda. [...] Essa divisao de canais, filmes e tudo mais, ele podia ja ser default quando o aplicativo carrega [...] preferivel exibir um skeleton ou uma tela de empty states [...] do que carregar tardiamente. [...] Ver se ja nao tem essa solucao em um dos PRs aí para absorver tambem."

Evidencia: `E:/Github/monorepo-others/tmp/iptvnator/referencias/2026-11-26/09-rail-secoes-series.png` e `10-series-grupos-sem-favoritos.png`.

## Modo detectado

Delta. Classe inicial `feature`; o usuario trocou para `structural` em 2026-11-26 ao preferir favoritos gravados em tabela com titulo e poster. Se o plano confirmar que a tabela `favorites` existente aceita a serie M3U sem mudar o schema, a classe cai para `cross-cutting` (contrato compartilhado com Xtream e Stalker). Base: `chore/local-build-m3u` com o PR #2216 (catalogo M3U). Brownfield nas bordas: favoritos M3U gravados no campo `favorites` da playlist, pagina unificada de Favoritos (compartilhada com Xtream e Stalker), trilho do workspace.

## Problema

1. Nao ha como favoritar uma serie M3U inteira; so arquivos soltos (filme ou episodio), pela URL.
2. Na secao Series (e Filmes) nao existe atalho para os favoritos; a lista de grupos comeca direto nos grupos do provedor.
3. As secoes Filmes e Series do trilho so aparecem depois que a lista carrega e o indice e montado; ao abrir o app, elas surgem tarde.

Sucesso observavel: botao de favoritar na tela da serie; "Favoritos" como primeiro item da lista de grupos de Filmes e de Series, mostrando so os favoritados daquele tipo; na pagina Favoritos, a aba Series lista as series favoritadas; ao abrir o app numa lista que ja teve filmes/series, o trilho mostra as secoes na hora e a pagina mostra skeleton ate os dados chegarem.

## Achados

| id | achado | evidencia | estado atual | risco | consequencia para o plano | classe | status |
|---|---|---|---|---|---|---|---|
| X-001 | A pagina Favoritos ja separa Ao vivo / Filmes / Series; cada aba so aparece quando ha item daquele tipo | `libs/portal/shared/ui/src/lib/components/unified-collection/unified-collection-content-type.ts`; `unified-collection-page.component.html:159-183` | pronto | baixo | A divisao por tipo pedida ja existe; falta conteudo de serie | in-scope | aberto |
| X-002 | Favoritos M3U sao URLs de canal no campo `favorites` da playlist; o tipo e deduzido pela classificacao (`episode` vira aba Series, como episodio solto) | `libs/portal/shared/data-access/src/lib/collection/unified-favorites-data.service.ts:85-164`; `libs/shared/m3u-utils/src/lib/m3u-content-kind.util.ts:252-263` | so arquivo solto | medio | Serie favorita precisa de chave propria | in-scope | aberto |
| X-003 | Filme M3U ja tem botao de favoritar; a serie M3U nao tem (o menu da serie so traz "assistido") | `m3u-vod-detail.component.ts:234-241`; `m3u-series-menu.service.ts`; comparar com Xtream `serial-details.component.html:132-138` | lacuna | baixo | Copiar o botao do Xtream para a tela da serie M3U | in-scope | aberto |
| X-004 | O id da serie M3U e um hash deterministico de 48 bits de texto estavel, ja usado para gravar posicoes de reproducao | `libs/shared/m3u-utils/src/lib/m3u-stable-id.util.ts` (pr/2216-latest) | estavel | medio (colisao ~3e-6) | Chave da serie favorita: `m3u-series:<seriesId>` no mesmo campo `favorites` | in-scope | aberto |
| X-005 | O trilho so mostra Filmes/Series quando o indice prova que a lista tem esse conteudo; a lembranca por playlist (`knownSections`) e um `Map` em memoria, perdido ao fechar o app | `libs/m3u-state/src/lib/m3u-catalog-index.service.ts:117-126`; `libs/workspace/shell/feature/src/lib/workspace-shell/services/workspace-shell-route-state.service.ts:55-80`; `libs/playlist/shared/util/src/lib/playlist-context.facade.ts:397-405` | causa do "carrega tarde" | baixo | Persistir a lembranca por playlist (localStorage do renderer ou meta da playlist) | in-scope | aberto |
| X-006 | O setting das secoes ja vem ligado por padrao (`m3uCatalogTabs: true`) | `libs/services/src/lib/settings-store.defaults.ts:36` | pronto | baixo | Nada a mudar no padrao | in-scope | aberto |
| X-007 | A pagina unificada ja tem skeleton | `unified-collection-skeleton.ts` | pronto | baixo | Reusar no catalogo M3U enquanto o indice monta | in-scope | aberto |
| X-008 | Montar o catalogo de series custa ~0,6 s numa maquina melhor (mais no N4020); resolver series favoritas pelo catalogo paga esse custo ao abrir a aba | comentario do autor do #2216 em 2026-11-26 | custo conhecido | medio | Aceitavel agora; fica barato quando os canais forem linhas no SQLite (PLAN-005 A-03) | follow-up | aberto |
| X-010 | Ja existe a tabela `favorites` no SQLite (usada por Xtream/Stalker) com o formato pedido: `playlist_id` (FK de `playlists`, onde as fontes M3U tambem vivem), `type` com CHECK em `live`/`movie`/`series`, `title`, `poster_url`, `backdrop_url`, `position`, `added_at`, identidade unica `(playlist_id, type, xtream_id)` e `content_id` opcional | `libs/shared/database/src/lib/schema.ts:172-214`; `connection.ts:181` | pronto para Xtream | medio: leitores podem assumir que toda linha e Xtream (refresh esparso, `identity_conflict`, `getXtreamAllFavorites`) | A serie M3U entra como linha `type='series'`, `xtream_id = seriesId` de 48 bits, `content_id` nulo; possivelmente sem migration | in-scope | aberto |
| X-011 | Reusar a tabela nao exige mudar o schema: CHECK de `type` aceita `movie`/`series`; `xtream_id` (INTEGER NOT NULL) cabe o id de 48 bits; `UNIQUE(content_id, playlist_id)` aceita varias linhas com `content_id` NULL; `UNIQUE(playlist_id, type, xtream_id)` vira a chave de dedupe | `libs/shared/database/src/lib/favorites-table.ts:9, 20`; auditoria de 2026-11-26 | viavel | baixo | Sem migration de schema; so migracao de dados (abaixo) | in-scope | aberto |
| X-012 | Ja ha precedente de linha sem catalogo: favoritos orfaos com `content_id` NULL e `xtream_id = -id` e restauracao com `contentId: null` | `favorites-table.ts:57-58`; `apps/electron-backend/src/app/database/operations/favorite-restore.ts:97` | precedente | baixo | Linha M3U segue o mesmo desenho | in-scope | aberto |
| X-013 | O escritor atual (`addFavorite`) exige linha em `content` e lanca erro sem ela; `isFavorite`/`removeFavorite` por `contentId` nao casam linha M3U | `favorites.operations.ts:21-29, 64-83`; `favorite-catalog.ts:137` | bloqueia | medio | Escritor e leitura proprios por `(playlist_id, type, xtream_id)`, numa transacao do worker junto do comando de atividade M3U | blocking | resolvido no plano: T-008-01 |
| X-014 | O renderer rotula toda linha da tabela como Xtream (`mapXtreamRow` forca `sourceType: xtream` e usa a API Xtream); a ordem salva so grava `position` de itens Xtream | `unified-favorites-data.service.ts:602, 728, 972` | bloqueia | alto | Separar linhas pelo tipo da playlist (`m3u-file`, `m3u-text`, `m3u-url`) e mapear como `m3u`; `uid` estavel pelo id de 48 bits | blocking | resolvido no plano: T-008-02 |
| X-015 | Com bloqueio parental ativo, a consulta esconde linhas sem categoria (`categories.locked = 0` com NULL e falso): favoritos M3U sumiriam | `favorite-queries.ts:258`; `parental-lock-state.ts:29` | falha fechada | medio | Aplicar a regra de grupo retido do M3U (`M3uEpisodeAccessService`) a essas linhas, em vez da categoria Xtream | in-scope | aberto |
| X-016 | O sync de favoritos (PWA/servidor) le so `playlists.favorites` (JSON); series e filmes na tabela deixam de sincronizar; o usuario so usa o Electron | `libs/shared/database/src/lib/favorites-sync/`; `favorites-sync.contract.ts:6` | perda de sync para quem usa PWA | baixo para o usuario | Documentar; sync fica fora do escopo | follow-up | aberto |
| X-017 | `getAllGlobalFavorites` limita a 500 linhas somando todas as fontes; `getGlobalFavorites` so devolve `live` | `favorites.operations.ts:121` | limite compartilhado | baixo | Conferir no plano; aumentar ou paginar se preciso | in-scope | aberto |
| X-009 | Nenhum PR aberto nem commit do upstream trata favorito de serie M3U, favoritos por tipo no catalogo ou secoes persistidas; o mais proximo e #2224 (perfis com favoritos por pessoa) | `gh pr list -R 4gray/iptvnator --search favorite`; `git log 525adb045..upstream/master` | nada a absorver | baixo | Implementacao propria, com o mesmo contrato da pagina unificada | in-scope | aberto |

## Alternativas

| Alternativa | A favor | Contra | Custo aprox. |
|---|---|---|---|
| A-01 Chave `m3u-series:<seriesId>` no campo `favorites` existente; "Favoritos" como primeiro grupo de Filmes/Series; lembranca das secoes persistida | Sem tabela nem migration; reaproveita a pagina e as abas; pedido "sem inventar moda" | Aba Series dos Favoritos monta o catalogo de series ao abrir; outros leitores de `favorites` precisam ignorar a chave nova (guia EPG compara por URL, ja ignora) | M |
| A-02 Tabela propria de favoritos M3U com titulo e poster gravados | Abre sem montar catalogo | Migration, sincronizacao com refresh da lista, classe structural | G |
| A-04 Reusar a tabela `favorites` existente para a serie M3U (titulo e poster gravados, sem tabela nova) | Tem as vantagens de A-02 (abre sem catalogo, pronta para "favoritos primeiro" do PLAN-005) sem criar tabela; mesma pagina e mesmas abas | Leitores da tabela que assumem Xtream precisam distinguir a origem pela playlist; filmes e canais M3U continuam no campo antigo ate o PLAN-005 A-03 | M |
| A-03 So ordenar as series favoritas primeiro dentro de cada grupo (hipotese do usuario) | Nada novo na navegacao | Favoritos ficam espalhados pelos grupos; nao atende "quero ver so series que favoritei" | P |

## Decisoes

| id | decisao | motivo | estado |
|---|---|---|---|
| D-01 | A-04: series e filmes M3U favoritos gravados na tabela `favorites` existente (titulo, poster, tipo), confirmado pelo usuario em 2026-11-26; tabela nova so se a auditoria dos leitores mostrar que eles nao toleram linha M3U | abre sem montar catalogo; base do "favoritos primeiro" | tomada |
| D-02 | "Favoritos" como primeiro item da lista de grupos de Filmes e Series, no mesmo formato de COMEDIA | pedido do usuario ("eu cliquei tá favoritos") | tomada |
| D-03 | Filmes M3U favoritos tambem vao para a tabela (os ja salvos no campo antigo sao migrados, com leitura do campo antigo como fallback); canais ao vivo ficam no campo antigo | confirmado pelo usuario em 2026-11-26 | tomada |
| OD-01 | Onde guardar a lembranca das secoes: localStorage do renderer por id de playlist ou campo na meta da playlist | localStorage nao toca o banco; meta sobrevive a limpeza do cache do navegador | aberta; default: localStorage, com escrita so quando muda |
| D-04 | Migracao de dados idempotente: URLs de filme ja salvas em `playlists.favorites` sao copiadas para a tabela; o JSON fica como esta para permitir voltar de versao (ajuste do plano em 2026-11-26); canais ao vivo e episodios soltos ficam no JSON (OD-02) | X-011; segura em startup repetido (AGENTS.md) | tomada |
| D-05 | Sync de favoritos (PWA) fora do escopo; series e filmes M3U favoritos so no Electron | X-016; usuario so usa Electron | tomada (registrar no plano) |
| OD-02 | Episodios ja favoritados soltos aparecem na aba Series ao lado das series inteiras ou agrupados na serie | hoje aparecem como itens soltos | aberta; default: manter soltos e mostrar a serie inteira como card proprio |

## Nao pode quebrar

- Favoritos atuais de canais ao vivo, filmes e episodios M3U (mesmo campo, mesmo formato de URL).
- Favoritos de Xtream e Stalker na pagina unificada (contrato compartilhado).
- Ordem manual dos favoritos (`unified-collection-favorites-sort.ts`).
- Lista so de canais ao vivo: o trilho nao ganha secoes vazias para sempre (regra do autor do #2216).
- Escrita parcial de favoritos (PLAN-006) sem regravar a playlist inteira.

## Baseline

- `pnpm nx test portal-shared-data-access --runInBand --testPathPatterns=unified-favorites` e `pnpm nx test portal-shared-ui --runInBand --testPathPatterns=unified-collection` (nomes Nx a confirmar com `pnpm nx show projects`).
- `pnpm nx test m3u-state --runInBand --testPathPatterns=m3u-catalog-index`.
- `pnpm nx test playlist-m3u-feature-player --runInBand --testPathPatterns="m3u-series-detail|m3u-catalog"`.
- Comandos pesados em prioridade baixa, um por vez.

## Incertezas

| Incerteza | Como resolver | Bloqueia o plano? |
|---|---|---|
| O sync de favoritos com o backend (#2178, PWA) ou os perfis (#2224) mudam o formato do campo `favorites` | Ler o contrato de favoritos antes do plano; o usuario so usa Electron | nao |
| Serie favoritada some apos refresh se o texto que gera o id mudar no provedor | Testar com lista gratuita do backup; aceitar e mostrar como "indisponivel" | nao |
| Id estavel do filme M3U para `xtream_id`: qual id a rota de detalhe do filme do #2216 usa e se sobrevive a token rotativo na URL | Ler `m3u-vod-detail` e `m3u-catalog` em `pr/2216-latest` | sim |
| Colisao do id de 48 bits descarta o segundo favorito em silencio (`onConflictDoNothing`) | Sonda deterministica, como o util recomenda; teste dedicado | nao |
| Skeleton do catalogo M3U: a rota atual mostra o que enquanto o indice monta | Ler `m3u-catalog-route.component.ts` no plano | nao |
