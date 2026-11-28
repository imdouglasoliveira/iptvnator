**Recomendação: C-1 primeiro, C-2 como proteção dos demais upserts, C-3 em seguida; depois C-4 e C-5.** C-1 elimina o caminho identificado na M-09. C-2 reduz seu custo quando o documento completo ainda precisa ser gravado, mas mantém serialização e escrita proporcionais ao catálogo.

Inspecionei A em `918545a4f` (`perf/playlist-json-read`) e B em `54de0c2c6` (`chore/merge-pr-2216`). Os tempos abaixo são os fornecidos no discovery, não medições novas. Não editei, instalei, executei o app nem acessei `tmp/` ou dados de provedor.

As referências abaixo são de **B**, salvo indicação explícita de **A**. Arquivos novos são propostas, portanto ainda não têm linha.

**C-1 — Escrita parcial de recentes e favoritos**

**Nascer em B. Candidata a dois PRs upstream separados: recentes e favoritos**, compartilhando o contrato de atividade parcial.

O caminho atual continua sendo:

- `addM3uRecentlyViewed` → `addPlaylistRecentlyViewed` → `historyMutation` → leitura completa → `mutatePlaylistHistory` → `persistPlaylistMutation`.
- `favoriteMutation` → leitura completa → `mutateFavoritePlaylist` → bridge de sincronização ou persistência completa.

Isso está em [playlists.service.ts:1009](E:/Github/monorepo-others/worktrees/iptvnator/merge-2216/libs/services/src/lib/playlists.service.ts:1009), [playlists.service.ts:1395](E:/Github/monorepo-others/worktrees/iptvnator/merge-2216/libs/services/src/lib/playlists.service.ts:1395) e [playlists.service.ts:1486](E:/Github/monorepo-others/worktrees/iptvnator/merge-2216/libs/services/src/lib/playlists.service.ts:1486). As duas mutações recebem um `Playlist` completo: [playlist-history.ts:74](E:/Github/monorepo-others/worktrees/iptvnator/merge-2216/libs/services/src/lib/playlist-history.ts:74) e [favorites-events.ts:28](E:/Github/monorepo-others/worktrees/iptvnator/merge-2216/libs/services/src/favorites-events.ts:28).

O #2216 já oferece um ponto melhor para o chamador: `M3uRecentlyViewedRecorder.persist()` constrói um único item e publica apenas `recentlyViewed` no store, com `persist: false`. Preservar esse fluxo e o momento de confirmação de reprodução. Fonte: [m3u-recently-viewed.recorder.ts:27](E:/Github/monorepo-others/worktrees/iptvnator/merge-2216/libs/playlist/m3u/feature-player/src/lib/m3u-recently-viewed.recorder.ts:27).

**Armazenamento proposto**

| Estrutura existente | Papel no desenho |
|---|---|
| `playlists.favorites` e `playlists.recently_viewed` | Projeção local compatível; atualizar somente essas colunas. |
| Sidecars `favorite_local_records` e `history_local_records` | Estado de sincronização, escolhas locais e operações pendentes; preservar os protocolos existentes. |
| Tabela `recently_viewed` | Continuar atendendo conteúdo relacional de portais. Não usá-la para M3U nesta entrega. |
| `playlists.payload` | Catálogo e demais campos; nenhuma leitura ou atualização nas mutações de atividade. |

A distinção importa: a tabela `recently_viewed` exige `content_id` com FK para `content`, enquanto as colunas pequenas já existem em `playlists`. Fontes: [schema.ts:55](E:/Github/monorepo-others/worktrees/iptvnator/merge-2216/libs/shared/database/src/lib/schema.ts:55) e [schema.ts:146](E:/Github/monorepo-others/worktrees/iptvnator/merge-2216/libs/shared/database/src/lib/schema.ts:146).

**Encaixe concreto**

Criar:

