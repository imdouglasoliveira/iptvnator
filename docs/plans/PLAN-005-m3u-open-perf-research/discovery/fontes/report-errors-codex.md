**Hoje esse erro não é gravado no SQLite como falha do canal. Deveria ser registrado como ocorrência de reprodução, preservando que o canal já havia tocado — sem classificá-lo automaticamente como indisponível.**

Discovery por leitura do checkout `918545a4f`, branch `perf/playlist-json-read`. Não alterei arquivos, instalei dependências, executei o app ou acessei dados de provedor. Li somente o snapshot autorizado do PR #2256, fora do `tmp/` deste worktree. As medições fornecidas pelo usuário não foram reproduzidas nesta rodada.

**Fatos verificados: persistência atual**

| Informação | Onde fica e quem grava | Quando / efeito na UI |
|---|---|---|
| Falha do player web | Diagnóstico em memória no renderer; sem gravação de saúde no SQLite | Alimenta painel e recomendações de recuperação. O controlador guarda o diagnóstico num `signal` e emite `playbackFailed(code)`. [web-player-recovery-controller.ts:186](E:/Github/monorepo-others/worktrees/iptvnator/plan-004/libs/ui/playback/src/lib/web-player-view/web-player-recovery-controller.ts:186) |
| Erro de MPV/VLC externo | Main classifica e envia `player-error`; renderer registra no logger e mostra notificação | Esse caminho não grava histórico por canal. [external-player-runtime.ts:62](E:/Github/monorepo-others/worktrees/iptvnator/plan-004/apps/electron-backend/src/app/events/external-player-runtime.ts:62), [electron.service.ts:99](E:/Github/monorepo-others/worktrees/iptvnator/plan-004/apps/web/src/app/services/electron.service.ts:99) |
| Histórico de conteúdo assistido | SQLite `recently_viewed`: `id`, `content_id`, `playlist_id`, `viewed_at`; gravação pelo worker | Inserção ou atualização da data alimenta “recentes”; não contém resultado ou motivo da reprodução. [schema.ts:144](E:/Github/monorepo-others/worktrees/iptvnator/plan-004/libs/shared/database/src/lib/schema.ts:144), [recently-viewed.operations.ts:93](E:/Github/monorepo-others/worktrees/iptvnator/plan-004/apps/electron-backend/src/app/database/operations/recently-viewed.operations.ts:93) |
| Recentes M3U | Renderer monta a referência e chama `addM3uRecentlyViewed`; existe armazenamento de histórico local pelo worker, além das representações legadas na playlist | Identidade/metadados/data do item, sem diagnóstico. [video-player.component.ts:1279](E:/Github/monorepo-others/worktrees/iptvnator/plan-004/libs/playlist/m3u/feature-player/src/lib/video-player/video-player.component.ts:1279), [database.worker.ts:443](E:/Github/monorepo-others/worktrees/iptvnator/plan-004/apps/electron-backend/src/app/workers/database.worker.ts:443), [history-sqlite.ts:16](E:/Github/monorepo-others/worktrees/iptvnator/plan-004/libs/shared/database/src/lib/history-sync/history-sqlite.ts:16) |
| Posição de reprodução | SQLite `playback_positions`: identidade de conteúdo/playlist, tipo `vod`/`episode`, posição, duração e atualização; main encaminha ao worker | Serve à retomada/marcação de conteúdo assistido. Não registra falhas. Há consumidores Stalker, portanto não é exclusivo de Xtream. [schema.ts:290](E:/Github/monorepo-others/worktrees/iptvnator/plan-004/libs/shared/database/src/lib/schema.ts:290), [playback-position.events.ts:17](E:/Github/monorepo-others/worktrees/iptvnator/plan-004/apps/electron-backend/src/app/events/database/playback-position.events.ts:17), [stalker-catalog-positions.ts:103](E:/Github/monorepo-others/worktrees/iptvnator/plan-004/libs/portal/stalker/feature/src/lib/stalker-catalog-positions.ts:103) |
| Saúde da fonte | Renderer grava `localStorage['source-health:history:v1']`, por playlist | Guarda último resultado conclusivo: `state`, `checkedAt`, `failingSince`, `lastSuccessAt`, `reason`, fingerprint da conexão. Não guarda URLs/credenciais. [source-health-history.service.ts:54](E:/Github/monorepo-others/worktrees/iptvnator/plan-004/libs/portal/shared/data-access/src/lib/source-health-history.service.ts:54), [source-reachability.ts:37](E:/Github/monorepo-others/worktrees/iptvnator/plan-004/libs/shared/interfaces/src/lib/source-reachability.ts:37) |

