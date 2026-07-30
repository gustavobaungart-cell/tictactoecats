# tictactoecats

**Carol vs Gatos**: jogo da velha para web, com figurinhas no lugar de X e O.

[Jogar agora](https://gustavobaungart-cell.github.io/tictactoecats/)

- Só o jogo na página: sem landing, sem tela de configuração, sem multiplayer online.
- **vs Computador** em três dificuldades — fácil, médio e difícil (invencível).
- **2 jogadores** no mesmo aparelho.
- Peças configuráveis: 4 figurinhas embutidas por lado (`carol*` para X,
  `gato*` para O), alternadas a cada jogada. A figurinha escolhida inicia a
  sequência; também é possível acrescentar qualquer imagem sua.

Sem dependências e sem etapa de build: HTML, CSS e ES modules servidos como
arquivos estáticos.

## Rodar local

Módulos ES não carregam via `file://` — precisa de um servidor HTTP:

```bash
npx serve .
```

## Testes

```bash
npm test
```

Roda com o `node:test` embutido, sem instalar nada. O motor e a IA são módulos
puros (sem DOM), então rodam direto no Node. O teste do difícil é exaustivo:
percorre toda partida alcançável e falha se a IA perder uma única vez.

## Estrutura

| Caminho | Responsabilidade |
|---|---|
| `src/engine.js` | Regras puras: tabuleiro, jogadas legais, vitória, empate |
| `src/ai.js` | Adversário nas três dificuldades |
| `src/ui.js` | Tela, toque/teclado, orquestração da partida |
| `src/pieces.js` | Peças: imagem por lado, processamento e persistência |
| `assets/pieces/manifest.json` | Catálogo de figurinhas embutidas (vazio ⇒ glifos X/O) |
| `assets/pieces/*.webp` | Figurinhas embutidas, 256×256 com transparência |

`manifest.json` com `options` vazio é estado **válido**: o jogo abre jogável com
os glifos X e O. Nenhuma figurinha embutida é pré-requisito para funcionar.

As 8 figurinhas somam ~1MB e carregam sob demanda: quando aparecem numa jogada
ou quando o seletor do lado é aberto.