- `libs/shared/interfaces/src/lib/m3u-activity-mutation.ts`: comandos e respostas pequenas.
- `libs/services/src/lib/m3u-activity-mutation.ts`: seleção do caminho, fila e publicação.
- `apps/electron-backend/src/app/database/operations/m3u-activity.operations.ts`: leitura das colunas, validação e transação.
- Módulo compartilhado de operações puras de histórico/favoritos, extraindo a semântica hoje embutida nas mutações.

Adicionar ao protocolo, preload e handlers:

```text
DB_GET_M3U_ACTIVITY
  → metadados mínimos + favorites/recentlyViewed + versão/CAS

DB_MUTATE_M3U_ACTIVITY
  → playlistId + comando explícito + identidade da fonte + CAS
  ← campos alterados + versão
```

Comandos: `history.touch/remove/clear` e `favorites.setMembership/reorder`. **Nenhum callback atravessa IPC.** O efeito atual de favoritos já representa a intenção de adicionar/remover e reordenar; convertê-la em comandos, preservando a aplicação sobre o estado vigente: [effects.ts:87](E:/Github/monorepo-others/worktrees/iptvnator/merge-2216/libs/m3u-state/src/lib/effects.ts:87).

O worker deve:

1. Confirmar existência, tipo M3U e identidade vigente da fonte.
2. Ler somente colunas pequenas.
3. Aplicar a operação na mesma transação síncrona.
4. Atualizar projeção e, quando aplicável, sidecar/pending com CAS.
5. Retornar somente atividade alterada; nunca o catálogo.

Manter `serializePlaylistWrite` no renderer, mas não depender dela para concorrência entre janelas. A transação/CAS no worker é a proteção definitiva.

**Sincronização e comportamento visível**

Não basta substituir `persistPlaylistMutation`: os bridges atuais projetam estado e podem buscar o catálogo ou calcular índices de todas as URLs. Criar entradas específicas por ação que recebam o canal já selecionado, sua URL e snapshot. Calcular a referência/hash apenas desse item; reordenação trabalha sobre favoritos, não sobre todos os canais.

Preservar:

- Histórico por URL, atualização de `added_at`, mesclagem do snapshot existente e ordenação do mais recente para o mais antigo.
- Remoção individual, em lote e limpeza; nenhum limite novo que descarte histórico.
- Ordem dos favoritos, referências legadas por ID/URL e entradas não resolvidas.
- Consentimento, modo local, operações pendentes, tombstones e proteção contra troca de perfil/fonte.
- Publicação para lista Recentes, favoritos locais/globais e dashboard, sem disparar uma releitura completa para confirmar a gravação.

Os sidecars já têm CAS no worker: [history-local.operations.ts:7](E:/Github/monorepo-others/worktrees/iptvnator/merge-2216/apps/electron-backend/src/app/database/operations/history-local.operations.ts:7) e [favorites-local.operations.ts:12](E:/Github/monorepo-others/worktrees/iptvnator/merge-2216/apps/electron-backend/src/app/database/operations/favorites-local.operations.ts:12). Para combinar sidecar e coluna, extrair primitivas síncronas dos stores e compô-las numa transação; não colocar `await` dentro dela.

**Compatibilidade e dados existentes**

O codec já sobrepõe as colunas ao documento: lê `favorites/recentlyViewed` separadamente e os coloca no resultado. Portanto, o JSON armazenado pode ficar com esses campos antigos sem prejudicar leitores que passam pelo codec. Fontes: [app-playlist-codec.ts:197](E:/Github/monorepo-others/worktrees/iptvnator/merge-2216/libs/shared/database/src/lib/app-playlist-codec.ts:197) e [app-playlist-codec.ts:249](E:/Github/monorepo-others/worktrees/iptvnator/merge-2216/libs/shared/database/src/lib/app-playlist-codec.ts:249).

Leitores que precisam continuar recebendo essa projeção:

- `getPlaylist` e `getPlaylistRecentlyViewed`.
- Adapters de histórico/favoritos e suas projeções sincronizadas.
- Exportação de backup.
- Merge de refresh.
- Dashboard/coleções.

Referências: [playlists.service.ts:601](E:/Github/monorepo-others/worktrees/iptvnator/merge-2216/libs/services/src/lib/playlists.service.ts:601), [history-playlist-adapter.ts:52](E:/Github/monorepo-others/worktrees/iptvnator/merge-2216/apps/web/src/app/services/history-playlist-adapter.ts:52), [favorites-playlist-adapter.ts:149](E:/Github/monorepo-others/worktrees/iptvnator/merge-2216/apps/web/src/app/services/favorites-playlist-adapter.ts:149), [playlist-backup.service.ts:344](E:/Github/monorepo-others/worktrees/iptvnator/merge-2216/libs/services/src/lib/playlist-backup.service.ts:344) e [playlist-refresh-merge.ts:56](E:/Github/monorepo-others/worktrees/iptvnator/merge-2216/libs/services/src/lib/playlist-refresh-merge.ts:56).

`DB_GET_APP_PLAYLIST_FAVORITE_CHANNELS` é precedente de resposta pequena, mas **ainda lê e interpreta o payload no worker** para resolver canais; não reutilizá-lo como leitura obrigatória de uma mutação: [playlist.operations.ts:336](E:/Github/monorepo-others/worktrees/iptvnator/merge-2216/apps/electron-backend/src/app/database/operations/playlist.operations.ts:336).

Duas proteções são obrigatórias:

- **Refresh concorrente:** um upsert completo antigo não pode repor atividade antiga. Diferenciar escrita de catálogo/metadados, que preserva atividade vigente no commit, de restore explícito, que pode substituí-la. Aplicar também ao upsert em lote.
- **Perfis históricos:** testar documentos antigos, colunas nulas e arrays vazios. `[]` significa limpeza, não ausência. Se houver formato histórico com atividade apenas no payload, normalizá-lo na migração/hidratação, antes da primeira ação; não fazer essa recuperação dentro de `touch` ou favorito.

A leitura JSON de A deve continuar serializando o documento **após** a sobreposição das colunas. Devolver `payload` cru futuramente exige resolver essa compatibilidade.

**Kill switch:** `IPTVNATOR_DISABLE_M3U_ACTIVITY_PARTIAL_WRITE=1`, selecionado antes da operação. Desligar o caminho novo deve continuar lendo as colunas atualizadas; não pode ressuscitar atividade do payload antigo.

**Regressões:** SQLite real com schema histórico; payload inalterado; zero leitura de payload e zero upsert completo por ação; duas janelas; touch repetido; ordem; limpeza sem ressurreição; favoritos não resolvidos; offline/sync; refresh/delete/restore concorrentes. Estender os E2E existentes de favoritos/histórico e o teste do recorder M3U.

**C-2 — Upsert completo por string JSON**

**Nascer em A como complemento da A-01; portar isoladamente para B. Candidata a PR upstream separado**, sem exigir a branch A inteira.

A possui `readDocumentPlaylist`, que prefere transporte textual e mantém compatibilidade com bridge antigo: [A/playlist-storage-backend.ts:131](E:/Github/monorepo-others/worktrees/iptvnator/plan-004/libs/services/src/lib/playlist-storage-backend.ts:131). A escrita atual entrega o objeto diretamente ao bridge: [B/playlists.service.ts:389](E:/Github/monorepo-others/worktrees/iptvnator/merge-2216/libs/services/src/lib/playlists.service.ts:389) e [main.preload.ts:886](E:/Github/monorepo-others/worktrees/iptvnator/merge-2216/apps/electron-backend/src/app/api/main.preload.ts:886).

Proposta:

