/**
 * Regras puras do jogo da velha. Sem DOM, sem estado global, sem efeitos.
 *
 * CONTRATO — as assinaturas e os invariantes abaixo são fixos. A implementação
 * é livre, mas quem consome este módulo (ui.js, ai.js e os testes) depende
 * exatamente destes nomes, tipos e garantias.
 *
 * Representação do tabuleiro: array de 9 posições, índices 0..8 em leitura
 * ocidental (0,1,2 é a linha de cima). Cada posição é `X`, `O` ou `EMPTY`.
 * O tabuleiro é tratado como IMUTÁVEL em todo o código: nenhuma função aqui
 * altera o array recebido.
 */

/** Casa vazia. */
export const EMPTY = null

/** @type {'X'} */
export const X = 'X'

/** @type {'O'} */
export const O = 'O'

/** As 8 linhas vencedoras, em índices de tabuleiro. */
export const LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8], // linhas
  [0, 3, 6], [1, 4, 7], [2, 5, 8], // colunas
  [0, 4, 8], [2, 4, 6],            // diagonais
]

/**
 * Tabuleiro vazio.
 * @returns {Array<'X'|'O'|null>} array novo de 9 posições EMPTY
 */
export function createBoard() {
  throw new Error('not implemented')
}

/**
 * Índices jogáveis, em ordem crescente.
 * @param {Array<'X'|'O'|null>} board
 * @returns {number[]} vazio quando o jogo acabou por vitória — ver `status`
 */
export function legalMoves(board) {
  throw new Error('not implemented')
}

/**
 * De quem é a vez. X sempre começa, então a vez sai da contagem de peças.
 * @param {Array<'X'|'O'|null>} board
 * @returns {'X'|'O'}
 */
export function currentPlayer(board) {
  throw new Error('not implemented')
}

/**
 * Aplica uma jogada e devolve um tabuleiro NOVO.
 *
 * Não altera `board` — o array recebido tem que sair da função idêntico ao que
 * entrou. Lança `Error` se o índice estiver fora de 0..8, se a casa estiver
 * ocupada, ou se o jogo já tiver terminado.
 *
 * @param {Array<'X'|'O'|null>} board
 * @param {number} index 0..8
 * @param {'X'|'O'} player
 * @returns {Array<'X'|'O'|null>} tabuleiro novo
 */
export function applyMove(board, index, player) {
  throw new Error('not implemented')
}

/**
 * Vencedor, se houver.
 * @param {Array<'X'|'O'|null>} board
 * @returns {{player: 'X'|'O', line: number[]} | null} `line` é a trinca de LINES
 */
export function winner(board) {
  throw new Error('not implemented')
}

/**
 * Empate: tabuleiro cheio e sem vencedor.
 * @param {Array<'X'|'O'|null>} board
 * @returns {boolean}
 */
export function isDraw(board) {
  throw new Error('not implemented')
}

/**
 * Estado consolidado — é o que a UI consome para desenhar um quadro.
 * @param {Array<'X'|'O'|null>} board
 * @returns {{over: boolean, winner: 'X'|'O'|null, line: number[]|null, draw: boolean, turn: 'X'|'O'|null}}
 *   `turn` é null quando `over` é true.
 */
export function status(board) {
  throw new Error('not implemented')
}
