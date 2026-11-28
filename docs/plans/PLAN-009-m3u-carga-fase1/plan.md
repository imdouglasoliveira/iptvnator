---
id: PLAN-009-m3u-carga-fase1
plan_schema: v2
tela: Abertura e atualizacao de lista M3U grande no Electron - journey open-m3u, retrato do catalogo no worker, abertura por prioridade, atualizacao sem trabalho e modo leve
objetivo: implantacao
plan_kind: ui
impact_class: structural
executor: interno
source: codigo
figma_url: null
demand_id: null
demand_type: improvement
status: pendente
abandon_reason: null
parent_plan: PLAN-005-m3u-open-perf-research
children_plans: []
stack_ref: docs/stack.md@PENDENTE
arch_change: false
work_branch: chore/local-build-m3u
created_at: 2026-11-27T00:30:00-03:00
validated_at: null
---

# Carregamento M3U, fase 1

## Contexto (POR QUE)

O usuario usa o app Electron no Windows, inclusive num Celeron N4020 com 4 GB, e quer abrir a lista de ~380 mil entradas mais rapido: primeiro o que ele usa (favoritos, ultima secao), sem refazer trabalho quando a lista nao mudou, e com uma interface mais leve em maquina fraca. Pesquisa no PLAN-005 (pai); discovery desta fase: [discovery/README.md](./discovery/README.md). A fase 2 (canais em linhas no SQLite) e o PLAN-010.

Depende do PLAN-007 tarefa 01 (base atualizada) e conversa com o PLAN-008 (secoes lembradas e favoritos na tabela).

## Decisoes

| ID | Decisao | Motivo |
|---|---|---|
| D-01 | Antes de mudar codigo, criar o journey J5 `open-m3u` com a fixture sintetica de 380k e registrar o "antes" | Contrato de performance (discovery X-002) |
| D-02 | Retrato do catalogo (contagens por tipo e grupo, inclusive radio; tipo por posicao; series com grupos) calculado no worker depois de responder a escrita, em fatias, por um gancho unico chamado pelos 4 escritores do documento; validade por `itemsRevision` + `classifierVersion` | Discovery X-004; revisao de 2026-11-27 (radio, escritores, versao do classificador) |
| D-03 | Abertura por prioridade: um retrato pequeno dos canais favoritos (gravado a cada alternancia e import) e lido antes do documento, sem parsear o payload; ultima secao restaurada; secoes do trilho pelo retrato | A leitura "rapida" de favoritos existente parseia os 96 MB no worker (revisao de 2026-11-27) |
| D-04 | Atualizacao condicional nos fluxos reais (`AUTO_UPDATE_PLAYLISTS` e `PLAYLIST:REFRESH`): ETag/Last-Modified quando o servidor manda; hash SHA-256 do corpo; igual → resultado `unchanged` ao renderer, nada parseado nem gravado; estado descartado se a lista mudou por outra via | Discovery X-006; revisao de 2026-11-27 |
| D-05 | Modo leve `auto`/`on`/`off`, `auto` por RAM ou nucleos, desligando desfoque, animacoes, sombras grandes, imagens de fundo e prefetch de imagens; com o modo leve efetivo, o player padrao vira VLC (migracao unica do player salvo naquela maquina, se o VLC estiver instalado; depois a escolha do usuario vale) | Discovery X-007, D-04; decisao do usuario em 2026-11-27 ("VLC so com modo leve") |
| D-06 | Cada entrega tem uma chave em Configuracoes > Otimizacoes (ligada por padrao): retrato do catalogo, abertura por prioridade, atualizacao condicional; o modo leve tem a propria chave; a secao sai em ate duas versoes | AGENTS.md (Performance threads); decisao do usuario em 2026-11-27 (variavel de ambiente nao serve no Windows instalado) |
| D-07 | Sem teste na maquina do usuario; prova pelo J5 sintetico e pelo app instalado dele | Pedido do usuario e memoria uma-instancia-electron |
| D-08 | "Abrir na ultima tela": migracao unica para quem nunca mudou a opcao | Decisao do usuario em 2026-11-27 |
| D-09 | Ordem entre planos: PLAN-007 T-01 → T-009-01 → T-009-02 → PLAN-008 → T-009-03/04/05 → PLAN-010 | Revisao de 2026-11-27 (008 e 009 editam os mesmos servicos de catalogo) |

