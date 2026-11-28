---
plan_id: PLAN-010-m3u-canais-em-linhas
discovery_schema: v2
impact_class: structural
modo: delta
generated_at: 2026-11-27T01:10:00-03:00
---

# Discovery  -  Canais M3U em linhas no SQLite (fase 2)

> Insumo do PLAN-010. Pesquisa no PLAN-005 (apontada): [README](../../PLAN-005-m3u-open-perf-research/discovery/README.md) (B-07, E5a-c), [cache-incremental](../../PLAN-005-m3u-open-perf-research/discovery/cache-incremental.md). Fase 1: PLAN-009.

## Demanda

"A gente nao precisa carregar tudo de uma vez. Vai carregando de acordo com o que a pessoa usou da ultima vez [...] por que a gente nao cacheia essa lista e verifica se nao teve alguma mudanca? [...] so atualiza onde houve mudanca." "Em relacao a guardar a lista em formato compacto, eu concordo [...] tirar indice e busca da tela principal, me explica como e que seria isso." Corte escolhido em 2026-11-27: duas fases; esta e a fase 2.

## Modo detectado

Delta, `structural` confirmado em 2026-11-27. Muda o contrato "uma fonte M3U e uma linha JSON (`playlists.payload`), lida e gravada inteira" (`CLAUDE.md`, `docs/architecture/m3u-playlist-module.md`): exige ADR (`arch_change: true`).

## Problema

Mesmo com a fase 1, abrir a lista ainda le e parseia ~96 MB e mantem ~380 mil objetos na memoria do renderer (4 GB de RAM no N4020); atualizar regrava tudo quando algo muda; a busca percorre a lista. Projetos que abrem centenas de milhares de itens rapido guardam cada item como linha indexada e pedem so a pagina visivel (open-tv, StreamVault-IPTV, Megacubo indexa em workers; PLAN-005).

Sucesso observavel: no J5 `open-m3u` (PLAN-009) o primeiro canal aparece sem ler o `payload` (bytes pela ponte ate o primeiro canal na ordem de KB, nao de MB); grupo de 60 mil canais rola por paginas; atualizacao com 1 canal alterado grava 1 linha; busca por substring responde pela FTS5.

## Achados

| id | achado | evidencia | estado atual | risco | consequencia para o plano | classe | status |
|---|---|---|---|---|---|---|---|
| X-001 | O Xtream ja guarda catalogo em linhas (`categories` + `content`, 2,4 milhoes de linhas no perfil `launch-large`) com FTS de titulo | `libs/shared/database/src/lib/schema.ts:70-145`; `libs/shared/database/src/lib/content-title-fts.ts`; `performance-journeys.md` (J1 launch-large) | pronto para Xtream | baixo | Padrao a copiar (paginacao, FTS, indices) | in-scope | aberto |
| X-002 | `content.type` tem CHECK `live/movie/series` e nao tem coluna de URL (so `direct_source`); os ~330 mil episodios M3U nao cabem sem migration da tabela do Xtream | `schema.ts:104-145` | incompatibilidade | alto | Tabela propria `m3u_entries` em vez de reusar `content` | in-scope | resolvido por D-01 |
| X-003 | O documento e o array de canais sao lidos em varios pontos (lista, agrupamento, zapping, tela cheia, catalogo, busca, EPG, dashboard: 19 leituras no `launch-large`) | PLAN-005 README; revisao de 2026-11-27 (`channel-list-container.component.ts:77,88,472-476,528`, `video-player.component.ts:271,318-347`, `effects.ts:588`, `adjacent-channel.util.ts`) | contrato atual | alto | Inventario na T-010-01; etapa A e B migram leitor por leitor, documento mantido ate o fim | in-scope | aberto |
| X-004 | Chave estavel: nenhum projeto aberto lido normaliza a URL; a exportacao Xtream tem o id do stream no caminho | cache-incremental.md | design novo | medio | Chave: `tvg-id` > `tipo+id` do caminho Xtream > hash de `grupo+nome+caminho sem query` | in-scope | aberto |
| X-005 | O worker de banco nao tem fila, prioridade nem cancelamento de leitura | PLAN-005 README (opencode) | limitacao | medio | Leituras paginadas pequenas; backfill em lotes que cedem a vez | in-scope | aberto |
| X-006 | Arquivos centrais estao na baseline de linhas (`database.worker.ts`, `channel-list-container.component.ts`, `playlists.service.ts`) | PLAN-005 README | regra | medio | Logica nova em arquivos novos | in-scope | aberto |
| X-007 | Migracao precisa ser segura com versoes puladas, startup repetido e schemas historicos | `AGENTS.md`; `libs/shared/database/README.md` | regra | alto | Backfill retomavel e idempotente; testes com schema historico | blocking | resolvido no plano: T-010-02 |
| X-008 | O PR #2353 muda a busca M3U (pre-filtro, alem de 5.000 candidatos); entra no build pelo PLAN-007 tarefa 01 | triagem de PRs (2026-11-26) | absorvido antes | baixo | Busca FTS5 parte do codigo do #2353, nao do atual | in-scope | aberto |

