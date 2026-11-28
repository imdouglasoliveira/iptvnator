---
plan_id: PLAN-011-m3u-experiencia-uso
discovery_schema: v2
impact_class: cross-cutting
modo: brownfield
generated_at: 2026-11-28T13:30:00-03:00
---

# Discovery - experiencia de uso M3U no build do usuario

> Gerado por `skills/discovery`. Insumo do `*create-plan m3u-experiencia-uso`; nao e o plano. Movido para o plano em 2026-11-28.

## Demanda

Teste do instalador PLAN-008 (2026-11-28), nas palavras do usuario:

- "Eu tentei salvar o favorito de uma serie e ele deu erro." O mesmo erro aparece em outra serie e no coracao do filme.
- "Quando eu clico no filme, ele ja abre o filme, ele nao da nem tempo de eu [...] primeiro favoritar, depois colocar para reproduzir." Pedido: coracao no hover do card, como Netflix e e-commerce.
- "Ele [VLC] nao e embedado dentro do aplicativo. Ele abre uma janela nova [...] Essa experiencia ela e ruim." Pedido: pesquisar o que o mercado faz para tocar dentro do app.
- "Ele nunca carrega com aquelas opcoes de agrupamento [...] tenho que esperar X minutos." Proposta do usuario: playlist padrao com a separacao em cache.
- "Do nada deu um erro e parou de carregar o sistema." Sem mensagem que identifique a causa.
- Favoritos de canais ao vivo separados. "All channels" deve funcionar como Filmes e Series: por categoria e com filtro de favoritos.
- "Se der para colocar um [Sentry] [...] ele grave os erros para a gente poder ir tratando."
- Restricao: customizar o necessario, mantendo a estrutura do projeto para continuar absorvendo PRs do upstream.

## Modo detectado

Brownfield, confirmado pelo usuario em 2026-11-28. Sinais: monorepo Nx com milhares de arquivos de codigo, historico upstream de milhares de commits, testes Jest e E2E Electron, CI em `.github/workflows/`. O miolo novo, que e o registro de erros e o coracao no card, nasce dentro de modulos existentes. Nao ha greenfield.

## Problema

O build pessoal do usuario (Windows, N4020 com 4 GB, lista M3U com cerca de 366 mil entradas, 13 fontes, EPG de 3 ou mais fontes grandes) tem quatro dores medidas:

1. O favorito de serie e de filme falha enquanto o EPG importa.
2. O filme toca antes do usuario decidir.
3. A reproducao com VLC sai do app.
4. As secoes Filmes e Series demoram a aparecer na abertura.

Nenhum erro e gravado, entao falhas como a do "parou de carregar" ficam sem causa.

## Achados

