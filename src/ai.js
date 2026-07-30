/**
 * Adversário de computador em três dificuldades. Consome só `engine.js`.
 *
 * CONTRATO por dificuldade — é isto que os testes verificam:
 *
 *  'easy'   — joga em qualquer casa legal. Não precisa ser bom; precisa ser
 *             legal e não travar. Pode usar `rng`.
 *
 *  'medium' — falível, mas nunca burro no óbvio. DUAS garantias absolutas:
 *             (1) se existe jogada que vence na hora, joga ela;
 *             (2) se o oponente vence na próxima e existe bloqueio, bloqueia.
 *             Fora desses dois casos pode escolher com heurística e `rng` —
 *             é justamente aí que ele erra e fica ganhável.
 *
 *  'hard'   — invencível: nunca perde, de nenhuma posição alcançável, jogando
 *             de qualquer lado. Minimax completo (alpha-beta e ordenação de
 *             movimentos são bem-vindos pela velocidade, não pela força).
 *
 *             DETERMINÍSTICO — para o mesmo tabuleiro, sempre a mesma jogada.
 *             Não use `rng` em 'hard'. O teste exaustivo depende disso: ele
 *             percorre uma única linha de decisão da IA contra TODAS as linhas
 *             do oponente, e uma escolha aleatória entre jogadas de mesmo valor
 *             deixaria caminhos sem cobertura.
 */

import { EMPTY, X, O, legalMoves, winner } from './engine.js'

/** @type {readonly ['easy','medium','hard']} */
export const DIFFICULTIES = ['easy', 'medium', 'hard']

/**
 * Escolhe a jogada da máquina.
 *
 * @param {Array<'X'|'O'|null>} board tabuleiro atual (não é alterado)
 * @param {'X'|'O'} player lado para quem a IA joga
 * @param {'easy'|'medium'|'hard'} difficulty
 * @param {() => number} [rng] fonte de aleatoriedade em [0,1) — injetável para
 *   teste determinístico. Default `Math.random`. Ignorada em 'hard'.
 * @returns {number} índice legal em 0..8
 * @throws {Error} se não houver jogada legal, ou se `difficulty` for inválida
 */
export function chooseMove(board, player, difficulty, rng = Math.random) {
  if (!DIFFICULTIES.includes(difficulty)) {
    throw new Error(`Dificuldade inválida: ${difficulty}`)
  }

  const moves = legalMoves(board)
  if (moves.length === 0) {
    throw new Error('Não há jogada legal disponível')
  }

  if (difficulty === 'easy') return randomMove(moves, rng)

  const winningMove = findImmediateMove(board, player, moves)
  if (winningMove !== null) return winningMove

  const opponent = otherPlayer(player)
  if (difficulty === 'medium') {
    const blockingMove = findImmediateMove(board, opponent, moves)
    if (blockingMove !== null) return blockingMove

    const preferred = moves.filter(move => move === 4)
    const alternatives = preferred.length > 0
      ? preferred
      : moves.filter(move => [0, 2, 6, 8].includes(move))
    return randomMove(alternatives.length > 0 ? alternatives : moves, rng)
  }

  let bestMove = moves[0]
  let bestScore = -Infinity
  const memo = new Map()

  for (const move of moves) {
    const nextBoard = place(board, move, player)
    const score = minimax(nextBoard, opponent, player, 1, memo)
    if (score > bestScore) {
      bestScore = score
      bestMove = move
    }
  }

  return bestMove
}

function otherPlayer(player) {
  return player === X ? O : X
}

function place(board, move, player) {
  const nextBoard = [...board]
  nextBoard[move] = player
  return nextBoard
}

function findImmediateMove(board, player, moves) {
  for (const move of moves) {
    if (winner(place(board, move, player))?.player === player) return move
  }
  return null
}

function randomMove(moves, rng) {
  const index = Math.min(moves.length - 1, Math.max(0, Math.floor(rng() * moves.length)))
  return moves[index]
}

function minimax(board, turn, aiPlayer, depth, memo) {
  const won = winner(board)
  if (won) return won.player === aiPlayer ? 10 - depth : depth - 10

  const moves = []
  for (let index = 0; index < board.length; index++) {
    if (board[index] === EMPTY) moves.push(index)
  }
  if (moves.length === 0) return 0

  const key = `${board.map(cell => cell ?? '-').join('')}:${turn}:${aiPlayer}:${depth}`
  if (memo.has(key)) return memo.get(key)

  const maximizing = turn === aiPlayer
  let bestScore = maximizing ? -Infinity : Infinity

  for (const move of moves) {
    const score = minimax(place(board, move, turn), otherPlayer(turn), aiPlayer, depth + 1, memo)
    bestScore = maximizing
      ? Math.max(bestScore, score)
      : Math.min(bestScore, score)
  }

  memo.set(key, bestScore)
  return bestScore
}
