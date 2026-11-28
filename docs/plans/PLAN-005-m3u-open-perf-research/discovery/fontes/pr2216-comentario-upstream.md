Tested this branch (`5ad92e6c3`) against a large real Xtream-exported M3U, 380,373 rows, using the PR's own `classifyM3uEntry`, `buildM3uCatalogIndex` and `buildM3uSeriesCatalog` in a Node harness. Only aggregate numbers below; no titles or provider data.

**Classification**

| | rows |
|---|---:|
| live | 1,813 |
| movie | 47,984 |
| episode | 330,576 |

Against the URL path segment (`/movie/`, `/series/`; the live rows have none), 378,555 of 378,560 rows land in the expected kind. The 5 differences are all `/movie/` + `.mp4` rows whose name carries a strong episode code (3 with `SxxExx`, 2 with `NxNN`), so the name-over-path rule at `m3u-content-kind.util.ts:205-211` turns them into episodes. That looks intended; sharing it as a data point. On this panel those rows live in movie categories, so a user would look for them under Movies.

**Series**

10,118 series from 330,576 episode rows: median 12 episodes per series, p90 72, max 1,877. 338 series have a single episode. 29,862 rows were folded as the same stream. No episode row was lost (`listed + folded == episodes`).

**Cost per build** (Node 24, median of 3 isolated runs)

| step | ms | heap |
|---|---:|---:|
| classify all rows | 153 | ~420 MB |
| catalog index | 175 | ~420 MB |
| series catalog | 633 | ~520 MB |

Since `allSeries` and `storedIndex` are lazy `computed`s, the 633 ms is only paid when the Series view reads it, and the 175 ms index once per channel array when a catalog view reads it. Both run on the renderer thread.

Groups: 120 distinct titles; 5 groups mix kinds.
