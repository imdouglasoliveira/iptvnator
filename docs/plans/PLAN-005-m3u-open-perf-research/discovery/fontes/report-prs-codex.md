**O #2216 é o único com potencial direto de reduzir bastante o EPG da lista M3U. Nenhum dos quatro substitui B-01, B-02 ou B-08.** O #2256 não recupera reprodução travada: “release stalled video” significa liberar o bloqueio de suspensão da tela.

| PR | Recomendação para o fork | Relação principal com PLAN-005 |
|---|---|---|
| **#2216 — Movies/Series M3U** | **Esperar o merge upstream** | Reduz o catálogo enviado ao EPG nas views ao vivo; preserva a leitura integral |
| **#2319 — fallback XMLTV por nome** | **Só acompanhar** | Funcionalidade Xtream; acrescenta trabalho de EPG, sem corrigir M3U |
| **#2256 — parental lock / stalled video** | **Só acompanhar** | Corrige bloqueio parental e suspensão da tela; não resolve M-05 |
| **#2217 — refresh live no startup** | **Só acompanhar** | Atualização de catálogo Xtream; sem ganho direto para abertura M3U |

**Escopo verificado:** worktree em `perf/playlist-json-read`, HEAD `918545a4f`; comparação das nossas branches com `525adb045`. Os tempos M-01/M-05 foram fornecidos no enunciado, não reproduzidos nesta rodada. Nenhuma edição, instalação, execução do app ou leitura de dados de provedor.

As referências `pr-N.diff:linha` abaixo apontam para a **linha física do diff baixado**, que identifica o arquivo e o trecho upstream. O #2217 estava ausente localmente; recuperei metadados e patch por leitura no GitHub.

**1. PR #2216 — Movies e Series para M3U**

**Fatos verificados — mecanismo**

- Acrescenta classificação por URL, evidência de transmissão e nome. Ambiguidades tendem a permanecer como `live`; portanto, não basta um item ser VOD na nossa contagem para garantir que sairá da lista ao vivo. Veja o classificador em [pr-2216.diff:13957](E:/Github/monorepo-others/tmp/iptvnator/plan-005/upstream-prs/pr-2216.diff:13957).
- `M3uCatalogIndexService` deriva o índice do **array completo já carregado**, com memoização pela referência do array. A opção `m3uCatalogTabs` permite voltar ao catálogo sem separação. Não introduz canais paginados nem armazenamento por linha: [pr-2216.diff:2200](E:/Github/monorepo-others/tmp/iptvnator/plan-005/upstream-prs/pr-2216.diff:2200).
- Sidebar, painel fullscreen e guia passam a usar o subconjunto ao vivo. Favoritos/recentes continuam recebendo o array completo para resolver suas referências; gestão de grupos também mantém acesso a todos os itens: [pr-2216.diff:10219](E:/Github/monorepo-others/tmp/iptvnator/plan-005/upstream-prs/pr-2216.diff:10219), [pr-2216.diff:10351](E:/Github/monorepo-others/tmp/iptvnator/plan-005/upstream-prs/pr-2216.diff:10351).
- Inclui grids, detalhes de séries, agrupamento de episódios, reprodução, progresso e alterações de navegação. O **diff contém 197 arquivos**; o JSON baixado lista apenas 100. Usar somente `files` do JSON subestimaria o custo.

**Relação com nossos achados**

| Achados/propostas | Avaliação |
|---|---|
| **F-11; B-02** | **Mitiga por classificação**, pois reduz a entrada nas views ao vivo. Continua consultando o subconjunto inteiro, não a janela CDK |
| **F-10; B-01** | **Não resolve:** consultas permanecem no main |
| **F-12** | Mantém timer e gatilhos do container; o trabalho pode ficar menor, mas não ganha dono único |
| **F-13; B-03** | Reduz indiretamente a quantidade de metadata; não implementa filtro por `tvg-logo` |
| **B-08** | Reduz potencialmente o objeto retornado, mas não torna a resposta esparsa nem muda sua serialização |
| **B-04** | Pode aliviar a abertura; não prova qual etapa segura a primeira pintura |
| **F-14..F-16; B-05/B-06** | Não elimina hashes/projeções, leitura integral, parse/stringify ou escrita de favoritos |
| **A-03/B-07** | Complementar na experiência de catálogo; não implementa paginação SQLite |

O pipeline atual monta as chaves de todos os itens recebidos e solicita programas **e** metadata: [channel-list-container.component.ts:532](E:/Github/monorepo-others/worktrees/iptvnator/plan-004/libs/ui/components/src/lib/channel-list-container/channel-list-container.component.ts:532).

