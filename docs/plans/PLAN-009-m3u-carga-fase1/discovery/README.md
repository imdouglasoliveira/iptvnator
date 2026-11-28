---
plan_id: PLAN-009-m3u-carga-fase1
discovery_schema: v2
impact_class: structural
modo: delta
generated_at: 2026-11-27T00:30:00-03:00
---

# Discovery  -  Carregamento M3U, fase 1

> Insumo do PLAN-009. A pesquisa vive no PLAN-005 e e apontada, nao copiada: [README](../../PLAN-005-m3u-open-perf-research/discovery/README.md), [maquina-fraca](../../PLAN-005-m3u-open-perf-research/discovery/maquina-fraca.md), [cache-incremental](../../PLAN-005-m3u-open-perf-research/discovery/cache-incremental.md). Irmao: PLAN-010 (fase 2, canais em linhas no SQLite).

## Demanda

"Eu quero saber como e que a gente faz para otimizar mais o carregamento. E um computador que nao e tao bom [...] busca [...] como geralmente a galera otimiza para esses tipos de computador." "A gente nao precisa carregar tudo de uma vez. Vai carregando de acordo com o que a pessoa usou da ultima vez [...] carregar todos os meus canais favoritos primeiro e deixar eles prontos sempre. E uma vez que eu carrego a lista, por que a gente nao cacheia essa lista e verifica se nao teve alguma mudanca? [...] so atualiza onde houve mudanca." "Em relacao ao modo leve [...] eu to de acordo." "Nao da para ficar fazendo teste na maquina [...] entender o que as outras pessoas [...] fazem [...] e a gente simplesmente copia isso." Corte escolhido em 2026-11-27: duas fases; esta e a fase 1.

## Modo detectado

Delta, classe `structural` confirmada pelo usuario em 2026-11-27 (tabela nova para o retrato do catalogo). Alvo: so o Electron no Windows, incluindo Celeron N4020 com 4 GB (fotos em `E:/Github/monorepo-others/tmp/iptvnator/referencias/2026-11-26/03..08`). Sem teste na maquina fraca: medicao pelo journey sintetico.

## Problema

Abrir uma lista M3U de ~380 mil entradas ainda le e parseia o documento inteiro (~96 MB) no renderer, classifica as 380 mil linhas para montar Filmes/Series (~175 ms + ~633 ms numa maquina boa; 3 a 5x no N4020) e so depois mostra favoritos e a ultima secao. A atualizacao baixa e regrava tudo mesmo quando nada mudou. A interface paga desfoque, animacoes e imagens de fundo numa GPU integrada de 2 nucleos.

Sucesso observavel: no journey sintetico de 380 mil, favoritos e ultima secao aparecem antes do fim do parse; Filmes/Series abrem sem classificar as 380 mil linhas no renderer; atualizacao de lista igual nao grava nada; modo leve ligado sozinho em maquina de ate 4 GB ou 2 nucleos.

## Achados

| id | achado | evidencia | estado atual | risco | consequencia para o plano | classe | status |
|---|---|---|---|---|---|---|---|
| X-001 | Ja feitos no build: leitura como texto com parse no renderer (A-01), escrita parcial de favoritos/recentes, EPG so do canal ativo, import no main | PLAN-004, PLAN-006 (`chore/local-build-m3u` aad23ec43) | pronto | baixo | Nao refazer | unrelated | fora do escopo: ja entregue em PLAN-004 e PLAN-006 |
| X-002 | Nao existe journey nem contador de "abrir M3U"; o contrato de performance exige reproduzir com benchmark antes de mudar | `docs/architecture/performance-journeys.md` (J1-J4; "Adding a journey" 2104-2136); PLAN-005 README | lacuna | alto | Primeira task cria o journey J5 `open-m3u` com fixture sintetica de 380k | blocking | resolvido no plano: T-009-01 |
| X-003 | A fixture sintetica de 380k ja esta no build (`test/m3u-catalog-benchmark` mesclada; `apps/electron-backend-e2e/src/performance/synthetic-m3u-catalog.ts`), mas sem marcador SxxExx: gera series de 1 episodio | `git merge-base chore/local-build-m3u test/m3u-catalog-benchmark` = 0d9986607; revisao de 2026-11-27 | pronto, pouco realista | medio | Estender com ~15 a 20 mil series realistas | in-scope | resolvido no plano: T-009-01 |
| X-004 | O catalogo (indice + series) e montado no renderer a partir das 380k linhas a cada abertura | `libs/m3u-state/src/lib/m3u-catalog-index.service.ts:129-131`; `libs/m3u-state/src/lib/m3u-series-catalog.service.ts`; comentario do autor do #2216 | custo repetido | medio | Calcular no worker na importacao/atualizacao e gravar o retrato | in-scope | resolvido no plano: T-009-02 |
| X-005 | A leitura "rapida" de favoritos (`DB_GET_APP_PLAYLIST_FAVORITE_CHANNELS`) parseia o payload inteiro no worker; "abrir na ultima tela" existe com padrao desligado | `apps/electron-backend/src/app/database/operations/playlist.operations.ts:329-357`; `libs/workspace/shell/util/src/lib/workspace-startup-preferences.service.ts` | lenta | medio | Retrato pequeno dos favoritos gravado a cada alternancia | in-scope | resolvido no plano: T-009-03 |
| X-006 | Atualizacao nao usa ETag/Last-Modified nem compara conteudo; Megacubo pula por tamanho e espaca 24 h; StreamVault usa 304 oportunista | `apps/electron-backend/src/app/events/playlist-source.ts`; `playlist-refresh.worker.ts`; cache-incremental.md | lacuna | baixo | Requisicao condicional + hash do corpo; igual → nada gravado | in-scope | resolvido no plano: T-009-04 |
| X-007 | Nao ha deteccao de maquina fraca nem modo leve; 19 arquivos SCSS usam `backdrop-filter` | `grep backdrop-filter`; maquina-fraca.md | lacuna | baixo | Modo leve automatico com chave | in-scope | resolvido no plano: T-009-05 |
| X-008 | Mudanca de performance visivel exige kill switch removido em ate duas releases e tabela antes/depois | `AGENTS.md` (Performance threads) | regra | medio | Um kill switch por task | in-scope | aberto |
| X-009 | Canais em linhas no SQLite (paginacao, FTS5, diff por linha) resolvem a raiz, mas sao grandes | PLAN-005 B-07/E5a-c | fase 2 | alto | PLAN-010 | follow-up | fora deste plano: PLAN-010 |

