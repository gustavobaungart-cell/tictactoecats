import test from 'node:test'
import assert from 'node:assert/strict'
import { DIFFICULTIES, chooseMove } from '../src/ai.js'
import {
  EMPTY, X, O,
  createBoard, legalMoves, currentPlayer, applyMove, status,
} from '../src/engine.js'

const b = (s) => [...s].map(c => (c === 'x' ? X : c === 'o' ? O : EMPTY))

/** rng determinística, para o fácil/médio não deixarem o teste instável. */
const fixedRng = (seq) => {
  let i = 0
  return () => seq[i++ % seq.length]
}

test('DIFFICULTIES expõe exatamente as três', () => {
  assert.deepEqual([...DIFFICULTIES], ['easy', 'medium', 'hard'])
})

test('toda dificuldade devolve sempre uma jogada legal', () => {
  for (const difficulty of DIFFICULTIES) {
    for (const board of [createBoard(), b('x........'), b('xo.......'), b('xox.o....')]) {
      const player = currentPlayer(board)
      const move = chooseMove(board, player, difficulty, fixedRng([0, 0.5, 0.99]))
      assert.ok(
        legalMoves(board).includes(move),
        `${difficulty} devolveu ${move}, que não é legal em ${board.join('')}`,
      )
    }
  }
})

test('chooseMove rejeita dificuldade inválida e tabuleiro sem jogada', () => {
  assert.throws(() => chooseMove(createBoard(), X, 'impossivel'))
  assert.throws(() => chooseMove(b('xoxxoooxx'), X, 'hard'))
})

// --- médio: falível, mas nunca no óbvio -----------------------------------

test('médio fecha a vitória imediata quando ela existe', () => {
  // O em 0,1 fecha em 2. Vez de O (X tem 3 peças, O tem 2).
  const board = b('oo.xx.x..')
  assert.equal(currentPlayer(board), O)
  assert.equal(chooseMove(board, O, 'medium', fixedRng([0, 0.7])), 2)
})

test('médio bloqueia a vitória imediata do oponente', () => {
  // X em 0,1 fecha em 2. Vez de O.
  const board = b('xx.o.....')
  assert.equal(currentPlayer(board), O)
  assert.equal(chooseMove(board, O, 'medium', fixedRng([0, 0.7])), 2)
})

test('médio prefere vencer a bloquear quando pode as duas', () => {
  // O fecha em 2; X ameaça em 5. Vencer tem prioridade.
  const board = b('oo.xx...x')
  assert.equal(currentPlayer(board), O)
  assert.equal(chooseMove(board, O, 'medium', fixedRng([0, 0.7])), 2)
})

// --- difícil: invencível, exaustivamente -----------------------------------

/**
 * Percorre a árvore inteira: a IA joga sua escolha (determinística, uma linha),
 * o oponente tenta TODAS as jogadas. Falha na primeira derrota da IA.
 */
function walk(board, aiPlayer, path) {
  const st = status(board)
  if (st.over) {
    assert.ok(
      !(st.winner && st.winner !== aiPlayer),
      `difícil perdeu jogando de ${aiPlayer}. Sequência de jogadas: ${path.join(',')}`,
    )
    return 1
  }

  const turn = currentPlayer(board)

  if (turn === aiPlayer) {
    const move = chooseMove(board, aiPlayer, 'hard')
    assert.ok(legalMoves(board).includes(move), `difícil jogou ilegal ${move} em ${board.join('')}`)
    return walk(applyMove(board, move, aiPlayer), aiPlayer, [...path, `${aiPlayer}${move}`])
  }

  let leaves = 0
  for (const move of legalMoves(board)) {
    leaves += walk(applyMove(board, move, turn), aiPlayer, [...path, `${turn}${move}`])
  }
  return leaves
}

test('difícil nunca perde jogando de X (primeiro)', () => {
  const leaves = walk(createBoard(), X, [])
  assert.ok(leaves > 0, 'nenhuma partida foi percorrida')
})

test('difícil nunca perde jogando de O (segundo)', () => {
  const leaves = walk(createBoard(), O, [])
  assert.ok(leaves > 0, 'nenhuma partida foi percorrida')
})

test('difícil é determinístico: mesmo tabuleiro, mesma jogada', () => {
  for (const board of [createBoard(), b('x........'), b('xo.......'), b('xox.o....')]) {
    const player = currentPlayer(board)
    const first = chooseMove(board, player, 'hard')
    for (let i = 0; i < 5; i++) {
      assert.equal(chooseMove(board, player, 'hard'), first, `variou em ${board.join('')}`)
    }
  }
})
