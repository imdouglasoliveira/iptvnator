# Cache da lista e atualizacao incremental (pesquisa de 2026-11-26)

Leitura de codigo aberto, sem medicao. Complementa `README.md` (carga por fases, A-03/B-07) e `maquina-fraca.md`.

## Pedido do usuario

Carregar primeiro o que ele usa (ultima secao, favoritos, recentes), deixar os favoritos sempre prontos, guardar a lista entre sessoes e, ao atualizar, mexer so no que mudou.

## Estado atual no IPTVnator

- A lista ja fica em cache local: `~/.iptvnator/databases/iptvnator.db` (SQLite). Ela nao e baixada a cada abertura; e lida inteira (uma linha JSON, ~96 MB) e parseada no renderer.
- O refresh baixa tudo de novo e regrava a linha inteira; nao ha `ETag`/`If-Modified-Since` (nenhuma ocorrencia em `apps/electron-backend/src/app/events/playlist*.ts`).
- Existe "abrir na ultima tela" (`StartupBehavior.RestoreLastView`, `libs/workspace/shell/util/src/lib/workspace-startup-preferences.service.ts`), padrao desligado; ela so escolhe a rota, a lista inteira continua sendo carregada antes.
- Ja ha leitura rapida so dos favoritos (`DB_GET_APP_PLAYLIST_FAVORITE_CHANNELS`, ver `README.md` linha 75).

## Tecnicas encontradas em codigo aberto

| Tecnica | Quem faz (codigo) | Aplicacao no IPTVnator | Precisa de canais em linhas (A-03)? |
|---|---|---|---|
| Pular download se o tamanho nao mudou | Megacubo `www/nodejs/modules/lists/update-list-index.js` (~L305, ~L1004) | atalho extra, nunca prova unica | nao |
| Proxima checagem por fonte com recuo apos falha (180 s) e intervalo apos sucesso (24 h) | Megacubo `updater-worker.js` (~L282, ~L308, ~L413) | `next_check_at` por playlist | nao |
| Requisicao condicional (304) oportunista, com fallback para download completo; muitos paineis nao mandam validador | StreamVault-IPTV `docs/CHANGELOG.md`; IPTV Tunerr `docs/features.md` | tentar `If-None-Match`/`If-Modified-Since`; sem validador, seguir como hoje | nao |
| Hash do conteudo baixado: igual ao anterior, pula parse e gravacao | inferido (nenhum projeto lido confirma) | barato, cobre painel sem validador | nao |
| Substituir tudo numa transacao preservando favorito, ultimo assistido e oculto | open-tv `src-tauri/src/m3u.rs` L60-65, L110; `sql.rs` `get_preserve` L1677, `restore_preserve` L1729 | modelo de refresh | sim |
| Upsert por chave unica + apagar o que sumiu (diff em lote) | open-tv `sql.rs` L299-312 (chave inclui URL); StreamVault-IPTV (changelog: diff de campos, update em lote, keyset) | atualizar so o que mudou | sim |
| Ordenar por ultimo assistido com indice | open-tv `index_channels_last_watched`, `sql.rs` ~L514 | carregar recentes e favoritos primeiro | sim |
| Episodios sob demanda por serie | open-tv `xtream.rs` L314 (`get_episodes`) | so para fonte Xtream; M3U puro traz tudo junto | nao |

## Chave estavel quando o token da URL muda

Kodi (`Channels.cpp` L98, L162), Jellyfin (`M3uParser.cs` L104) e open-tv usam a URL inteira: token novo vira canal novo. Nenhum projeto lido normaliza.

Proposta (design novo): `tvg-id` quando existir; senao, para URL no formato de exportacao Xtream (`/live|movie|series/<user>/<pass>/<id>.<ext>`), o par `tipo + id` do caminho, que nao muda quando usuario ou senha mudam; senao `grupo + nome + caminho sem query`. O PR #2216 ja trata ids de episodio com token rotativo (29d06779d) e pode fornecer a regra.

## Lacunas

Sem confirmacao de que paineis Xtream mandam `ETag`/`Last-Modified` em `get.php`. Nao lidos: clubTivi, xTeVe, Threadfin (so `last.update`). Nenhum projeto aberto carrega por prioridade da ultima sessao de forma explicita; o mais proximo e o indice de `last_watched` do open-tv.