| id | achado | evidencia | estado atual | risco | consequencia para o plano | classe | status |
|---|---|---|---|---|---|---|---|
| X-001 | O favorito M3U falha com o banco travado pelo commit do EPG | A operacao roda no banco real (copia em BEGIN/ROLLBACK, app fechado): serie ok em 2054 ms, filme ok em 3575 ms. `EpgImportStaging.commit()` aplica todo o XMLTV numa transacao so. Os dois conectores usam `busy_timeout = 5000`. Os 4 prints mostram "Importacao de EPG, na fila (3)" | falha intermitente, so durante a importacao | alto: o usuario perde a acao e nao sabe por que | escrita de favorito com nova tentativa e espera limitada, ou fila no worker; manter o coracao otimista ate a confirmacao | blocking | resolvido no plano: T-011-02 |
| X-002 | A escrita do favorito segura o lock de escrita por 2 a 3,5 s | `updateM3uFavoritesSnapshot` -> `readFavoriteCandidates` faz `json_each` sobre o payload de 272 MB dentro da transacao | lento | medio: aumenta a janela de colisao com o EPG e com a atualizacao da lista | tirar a leitura do payload da transacao ou usar o indice do PLAN-010 (`m3u_entries`) | in-scope | resolvido no plano: T-011-02 |
| X-003 | O erro do favorito e descartado | `m3u-catalog-favorite-toggle.service.ts` com `catch {}` sem log; nao ha arquivo de log em `%APPDATA%/iptvnator` | sem diagnostico | alto | registro local de erros (D-02) e log redigido nesse catch | blocking | resolvido no plano: T-011-01 |
| X-004 | Nao existe registro persistente de erros | sem `electron-log`, Sentry ou `crashReporter` no codigo; o monitor CDP grava so memoria e rota | o "parou de carregar" de 2026-11-28 nao tem causa | alto | journal local em `userData/logs/errors.jsonl`: main (`uncaughtException`, `unhandledRejection`, `console-message` do webContents), workers e `ErrorHandler` do Angular, tudo passando por `@iptvnator/shared/logging` | blocking | resolvido no plano: T-011-01 |
| X-005 | O instalador local saiu sem MPV embutido | `resources/app.asar.unpacked/electron-backend/native/embedded-mpv-unavailable.txt`; `build-embedded-mpv.js` procura `vendor/embedded-mpv/win32-x64/{lib,bin}/libmpv-2.dll` e `include/mpv/client.h`; Configuracoes mostra so "Reprodutor MPV, Nao encontrado" | o VLC e o MPV externos abrem outra janela | alto: e o pedido principal sobre player | vendorizar a libmpv do Windows (SDK dev com `libmpv.dll.a` e `libmpv-2.dll`, mantendo o nome da DLL) e validar o PE import do helper | in-scope | resolvido no plano: T-011-05 |
| X-006 | Video.js e HTML5 nao tocam parte dos filmes e series | o Chromium nao traz EAC3 no build padrao; HEVC depende de GPU e driver; upstream #732 ("so o VLC toca MKV") | filmes falham no player embutido web | alto | MPV embutido como padrao para filme e serie, com Video.js para ao vivo HLS; manter o fallback | in-scope | resolvido no plano: T-011-06 |
| X-007 | Abrir um filme ja inicia a reproducao | a rota `vod/play` (commit 9296febc6) mostra o detalhe, mas o canal fica ativo e o player externo dispara (print do VLC); a doc upstream descreve "toca primeiro, como zapping" | sem chance de favoritar antes | medio | detalhe sem autoplay, com o botao Assistir (D-03) | in-scope | resolvido no plano: T-011-03 |
| X-008 | O card de filme e serie nao tem coracao | grade de Filmes sem acao no card | favoritar exige abrir o detalhe | baixo | `<button>` de coracao visivel no hover e no foco, com nome acessivel e Enter/Espaco, reusando `M3uCatalogFavoriteToggleService` | in-scope | resolvido no plano: T-011-04 |
| X-009 | As secoes Filmes e Series dependem da playlist aberta e do indice | `M3uCatalogIndexService.splitsCatalog` depende de `hasNonLiveContent`, lido do retrato (PLAN-009) ou do indice; o print da abertura mostra "Select playlist, 13 sources", sem playlist ativa | o usuario espera minutos ate o rail mostrar as secoes | alto | playlist padrao aberta na inicializacao (a abertura ja restaura a ultima rota por `FirstView`; conferir a config dele) e secoes lidas do retrato antes do payload; a estrutura completa fica no PLAN-010 | in-scope | resolvido no plano: T-011-10 |
| X-010 | O banco tem 6,9 GB, e cerca de 6 GB sao EPG | `dbstat`: `epg_programs` 2182 MB, FTS 842 MB e indices de cerca de 2,9 GB; `playlists` 285 MB | o disco e o tempo de commit do EPG crescem a cada fonte | alto no N4020 | importar so os canais com `tvg-id` presente nas listas, retencao por janela e `VACUUM` agendado; reduz tambem a colisao do X-001 | follow-up | resolvido no plano: T-011-09 |
| X-011 | "All channels" e "Groups" sao duas telas para o ao vivo | rail com Todos os canais, Grupos, Filmes e Series; o usuario quer categoria e Favoritos como em Filmes | navegacao repetida | medio | uma tela ao vivo com barra de grupos (Favoritos no topo, depois os grupos da lista), no molde de `m3u-catalog-route`; o TiviMate faz igual | in-scope | resolvido no plano: T-011-11 |
| X-012 | Os favoritos globais misturam o que o usuario quer separado | o upstream tem favoritos globais so de ao vivo; o PLAN-008 levou filmes e series para a pagina global | duvida do usuario ("aparece tudo, ou so ao vivo?") | baixo | pagina global com abas por tipo, ou so ao vivo, com filmes e series no grupo Favoritos de cada secao (OD-01) | in-scope | resolvido no plano: T-011-12 |
| X-013 | A memoria do app chega a 1,8 GB na sessao | monitor `abertura-2026-11-28T00-11-32`: 482 MB ao conectar, 1836 MB na pagina de serie | 4 GB no total da maquina | alto | o PLAN-010 ataca isso (lista fora do renderer); medir de novo depois do MPV | follow-up | fora deste plano: PLAN-010 |

## Alternativas

Player (X-005, X-006):

| Alternativa | A favor | Contra | Custo aprox. |
|---|---|---|---|
| MPV embutido do upstream com `wid` em HWND filho (escolhida) | ja existe no codigo, toca tudo com `hwdec`, sem copiar frames, pouca CPU no N4020 | experimental; menus HTML nao ficam por cima do video no modo `wid` (o frame-copy resolve isso com custo) | M |
| MPV embutido com frame-copy (canvas) | controles do app por cima do video | copia BGRA por memoria compartilhada; mais CPU e RAM | M |
| Remux ou transcodificacao local por ffmpeg para Video.js | o player continua web | transcodificar HEVC pesa no N4020; latencia | G |
| Manter VLC ou MPV externo (hipotese atual) | ja funciona | janela separada, a dor relatada | 0 |

