Criei o [harness.mjs](./harness.mjs), o gerador sintético e as verificações. Ele usa as funções reais do PR, incluindo `buildM3uCatalogIndex`, para montar as listas e grupos. Imprime somente agregados.

Para rodar:

```powershell
node generate-synthetic.mjs
node harness.mjs synthetic-items.json
node verify.mjs
```

Resultado com **5.000 itens sintéticos**, medianas de três execuções:

| Fase | Tempo (ms) | Heap observado (MiB) | RSS observado na fase (MiB) |
|---|---:|---:|---:|
| Classificação | 7,204 | 9,33 | 72,69 |
| Índice das listas/grupos | 9,391 | 9,83 | 74,36 |
| Catálogo de séries | 40,127 | 12,95 | 82,88 |

Os picos são observados: heap pelos limites da chamada e eventos GC; RSS por amostragem aproximada de 1 ms. A saída também informa o pico total do processo.

Matriz caminho da URL × classe do PR:

| Referência | live | movie | episode | radio |
|---|---:|---:|---:|---:|
| `/live/` | 500 | 0 | 0 | 250 |
| `/movie/` | 250 | 250 | 250 | 0 |
| `/series/` | 250 | 0 | 2.000 | 0 |
| Ausente | 740 | 260 | 250 | 0 |
| **Total** | **1.740** | **510** | **2.500** | **250** |

Houve **1.000 divergências** em 3.750 linhas com referência unívoca. Foram quatro combinações anonimizadas, cada uma com 250 ocorrências:

- `/live/`, `.ts`, atributo rádio → `radio`.
- `/movie/`, `.mp4`, nome com SxxExx → `episode`.
- `/movie/`, `.mpd` → `live`.
- `/series/`, `.m3u8`, SxxExx e tvg-id → `live`.

O catálogo produziu **351 séries**, com episódios por série: mínimo **1**, mediana **1**, p90 **30**, máximo **250**. Foram **2.250 episódios listados**, **250 linhas folded**, **250 séries com um episódio** e **zero linhas classificadas como episódio fora do catálogo**. Outras 250 linhas com caminho `/series/` ficaram fora porque o PR as classificou como live.

Cada classe teve **17 grupos distintos**; os **17 grupos misturam classes**. As verificações passaram.

A [saída completa](./synthetic-result.json) contém as três rodadas e todos os padrões; o [README](./README.md) explica a metodologia. Nenhuma lista real foi aberta, nenhum repositório foi alterado, nenhum commit ou instalação foi executado.