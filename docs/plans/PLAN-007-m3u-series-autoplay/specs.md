---
plan_id: PLAN-007-m3u-series-autoplay
generated_at: 2026-11-26T23:30:00-03:00
---

# Specs  -  Autoplay de series M3U e base do build proprio

## Tipos e interfaces

- `M3uSeriesAutoplayService` (novo, `providedIn` do componente da serie): recebe `playback`, `seasons`, `playbackPositions` e um callback `openEpisode(episode, { autoplaySignal? })`; expoe `episodeState`, `seriesNavigation`, `episodeMetadata`, `upNextEpisodes` (signals) e `onPlaybackEnded()`, `playNext()`, `playPrevious()`, `onUpNextSelected(item)`.
- `SeriesPlaybackNavigation` (existente): `{ canPrevious, canNext, autoplayEnabled }`; `autoplayEnabled = settingsStore.seriesAutoplay() !== false`.
- Evento de fim de reproducao externa (main → renderer): `{ contentInfo: PlayerContentInfo; positionSeconds; durationSeconds }`; disparado quando o polling ve `stopped` com posicao >= duracao - 5 s, nunca para canal ao vivo.
- `Settings.appUpdateCheckOnStartup?: boolean` (novo; default `false` no build).

## Endpoints e payloads

| Endpoint | Metodo | Request | Response | Observacoes |
|----------|--------|---------|----------|-------------|
| IPC reproducao externa (`player.events.ts`, `OPEN_VLC_PLAYER`) | invoke | pedido atual, agora com `contentInfo` do episodio M3U | igual ao atual | cria RC e polling para o episodio |
| evento de fim (novo) | send (main → renderer) | `{ contentInfo, positionSeconds, durationSeconds }` | - | o servico de autoplay manda o proximo pela RC (`clear` + `add` + `seek`) |
| `playback-position-update` | send (main → renderer) | `{ contentInfo, positionSeconds, durationSeconds }` | - | `contentInfo` do episodio em reproducao; troca ao mandar o proximo |
| IPC settings (`settings.events.ts`) | invoke | `appUpdateCheckOnStartup` | - | persistido no electron-store; lido no `main.ts` antes de `checkForUpdatesOnStartup` |

## Schema de dados

| Entidade | Campo | Tipo | Obrigatorio | Fonte |
|----------|-------|------|-------------|-------|
| electron-store | `APP_UPDATE_CHECK_ON_STARTUP` | boolean | nao (ausente = false) | T-007-04 |

Sem mudanca no SQLite.

## Tokens e props

| Componente | Prop/token | Valor | Invariante |
|------------|------------|-------|------------|
| `app-portal-inline-player` | `seriesNavigation` | `SeriesPlaybackNavigation` | null para filme/ao vivo |
| `app-portal-inline-player` | `upNextEpisodes` | `UpNextRailItem[]` | primeiro item = episodio atual (`isPlaying`) |
| `app-portal-inline-player` | `episodeMetadata` | `SeriesEpisodeMetadata` | label `SxxExx` |

## Invariantes

- VLC: o proximo episodio so e mandado depois do evento de fim; PIN pedido antes; `seriesAutoplay` falso ou sequencia interrompida nao manda nada.
- Autoplay inline: so avanca depois de `AutoplayStreakService.beginAutoplay()`; acao do usuario (clique, Proximo, cartao) zera a sequencia.
- Erro de reproducao interrompe o autoplay; nunca pular varios episodios seguidos por erro.
- RC indisponivel: o episodio toca como hoje e o autoplay nao dispara.
- Log so pelo logger redigido; nenhuma URL com credencial em log.
- Nenhum arquivo de producao novo ou alterado passa de 400 linhas de codigo.
- `appUpdateCheckOnStartup` falso: nenhuma requisicao a releases no startup; "Verificar agora" continua funcionando.
