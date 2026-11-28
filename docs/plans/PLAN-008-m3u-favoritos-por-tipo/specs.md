---
plan_id: PLAN-008-m3u-favoritos-por-tipo
generated_at: 2026-11-26T23:50:00-03:00
---

# Specs  -  Favoritos M3U por tipo

## Tipos e interfaces

- `M3uCatalogFavoriteInput`: `{ playlistId: string; type: 'movie' | 'series'; stableId: number; title: string; posterUrl?: string | null; backdropUrl?: string | null }`.
- `m3uMovieStableId(url: string): number`: id do stream quando o caminho casa `/movie/<u>/<p>/<id>.<ext>`; senao `hashM3uId(url sem query e sem fragmento)` (`libs/shared/m3u-utils/src/lib/m3u-stable-id.util.ts:49`).
- Serie: `stableId` = `hashM3uId(series.key)`, o mesmo id da rota e das posicoes (`libs/shared/m3u-utils/src/lib/m3u-series-aggregate.util.ts:332`, PR #2216).
- `UnifiedCollectionItem` de linha M3U: `sourceType: 'm3u'`, `contentType` igual a `type`, `uid = buildCollectionUid('m3u', playlistId, 'catalog:<type>:<stableId>')`, `favoriteId` da linha.
- `M3uCatalogSectionFlags` persistido: `{ movies: boolean; series: boolean }` por playlist em `localStorage['m3u-catalog-sections-v1']`.

## Endpoints e payloads

| Endpoint | Metodo | Request | Response | Observacoes |
|----------|--------|---------|----------|-------------|
| `DB_M3U_CATALOG_FAVORITE_SET` (worker) | invoke | `M3uCatalogFavoriteInput & { favorite: boolean }` | `{ favoriteId: number \| null }` | upsert por `(playlist_id, type, xtream_id)`; `favorite=false` apaga a linha e a URL de filme no JSON (se houver) |
| `DB_M3U_CATALOG_FAVORITE_IDS` (worker) | invoke | `{ playlistId, type }` | `number[]` | ids estaveis favoritados (grupo "Favoritos", estado do coracao) |
| `getAllGlobalFavorites` (existente) | invoke | - | linhas + `playlist_type` | passa a devolver o tipo da playlist para o renderer separar |

## Schema de dados

| Entidade | Campo | Tipo | Obrigatorio | Fonte |
|----------|-------|------|-------------|-------|
| favorites | playlist_id | TEXT | sim | id da playlist M3U |
| favorites | type | TEXT (`movie`/`series`) | sim | CHECK existente |
| favorites | xtream_id | INTEGER | sim | `stableId` |
| favorites | content_id | INTEGER | nao (NULL) | - |
| favorites | title / poster_url / backdrop_url | TEXT | title sim | snapshot no momento de favoritar |
| app_state | `m3u-catalog-favorites-v1:<playlistId>` | TEXT | nao | marca da copia do JSON |

Sem migration de schema.

## Tokens e props

| Componente | Prop/token | Valor | Invariante |
|------------|------------|-------|------------|
| `app-category-view` | item "Favoritos" | primeiro da lista, id reservado `__favorites__` | contagem = favoritos daquele tipo na playlist |
| botao favorito | `tone` | `favorite` | mesmo componente do Xtream |

## Invariantes

- Copia do JSON idempotente: rodar N vezes gera as mesmas linhas; nunca remove URL do JSON.
- Linha de playlist M3U nunca passa por `mapXtreamRow` nem por chamada a API Xtream.
- Desfavoritar remove a linha e a URL de filme correspondente no JSON.
- Excluir a playlist remove as linhas dela (FK cascade existente).
- Bloqueio parental: linha M3U visivel so se o grupo do item nao estiver retido.
- Nenhum arquivo de producao novo ou alterado passa de 400 linhas de codigo; os dois arquivos grandes nao crescem.
