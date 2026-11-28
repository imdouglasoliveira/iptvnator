---
plan_id: PLAN-011-m3u-experiencia-uso
generated_at: 2026-11-28T14:00:00-03:00
---

# Progress - Experiencia de uso M3U no build do usuario

> Complementa o `progress.txt` global (indice do plano ativo); nao o substitui.

## Tasks

| T-ID | titulo | status | iniciado | concluido | notas |
|------|--------|--------|----------|-----------|-------|
| T-011-01 | Gravar os erros num journal local | concluida | 2026-11-28 | 2026-11-28 | 67202f588, merge 4ad46625c; C-01 6/6; typecheck ok; epg-worker.service 1 falha preexistente (caminho Windows) |
| T-011-02 | Favorito grava mesmo com o banco ocupado pelo EPG | concluida | 2026-11-28 | 2026-11-28 | e4c198ecb, merge 3ffb0550d; C-02 56 testes ok (8 suites) |
| T-011-03 | Filme abre o detalhe sem tocar | concluida | 2026-11-28 | 2026-11-28 | ce0ac2240, merge 888af4290; 432 + 46 testes; typecheck ok; ajuste do orquestrador: sem detalhe (m3uVodDetails off) o externo continua abrindo |
| T-011-04 | Coracao no card de filme e serie | concluida | 2026-11-28 | 2026-11-28 | merge na integracao; 437 + 66 testes; lint ok; titulo de serie com tag de idioma vai com a tag (menor) |
| T-011-05 | MPV embutido no instalador Windows | concluida | 2026-11-28 | 2026-11-28 | bf5301a5d, merge 42cee45fd; runtime do pin (sem refresh, asset ainda disponivel) + addon, frame reader e helper compilados; make e conferencia do pacote no instalador da T-07 |
| T-011-06 | Reprodutor automatico: Video.js primeiro, MPV embutido quando o formato falha | concluida | 2026-11-28 | 2026-11-28 | merge na integracao; services 111, ui-playback 1941 (2 falhas de paleta preexistentes, conferidas na base), m3u-state 46, player 437; typecheck, i18n e lint ok; fluxo real so no instalador |
| T-011-07 | VLC e MPV externo desligados por padrao | concluida | 2026-11-28 | 2026-11-28 | merge na integracao; services 1773, web settings 577, palette 12, search 34; typecheck, lint, i18n ok; textos estaticos que citam MPV/VLC ficaram (lista na entrega) |
| T-011-08 | EPG atualiza uma vez por dia e nao repete falha | concluida | 2026-11-28 | 2026-11-28 | 95a678316, merge 0b2334e33; C-08 9/9; epg 350 ok (1 falha preexistente); web 588 ok; i18n, typecheck e lint ok |
| T-011-09 | EPG so dos canais das listas | concluida | 2026-11-28 | 2026-11-28 | d78923397, merge bb34d109c; C-09 49 testes (6 suites); web 95, services 119, search 34; lint, i18n, notas ok; medicao sintetica 366 mil canais: conjunto 1,3 s; import 30 mil canais 70,4 s e +300 MB para 3 mil casados 6,9 s e +29 MB; inclui ids Xtream; falha abre (importa tudo) |
| T-011-10 | Playlist padrao abre direto e o rail mostra as secoes cedo | concluida | 2026-11-28 | 2026-11-28 | f20a73184, merge 25a9a087d; C-10 16/16; m3u-catalog-index 27, source-row 15, route-state 10; typecheck, i18n, notas, lint ok; diagnostico por codigo: rota sobrescrita a cada NavigationEnd e rail lia linhas vazias como zero (apagava a memoria) |
| T-011-11 | Filtro de grupos e Favoritos na lista ao vivo | concluida | 2026-11-28 | 2026-11-28 | fa1273277, merge ea9be468c; C-11 604 testes (71 suites); lint, typecheck, i18n, notas, ui:states ok; Voltar restaura o grupo, nao a rolagem; traducoes reais nas 18 linguas precisam de revisao |
| T-011-12 | Favoritos globais abrem na aba pedida | concluida | 2026-11-28 | 2026-11-28 | ce7a1be98, merge 6c61db51c; C-12 151 testes (18 suites); lint, typecheck, notas ok; atalhos do dashboard seguem pelo state existente |
| T-011-13 | Fechamento: E2E, docs, instalador e sessao monitorada | em_andamento | 2026-11-28 | | parte A dadfe09dc, merge 8fa74f8f3: C-13, C-14, C-22, C-24 ok; C-23 falha (renderer.initialBytes 1.215.900 > teto 1.200.301; master 1.185.145; +30,7 KB do plano; baseline nao alterado, decisao do mantenedor); 8 textos VLC/MPV ajustados; docs; E2E escrito; falta C-15, C-21 (app do usuario aberto), C-19/C-20; instalador final gerado de 8fa74f8f3 em tmp/iptvnator/instaladores/2026-11-28-plan-011-final (MPV embutido no pacote); sessao 17:59-18:31 pico 2,87 GB, 0 erro de video |

## Medicoes

| medida | antes (2026-11-28) | depois |
|---|---|---|
| lock da escrita do favorito (lista de 272 MB) | 2054 ms serie, 3575 ms filme | |
| banco do usuario | 6,9 GB (cerca de 6 GB de EPG) | |
| fontes EPG reimportadas por abertura | 4 de 6 | |
| memoria na sessao (monitor) | 482 MB abertura, pico 1836 MB | |
| RSS tocando episodio (Video.js x MPV embutido) | | |

## Sessao de 2026-11-28 14:29-14:59 (Video.js, desenho de 21 min, monitor CDP e Windows)

| medida | valor |
|---|---|
| autoplay E01 → E02 | funcionou; E01 terminou por volta de 14:51:04 e E02 ja estava em t=6 s as 14:51:11 (troca em 1 a 3 s) |
| quadros perdidos | 0 de 38.135 |
| buffer a frente | 23 a 42 s; nunca esvaziou |
| memoria total na abertura com EPG importando | pico 3.351 MB (14:29:20); 2,3 GB ate 14:34 |
| memoria total tocando, EPG concluido | 1,70 a 1,79 GB estavel |
| processo principal | 1.742 MB de pico com o EPG; 715 a 785 MB depois |
| tela (renderer) | 1.400 MB na abertura; 557 a 568 MB tocando; heap JS 949 MB, e 342 MB depois de um GC |
| CPU tocando (16 threads nesta maquina) | renderer 0,4 %, GPU 0,5 %, principal 0,2 a 0,3 % |
| CPU do EPG | principal de 3,6 a 7,2 % por cerca de 6 min |

Conclusao: o Video.js tocou bem esse formato. O custo esta na abertura com o EPG (cerca de +600 MB e 6 min de CPU) e na lista inteira na memoria da tela. Por isso o D-05 passou a comecar pelo Video.js, e as T-011-08 e T-011-09 ficam prioritarias.
