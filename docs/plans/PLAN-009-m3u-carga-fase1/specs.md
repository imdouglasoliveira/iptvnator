---
plan_id: PLAN-009-m3u-carga-fase1
generated_at: 2026-11-27T00:30:00-03:00
---

# Specs  -  Carregamento M3U, fase 1

## Tipos e interfaces

- `M3uCatalogSnapshot`: `{ version: 1; classifierVersion: number; itemsRevision: number; counts: { live; movie; episode; radio }; groups: { name; kind; count; firstPosition }[]; kinds: string /* um caractere por posicao: l, m, e, r */; series: { id; key; title; posterUrl; groups: string[]; primaryGroup: string; seasons: number; episodes: number; positions: number[] }[] }`.
- `M3uFavoritesSnapshot`: lista dos `Channel` favoritados (ao vivo, radio, filmes e episodios soltos) com `itemsRevision`, gravada a cada alternancia de favorito e a cada import/atualizacao; lida antes do documento (sem parsear o payload).
- `itemsRevision`: contador por playlist gravado na mesma transacao pelos escritores que mudam os itens (import, atualizacao, migracao); escrita so de metadados mantem o valor.
- `classifierVersion`: constante exportada junto de `classifyM3uEntry`/`buildM3uSeriesCatalog`; muda quando o classificador ou o agregador mudam (o #2216 ainda mexe neles).
- `M3uRefreshState` (em `app_state['m3u-refresh-state:<playlistId>']`): `{ etag?: string; lastModified?: string; bodySha256: string; itemsRevision: number; checkedAt: string; nextCheckAt: string; failures: number }`; descartado quando `itemsRevision` diverge do atual (lista mudada por outra via).
- `LowEndMode = 'auto' | 'on' | 'off'`; `Settings.lowEndMode?: LowEndMode` (padrao `auto`).
- Capacidade `lowEndHardware: boolean` (main: `os.totalmem() <= 4.5 * 1024**3 || os.cpus().length <= 2`).
- `Settings.optimizations?: { catalogSnapshot: boolean; priorityOpen: boolean; conditionalRefresh: boolean }` (padrao todos `true`); `Settings.lowEndPlayerMigrated?: boolean`; `Settings.startupBehaviorMigrated?: boolean`.

## Endpoints e payloads

| Endpoint | Metodo | Request | Response | Observacoes |
|----------|--------|---------|----------|-------------|
| `DB_GET_M3U_CATALOG_SNAPSHOT` | invoke | `{ playlistId }` | `string \| null` (JSON, com `itemsRevision` e `classifierVersion` atuais na mesma leitura) | atravessa como texto (padrao A-01) |
| `DB_GET_M3U_FAVORITES_SNAPSHOT` | invoke | `{ playlistId }` | `string \| null` (JSON) | sem parse do payload no worker |
| `afterM3uDocumentWrite` (worker) | - | chamado pelos 4 escritores (`upsertAppPlaylist`, `upsertAppPlaylistKeepingActivity`, `upsertAppPlaylists`, `migrateAppPlaylists`) | - | depois de responder a escrita, em fatias com `setImmediate`; so quando `itemsRevision` mudou |
| atualizacao (`AUTO_UPDATE_PLAYLISTS`, `PLAYLIST:REFRESH`) | GET | `If-None-Match`/`If-Modified-Since` quando ha estado (o main le `app_state` e repassa ao worker de atualizacao) | 200 corpo / 304 (`validateStatus` aceita 304) | 304 ou hash igual → resultado `unchanged` ao renderer, sem parse nem gravacao |

## Schema de dados

| Entidade | Campo | Tipo | Obrigatorio | Fonte |
|----------|-------|------|-------------|-------|
| m3u_catalog_snapshots | playlist_id | TEXT PK, FK playlists ON DELETE CASCADE | sim | T-009-02 |
| m3u_catalog_snapshots | items_revision | INTEGER | sim | `itemsRevision` da playlist no calculo |
| m3u_catalog_snapshots | classifier_version | INTEGER | sim | versao do classificador no calculo |
| m3u_catalog_snapshots | favorites | TEXT (JSON) | nao | `M3uFavoritesSnapshot` |
| m3u_catalog_snapshots | data | TEXT (JSON) | sim | `M3uCatalogSnapshot` |
| m3u_catalog_snapshots | updated_at | TEXT | sim | ISO |
| app_state | `m3u-refresh-state:<id>` | TEXT (JSON) | nao | T-009-04 |

Migration: `CREATE TABLE IF NOT EXISTS`, idempotente, sem tocar tabelas existentes.

## Tokens e props

| Componente | Prop/token | Valor | Invariante |
|------------|------------|-------|------------|
| `body` | classe `low-end` | presente quando modo efetivo = ligado | sem `backdrop-filter`, `transition`/`animation` reduzidos a 0, sombras do nivel 1, sem imagem de fundo de detalhe |
| imagens de poster/logo | `loading`/`decoding` | `lazy`/`async` | sem prefetch em modo leve |

## Invariantes

- Retrato so e usado quando `items_revision` e `classifier_version` batem com os atuais (devolvidos na mesma leitura); senao o renderer monta e o worker regrava. Nenhum hash de 96 MB no renderer.
- Atualizacao com 304 ou hash igual nao chama parse nem grava `payload`; download completo forcado a cada 7 dias.
- Falha de rede: `nextCheckAt` com recuo (180 s, depois dobrando ate 24 h).
- Modo leve nao remove informacao, so efeito visual.
- Chaves de Configuracoes > Otimizacoes desligam cada entrega e voltam ao comportamento de hoje; lidas pelo main via settings quando a entrega roda no main.
- Nenhum arquivo de producao novo ou alterado passa de 400 linhas; arquivos de baseline nao crescem.