## Alternativas

| Alternativa | A favor | Contra | Custo aprox. |
|---|---|---|---|
| A-01 Fase 1 sem mudar o formato da lista: journey, retrato do catalogo no worker, abertura por prioridade, refresh sem trabalho, modo leve | Ganho rapido, risco baixo, cada item com kill switch | O documento inteiro ainda e lido em algum momento | M |
| A-02 Ir direto para linhas no SQLite | Resolve a raiz | Maior risco e tempo ate o primeiro ganho | G |
| A-03 Parse do documento num Web Worker do renderer | Tira o parse da thread da tela | Devolver 380k objetos ao renderer custa clone estruturado do mesmo tamanho (electron#34905: sem transferencia de objetos) | M, ganho incerto |

## Decisoes

| id | decisao | motivo | estado |
|---|---|---|---|
| D-01 | A-01 nesta fase; A-02 no PLAN-010 | escolha do usuario em 2026-11-27 | tomada |
| D-02 | Retrato do catalogo numa tabela nova (`m3u_catalog_snapshots`), calculado no worker de banco, versionado pelo hash do documento | X-004; nao regrava o `payload` | tomada |
| D-03 | Estado de atualizacao (ETag, Last-Modified, hash, proxima checagem) em `app_state` por playlist | sem mudar schema de `playlists` | tomada |
| D-04 | Modo leve: `auto` (padrao), `on`, `off`; `auto` liga com `os.totalmem() <= 4,5 GB` ou `os.cpus().length <= 2` | adaptive loading (web.dev) | tomada |
| D-05 | "Abrir na ultima tela" ligado por padrao no build proprio | pedido "carregar o que usou da ultima vez" | tomada |

## Nao pode quebrar

- Abrir lista M3U pequena e media; lista so ao vivo.
- Busca, favoritos, recentes, EPG do canal ativo, PIN de grupo.
- Import por URL/arquivo/texto e atualizacao automatica de listas.
- Journeys J1-J4 e o ratchet de `tools/performance/journey-baselines.json`.

## Baseline

- `pnpm nx run electron-backend-e2e:test-performance-harness` (harness dos journeys).
- `pnpm nx test m3u-state --runInBand`, `pnpm nx test electron-backend --runInBand --testPathPatterns="playlist|database"`.
- J5 `open-m3u` rodado antes de qualquer mudanca (T-009-01) gera a linha "antes".

## Incertezas

| Incerteza | Como resolver | Bloqueia o plano? |
|---|---|---|
| Quanto do tempo de abertura no N4020 e parse vs classificacao vs pintura | Contadores do J5 separam fases; sem teste na maquina, escalar pela razao de CPU registrada | nao |
| Paineis do usuario mandam ETag/Last-Modified | Logar (redigido) se o servidor mandou validador; o hash cobre o caso sem validador | nao |
| Retrato do catalogo grande demais (48k filmes, 10k series) | Medir bytes no J5; se passar de ~10 MB, guardar so contagens e series e montar filmes por grupo sob demanda | nao |