## Alternativas

| Alternativa | A favor | Contra | Custo aprox. |
|---|---|---|---|
| A-01 Tabela nova `m3u_entries` (todos os tipos) + FTS5, escrita dupla com o documento, leitores migrados um a um atras de kill switch | Raiz resolvida; rollback pelo documento; copia o padrao do Xtream | Grande; dois formatos durante a transicao | G |
| A-02 Reusar `categories`/`content` do Xtream | Reaproveita leitores e favoritos por `content_id` | CHECK de tipo e falta de URL exigem migration da tabela mais usada do app; episodios nao cabem | G+, risco alto |
| A-03 Formato compacto em colunas no renderer (sem linhas no banco) | Menos memoria sem mudar o banco | Continua lendo 96 MB; nao resolve atualizacao nem busca | M |

## Decisoes

| id | decisao | motivo | estado |
|---|---|---|---|
| D-01 | A-01: tabela `m3u_entries` + `m3u_entries_fts` | X-001, X-002 | tomada (recomendacao; ADR no plano) |
| D-02 | Escrita dupla: o `payload` continua sendo gravado ate a remocao do kill switch (duas releases) | rollback seguro, contrato de performance | tomada |
| D-03 | Atualizacao por diferenca pela chave estavel (X-004) com hash por linha | pedido do usuario | tomada |
| D-04 | Corte completo em duas etapas: A (abertura, favoritos, catalogo, busca, atualizacao pelas linhas) e B (lista ao vivo, zapping, tela cheia); A entregavel sozinha | Escolha em 2026-11-27 pelo criterio "melhor experiencia do usuario" (pedido do usuario); revisao mostrou os consumidores do array | tomada |
| OD-01 | Formato compacto no renderer (A-03) | so se a memoria ainda pesar depois da etapa B | aberta; default: nao fazer |

## Nao pode quebrar

- Abrir, buscar, favoritar, recentes, EPG, PIN, catalogo Filmes/Series (PLAN-008/009) de listas M3U.
- Import por URL/arquivo/texto e atualizacao automatica.
- Excluir lista apaga as linhas dela.
- Xtream e Stalker intactos (tabelas proprias).
- Voltar para a versao anterior: o `payload` continua valido.

## Baseline

- J5 `open-m3u` do PLAN-009 (linha "depois" da fase 1 vira o "antes" daqui).
- `pnpm nx run electron-backend-e2e:benchmark-m3u-import`.
- `pnpm nx test database --runInBand`, `pnpm nx test electron-backend --runInBand --testPathPatterns="playlist|content|m3u"`.

## Incertezas

| Incerteza | Como resolver | Bloqueia o plano? |
|---|---|---|
| Tamanho do banco com 380k linhas + FTS5 trigram em eMMC | Medir no J5 e no benchmark; FTS5 sem trigram se passar de ~2x o documento | nao |
| Tempo do backfill da lista existente no N4020 | Lotes de 5.000 com yield; progresso persistido; abertura usa o documento ate terminar | nao |
| Leitores do documento esquecidos | Inventario na T-010-01 (`git grep dbGetAppPlaylist`) antes de migrar | nao |