```text
writeDocumentPlaylist
  → JSON.stringify no renderer
  → dbUpsertAppPlaylistJson(texto, operationId)
  → preload/main encaminham string
  → worker faz JSON.parse
  → upsert existente
  ← acknowledgement pequeno
```

Criar helper `playlist-json-write.ts` em `services` e decodificador `app-playlist-json-write.ts` nas operações do backend. Estender `PlaylistDocumentStore`, `ElectronBridgeApi`, protocolo e testes de contrato.

**O stringify precisa ocorrer antes de chamar `window.electron`.** Fazê-lo no preload mantém a cópia cara do argumento. O main também não deve fazer parse nem devolver o documento completo. Hoje a operação retorna apenas `{success: true}`: [playlist.operations.ts:152](E:/Github/monorepo-others/worktrees/iptvnator/merge-2216/apps/electron-backend/src/app/database/operations/playlist.operations.ts:152).

Kill switch: `IPTVNATOR_DISABLE_JSON_PLAYLIST_WRITE=1`. Expor a escolha/capacidade ao renderer antes da chamada; um switch somente no main chegaria tarde. Bridge antigo ou switch desligado usa o caminho de objeto.

Testar equivalência de persistência, argumentos primitivos no bridge, `operationId`, JSON inválido sem vazamento no erro, switch e bridge ausente. A primeira entrega cobre o upsert singular; o plural permanece dívida explícita, sem declarar cobertura total de gravações completas.

**Risco residual:** `JSON.stringify` continua síncrono no renderer e o worker continua regravando o documento. C-2 não promete tempo constante nem substitui C-1.

**C-3 — Reconectar MPEG-TS ao vivo antes da falha terminal**

**Nascer em B. Candidata a PR upstream separado.**

O ponto de interceptação é `VjsMpegTsSession`: seu listener transforma imediatamente o erro do engine em `playbackIssue`. Fonte: [vjs-mpegts-session.ts:47](E:/Github/monorepo-others/worktrees/iptvnator/merge-2216/libs/ui/playback/src/lib/vjs-player/vjs-mpegts-session.ts:47).

A evidência reconhece `UnrecoverableEarlyEof` como loader/truncated stream, mas a classificação final o converte em `MediaDecodeError`: [mpegts-playback-evidence.util.ts:90](E:/Github/monorepo-others/worktrees/iptvnator/merge-2216/libs/playback/util/src/lib/diagnostics/mpegts-playback-evidence.util.ts:90) e [playback-diagnostics.util.ts:256](E:/Github/monorepo-others/worktrees/iptvnator/merge-2216/libs/playback/util/src/lib/diagnostics/playback-diagnostics.util.ts:256). Depois, `handlePlaybackIssue` registra falha e abre a superfície de diagnóstico/recuperação: [web-player-recovery-controller.ts:186](E:/Github/monorepo-others/worktrees/iptvnator/merge-2216/libs/ui/playback/src/lib/web-player-view/web-player-recovery-controller.ts:186).

Criar:

- `mpegts-live-reconnect-policy.ts`: elegibilidade e orçamento.
- `vjs-mpegts-live-recovery.ts`: estado, timers e tentativa.
- Specs adjacentes com relógio controlado.

Política proposta, configurável para teste:

- Somente live; excluir VOD/catchup.
- Recuperar EOF irrecuperável, exceção de rede e timeout; HTTP transitório pode recuperar, autenticação/acesso negado não.
- Até três tentativas, com espera de 1, 2 e 4 segundos e timeout por tentativa.
- Reiniciar orçamento apenas depois de reprodução estável por uma janela definida, por exemplo 30 segundos.
- Uma tentativa por sessão; erro repetido não cria timers adicionais.

Recriar o engine mpegts com `pause/unload/detach/destroy` e nova instância no mesmo canal. Usar o reset coordenado quando for necessário remontar o Tech do Video.js, preservando volume e controles: [vjs-player.component.ts:300](E:/Github/monorepo-others/worktrees/iptvnator/merge-2216/libs/ui/playback/src/lib/vjs-player/vjs-player.component.ts:300).

