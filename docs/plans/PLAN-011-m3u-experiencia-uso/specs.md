---
plan_id: PLAN-011-m3u-experiencia-uso
generated_at: 2026-11-28T14:00:00-03:00
---

# Specs - Experiencia de uso M3U no build do usuario

## Tipos e interfaces

- `ErrorJournalEntry`: `{ t: string /* ISO */; source: 'main'|'renderer'|'db-worker'|'epg-worker'|'player'; level: 'error'|'warn'; event: string; message: string; stack?: string; route?: string }`. Todo campo de texto passa por `redactSensitiveData` antes de gravar. `route` grava so o padrao da rota (`/workspace/playlists/:id/vod`), sem ids.
- Journal: `app.getPath('userData')/logs/errors.jsonl`; ao passar de 2 MB, gira para `errors.1.jsonl` e `errors.2.jsonl` e descarta o mais velho; grava no maximo 200 linhas por minuto, e o excesso vira uma linha `{ event: 'journal-throttled', dropped: N }`.
- `withBusyRetry<T>(db, op: () => T, { budgetMs = 60_000, attemptTimeoutMs = 250, firstDelayMs = 100, maxDelayMs = 2_000 }): Promise<T>`: cada tentativa define `busy_timeout = attemptTimeoutMs`, roda `op` numa transacao `immediate` e restaura o `busy_timeout` anterior; repete so quando `code` e `SQLITE_BUSY` ou `SQLITE_LOCKED`, com espera assincrona (`setTimeout`, backoff exponencial com jitter) entre tentativas; esgotado o orcamento, lanca o ultimo erro com `retried: n`.
- `PlayerMode`: `VideoPlayer` ganha `Auto = 'auto'`. `resolveAutoPlayer({ playlistId; url; embeddedMpvSupported; learned: ReadonlySet<string> }): VideoPlayer`. Regra: `VideoJs`, salvo quando `learned` contem `<playlistId>:<extensao>` e `embeddedMpvSupported`, caso em que devolve `EmbeddedMpv`. A extensao vem do caminho da URL sem query, em minusculas; sem extensao, usa `''`.
- Recuperacao automatica: com `player = Auto` e alvo web, um diagnostico de decodificacao ou formato (`MEDIA_ERR_SRC_NOT_SUPPORTED`, `MEDIA_ERR_DECODE` ou codigo 4 do Video.js) troca uma vez para `EmbeddedMpv`, se disponivel. A troca grava `<playlistId>:<extensao>` em `app_state['player-auto-learned']` (no maximo 200 chaves, as mais antigas saem primeiro) e `{ event: 'player-auto-fallback' }` no journal. Erro de rede nao ensina formato.
- `externalPlayersEnabled: boolean` nas configuracoes, padrao `false` no fork; condiciona `RuntimeCapabilitiesService.supportsManagedExternalPlayers`. A migracao unica, com marca `playerModeMigratedV1` nas proprias settings (vale tambem fora do Electron), troca `player in ('vlc', 'mpv')` por `auto` e substitui a migracao "VLC padrao no modo leve" da tarefa 05 do PLAN-009 (`lowEndPlayerMigrated`).
- EPG: `epgRefreshHours` com padrao 24 e minimo 6. Marca `app_state['epg-attempt:<hash da url>'] = { at; ok }`. Uma fonte importa quando `updatedAt < agora - epgRefreshHours` e nao ha tentativa com `ok: false` nas ultimas 6 h.
- Filtro do EPG: `epgOnlyPlaylistChannels: boolean`, padrao `true`. O conjunto permitido e a uniao das chaves `tvg.id`, `tvg.name` e `name` dos canais ao vivo das listas M3U (`channel-epg-lookup.util.ts`), casadas como o app ja casa (`resolveEpgChannelCandidate`, exato ou minusculo), mais os canais de `EPG_MAPPING_SET`. O filtro roda no staging, antes do commit. Com o conjunto vazio, importa tudo.
- Playlist padrao: marca `defaultPlaylistId` nas settings. Na abertura, se a lista existe, navega para `/workspace/playlists/:id/<ultima secao>`; senao, limpa a marca e cai na regra atual (`workspace-startup-preferences.service.ts`). O rail usa `readRememberedM3uSections` ate a lista carregar.
- Filtro do ao vivo: query `group=<nome>|__favorites__` na rota atual do player; ausente equivale a Todos. A barra emite so o filtro; a lista aplica sobre a fonte que tiver (array hoje, paginas no PLAN-010).
- Favoritos globais: query `tipo=live|movie|series`, padrao `live`.

## Contratos (IPC / API)

- Novo canal `ERROR_JOURNAL_WRITE` (renderer para main), com payload `ErrorJournalEntry` sem `t`, preenchido no main. Declarado em `ipc-commands.ts` e exposto por `preload-error-journal.ts`, sem crescer `main.preload.ts` nem `electron-api.interface.ts` (baseline). Workers: `worker.on('error')` e mensagens `journal` tratadas nos clientes do main (`database-worker-client.ts`, `epg-worker-runtime.ts`, `playlist.events.ts`).
- Os workers enviam `{ type: 'journal', entry }` pela porta de mensagens existente, e o main grava.
- `DB_M3U_CATALOG_FAVORITE_SET` mantem o contrato; so muda o tempo de resposta, de ate cerca de 60 s.
- Configuracoes novas (`epgRefreshHours`, `epgOnlyPlaylistChannels`, `externalPlayersEnabled`) seguem o padrao de `settings-store.defaults.ts` e a migracao de configuracoes existente.

## Validacoes

- Journal: nenhuma linha com `://` seguido de credencial, nem `username=`, `password=` ou `token=`. O teste injeta uma URL sintetica com credencial e confere a redacao.
- `withBusyRetry`: lock segurado 1,5 s por outro `worker_thread` com orcamento de 3 s: a escrita conclui; lock alem do orcamento: falha com `retried > 0`; uma leitura enviada durante a espera responde antes.
- `resolveAutoPlayer`: tabela de casos com formato aprendido e nao aprendido, com e sem runtime; erro de rede nao ensina formato.
- Filtro do EPG: fonte sintetica com 1000 canais, dos quais 10 estao na lista; grava 10, e com a chave desligada grava 1000.

## Edge cases

- Duas abas ou janelas: o journal tem um escritor so, no main.
- PWA sem a ponte: o `ErrorHandler` so loga no console.
- Disco cheio ao gravar o journal: engolir, sem loop de erro sobre erro.
- Favorito alternado duas vezes durante a espera: a segunda chamada espera a primeira (`writing` ja existe no toggle) e o resultado final e o do ultimo clique.
- Runtime do MPV ausente: Automatico cai para Video.js, e o seletor mostra "MPV embutido, indisponivel".
- Playlist padrao excluida: limpa a marca e segue a regra atual.
- Lista sem `tvg-id`: o filtro usa o nome normalizado.

## Performance

- Escrita do favorito: o lock de escrita fica em menos de 200 ms, porque a leitura do payload sai da transacao (hoje 2 a 3,5 s na lista de 272 MB).
- Journal: escrita assincrona com buffer, sem `fs.*Sync` no caminho do renderer.
- EPG filtrado: o banco nao cresce com canais fora das listas; medir tamanho e duracao do import antes e depois no `progress.md`.
- MPV embutido: RSS do app e do helper tocando 10 min de um episodio, comparado ao Video.js (sessao do usuario, C-19).