**Hipótese de ganho:** se a classificação deixar aproximadamente **1.813 de 380 mil** itens na lista ao vivo, a entrada desse pipeline cai cerca de **99,5%**. Isso não equivale a 99,5% menos tempo: classificação real, deduplicação de chaves, cache, SQL e serialização precisam ser medidos. Em favoritos/recentes, a exceção do array completo merece atenção especial.

**Custo e riscos de integração**

**Alto pelo escopo funcional; sobreposição direta concentrada com a branch de importação.** Ambas alteram `actions.ts`, `effects.ts`, `playlist.reducers.ts` e o contrato M3U. O #2216 acrescenta `channelsPlaylistId`; é necessário preservar esse ownership nos caminhos de importação/refresh que modificamos: [pr-2216.diff:2685](E:/Github/monorepo-others/tmp/iptvnator/plan-005/upstream-prs/pr-2216.diff:2685).

Com `perf/playlist-json-read`, a sobreposição de arquivos encontrada é documental. A compatibilidade em execução ainda exige manter o caminho JSON até o renderer. Sobreposição não comprova conflito textual; nenhum cherry-pick foi tentado.

Riscos principais: classificação incorreta, favoritos VOD desaparecendo, identidade/progresso de episódios, parental lock, DRM, zapping e imports pelo novo subpath de name stripping.

**Como testar depois:** comparar separação ligada/desligada, registrando apenas contagens por classe, chaves EPG por instância/view, statements, bytes de resposta, CPU/main, congelamentos do renderer e primeira linha registrada internamente. Cobrir `all`, `groups`, favoritos/recentes e fullscreen. Usar fixture sintética de 380k e, quando autorizado, uma única instância com a lista real, divulgando somente agregados.

**Recomendação:** esperar o merge upstream. É uma melhoria útil de produto e uma possível redução do volume de EPG, mas ampla demais para servir como correção isolada de M-05.

**2. PR #2319 — fallback XMLTV por nome de canal**

**Fatos verificados — mecanismo**

O alvo é **Xtream**. Preserva mapeamentos manuais, tenta o ID e acrescenta recuperação por nome quando não há resultado. O renderer mantém um índice de nomes por revisão das fontes, compartilha sua carga pendente e descarta resultados assíncronos antigos. Há consultas adicionais para candidatos ambíguos e um segundo lote dos IDs recuperados: [pr-2319.diff:1262](E:/Github/monorepo-others/tmp/iptvnator/plan-005/upstream-prs/pr-2319.diff:1262), [pr-2319.diff:2214](E:/Github/monorepo-others/tmp/iptvnator/plan-005/upstream-prs/pr-2319.diff:2214).

Também cria `epg_channel_names`, persiste aliases XMLTV por fonte e amplia `getAllChannels()` para ler, combinar e ordenar esses aliases: [pr-2319.diff:79](E:/Github/monorepo-others/tmp/iptvnator/plan-005/upstream-prs/pr-2319.diff:79), [pr-2319.diff:2634](E:/Github/monorepo-others/tmp/iptvnator/plan-005/upstream-prs/pr-2319.diff:2634).

**Resposta direta:** **sim, pode acrescentar consultas e trabalho no main**, mas não acrescenta um `LOWER(nome)` SQL por canal M3U. O matching novo ocorre no índice do renderer; sua alimentação e as consultas de programas continuam usando os handlers existentes. `handleGetAllChannels()` chama diretamente `epgQueryService`: [epg.events.ts:294](E:/Github/monorepo-others/worktrees/iptvnator/plan-004/apps/electron-backend/src/app/events/epg.events.ts:294).

**Relação com PLAN-005**

- **F-10/B-01:** mantém o problema de ownership; acrescenta uma leitura completa de aliases.
- **F-11/F-12:** não corrige o pipeline M3U. As proteções contra resultados obsoletos são úteis como referência para B-02, mas não cancelam SQL em andamento.
- **B-08:** a carga do índice transporta todos os canais/aliases retornados; não há solução geral para respostas gigantes.
- **F-13..F-16, B-03..B-07 e A-03:** sem solução direta.

**Hipótese:** mais aliases podem aumentar custo de carga e travessia do bridge. A magnitude depende do XMLTV, não dos 380k itens M3U isoladamente.

**Custo e testes:** **médio**, com sobreposição documental nas nossas branches, mas mudanças reais de schema/importação EPG. Uma futura B-01 teria de incorporar esse novo modelo. Testar migrações históricas/repetidas, remoção e reimportação de fontes, aliases ambíguos, precedência manual/ID, invalidação do cache e descarte de resultados antigos. Na lista de 380k, medir regressão de programas/metadata e tamanho das respostas; separar esse teste do cenário Xtream que exercita a funcionalidade.