## Componentes mapeados

> Storybook nao configurado: visual gate degradado para inspecao na rota.

| Elemento | Componente do DS | Story (path) | Variant | Props | Comportamento |
|----------|------------------|--------------|---------|-------|---------------|
| Lista de favoritos ao vivo na abertura | lista de canais existente (`channel-list-container`) | - | escopo favoritos | canais da leitura rapida | Aparece antes do documento inteiro (`open-priority-favorites`) |
| Secao da ultima sessao | rota restaurada do workspace | - | - | - | Abre direto na ultima secao (`open-last-section`) |
| Grade Filmes/Series | catalogo M3U | - | - | retrato do worker | Abre sem classificar 380k no renderer (`catalog-from-snapshot`) |
| Indicador de atualizacao | feedback existente de atualizacao de lista | - | - | - | "Sem mudancas" quando 304/hash igual (`refresh-unchanged`) |
| Seletor "Modo leve" | linha de setting do kit em Configuracoes > Aparencia | - | - | `lowEndMode` | `low-end-mode-toggle` |
| Interface em modo leve | classe `low-end` no `body` | - | - | - | Sem desfoque/animacoes/imagens de fundo (`low-end-mode-auto`) |

## Interações & Estados

Fluxos por trigger:

1. `open-priority-favorites`: Abrir o app com lista M3U grande e favoritos ao vivo → favoritos aparecem e tocam antes de a lista inteira terminar de carregar; os outros grupos entram quando o documento chega.
2. `open-last-section`: Fechar o app em Series → reabrir → o app abre em Series da mesma lista (padrao novo).
3. `catalog-from-snapshot`: Abrir Filmes ou Series de lista ja importada → grade aparece pelo retrato gravado, sem a etapa de classificacao no renderer; retrato ausente ou desatualizado → monta como hoje e regrava.
4. `refresh-unchanged`: Atualizar lista cujo servidor responde 304 ou devolve o mesmo conteudo → aviso "Lista sem mudancas", nenhuma gravacao; conteudo diferente → atualizacao normal e retrato novo.
5. `low-end-mode-auto`: Maquina com ate 4,5 GB ou 2 nucleos, modo `auto` → interface sem desfoque, animacoes e imagens de fundo; maquina acima disso → interface atual.
6. `low-end-mode-toggle`: Configuracoes > Aparencia → "Modo leve" Automatico/Ligado/Desligado → aplica na hora.
7. `low-end-vlc-default`: Primeira abertura com modo leve efetivo e VLC instalado → player passa a ser VLC uma vez; o usuario pode trocar de volta e a escolha fica.
8. `optimizations-toggles`: Configuracoes > Otimizacoes → desligar uma chave → a otimizacao para e o app volta ao comportamento anterior.

Estados visuais por componente (skeleton / empty / error / loading):

- Lista de canais na abertura: favoritos pintados + skeleton nos grupos ate o documento chegar.
- Grade do catalogo: skeleton (PLAN-008) enquanto o retrato e lido.
- Atualizacao: notificacao unica "Lista sem mudancas" (sucesso) ou erro existente; falha de rede adia a proxima checagem (recuo).
- Modo leve: mesma informacao, menos efeito; nenhum elemento some.

## Componentes ausentes

- Journey J5 `open-m3u` (probe, record, summary) e a fixture 380k mesclada.
- Tabela `m3u_catalog_snapshots` + operacoes do worker + calculo no worker.
- Leitor do retrato no renderer com fallback.
- Etapa de abertura por prioridade.
- Estado de atualizacao por playlist em `app_state` e requisicao condicional.
- Setting `lowEndMode`, deteccao no main, ponte de capacidade, folha de estilos do modo leve.

## Aderência à Stack

