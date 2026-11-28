---
plan_id: PLAN-008-m3u-favoritos-por-tipo
selado_em: 2026-11-27T00:34:39.532Z
revisor: orquestrador
outra_sessao: true
motivo: "revisor independente Claude Sonnet em outra sessao; sem outro provedor nesta rodada"
docs_sha256: db7caa5b484b70a98fc0b4d8963653a81cd5bca73ab211d2d585c4915dce9d0b
---
# Revisao do PLAN-008 (2026-11-27, antes da execucao)

Revisor: orquestrador (Claude Opus) + revisor independente em outra sessao (Claude Sonnet). Sem outro provedor nesta rodada (`outra_sessao`).

## Conferencia de simbolos (git grep em `chore/local-build-m3u` e `pr/2216-latest`)

| trecho | existe? | assinatura bate? |
|---|---|---|
| tabela `favorites` (`schema.ts:172-214`), CHECK `live/movie/series` (`favorites-table.ts:9`) | sim | sim |
| `getAllGlobalFavorites` (`favorites.operations.ts:121`, `limit(500)`) | sim | sim |
| `selectFavoriteRows` | sim | linhas 13-86, filtro parental 78 (plano citava 193/258): corrigido |
| `hashM3uId` (`m3u-stable-id.util.ts:49`); serie `hashM3uId(series.key)` (`m3u-series-aggregate.util.ts:332`, 2216) | sim | plano citava `m3uStableId`, inexistente: corrigido |
| `buildCollectionUid` | sim | sim |
| `knownSections` (`m3u-catalog-index.service.ts:117-126`) | sim | sim |
| `workspace-portal-navigation.ts:459-482` | sim | item M3U sem URL devolve null: plano ajustado |

## Achados

| origem | arquivo | achado | acao | motivo |
|---|---|---|---|---|
| revisor | T-008-02 | clique no card de serie/filme sem URL e morto | aplicado | D-09 (rota da serie; filme pela URL do JSON) |
| revisor | T-008-02 | remover/limpar linha M3U pela pagina nao faz nada | aplicado | por `favoriteId`, linha + JSON |
| revisor | T-008-02 | rail do dashboard trata toda linha como Xtream | aplicado | D-11 |
| revisor | D-05 | linha sem grupo; bloqueio M3U e por grupo | perguntado | usuario escolheu conferir no catalogo (2026-11-27) |
| revisor | D-03 | filme so na tabela some do backup e do rollback | perguntado | usuario escolheu tabela + JSON (2026-11-27); estendido a serie com a chave `m3u-series:<id>` pela mesma razao (reforco de dado, sem mudar a entrega) |
| revisor | T-008-01 | cadeia IPC incompleta; PWA sem ponte | aplicado | arquivos listados; fallback `FavoritesActions` |
| revisor | C-02 | criterio vazio | aplicado | spec sqlite com linha M3U migrada |
| revisor | T-008-01 | sonda id+1 quebra o determinismo | aplicado | sem sonda; HD/FHD do mesmo stream viram um favorito |
| revisor | T-008-04 | skeleton ja existe; selecao inicial vira "Favoritos" vazio | aplicado | T-008-04 reduzida; D-10 (Favoritos so com itens) |
| revisor | T-008-05 | nota de ate 400 caracteres nao comporta SQL; marca em `app_state` nao e limpa | aplicado | rollback no `sqlite-db-worker.md`; limpeza em `playlist-delete.operations.ts` |
| revisor | T-008-01 | custo da copia do JSON | aplicado | copiar so as URLs favoritadas e medir com a fixture de 380k |
| revisor | T-008-03 | mesmo componente da T-007-02 | aplicado | sequenciado depois do PLAN-007 tarefa 02 |

## Parecer

Executavel depois do PLAN-007 tarefas 01 e 02. Decisoes humanas respondidas em 2026-11-27.