A saúde da fonte é atualizada quando `SourceHealthService.publish()` publica um resultado. Para M3U, o probe verifica a **fonte da playlist**, não cada transmissão. A UI considera a fonte problemática quando sua reachability é `bad` ou `expired`; isso não marca seus canais individualmente. [source-health.service.ts:384](E:/Github/monorepo-others/worktrees/iptvnator/plan-004/libs/portal/shared/data-access/src/lib/source-health.service.ts:384), [source-health-probes.service.ts:34](E:/Github/monorepo-others/worktrees/iptvnator/plan-004/libs/portal/shared/data-access/src/lib/source-health-probes.service.ts:34), [source-row.component.ts:109](E:/Github/monorepo-others/worktrees/iptvnator/plan-004/libs/playlist/shared/ui/src/lib/source-row/source-row.component.ts:109).

Não encontrei tabela/migration dedicada a falhas ou sucessos por canal. O `error_message` existente em `schema.ts:403` pertence a **gravações**, não a um histórico de saúde da reprodução.

**Fato verificado: o significado do diagnóstico apresentado**

O caminho do MPEG-TS é:

```text
mpegts.Events.ERROR(type, details, info)
→ createMpegTsPlaybackEvidence()
→ classifyMpegTsPlaybackIssue()
→ playbackIssue
→ estado de recuperação/painel no renderer
```

O listener não distingue “falhou ao abrir” de “tocou e depois caiu”, nem persiste o evento. [vjs-mpegts-session.ts:46](E:/Github/monorepo-others/worktrees/iptvnator/plan-004/libs/ui/playback/src/lib/vjs-player/vjs-mpegts-session.ts:46).

**`stage: loader` identifica o subsistema que produziu a falha; não significa que ela ocorreu antes de começar a tocar.** O loader continua lendo a conexão HTTP durante a reprodução.

Neste checkout, a combinação informada corresponde a:

```text
NetworkError + UnrecoverableEarlyEof
→ stage: loader
→ failure: truncated-stream
→ code: media-decode-error
```

Isso decorre dos dois mapeamentos: EOF irrecuperável vira `loader/truncated-stream`, e `truncated-stream` vira `media-decode-error`. [mpegts-playback-evidence.util.ts:86](E:/Github/monorepo-others/worktrees/iptvnator/plan-004/libs/playback/util/src/lib/diagnostics/mpegts-playback-evidence.util.ts:86), [playback-diagnostics.util.ts:256](E:/Github/monorepo-others/worktrees/iptvnator/plan-004/libs/playback/util/src/lib/diagnostics/playback-diagnostics.util.ts:256).

Portanto, **o texto “could not decode” não comprova incompatibilidade de codec**. Nesse caminho, pode representar interrupção/truncamento do transporte. A conclusão sobre `UnrecoverableEarlyEof` depende de o binário usar esse mesmo mapeamento: o relatório copiado exporta `stage` e o código genérico, mas omite `engineDetails` e `failure`. [playback-diagnostic-report.util.ts:37](E:/Github/monorepo-others/worktrees/iptvnator/plan-004/libs/ui/playback/src/lib/playback-diagnostic-panel/playback-diagnostic-report.util.ts:37).

**Onde a informação se perde:** a evidência detalhada chega ao estado de recuperação, mas não há gravação durável; o evento público reduz a informação ao código genérico. Ao limpar o diagnóstico, trocar a reprodução ou encerrar o renderer, esse estado deixa de servir como histórico. Na integração M3U ao vivo, o template também não conecta `playbackFailed` a um registrador. [web-player-recovery-controller.ts:206](E:/Github/monorepo-others/worktrees/iptvnator/plan-004/libs/ui/playback/src/lib/web-player-view/web-player-recovery-controller.ts:206), [video-player.component.html:120](E:/Github/monorepo-others/worktrees/iptvnator/plan-004/libs/playlist/m3u/feature-player/src/lib/video-player/video-player.component.html:120).

**Fatos e hipótese: pausa longa do renderer**

Fatos no caminho Video.js/mpegts.js:

- O app chama `createPlayer()` sem configuração adicional de workers. Na dependência instalada `1.8.2`, `enableWorker` e `enableWorkerForMSE` são falsos; a seleção usa `PlayerEngineMainThread`. Esse “main thread” é o **thread do renderer**, não o processo principal do Electron. [vjs-mpegts-session.ts:49](E:/Github/monorepo-others/worktrees/iptvnator/plan-004/libs/ui/playback/src/lib/vjs-player/vjs-mpegts-session.ts:49), [mse-player.ts:44](E:/Github/monorepo-others/worktrees/iptvnator/plan-004/node_modules/mpegts.js/src/player/mse-player.ts:44).
- Os segmentos produzidos pelo transmuxer são anexados ao MSE nesse caminho. Se o JavaScript do renderer parar, novos appends não são processados; o vídeo pode continuar consumindo o buffer já anexado até esgotá-lo. [player-engine-main-thread.ts:192](E:/Github/monorepo-others/worktrees/iptvnator/plan-004/node_modules/mpegts.js/src/player/player-engine-main-thread.ts:192).
- Os mecanismos opcionais de perseguição de latência estão desligados por padrão. Portanto, retomar a execução não garante voltar imediatamente ao ponto ao vivo. [config.js:20](E:/Github/monorepo-others/worktrees/iptvnator/plan-004/node_modules/mpegts.js/src/config.js:20), [documentação oficial da configuração](https://github.com/xqq/mpegts.js/blob/v1.8.2/docs/api.md#config).
- No modo live, um `EarlyEof` é promovido a `UnrecoverableEarlyEof`; a reconexão interna por intervalo mostrada nesse trecho é condicionada a conteúdo não live. [io-controller.js:602](E:/Github/monorepo-others/worktrees/iptvnator/plan-004/node_modules/mpegts.js/src/io/io-controller.js:602).

**Hipótese compatível com M-05:** durante a pausa, dados podem acumular nos buffers de transporte/navegador, surgir contrapressão TCP ou a conexão ser encerrada. Quando o renderer volta, pode haver atraso acumulado ou EOF. O congelamento não implica acúmulo ilimitado, corrupção ou erro de decode inevitável. O JSON fornecido não permite atribuir o encerramento ao renderer, à rede ou ao servidor.

**Proposta: registrar ocorrências, derivar a saúde depois**

Sugiro duas tabelas novas, independentes do payload gigante da playlist:

| Tabela proposta | Campos principais |
|---|---|
| `playback_attempts` | `attempt_id`, chave opaca da fonte/canal, início, primeiro avanço, último avanço, fim, fase `opening/playing/recovering`, duração efetivamente tocada, resultado |
| `playback_incidents` | `event_id`, `attempt_id`, instante, engine/player, código público, `engine_type`, `engine_detail`, `failure`, `stage`, HTTP status opcional, recuperação tentada e resultado |

Um resumo por canal pode guardar `last_success_at`, falhas de abertura por janela temporal, interrupções após sucesso e tentativas distintas. Contadores da mesma tentativa devem ser deduplicados: dez callbacks do mesmo incidente não são dez canais mortos.

Para identidade M3U, usaria **HMAC local da identidade estável já usada pelo app**, calculado somente para canais tentados, com segredo local. O registro não conteria URL, título, endpoint, headers, credencial, erro bruto ou o objeto completo `PlaybackDiagnostic`. Logs continuariam passando pelo redator compartilhado; a persistência usaria lista explícita de campos permitidos. [redact-sensitive-data.ts:197](E:/Github/monorepo-others/worktrees/iptvnator/plan-004/libs/shared/logging/src/lib/redact-sensitive-data.ts:197).

Política proposta, ainda dependente de decisão de produto:

- Registrar esse caso como **“interrupção após reprodução”**, inicialmente de causa indeterminada.
- Confirmar sucesso por avanço sustentado do tempo de mídia; `loadedmetadata` sozinho não basta.
- Separar falhas de acesso/rede, decodificação/MSE e sinais de congestionamento local.
- Derivar “falha recorrente” de tentativas independentes distribuídas no tempo, considerando último sucesso e recuperação.
- Codec/DRM não qualificariam o canal como indisponível. HTTP 403 indicaria acesso negado, sem provar canal morto.
- Um sucesso removeria a indicação atual de indisponibilidade, preservando o histórico limitado por retenção.
- Tentativas interrompidas por fechamento/crash ficariam como incompletas, sem contar como falha do canal.

Isso amplia **O-1** da análise anterior: erros de decode também merecem registro, mas não necessariamente entram na regra de ocultação de **O-2**. Registro, classificação e decisão de esconder devem permanecer separados.

No Electron, o encaixe seria renderer → preload → handler fino no main → worker → operações SQLite, com eventos pequenos e gravação assíncrona, sem depender dela para tocar. As tabelas seriam aditivas, com criação idempotente e índices após as migrações necessárias; sem reescrever playlists ou reinterpretar recentes antigos como sucessos. A validação futura deve cobrir bancos históricos reais, upgrades com releases puladas e reinicialização repetida. [sqlite-db-worker.md:13](E:/Github/monorepo-others/worktrees/iptvnator/plan-004/docs/architecture/sqlite-db-worker.md:13), [database/README.md:111](E:/Github/monorepo-others/worktrees/iptvnator/plan-004/libs/shared/database/README.md:111).

**Relação com o PR #2256**

No snapshot baixado, o [PR upstream #2256](https://github.com/4gray/iptvnator/pull/2256) acrescenta observação de `waiting/stalled`: sem avanço de `currentTime` por 60 segundos, libera o keep-awake. Isso evita manter tela e bloqueio parental indevidamente ativos após um stream morrer.

A evidência está em [pr-2256.diff:2024](E:/Github/monorepo-others/tmp/iptvnator/plan-005/upstream-prs/pr-2256.diff:2024), constante em `:2032` e verificação/liberação em `:2088–2095`.

**O PR #2256 não acrescenta persistência de falhas, não marca canal indisponível e não recupera a transmissão nesse mecanismo.** Seu critério de progresso é uma referência útil para detectar stall, mas o temporizador também depende de o renderer voltar a executar. Não verifiquei o estado atual do PR no GitHub.

Nenhum teste ou medição foi executado, conforme a restrição de discovery.