---
plan_id: PLAN-010-m3u-canais-em-linhas
generated_at: 2026-11-27T02:00:00-03:00
---

# Specs  -  Canais M3U em linhas no SQLite

## Tipos e interfaces

- `M3uEntryRow`: `{ playlistId; entryKey; urlHash; channelId; rank: number /* posicao no documento */; kind: 'live'|'movie'|'episode'|'radio'; groupName; name; url; tvgId?; tvgName?; tvgLogo?; attrs: string /* JSON com radio, catchup, http, drm, timeshift, epgParams, tvg.url, tvg.rec, raw e demais campos do Channel */; rowHash }`.
- `toM3uEntryRow(channel, rank)` / `fromM3uEntryRow(row): Channel`: ida e volta sem perda (`fromM3uEntryRow(toM3uEntryRow(c)) deep-equals c`).
- `entryKey`: `tvg:<tvg-id>` (quando unico na lista) > `xt:<live|movie|series>:<id>` do caminho Xtream > `h:<hashM3uId(grupo\u0000nome\u0000caminho sem query)>`; repeticao recebe `#n` pela ordem.
- `M3uRowsStatus` (`app_state['m3u-rows:<playlistId>']`): `{ state: 'pending'|'backfilling'|'complete'|'failed'; done; total; itemsRevision }`; `itemsRevision` diferente da atual → `pending`.
- Pagina: `{ playlistId; groupName?; kind?; offset; limit <= 500 }` → `{ rows; total }`.
- Vizinho: `{ playlistId; groupName; rank; direction: 'prev'|'next' }` → `M3uEntryRow | null`.
- `Settings.optimizations.m3uRows: boolean` (padrao `true`).

## Endpoints e payloads

| Endpoint | Metodo | Request | Response | Observacoes |
|----------|--------|---------|----------|-------------|
| `DB_M3U_ENTRIES_PAGE` | invoke | pagina | texto JSON | `ORDER BY rank LIMIT/OFFSET` sobre indice `(playlist_id, group_name, rank)` |
| `DB_M3U_GROUPS` | invoke | `{ playlistId; kind? }` | texto JSON | grupos na ordem de `first_position`, com contagem |
| `DB_M3U_ENTRIES_BY_URL` | invoke | `{ playlistId; urlHashes[] <= 500 }` | texto JSON | favoritos e recentes |
| `DB_M3U_ENTRY_NEIGHBOR` | invoke | vizinho | texto JSON | zapping |
| `DB_M3U_ENTRIES_SEARCH` | invoke | `{ playlistId?; term; limit <= 200; excludeHidden }` | texto JSON | formato de resultado do #2353 |
| `DB_M3U_ROWS_STATUS` | invoke | `{ playlistId }` | `M3uRowsStatus` | decide documento vs linhas |
| resultado de atualizacao | - | - | `{ changed; removed; added }` | aviso "N alterados, M removidos" |

## Schema de dados

| Entidade | Campo | Tipo | Obrigatorio | Fonte |
|----------|-------|------|-------------|-------|
| m3u_entries | playlist_id | TEXT FK playlists ON DELETE CASCADE | sim | T-010-01 |
| m3u_entries | entry_key | TEXT | sim | UNIQUE(playlist_id, entry_key) |
| m3u_entries | url_hash | TEXT | sim | indice (playlist_id, url_hash) |
| m3u_entries | channel_id | TEXT | sim | id do item no documento |
| m3u_entries | rank | INTEGER | sim | indices (playlist_id, group_name, rank) e (playlist_id, kind, rank) |
| m3u_entries | kind | TEXT CHECK (live, movie, episode, radio) | sim | classificacao do #2216 |
| m3u_entries | group_name, name, url | TEXT | sim | |
| m3u_entries | tvg_id, tvg_name, tvg_logo | TEXT | nao | |
| m3u_entries | attrs, row_hash | TEXT | sim | |
| m3u_groups | playlist_id, name, kind, first_position, count | | sim | PK (playlist_id, kind, name) |
| m3u_entries_fts | name, tvg_name, group_name | FTS5 (content=m3u_entries, triggers insert/update/delete) | | busca |

## Tokens e props

| Componente | Prop/token | Valor | Invariante |
|------------|------------|-------|------------|
| fontes paginadas | tamanho da pagina | 200 | nunca mais de 500 por pedido |

## Invariantes

- Escrita dupla: enquanto a chave `m3uRows` existir, o documento continua sendo gravado.
- Diff so quando `itemsRevision` muda; so linhas com `row_hash` diferente sao reescritas; chaves ausentes apagadas; `m3u_groups` recalculado.
- Backfill idempotente e retomavel; parse uma vez por execucao.
- Ida e volta do `Channel` sem perda (teste com radio, catchup, drm, http, timeshift, epgParams).
- Toda consulta tem limite; bloqueio parental por grupo na consulta.
- Etapa B so desliga o carregamento do documento quando lista, zapping e tela cheia leem do banco.
