---
plan_id: PLAN-007-m3u-series-autoplay
generated_at: 2026-11-26T23:30:00-03:00
---

# Progress  -  Autoplay de series M3U e base do build proprio

> Complementa o `progress.txt` global (indice do plano ativo); nao o substitui.

## Tasks

| T-ID | titulo | status | iniciado | concluido | notas |
|------|--------|--------|----------|-----------|-------|
| T-007-01 | Atualizar a base do build com #2216 novo, upstream, #2353 e #2112 | concluída | 2026-11-27 | 2026-11-27 | merges a5a8f68fb, d21b9ca37, b723bc646, 65fd36337; upstream em 9dc3b384c; controle parental na versao do upstream (#2256 squash); typecheck ok; feature-player e content.operations ok; ui-playback 2 falhas so no Windows (separador de caminho e CRLF em spec de paleta), fora dos merges |
| T-007-02 | Ligar o autoplay da serie M3U no player do app | concluída | 2026-11-27 | 2026-11-27 | 7dc4f8f05; codex gpt-6.2-sol medium; C-03 ok (368 testes); flatMap trocado por map+reduce (lib es2018 do app web); rota 560 -> 394 linhas; prova por mutacao nao rodada |
| T-007-03 | Acompanhar o episodio no VLC e mandar o proximo | concluída | 2026-11-27 | 2026-11-27 | 3d84fbd13 + E2E corrigido; codex gpt-6.2-sol medium (2 rodadas); C-04 ok; E2E vlc-series-autoplay 2/2 (inclui C-17); mutacao do limiar (+5 s) derruba 3 casos |
| T-007-04 | Desligar a checagem de atualizacao ao iniciar | concluída | 2026-11-27 | 2026-11-27 | a43992ac6; codex gpt-6.2-sol low; C-05 ok (app-update, settings-store); C-10/C-11 [ui] no fechamento |
| T-007-05 | Fechar com E2E, notas, docs e instalador | concluída | 2026-11-27 | 2026-11-27 | codex + ajustes do orquestrador (WebP no RIFF, spec sem import dinamico); C-08 3/3, C-14 7/7, C-06 e C-07 ok; instalador fora por decisao do dono |

## Blockers

| id | tipo | descricao | status |
|----|------|-----------|--------|
| GAP-01 | regressao do merge | merge do #2112 (65fd36337) deixou season-container.component.ts com 406 linhas (lint max-lines) e 3 specs de "random episode" do projeto components falhando; achado na validacao da T-009-03 em 2026-11-27 | resolvido em feat/plan-009 (commit de fix; components 591/591, lint ok) |

## Backend pendings

| gap-key | ClickUp ID | status | bloqueia |
|---------|------------|--------|----------|