Troca de canal, parada, destruição e fallback manual invalidam a geração da recuperação. Callbacks antigos não podem retomar o canal anterior. Reconexão não gera nova intenção de reprodução nem novo histórico.

Durante as tentativas, mostrar estado de reconexão; emitir diagnóstico terminal somente ao esgotar orçamento. Para EOF/rede no loader, apresentar **“Conexão interrompida”**, mantendo HTTP status e evidência estruturada. Decode/MSE/formato conservam suas classificações. Não inferir HTTP/2 apenas pelo EOF: essa informação pode não chegar pelo contrato público do engine.

Kill switch: `IPTVNATOR_DISABLE_MPEGTS_LIVE_RECONNECT=1`, disponível também na configuração do runtime web.

Testar sucesso na segunda tentativa, esgotamento, timeout, erro duplicado, troca de canal, pausa explícita, teardown, VOD e erro real de decode. Estender [mpegts-stalled-stream.e2e.ts](E:/Github/monorepo-others/worktrees/iptvnator/merge-2216/apps/electron-backend-e2e/src/mpegts-stalled-stream.e2e.ts) com servidor sintético que interrompe a conexão.

A M-09 sustenta corrigir o congelamento; a relação causal específica entre congelamento e queda HTTP/2 continua sendo hipótese.

**C-4 — EPG somente do canal ativo**

**Nascer em B, incorporando o fallback do #2319. Candidata a PR upstream separado.** A redução de informação nas outras linhas foi explicitamente solicitada aqui.

Hoje os gatilhos e o timer chamam `fetchEpgForChannels(this._channelList)`, que percorre a lista e consulta programas e metadata: [channel-list-container.component.ts:502](E:/Github/monorepo-others/worktrees/iptvnator/merge-2216/libs/ui/components/src/lib/channel-list-container/channel-list-container.component.ts:502) e [channel-list-container.component.ts:543](E:/Github/monorepo-others/worktrees/iptvnator/merge-2216/libs/ui/components/src/lib/channel-list-container/channel-list-container.component.ts:543).

Criar `M3uActiveChannelEpgService` em `libs/m3u-state/src/lib/`, exportado pelo alias público. Ele será o único dono das consultas automáticas de programa atual/metadata para a sessão M3U. Sidebar, fullscreen e cabeçalho consomem sua projeção.

O player já consulta metadata de uma chave ativa; incorporar esse caminho ao dono comum para evitar uma terceira consulta: [video-player.component.ts:475](E:/Github/monorepo-others/worktrees/iptvnator/merge-2216/libs/playlist/m3u/feature-player/src/lib/video-player/video-player.component.ts:475).

Contrato:

- Sem canal ativo: zero consultas automáticas.
- Ao trocar canal: consultar uma chave, preservando a resolução `tvg-id → tvg-name → nome`, mappings e escopo existentes.
- Troca de playlist, fontes EPG ou offset invalida a geração.
- Resposta atrasada de outro canal não altera a projeção atual.
- Programa atual e metadata falham independentemente.
- Metadata somente quando faltar `tvg-logo`, com cache por chave/escopo.
- Manter cache atual de programas; não tratar cada gatilho como ida obrigatória ao banco.

**Lista:** todos os canais mantêm nome, logo M3U/fallback visual, favorito e seleção. Somente a linha ativa recebe programa/progresso e logo XMLTV. As demais não mostram “sem informação de programa”, pois não foram consultadas. Preservar altura estável das linhas para não deslocar a rolagem. O placeholder atual fica em [channel-list-item.component.html:89](E:/Github/monorepo-others/worktrees/iptvnator/merge-2216/libs/ui/components/src/lib/channel-list-container/channel-list-item/channel-list-item.component.html:89).