Registro de erros (X-003, X-004):

| Alternativa | A favor | Contra | Custo aprox. |
|---|---|---|---|
| Journal local JSONL com rotacao (escolhida) | nada sai da maquina; o agente le direto; sem conta | sem painel; o usuario precisa abrir o app para gerar dados | P |
| Sentry (hipotese do usuario) | painel, agrupamento, alerta | conta e DSN; envia dados para fora, exige redigir titulos e URLs da lista paga | M |
| Tabela de erros no SQLite | consultavel por SQL | compete pelo mesmo lock do X-001; perde o erro quando o proprio banco falha | P |

Abertura (X-009):

| Alternativa | A favor | Contra | Custo aprox. |
|---|---|---|---|
| Playlist padrao mais secoes lidas do retrato (proposta do usuario) | mudanca pequena; usa o PLAN-009 | ainda carrega o payload inteiro depois | P |
| Linhas no SQLite (PLAN-010) | resolve abertura e memoria | grande; ja planejado | G |

## Decisoes

| id | decisao | motivo | estado |
|---|---|---|---|
| D-01 | Modo brownfield, classe cross-cutting | confirmado pelo usuario em 2026-11-28 | tomada |
| D-02 | Erros em arquivo local redigido; Sentry fica fora | escolha do usuario; privacidade da lista paga | tomada |
| D-03 | O clique no filme abre o detalhe sem tocar; Assistir inicia; coracao no hover e no foco do card | escolha do usuario | tomada |
| D-04 | Incluir a libmpv no build e usar o MPV embutido como padrao para filme e serie | escolha do usuario | tomada |
| OD-01 | Pagina global de favoritos: abas Ao vivo, Filmes e Series | o usuario pediu separacao | aberta, default abas por tipo |
| OD-02 | Modo do MPV embutido: `wid` ou frame-copy | depende da medicao de RAM e CPU no N4020 | aberta, default `wid` |
| OD-03 | Filtro do EPG pelos `tvg-id` das listas (X-010) entra neste plano ou vira outro | reduz 6 GB e o lock do X-001 | aberta, default plano separado, com nova tentativa no X-001 ja neste |

## Nao pode quebrar

- Favoritos de ao vivo existentes (`playlists.favorites` e a tabela `favorites`) e a copia do JSON (`copyM3uCatalogFavoritesFromJson`).
- Atomicidade do import do EPG (`epg-import-atomicity.spec.ts`).
- Players web (Video.js, HTML5, ArtPlayer) e os externos (VLC, MPV) continuam selecionaveis.
- Voltar mantendo a categoria e a rolagem em Filmes e Series (validado pelo usuario em 2026-11-28).
- Restaurar a ultima rota na abertura (`FirstView`) para quem nao define playlist padrao.
- Busca global abrindo filme em Filmes e episodio na serie (commit 9296febc6).
- Nenhum log com credencial, URL de stream ou titulo bruto (`@iptvnator/shared/logging`).

## Baseline

| Comando | Estado em 2026-11-28 (worktree plan-008) |
|---|---|
| `pnpm nx test playlist-m3u-feature-player` | 428/428 |
| `pnpm nx test components` | 593/593 |
| `pnpm nx test playlist-shared-ui` | 277/277 |
| `pnpm run typecheck:ci` | ok |
| `pnpm nx test electron-backend --testPathPatterns=m3u-catalog-favorites` | a rodar no plano |
| E2E `electron-backend-e2e:e2e-ci--src/<favoritos>.e2e.ts` | a rodar no plano |
| Memoria na sessao real (monitor CDP 9223) | 482 MB na abertura, pico de 1836 MB |

## Incertezas

| Incerteza | Como resolver | Bloqueia o plano? |
|---|---|---|
| X-001 ainda nao reproduzido com o EPG ativo | teste E2E com import EPG sintetico grande e favorito simultaneo; o journal do X-004 confirma no app real | nao: a correcao vale para qualquer SQLITE_BUSY |
| Qual pacote da libmpv do Windows serve (SDK dev x86_64) e se o `embedded_mpv_win32.cc` compila com o toolchain local | build do addon na worktree, seguindo a validacao PE da doc | sim, para D-04 |
| RAM e CPU do MPV embutido no N4020 | medir pelo monitor com um episodio curto escolhido pelo usuario | nao |
| Por que a abertura mostrou "Select playlist" sem playlist ativa, e alguns prints em ingles | ler o `FirstView` e o idioma no `config.json` do usuario; o journal registra a rota inicial | nao |
| Causa do "parou de carregar" | so com o journal do X-004 ligado | nao |
| A #1690 do upstream (secoes Filmes e Series no M3U) pode conflitar com o fork | `gh pr view 1690 -R 4gray/iptvnator` antes do plano | nao |
