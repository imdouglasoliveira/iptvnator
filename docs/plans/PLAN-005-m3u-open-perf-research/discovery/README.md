# Discovery PLAN-005: o que ainda trava a abertura de M3U grande no Windows

> 2026-11-24. Fase: discovery. Base: build local `d6fb709d9` (A-01 aplicada). Dados reais: só tempos agregados.
> Fontes: medição M-01 (progress.md), relatório codex (`tmp/iptvnator/plan-005/report-codex.md`), relatórios opencode (mercado e desenho, quando chegarem).

## Medição que decide (M-01)

A playlist chega ao renderer em 3,7 s. O primeiro canal aparece em 37,1 s, no mesmo instante em que as consultas de EPG respondem (programa atual 15,3 s; metadata 30,3 s). Uma segunda consulta de programa atual começa em 39,8 s e não termina em 67 s.

## Achados validados

| ID | Achado | Evidência | Validação do orquestrador |
|---|---|---|---|
| F-10 | As consultas de EPG da lista rodam com better-sqlite3 na conexão do **main** do Electron. SQLite síncrono no main trava o event loop: IPC, mensagens do worker, chunks lazy e eventos de janela esperam. É o travamento que o usuário vê no Windows. | `epg-query.service.ts:18`, `connection.ts:1041`, `docs/architecture/sqlite-db-worker.md:13`; M-01 | confirmado no código (`epg.events.ts:285-291` chama `epgQueryService` direto) e coerente com M-01 |
| F-11 | A lista pede EPG para todas as chaves do catálogo (tvg-id, senão tvg-name, senão nome): com 0,5% de tvg-id, quase 380k chaves por nome. Uma passagem gera cerca de 38 consultas de mapping (blocos de 10k) e 760 de candidatos (blocos de 500), com `LOWER(...)`, mais fallbacks legado e global. | `channel-list-container.component.ts:532-542`, `epg-query.service.ts:49/793/824`, `epg-mapping.operations.ts:10/46` | confirmado (leitura parcial) |
| F-12 | O ciclo repete: timer de 60 s, mudança de escopo, offset e "EPG disponível" refazem a consulta completa; metadata não tem cache; cancelar a subscription não cancela o SQL já enviado. | `channel-list-container.component.ts:261/283/303/480/490`, `epg-channel-metadata.lookup.ts:76`, `epg-scoped-batch.lookup.ts:83/118` | coerente com M-01 (segunda consulta > 67 s) |
| F-13 | A metadata XMLTV (nome e logo) é pedida mesmo com `tvg-logo` em 99,9% dos itens. | `channel-list-container.component.ts:542` | hipótese de ganho, medir taxa de uso |
| F-14 | A abertura aguarda projeções de favoritos e histórico; com referências M3U, cada uma pode calcular SHA-256 das 380k URLs em sequência. | `favorites-playlist-adapter.ts:121`, `history-playlist-adapter.ts:177`, `favorites-sync.reducer.ts:37` | condicional; na M-01 (banco novo, sem favoritos) o intervalo leitura→EPG foi 2,1 s, então não pesou ali. Medir com favoritos |
| F-15 | A-01 ainda faz `JSON.parse` + `JSON.stringify` do documento no worker antes de mandar a string. | `database.worker.ts:804/809`, `app-playlist-codec.ts:200` | confirmado; o worker gastou 2,9 s no total |
| F-16 | Favoritar ainda lê o documento inteiro e regrava com objeto completo pelo IPC (sem a A-01). | `playlists.service.ts:1008/391`, `main.preload.ts:887` | confirmado por leitura; medir |

## Propostas (ordem sugerida, cada uma mensurável sozinha)