**Timer:** remover os timers de consulta das duas instâncias da lista. Um timer de 60 segundos no dono comum revalida apenas o canal ativo; nenhum timer de metadata a cada minuto. O relógio visual de progresso pode permanecer sem SQL.

O schedule do canal ativo já nasce no efeito de seleção: [effects.ts:205](E:/Github/monorepo-others/worktrees/iptvnator/merge-2216/libs/m3u-state/src/lib/effects.ts:205). Preservá-lo e sua consistência com a nova projeção. Guia completo aberto explicitamente mantém seu próprio contrato; não é consulta automática da lista.

Kill switch: `IPTVNATOR_DISABLE_M3U_ACTIVE_ONLY_EPG=1`.

Testar duas listas montadas com uma única consulta, zero chamadas sem ativo, fallback por nome restrito ao ativo, logo existente, troca rápida, escopo/offset, timer e resposta tardia. Contador central: **máximo de uma chave por lote automático**, independentemente do tamanho do catálogo.

**C-5 — Refresh Xtream no uso, com frequência limitada**

**Nascer em B. Candidata a PR upstream separado**, diretamente sobre o #2217.

Remover o disparo automático das fontes Xtream no startup: [app.component.ts:322](E:/Github/monorepo-others/worktrees/iptvnator/merge-2216/apps/web/src/app/app.component.ts:322). Preservar a implementação de refresh, validação e publicação já existentes: [xtream-startup-refresh.ts:10](E:/Github/monorepo-others/worktrees/iptvnator/merge-2216/apps/web/src/app/services/xtream-startup-refresh.ts:10) e [xtream-startup-refresh.service.ts:46](E:/Github/monorepo-others/worktrees/iptvnator/merge-2216/libs/services/src/lib/xtream-startup-refresh.service.ts:46).

Criar `XtreamLiveRefreshScheduler` em `services`, com `ensureFresh(source, reason)`:

- Abrir a playlist Xtream, entrar na lista Live ou solicitar reprodução live aciona a verificação.
- Favoritos/dashboard que reproduzem live também passam pelo mesmo ponto.
- Abrir o app sem usar a fonte não dispara refresh.
- Respeitar `autoRefresh`, seleção de catálogos e `supportsXtreamSqliteDataSource`.
- Exibir/tocar o cache imediatamente; refresh roda em segundo plano.
- Compartilhar tentativa em andamento por fonte.
- Proposta inicial: intervalo mínimo de 15 minutos após sucesso e cooldown de 60 segundos após falha.
- Persistir sucesso por identidade/revisão da fonte; não usar um ID reutilizado para suprimir refresh de uma conexão nova.
- Refresh manual continua explícito e pode ignorar a janela de frequência.

O limite deve nascer como política testável, sem timer que volte a atualizar fontes inativas.

Os pontos locais de entrada incluem montagem/ativação da seção e `playLive`: [live-stream-layout.component.ts:908](E:/Github/monorepo-others/worktrees/iptvnator/merge-2216/libs/portal/xtream/feature/src/lib/live-stream-layout/live-stream-layout.component.ts:908) e [live-stream-layout.component.ts:936](E:/Github/monorepo-others/worktrees/iptvnator/merge-2216/libs/portal/xtream/feature/src/lib/live-stream-layout/live-stream-layout.component.ts:936). Cobrir também reprodução de coleções; apenas alterar `ngOnInit` deixaria esses caminhos de fora.

Preservar rebind por identidade do provedor, categorias retidas, favoritos, histórico, locks, exclusão e checagem de conexão antes do commit. Esse comportamento está documentado em [xtream-portal-compatibility.md:386](E:/Github/monorepo-others/worktrees/iptvnator/merge-2216/docs/architecture/xtream-portal-compatibility.md:386).

Kill switch: `IPTVNATOR_DISABLE_XTREAM_LIVE_REFRESH_ON_USE=1`, restaurando o gatilho anterior e desabilitando o novo, sem ativar ambos.

