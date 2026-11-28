# Otimizacao para maquina fraca (pesquisa de 2026-11-26)

Pesquisa so de leitura; nada medido na maquina-alvo. Ganhos sao estimativa, salvo onde ha fonte com numero. Medir na propria maquina antes de entregar.

## Maquina-alvo

Fotos do CPU-Z em `E:/Github/monorepo-others/tmp/iptvnator/referencias/2026-11-26/03..08-*.png`.

| Item | Valor |
|---|---|
| Placa | Multilaser UB830, BIOS AMI GM23.B0.7 (2021) |
| CPU | Celeron N4020, Gemini Lake, 2 nucleos / 2 threads, 1,1 GHz base, ~2,8 GHz burst, TDP 6 W, L2 4 MB, sem L3 |
| RAM | 4 GB LPDDR4 soldada (2 x 2 GB), 2133 MHz |
| GPU | Intel UHD Graphics 600, 128 MB reservados; decodifica H.264, HEVC 8/10-bit e VP9 por hardware; AV1 nao |

## Ja existe no repositorio (nao sugerir de novo)

- Lista virtualizada (`cdkVirtualFor`) em `libs/ui/components/src/lib/channel-list-container/`.
- Import no main e playlist como string JSON com parse no renderer (PLAN-004 A-01).
- Escrita parcial de recentes e favoritos, EPG so da lista ativa (PLAN-006).
- Indice de titulos reconstruido fora da thread principal (upstream #2323, e46e73c6c, ja na base).
- `provideAnimations()` removido (`apps/web/src/app/app.config.ts`); 41 SCSS tratam `prefers-reduced-motion`.
- `backgroundThrottling: true` no padrao, com justificativa (`apps/electron-backend/src/app/app.ts:140`).
- Ja planejados no PLAN-005: B-01 (EPG fora do main), B-02 (EPG da janela visivel), B-03, B-06, A-03/B-07 (canais em linhas SQLite com paginacao), E5c (FTS5).
- Ausentes: deteccao de maquina fraca (`os.totalmem`, `hardwareConcurrency`, `deviceMemory`), modo leve, `appendSwitch` de GPU/V8, `hwdec` explicito no MPV embutido (so aparece em spec com `hwdec=no` e na busca de configuracoes).

## Lista priorizada

| # | Tecnica | Ganho esperado na N4020 | Esforco | Risco | Fonte |
|---|---|---|---|---|---|
| 1 | Modo leve automatico com chave manual: detectar no main (`os.totalmem() <= 4,5 GB` ou `os.cpus().length <= 2`) e expor ao renderer; desligar `backdrop-filter`/blur, sombras grandes, animacoes, backdrops de detalhe, prefetch de imagens, refresh periodico de EPG; poster menor com `loading="lazy"` e `decoding="async"` | alto (custo continuo de GPU/CPU da UI) | M | baixo, reversivel | https://web.dev/articles/adaptive-loading-cds-2019 ; https://addyosmani.com/blog/adaptive-loading/ ; blur consumindo >100% de um nucleo em app Electron: https://dev.to/fxdgif/i-was-sure-it-was-a-memory-leak-it-was-a-glowing-border-using-131-of-a-cpu-core-7kn |
| 2 | MPV embutido como padrao no modo leve, `hwdec=d3d11va-copy` (ou `auto-safe`), `profile=fast`, `scale=bilinear`, `dither=no`, `video-sync=audio`, `framedrop=vo`, sem `interpolation`; `demuxer-max-bytes` 32-64 MiB e `demuxer-max-back-bytes` baixo | alto em HEVC e H.264 de taxa alta (tira a decodificacao dos 2 nucleos) | P-M | baixo-medio | https://mpv.io/manual/stable/ ; https://github.com/mpv-player/mpv/issues/11000 |
| 3 | Conferir decodificacao por hardware no player web: `chrome://gpu` e `chrome://media-internals` na propria maquina (Chromium no Windows usa `D3D11VideoDecoder`; bug de driver pode desligar) | diagnostico; decide entre web e MPV | P | baixo | https://github.com/StaZhu/enable-chromium-hevc-hardware-decoding ; https://issues.chromium.org/issues/40926679 |
| 4 | Indice e busca fora da thread da UI e sem o `JSON.parse` de 96 MB na abertura: Worker no renderer ou SQL no worker de banco com paginacao por keyset; FTS5 `trigram` para busca por substring (medir tamanho em eMMC) | grande: ~0,8 s numa maquina melhor vira 2,5-4 s aqui | M-G | medio | https://sqlite.org/fts5.html ; https://electronjs.org/docs/latest/tutorial/performance |
| 5 | Estrutura colunar no renderer em vez de 380 mil objetos (strings num buffer, offsets em `Uint32Array`, grupo/tipo em `Uint8Array`, objeto so da linha visivel). Variante barata: separar os ~1.800 canais ao vivo dos ~378 mil filmes/episodios como hot set | provavel reducao grande de heap e GC; sem numero publicado para M3U | G (variante P-M) | medio, toca leitores de `Playlist` | https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Typed_arrays ; https://electronjs.org/blog/v8-memory-cage |
| 6 | Quebrar tarefas longas do renderer em blocos de <=16 ms (`scheduler.yield()`/`requestIdleCallback`) | UI sem travar no import e no indice | M | baixo | https://electronjs.org/docs/latest/tutorial/performance |
| 7 | Flags do Chromium so no modo leve, a validar na maquina: `--enable-gpu-rasterization`, `--enable-zero-copy`, `--disable-features=CalculateNativeWinOcclusion` | pequeno-medio, sem numero | P | medio | https://github.com/electron/electron/issues/31354 |

Evitar: `--js-flags=--max-old-space-size` (com 4 GB fisicos o limite real e a RAM; mais GC, nao menos) e `--disable-gpu` (anula o item 2/3).

Ordem sugerida: 3 (diagnostico, 10 min na maquina) -> 1 -> 2 -> 4 -> 5. Itens 4 e 5 sao jornadas do contrato de performance (`docs/architecture/performance-journeys.md`): reproduzir com o benchmark antes de mexer e por kill switch.

## Lacunas

Sem numeros publicos de heap por tecnica nem benchmark de IPTV em Celeron; sem fonte primaria de modo leve em Hypnotix ou Jellyfin. `navigator.cpuPerformance` (Chrome 152) citado so por blog secundario; nao usar sem confirmar.