| ID | Proposta | Ganho esperado | Custo | Risco |
|---|---|---|---|---|
| B-01 | Tirar as consultas de EPG do main: atendê-las num worker (o de banco ou um de leitura EPG), com o mesmo contrato IPC | o main deixa de travar; a janela responde durante a abertura e nos tiques | M | contrato de ownership do SQLite; journeys de EPG |
| B-02 (A-02) | Consultar EPG só das chaves da janela visível (CDK) com buffer, e cache por chave | de ~380k para dezenas de chaves por consulta | M | atualizar ao rolar e trocar de grupo |
| B-03 | Não pedir metadata XMLTV para itens que já têm `tvg-logo`; cache de metadata | tira a consulta mais lenta (30 s) da abertura | P | perder logo de fallback em casos raros |
| B-04 | Primeira pintura sem depender de nada além da leitura da playlist (EPG chega depois) | abertura perto de 4 a 6 s | P/M | confirmar o que hoje segura a pintura |
| B-05 | Worker devolve `playlists.payload` cru quando as colunas autoritativas batem (sem parse+stringify) | ~1 a 2 s a menos na leitura | M | semântica das colunas sobrepostas |
| B-06 | Projeções de favoritos/histórico fora da barreira da primeira pintura, com índice de hash em cache | depende do usuário (favoritos M3U) | M | identidade por URL |
| B-07 (A-03) | Canais em linhas SQLite com paginação; favoritos e recentes primeiro | abertura < 1 s, escala para milhões | G | migração; plano próprio |

Todas com kill switch, conforme AGENTS.md (mudança de performance visível ao usuário).

## Medições pendentes antes de planejar

1. M-02: mesma linha do tempo com a EPG desligada para a playlist (ou sem `x-tvg-url`), para provar que o primeiro canal cai para ~4 a 6 s.
2. M-03: CPU do main durante a abertura (perfil do main via `--inspect`), para confirmar F-10 em números.
3. M-04: abertura com favoritos e recentes M3U, para pesar F-14.
4. Medir só com uma instância do app aberta (o usuário testa em paralelo; duas instâncias travam a máquina dele).

## Revisão do codex 2 (validador do discovery acima)

- F-10, F-11 e F-13 confirmados. Os mappings também rodam no main (`epg-mapping.service.ts:48`).
- F-12 corrigido: programas atuais já têm cache por chave com TTL de 60 s e compartilhamento de lotes idênticos (`epg-program-cache.ts:13/46`, `epg-scoped-batch.lookup.ts:37/57`). Cada gatilho percorre a lista inteira para montar as chaves, mas nem todo gatilho vai ao banco. Metadata não tem cache.
- B-04 corrigido: o código já cria as linhas sem esperar o `forkJoin` do EPG (`channel-list-container.component.ts:303/542`, templates `all` e `groups`). O que segura a primeira linha ainda não está provado.
- **Cuidado com a M-01:** o "primeiro canal visível" foi observado por Playwright via CDP. No Electron o servidor de DevTools passa pelo processo principal; com o main travado em SQLite, a resposta do CDP também atrasa. Os 37,1 s podem ser em parte atraso de observação (H-04 do codex 2). A próxima medição registra os marcos dentro do renderer (MutationObserver e `performance.now()`), lidos só no fim.
- B-01: o encaixe preferido é o worker de banco existente, com a resolução de mappings, a consulta e o remapeamento todos no worker; mesmos canais IPC; kill switch sugerido `IPTVNATOR_DISABLE_EPG_QUERY_WORKER`. O ganho garantido é a janela responder; tempo de EPG e primeira pintura precisam de medição. Atualizar `docs/architecture/sqlite-db-worker.md` (ownership).
- B-02: ligar no `renderedRangeStream` do CDK nas views `all` e `groups` (grupo inteiro não basta: o maior tem 62.755). Consultar só chaves ausentes ou vencidas, coalescer, limitar concorrência e o tamanho do cache. Timer de 60 s só sobre a janela ativa.
- B-03: filtrar metadata para itens sem `tvg-logo` preserva a regra atual de logo (`channel-logo-fallback.util.ts:8`).
- Falta journey para "abrir M3U grande": a J2 mede portal Xtream. O contrato pede contador antes de otimizar; a escolha do journey é do mantenedor.

## Mercado e boas práticas (opencode, com fontes no relatório)