Testar startup sem fetch, primeiro uso, chamadas simultâneas, prazo, reinício, erro/offline, cache inválido, troca de conexão e atualização sem interromper playback. Adaptar `xtream-startup-refresh.e2e.ts` e seus testes unitários.

**Sequência de tasks e medições**

Os nomes abaixo são propostas. Cada task tem uma branch e um contador principal; tempos e memória são evidência adicional.

| Ordem | Branch/base | Entrega | Contador principal e comparação |
|---|---|---|---|
| T0 | `test/m3u-activity-perf`, B | Instrumentação sintética antes da correção | `wholeDocumentBridgeCallsPerHistoryTouch`; medir implementação atual. |
| T1 | `fix/m3u-history-partial`, B | C-1 recentes, leitura pequena e proteção contra refresh concorrente | Mesmo contador → **0**. |
| T2 | `fix/m3u-favorites-partial`, B + contrato T1 | C-1 favoritos, ordem e sync | `wholeDocumentBridgeCallsPerFavoriteMutation` → **0**. |
| T3 | `perf/playlist-json-write`, A; portar para B | C-2 | `objectDocumentBridgeCallsPerFullUpsert` → **0** com caminho textual. |
| T4 | `fix/mpegts-live-reconnect`, B | C-3 | `terminalFailuresPerRecoverableDisconnect` → **0** no cenário que recupera dentro do orçamento. |
| T5 | `perf/m3u-active-only-epg`, B | C-4 | `maxAutomaticEpgBatchKeys` → **≤1**. |
| T6 | `perf/xtream-refresh-on-use`, B | C-5 | `startupXtreamLiveRefreshRequests` → **0**. |

T0 deve estender a J3 para o período após `playing`, quando o histórico é gravado. A J3 atual termina em `playing`; J2 mede Xtream e não comprova abertura M3U: [performance-journeys.md:13](E:/Github/monorepo-others/worktrees/iptvnator/merge-2216/docs/architecture/performance-journeys.md:13). Registrar formalmente esse segmento e o contador antes de otimizar.

Medir antes/depois, com uma instância e fixtures sintéticas:

- **T1/T2:** tempo da ação, maior lacuna de frames/timers, leituras completas, upserts completos e bytes no bridge. Referência M-09: congelamentos de **110 s e 98 s**; meta funcional é não transportar nem acessar o catálogo nessas ações.
- **T3:** stringify no renderer, travessia do bridge, parse/serialização/escrita no worker e pico de memória. Não transformar a meta estrutural em promessa de ausência de pausas.
- **T4:** tempo até recuperação, tentativas, conexões simultâneas e falhas terminais. Separar recuperação de rede da correção dos congelamentos.
- **T5:** chaves, chamadas, SQL e bytes por seleção/tick; ocupação do main. Os **37,1 s** observados via CDP não devem virar baseline de pintura confirmada.
- **T6:** requisições no startup, primeiro uso e reaberturas dentro/fora do prazo; tempo para mostrar cache e para concluir refresh.

Marcos de renderer devem ser registrados internamente e lidos ao final. Comparar switch ligado/desligado em rodadas alternadas; baseline do ratchet só diminui com evidência do runner canônico: [performance-journeys.md:2018](E:/Github/monorepo-others/worktrees/iptvnator/merge-2216/docs/architecture/performance-journeys.md:2018).

Cada entrega inclui regressões, Electron E2E quando aplicável, nota em `.changes/` e atualização das docs canônicas de M3U, banco/worker, player ou Xtream. Lógica nova fica nos módulos propostos, abaixo do limite de 400 linhas, sem ampliar a baseline. Os switches devem ter remoção prevista em até duas releases.

Nenhum check foi executado nesta fase. Na execução, instalar/verificar dependências conforme o contrato, descobrir targets reais e então rodar testes focados, build do worker quando afetado, E2E e validações de documentação/notas.