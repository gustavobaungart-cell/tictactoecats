/**
 * Camada de tela: monta o tabuleiro, trata toque/clique, chama o motor e a IA.
 *
 * CONTRATO
 *
 * `mount(root)` é o único ponto de entrada. Recebe o elemento container e
 * assume dele para baixo. Não escreve em `window`, não usa global além de
 * `document` dentro do que recebeu, e não faz requisição de rede.
 *
 * A PÁGINA É SÓ O JOGO. Sem landing, sem tela de configuração, sem rota. Os
 * controles moram inline acima do tabuleiro, em uma faixa compacta:
 *   - modo: "vs Computador" | "2 jogadores"
 *   - dificuldade: fácil | médio | difícil — visível SÓ no modo vs Computador
 *   - reiniciar
 * A troca de figurinha sai do indicador de cada jogador, não de um menu.
 *
 * REQUISITOS DE MOBILE, que são critério de aceite e não estética:
 *   - jogável em retrato a partir de 320px de largura, sem scroll horizontal;
 *   - alvo de toque mínimo de 44x44px em toda célula e todo controle;
 *   - `touch-action` que impida zoom de duplo-toque em cima do tabuleiro;
 *   - nenhum estado que dependa de :hover para ser descoberto.
 *
 * ACESSIBILIDADE: o tabuleiro é navegável por teclado (setas + Enter/Espaço),
 * cada célula anuncia posição e ocupante, e o fim de partida é anunciado numa
 * live region. Peça-imagem carrega `alt` com o lado que representa — nunca
 * imagem muda, porque aí o jogo fica ilegível por leitor de tela.
 *
 * A IA NÃO PODE TRAVAR A INTERFACE: o cálculo do difícil roda sem bloquear o
 * toque seguinte, e há um atraso perceptível mínimo antes da jogada da máquina
 * para a partida não parecer teletransporte.
 */

/**
 * Monta o jogo dentro do container.
 * @param {HTMLElement} root
 * @returns {{destroy: () => void}} `destroy` remove listeners e limpa o container
 */
export function mount(root) {
  throw new Error('not implemented')
}