- O mesmo anti-padrão está documentado no Jellyfin: guia pedindo tudo de uma vez (jellyfin-web#7603: 870 canais, 9 s; o Emby pede só os 25 visíveis e abre na hora) e refresh refazendo todos os canais (jellyfin#17476).
- Players que abrem 300k+ rápido carregam por fases: favoritos e grupos primeiro, EPG só dos visíveis, resto em segundo plano, e guardam índice entre sessões (clubTivi testado com 324k; Megacubo, que é Electron, indexa em workers).
- Electron: a documentação de performance manda nunca bloquear o main; `postMessage` do Electron transfere só `MessagePort`, não `ArrayBuffer` (electron#34905), então "zero-copy" de buffer não existe; better-sqlite3 deve ficar em worker thread ou utilityProcess, nunca em Web Worker do renderer (o arranjo atual está certo).
- Windows: Defender e ASAR pesam no startup, não no clique-até-canal; aumentar heap do V8 não resolve (limite de 4 GB com pointer compression).
- Separar os 1.813 canais ao vivo dos 378k filmes e episódios aparece como técnica barata de "hot set" (Kodi, Hypnotix, Tentacle).

## Próxima medição (M-02), quando o usuário fechar o app dele

Uma instância só, banco isolado novo, lista real:
1. Marcos dentro do renderer, guardados em memória: retorno do bridge, fim do `getPlaylist`, `setChannels`, fim do loading, primeiro range do CDK, inserção da primeira linha (MutationObserver), frames de `requestAnimationFrame` para medir congelamento.
2. Perfil de CPU do main (`--inspect`) na mesma rodada, agregando tempo em SQL de EPG.
3. Rodada de controle com EPG desligado (sem fontes globais e sem `x-tvg-url`), conferindo zero chamadas de programas e metadata.

## Opções de desenho (opencode, trilha que era do antigravity; relatório em fontes/report-design-opencode.md)

Achados novos, conferidos por amostra no código:
- O `ChannelListContainer` existe duas vezes (sidebar e lista em tela cheia: `sidebar.component.html:1-2`, `m3u-fullscreen-channel-list.component.html:26-36`). Cada instância roda o próprio pipeline de EPG, então as consultas dobram.
- O worker de banco não tem fila, prioridade nem cancelamento de leitura; o cancelamento existente (`DB_CANCEL_OPERATION`) cobre só escritas.
- Não existe journey nem contador de "abrir M3U". O contrato de performance manda criar o contador antes de otimizar.
- O dashboard faz 19 leituras de payload inteiro no `launch-large`; já existem fast paths (`DB_GET_APP_PLAYLIST_FAVORITE_CHANNELS`, `DB_GET_APP_PLAYLIST_METAS`) para copiar.
- Arquivos centrais (`epg-query.service.ts`, `channel-list-container.component.ts`, `playlists.service.ts`, `database.worker.ts`) estão na baseline de 400 linhas: podem ser editados, mas a lógica nova vai para arquivos novos.

Sequência sugerida pelo relatório (uma entrega, um contador):

| # | Entrega | Contador |
|---|---|---|
| E0 | Journey `open-m3u` com fixture sintética de 380k (só instrumentação) | `clickToFirstChannelMs`, `main.epgLookupStatementsPerTick` |
| E1 | Um dono só para o EPG da lista + EPG da janela visível + teto de chaves (B-02, B-03) | `main.epgLookupStatementsPerTick` |
| E2 | Exclusão fora da fila de leitura (A-04) | espera de `dbGetAppPlaylist` com delete concorrente |
| E3 | Índice leve ao lado do blob (grupos, contagens, primeira página); documento inteiro em segundo plano | bytes lidos até o primeiro canal |
| E4 | Fast paths do dashboard | `launch-large` |
| E5a-c | A-03 em três partes (schema invisível, paginação keyset, FTS5) | por parte |

Divergência com o codex 2: o opencode deixa B-01 (EPG fora do main) para depois de medir e pede decisão do mantenedor sobre `sqlite-db-worker.md:595-612`; o codex 2 recomenda B-01 cedo pelo efeito na responsividade. A M-02 e o monitor de reprodução decidem.

## Travamentos na reprodução (monitor M-05, 10 min, app do usuário assistindo um canal ao vivo)

Monitor ligado por CDP à janela já aberta (sem segunda instância), amostra por segundo do `<video>` e do relógio do renderer, cruzado com o trace IPC do main. Só tempos.

| Medida | Valor |
|---|---:|
| Tempo observado | 626 s |
| Travamentos (vídeo tocando sem avançar) | 6, somando 369 s; os maiores 192 s e 164 s |
| Buffer à frente do ponto de reprodução | mediana 0,06 s; p90 19,9 s |
| Consultas de EPG longas no main | 19 (12 metadata, 6 programa atual, 1 programas do canal), de 9 a 31 s cada |
| Renderer congelado (timers sem rodar) | 3 vezes, 91 s, 93 s e 89 s |

Linha do tempo: as consultas de EPG terminam aos 188-199 s, 315-324 s e 508-509 s; o renderer congela logo depois, de 200 a 291 s, de 327 a 420 s e de 516 a 604 s. O vídeo trava nesses mesmos trechos.

Mecanismo (confirmado no código): a resposta de `GET_CURRENT_PROGRAMS_BATCH` e de `EPG_GET_CHANNEL_METADATA` tem uma entrada para **cada chave pedida**, inclusive `null` para quem não casou (`epg-mapping.service.ts:67-71`, `epg-query.service.ts:334`). Com ~380k chaves, cada resposta é um objeto de ~380k propriedades que atravessa o IPC e o `contextBridge` propriedade a propriedade, o mesmo custo que a A-01 removeu da leitura da playlist (lá eram 107 s). Com o renderer parado, o player (que roda no renderer e alimenta o `<video>` via MSE) não anexa os segmentos que chegam; o buffer zera e o vídeo congela. As duas instâncias do `ChannelListContainer` (sidebar e tela cheia) dobram o efeito.

Os 165 s iniciais de travamento coincidem com a abertura e a troca de canal; o provedor não foi descartado como causa secundária (buffer p90 de 19,9 s mostra que, quando o renderer está livre, os segmentos chegam).

Correções, todas já na lista (B-01 a B-03, E1), com uma adição:
- B-08: a resposta do EPG não devolve `null` por chave nem atravessa como objeto gigante; só os acertos, e só das chaves visíveis. Se ainda for grande, viaja como string JSON (como na A-01).

### Monitor M-06 (25 min, mesma sessão)

| Medida | Valor |
|---|---:|
| Tempo observado | 1.495 s |
| Travamentos | 7, somando 473 s (32%); maiores 265 s, 111 s, 90 s |
| Renderer congelado > 5 s | 6 vezes, de 88 a 104 s cada |
| Consultas de EPG longas no main | 40 (26 metadata, 13 programa atual), de 9 a 31 s; main ocupado com EPG 26% do tempo |
| Quadros perdidos | 0 de 454 decodificados |

Correção do M-05: só 2 dos 6 congelamentos começam até 15 s depois de uma resposta de EPG. A duração fixa (~90 a 104 s) pede outra explicação ou um passo intermediário. Medição em curso: perfil de CPU do renderer do app aberto por 5 min (sem nova instância) para ver o que roda durante o congelamento. Experimento decisivo barato: desligar o EPG da playlist por 10 min com o monitor ligado.

Erro relatado no mesmo período: `media-decode-error`, engine `mpegts`, player `videojs`, stage `loader`, container `ts`, `avc1.64001f`/`mp4a.40.2`, depois de o canal tocar normalmente. Hipótese: o player retoma depois do congelamento com o stream TS acumulado e falha ao decodificar; o canal não está quebrado.

## Teste do PR upstream #2216 (Movies/Series para M3U) com a lista real

Lista extraída do banco isolado (`tmp/iptvnator/real-list/items.json`, fora do repositório, nunca publicada). Harness delegado ao codex (só dados sintéticos para ele); a rodada com a lista real é do orquestrador e imprime só agregados: tempo e memória da classificação, matriz de confusão contra o tipo do caminho da URL, padrões anonimizados dos erros, estatística de séries.

### Causa dos congelamentos de ~90 s (perfil M-07, 5 min, app aberto)

Perfil de CPU do renderer: um único trecho ocupado de 93 s; 87 s em código nativo chamado de dentro do chunk do `database-electron.service` (as chamadas `window.electron.db*`), o que é o custo do `contextBridge` copiando um argumento ou resposta enorme.

O trace do main da sessão inteira fecha o quadro: **11 chamadas de `dbUpsertAppPlaylist`, de 25 a 31 s cada no main**, e 14 leituras inteiras (`dbGetAppPlaylistJson`).

Mecanismo (confirmado no código):
- Tocar um canal grava "vistos recentemente" por `historyMutation` (`playlists.service.ts:1395`), e favoritar passa por `favoriteMutation` (`:1012`).
- As duas leem o documento inteiro (`getPlaylistById`, ~4 s) e regravam o documento inteiro com `persistPlaylistMutation` → `dbUpsertAppPlaylist(playlist)` (`:403`), passando o objeto `Playlist` de 380k itens pelo `contextBridge` (cópia propriedade a propriedade, ~90 s no renderer) e depois pelo worker (25 a 31 s de stringify e escrita).
- Durante esses ~90 s o renderer não roda nada: o mpegts.js não anexa dados ao `<video>`, o vídeo para; ao voltar, o stream TS acumulado pode falhar na decodificação (`media-decode-error`, stage `loader`).

É o mesmo defeito que a A-01 corrigiu na leitura, agora na escrita. Correções candidatas:
- B-09 (pequena, mesmo padrão da A-01): o upsert atravessa como string JSON, com kill switch. Tira a cópia de ~90 s do renderer; o worker continua regravando 96 MB.
- B-10 (estrutural): favoritos e vistos recentemente como escrita parcial no worker (a tabela `playlists` já tem colunas `favorites` e `recently_viewed`; há precedente em `DB_GET_APP_PLAYLIST_FAVORITE_CHANNELS`), sem ler nem regravar o documento.

Custo do trace: `summarizeObject` do `IPTVNATOR_TRACE_IPC` gastou ~1 s em 5 min; não muda a conclusão.

Memória do app no fim da sessão (lista 380k, ~1 h, reproduzindo): renderer 1.895 MB, main 1.659 MB, GPU 197 MB, total 3.915 MB.

### O erro "could not decode" é queda da conexão do stream (monitor de rede M-08, 40 min)

Monitor por CDP (rede, console) na mesma janela; hosts anonimizados, mensagens com URL removida.

- O stream ao vivo é uma conexão HTTP longa de MPEG-TS (mpegts.js). Três vezes a conexão caiu: `net::ERR_HTTP2_PROTOCOL_ERROR` no `.ts`, seguido de `[IOController] Loader error ... Fetch stream meet Early-EOF` e `[TransmuxingController] IOException: type = UnrecoverableEarlyEof`.
- A tela mostra isso como `media-decode-error` ("could not decode"), mas o diagnóstico traz `stage: loader`: o carregador perdeu a conexão; o decodificador não falhou. O canal não está quebrado, e o app não tenta reconectar sozinho.
- Duas das três quedas vieram 27 s e 36 s depois do fim de um congelamento de ~90 s do renderer; a terceira, 259 s depois. Hipótese a provar: com o renderer parado, ninguém lê o stream, a janela de fluxo do HTTP/2 enche e o servidor derruba a conexão; o erro aparece quando o buffer acaba. Mesmo que não seja isso, quedas de conexão de stream ao vivo acontecem e precisam de reconexão.
- Outros erros: 10 `EPG scoped batch current programs error` (o timeout de 5 s do lookup de programas, com o main ocupado); 503 em 3 de 10 logos de um host de imagens (lado do provedor, sem efeito na reprodução).

Correções candidatas:
- B-11: no `UnrecoverableEarlyEof`/erro de rede do loader em live, recriar o player e reconectar no mesmo canal com limite de tentativas e espera crescente, antes de mostrar a tela de erro; classificar como "conexão interrompida", não como "decode".
- B-12: registrar cada falha com fase (abrir x no meio), tipo (rede, decode, HTTP), tentativas de recuperação e resultado, para separar instabilidade momentânea de canal fora do ar (ver relatório de registro de falhas).

## PR upstream #2216 com a lista real (só agregados; resultado em fontes/pr2216-lista-real-agregado.json)

| Medida | Valor |
|---|---:|
| Itens | 380.373 |
| Classificação do PR | 1.813 ao vivo, 47.984 filmes, 330.576 episódios |
| Acerto contra o tipo do caminho da URL | 378.555 de 378.560 (5 erros); os 1.813 ao vivo não têm segmento no caminho e o PR os pôs em ao vivo |
| Erros | 5 filmes (`/movie/`, `.mp4`) com `S01E02` ou `1x02` no nome viraram episódio: o nome venceu a evidência do caminho |
| Séries montadas | 10.118 (mediana de 12 episódios, p90 72, máximo 1.877); 338 com um episódio só; 29.862 linhas repetidas agrupadas; nenhum episódio perdido |
| Custo por carga (Node, mediana de 3) | classificar 153 ms, índice 175 ms, séries 633 ms (heap ~0,5 GB) |

Sugestões para o PR, com estes números: (1) quando o caminho diz `/movie/`, ele deve vencer o nome; (2) o catálogo de séries custa ~0,6 s a cada carga no thread do renderer: calcular sob demanda (só ao abrir a aba Series) ou memoizar por revisão da playlist.

Recomendação do codex A: esperar o merge upstream do #2216 (amplo, conflita com as nossas branches) e só acompanhar #2319, #2256 e #2217. Erros de reprodução: hoje nenhum erro de reprodução vai para o SQLite; a saúde de fonte fica no `localStorage` e é por playlist, não por canal (fontes/report-errors-codex.md).

### Medição controlada M-09 (8 min, uma instância, perfis do renderer e do main com horário)

| t (s) desde o clique | Evento |
|---:|---|
| 4,2 | um canal começa a tocar (clique do script) |
| 7,4 a 8,8 | o usuário troca para um canal favoritado; toca |
| 11,4 a 121,7 | **renderer congelado 110 s**: 106,7 s em `chunk-BTTpMxc-.js:0:21865` → `:17950` → código nativo (a chamada `window.electron.dbUpsertAppPlaylist` copiando o `Playlist` de 380k itens pelo `contextBridge`) |
| 119,9 | o preload registra `dbUpsertAppPlaylist start` (só depois que a cópia termina) |
| 120,8 | vídeo em `waiting` |
| 123,1 | a conexão do stream cai: `ERR_HTTP2_PROTOCOL_ERROR`, `Early-EOF`, `UnrecoverableEarlyEof` → tela "could not decode" (o usuário viu às 14:51) |
| 127,5 | upsert gravado no worker (5,2 s) |
| 129,6 a 130,2 | nova leitura inteira da playlist (2,7 s) |
| 130,6 a 229,0 | **renderer congelado de novo 98 s**, mesma pilha; segundo `dbUpsertAppPlaylist` aos 227,4 s |

O main ficou ocioso (só 1,3 s ocupado em 8 min). Nenhuma consulta de EPG longa nesta rodada.

Conclusão: cada canal tocado enfileira uma gravação de "vistos recentemente" que lê a playlist inteira e a regrava pelo `contextBridge`; cada uma congela o renderer por ~100 s. Dois canais tocados em sequência deram 208 s de tela parada. O congelamento deixa o stream sem leitura, a conexão HTTP/2 cai ~1 s depois que o renderer volta, e o player mostra "could not decode". O usuário não precisa favoritar: basta tocar um canal. Isso põe B-09/B-10 (escrita de recentes e favoritos sem regravar o documento) como prioridade 1, e B-11 (reconectar o stream) como prioridade 2.
