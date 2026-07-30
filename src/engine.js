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
  return Array(9).fill(EMPTY)
}

/**
 * Índices jogáveis, em ordem crescente.
 * @param {Array<'X'|'O'|null>} board
 * @returns {number[]} vazio quando o jogo acabou por vitória — ver `status`
 */
export function legalMoves(board) {
  if (winner(board)) return []

  const moves = []
  for (let index = 0; index < board.length; index++) {
    if (board[index] === EMPTY) moves.push(index)
  }
  return moves
}

/**
 * De quem é a vez. X sempre começa, então a vez sai da contagem de peças.
 * @param {Array<'X'|'O'|null>} board
 * @returns {'X'|'O'}
 */
export function currentPlayer(board) {
  const xCount = board.filter(cell => cell === X).length
  const oCount = board.filter(cell => cell === O).length
  return xCount === oCount ? X : O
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
  if (!Number.isInteger(index) || index < 0 || index > 8) {
    throw new Error('Índice fora do tabuleiro')
  }
  if (status(board).over) {
    throw new Error('O jogo já terminou')
  }
  if (board[index] !== EMPTY) {
    throw new Error('Casa ocupada')
  }

  const nextBoard = [...board]
  nextBoard[index] = player
  return nextBoard
}

/**
 * Vencedor, se houver.
 * @param {Array<'X'|'O'|null>} board
 * @returns {{player: 'X'|'O', line: number[]} | null} `line` é a trinca de LINES
 */
export function winner(board) {
  for (const line of LINES) {
    const [a, b, c] = line
    if (board[a] !== EMPTY && board[a] === board[b] && board[a] === board[c]) {
      return { player: board[a], line }
    }
  }
  return null
}

/**
 * Empate: tabuleiro cheio e sem vencedor.
 * @param {Array<'X'|'O'|null>} board
 * @returns {boolean}
 */
export function isDraw(board) {
  return winner(board) === null && board.every(cell => cell !== EMPTY)
}

/**
 * Estado consolidado — é o que a UI consome para desenhar um quadro.
 * @param {Array<'X'|'O'|null>} board
 * @returns {{over: boolean, winner: 'X'|'O'|null, line: number[]|null, draw: boolean, turn: 'X'|'O'|null}}
 *   `turn` é null quando `over` é true.
 */
export function status(board) {
  const won = winner(board)
  const draw = won === null && board.every(cell => cell !== EMPTY)
  const over = won !== null || draw

  return {
    over,
    winner: won?.player ?? null,
    line: won?.line ?? null,
    draw,
    turn: over ? null : currentPlayer(board),
  }
}
