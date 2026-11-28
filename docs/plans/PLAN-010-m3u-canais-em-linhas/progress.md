---
plan_id: PLAN-010-m3u-canais-em-linhas
generated_at: 2026-11-27T02:00:00-03:00
---

# Progress  -  Canais M3U em linhas no SQLite

> Complementa o `progress.txt` global (indice do plano ativo); nao o substitui.

## Tasks

| T-ID | titulo | status | iniciado | concluido | notas |
|------|--------|--------|----------|-----------|-------|
| T-010-01 | Criar as tabelas e inventariar os consumidores da lista | pendente | | | etapa A; depende do PLAN-009 |
| T-010-02 | Codificar linhas e gravar por diferenca | pendente | | | etapa A; depende de 01 |
| T-010-03 | Converter as listas existentes em segundo plano | pendente | | | etapa A; depende de 02 |
| T-010-04 | Ler paginas, grupos, favoritos, vizinhos e status | pendente | | | etapa A; depende de 02 |
| T-010-05 | Abrir a lista pelas linhas | pendente | | | etapa A; depende de 03 e 04 |
| T-010-06 | Ler o catalogo Filmes/Series das linhas | pendente | | | etapa A; depende de 04 |
| T-010-07 | Buscar pela FTS5 | pendente | | | etapa A; depende de 02 |
| T-010-08 | Avisar o que mudou na atualizacao | pendente | | | etapa A; depende de 02 |
| T-010-09 | Paginar a lista de canais ao vivo | pendente | | | etapa B; depende da etapa A mesclada e medida |
| T-010-10 | Fazer o zapping pelo banco | pendente | | | etapa B; depende de 09 |
| T-010-11 | Paginar a tela cheia e tirar a lista da memoria | pendente | | | etapa B; depende de 09 e 10 |
| T-010-12 | Medir e fechar a fase 2 | pendente | | | depende de 01 a 11 |

## Medicoes (J5 open-m3u, fixture 380k)

| contador | antes (fim do PLAN-009) | fim da etapa A | fim da etapa B |
|----------|-------------------------|----------------|----------------|

## Blockers

| id | tipo | descricao | status |
|----|------|-----------|--------|
| B-01 | dependencia | PLAN-009 concluido (journey J5, gancho, itemsRevision, secao Otimizacoes) | aberto |

## Backend pendings

| gap-key | ClickUp ID | status | bloqueia |
|---------|------------|--------|----------|