- **Dados consumidos**: `playlists.payload` (documento inteiro), `playlists.favorites`, `app_state`, tabela nova `m3u_catalog_snapshots`.
- **Padrão de fetching**: worker de banco (better-sqlite3 em worker thread) via IPC; renderer com signals; nada de SQLite no main.
- **Auth requerida**: nao.
- **Restrições aplicáveis**: migracao em ordem, idempotente e testada com schemas historicos (`libs/shared/database/README.md`); runtime por capacidade (nao `window.electron`); log redigido; limite de 400 linhas; kill switch e tabela antes/depois.

## Fluxo de navegação

- Rotas: `/workspace/playlists/:id` (ao vivo), `/workspace/playlists/:id/vod`, `/workspace/playlists/:id/series`, Configuracoes > Aparencia.
- Entrada: abertura do app (rota restaurada) ou clique na lista.
- Saída: inalterada.

## Fluxo de dados

```
import/refresh (main) ── corpo ── hash/ETag igual? ── sim ──► app_state.next_check_at; fim
                                         └─ nao ──► parse ──► worker grava payload + m3u_catalog_snapshots(hash)
abertura (renderer) ── leitura rapida de favoritos + rota restaurada ──► pinta
                    ── dbGetAppPlaylistJson (texto) ──► parse ──► store ──► grupos
Filmes/Series ── snapshot(hash == payload hash)? ── sim ──► grade ; nao ──► indice no renderer (hoje) ──► regrava
main ── os.totalmem/cpus ──► capacidade lowEnd ──► renderer aplica classe low-end
```

## Plano de execução

1. **Medir** (T-009-01): J5 `open-m3u` atras de env e target proprio, fixture 380k com series realistas, eventos de fase no renderer, registrar o "antes".
2. **Retrato do catalogo** (T-009-02): tabela, calculo no worker, leitor no renderer, kill switch.
3. **Abertura por prioridade** (T-009-03): favoritos e ultima secao antes do documento; padrao "abrir na ultima tela".
4. **Atualizacao sem trabalho** (T-009-04): validadores HTTP, hash, proxima checagem.
5. **Modo leve** (T-009-05): deteccao, setting, estilos.
6. **Fechamento** (T-009-06): J5 "depois", tabela antes/depois, E2E, notas, docs, instalador.

## Criterios de aceite

> Fonte unica: [`./checklist.md`](./checklist.md). Contratos tecnicos: [`./specs.md`](./specs.md).

## Backend pendings

| gap-key | Gap | Bypass frontend | Endpoint/Coleção esperada | ClickUp ID | Status | Bloqueia tasks |
|---------|-----|-----------------|---------------------------|------------|--------|----------------|

Nenhum: worker e main locais.

## Knowledge mapped

- **Regras de negócio**: contratos em `docs/architecture/performance-journeys.md`, `docs/architecture/sqlite-db-worker.md`, `docs/architecture/m3u-playlist-module.md`, `libs/shared/database/README.md`.
- **Postman**: nao se aplica.
- **Stack ref**: `docs/stack.md` (local, `PENDENTE`).

## Tabela de regressão

- J1 `launch`, J2 `open-source`, J3 `playback`, J4 `search` dentro do ratchet atual.
- Import por URL, arquivo e texto; atualizacao automatica de listas (`playlist-auto-refresh`).
- Busca M3U, favoritos, recentes, EPG do canal ativo, PIN de grupo.
- Lista so ao vivo abre como hoje.
- Tema e aparencia com modo leve `off` identicos aos de hoje.

## Anti-padrões

- ❌ Mudar codigo de performance antes de ter o "antes" do J5.
- ❌ Mudar probe ou journey para um numero passar.
- ❌ SQLite no processo main; parse do documento no main.
- ❌ Esconder informacao no modo leve (so efeito visual sai).
- ❌ Logar URL, ETag com token ou corpo da lista.
- ❌ Usar a lista paga ou abrir segunda instancia do app.

## Riscos & Rollback

- Retrato desatualizado mostrando catalogo velho: versionado pelo hash do documento; diferente → descartado.
- Servidor que manda ETag errado (igual com conteudo novo): o hash do corpo nao roda quando chega 304; mitigacao: forcar download completo a cada 7 dias.
- Rollback: kill switches de ambiente; reverter merges; a tabela nova fica inerte.