**Recomendação:** só acompanhar. Resolve cobertura de EPG Xtream, sem atacar nosso gargalo M3U.

**3. PR #2256 — parental lock, atividade externa e “release stalled video”**

**Fatos verificados — mecanismo**

O PR acompanha sessões MPV/VLC/Embedded MPV, fecha sessões conforme relock e contabiliza reprodução externa como atividade. O tracker é carregado depois da primeira renderização, com adiamento para ociosidade: [pr-2256.diff:739](E:/Github/monorepo-others/tmp/iptvnator/plan-005/upstream-prs/pr-2256.diff:739).

“Release stalled video” adiciona listeners de `waiting`/`stalled`. Se `currentTime` não avançar por **60 segundos**, o vídeo sai do conjunto que mantém a tela acordada. Não há recarga de stream, reinicialização de MSE ou recuperação de segmentos: [pr-2256.diff:2023](E:/Github/monorepo-others/tmp/iptvnator/plan-005/upstream-prs/pr-2256.diff:2023).

**Relação com PLAN-005**

É **indiferente à causa de F-10..F-16 e B-01..B-08/A-03**. Pode alterar a reação da suspensão de tela durante um travamento longo de M-05. Como usa timer no renderer, não garante execução aos 60 segundos enquanto esse processo está congelado.

**Custo e riscos:** **médio**, com sobreposição em `main.preload.ts` e `electron-api.interface.ts` nas duas branches; os trechos tratam APIs distintas, portanto conflito textual é apenas possibilidade. O risco funcional é fechar player externo indevidamente ou liberar suspensão durante buffering prolongado.

**Como testar depois:** vídeo com buffer ainda avançando, stall sem avanço, eventos repetidos, retomada, múltiplos vídeos e player externo ativo; validar relock e reload do renderer. Na rodada de 380k/M-05, distinguir duração do congelamento de mudanças no keep-awake.

**Recomendação:** só acompanhar; não trazer como correção da reprodução travada.

**4. PR #2217 — refresh de canais ao vivo no startup**

**Fatos verificados — mecanismo**

O título recuperado é **“feat(xtream): refresh live channels on startup”**. O patch toca **82 arquivos**. Usa opt-in `autoRefresh`, exige capacidade SQLite Xtream e atualiza fontes sequencialmente. Busca categorias/conteúdo antes de substituir o catálogo salvo, com validações e preservação de estado: [#2217, app.component.ts:315](https://github.com/CanaanCecil/iptvnator/blob/21b87c3c056af66ea1a4665456345dc276f49b3b/apps/web/src/app/app.component.ts#L315), [xtream-startup-refresh.service.ts:47](https://github.com/CanaanCecil/iptvnator/blob/21b87c3c056af66ea1a4665456345dc276f49b3b/libs/services/src/lib/xtream-startup-refresh.service.ts#L47).

Inclui mudanças de recuperação de favoritos/histórico, categorias e persistência, além da coluna `provider_order`: [#2217, connection.ts:363](https://github.com/CanaanCecil/iptvnator/blob/21b87c3c056af66ea1a4665456345dc276f49b3b/libs/shared/database/src/lib/connection.ts#L363).

**Relação com PLAN-005**

Não resolve **F-10..F-16 nem B-01..B-08/A-03** no caminho M3U. As mudanças de recuperação são de identidade Xtream, não do hashing de URLs M3U de F-14.

**Hipótese:** com fontes Xtream optadas, o refresh pode disputar worker/disco com a abertura M3U. O patch não demonstra quanto isso afetaria nossa lista.

**Custo e testes:** **médio/alto**. Sobrepõe arquivos das nossas alterações de importação e leitura: ações/reducer, preload/interfaces, `events/database/playlist.events.ts`, worker e `playlists.service.ts`. Os mecanismos são distintos, mas a preservação do caminho JSON e dos contratos de escrita precisa ser conferida. Testar opt-out, falha de rede, catálogo inválido, refresh concorrente com abertura M3U, preservação de favoritos/recentes/locks e migração repetida.

**Recomendação:** só acompanhar; sem justificativa de performance M3U para incorporá-lo agora.

**Limites da conclusão:** esta foi revisão estática, com conflitos estimados por arquivos e mecanismos. Não validei aplicação dos patches, CI ou ganhos no Windows. A prioridade técnica continua sendo medir e limitar o EPG enviado/retornado, além de retirar SQL pesado do main; o #2216 pode complementar esse trabalho, sem torná-lo dispensável.