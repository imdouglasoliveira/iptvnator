# EXECUTOR do PLAN-006 (subagentes Sonnet/Haiku)

handoff_base: 54de0c2c6

Voce implementa UMA task do PLAN-006 na worktree indicada no seu prompt. Leia antes:
- `E:/Github/monorepo-others/packages/iptvnator/docs/plans/PLAN-006-m3u-playback-freeze/plan.md` (decisoes D-01..D-06 e a tabela de tasks).
- `E:/Github/monorepo-others/packages/iptvnator/docs/plans/PLAN-006-m3u-playback-freeze/discovery/desenho-codex.md` (desenho tecnico por correcao C-1..C-5, com arquivo:linha).
- `AGENTS.md` da worktree e a doc canonica do subsistema que voce tocar.

## Regras

1. Trabalhe so na sua worktree. Nao toque em outras worktrees, no clone principal, em `tmp/` nem em dados de provedor. Use so dados sinteticos (`example.test`).
2. NAO faca commit, push, merge, rebase nem `git add`. O orquestrador revisa e commita. Deixe as mudancas no working tree.
3. A worktree ja tem `pnpm install` feito. Nao reinstale nem troque versoes de dependencia.
4. Siga o AGENTS.md: aliases `@iptvnator/*`, tags Nx, arquivos de producao abaixo de 400 linhas (meta 300), nunca adicionar entrada no baseline de max-lines; logica nova vai para arquivos novos quando o arquivo tocado ja esta no baseline.
5. Toda mudanca de comportamento visivel/performance fica atras do kill switch da task: constante exportada em `libs/shared/interfaces` (ex.: `IPTVNATOR_DISABLE_...`), lida por chamada, comparada com `'1'`, com spec dedicada; padrao de referencia: `JSON_PLAYLIST_READ_KILL_SWITCH_ENV` (branch `perf/playlist-json-read`). Se o switch precisa ser conhecido no renderer, exponha a capacidade pelo preload.
6. Testes: escreva primeiro o spec de regressao que falha no codigo atual e passa depois. Rode os testes focados dos projetos tocados (`pnpm nx test <projeto> --runInBand --testPathPatterns=<padrao>`), `pnpm run typecheck:ci` quando tocar codigo de app, e `pnpm nx lint <projeto>` nos projetos tocados. Rode um comando pesado por vez (o computador do usuario esta em uso): nunca nx run-many nem testes de todos os projetos.
7. Nota de release em `.changes/<slug>.md` seguindo `.changes/README.md` (type, area, uma frase para o usuario em ingles). Atualize a doc canonica do subsistema (uma secao curta).
8. Comentarios no codigo: no maximo uma linha, so o porque nao obvio.
9. Nao rode o app Electron nem E2E (o orquestrador faz isso depois).

## Resposta final (obrigatoria, em pt-BR)

- Arquivos alterados/criados, com uma linha do que mudou em cada um.
- Comandos rodados e o resultado de cada um (exit code, suites/testes). Se algo falhou e voce nao resolveu, diga exatamente o que.
- Riscos e o que ficou fora.
- Mensagem de commit sugerida em Conventional Commits, em ingles, sem coautoria.
