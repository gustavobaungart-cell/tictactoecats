import test from 'node:test'
import assert from 'node:assert/strict'
import {
  EMPTY, X, O, LINES,
  createBoard, legalMoves, currentPlayer, applyMove, winner, isDraw, status,
} from '../src/engine.js'

const b = (s) => [...s].map(c => (c === 'x' ? X : c === 'o' ? O : EMPTY))

test('createBoard devolve 9 casas vazias', () => {
  const board = createBoard()
  assert.equal(board.length, 9)
  assert.ok(board.every(c => c === EMPTY))
})

test('createBoard devolve um array novo a cada chamada', () => {
  assert.notEqual(createBoard(), createBoard())
})

test('legalMoves lista as casas vazias em ordem crescente', () => {
  assert.deepEqual(legalMoves(createBoard()), [0, 1, 2, 3, 4, 5, 6, 7, 8])
  assert.deepEqual(legalMoves(b('xo.......')), [2, 3, 4, 5, 6, 7, 8])
  assert.deepEqual(legalMoves(b('xoxoxoxox')), [])
})

test('currentPlayer: X começa e a vez alterna pela contagem', () => {
  assert.equal(currentPlayer(createBoard()), X)
  assert.equal(currentPlayer(b('x........')), O)
  assert.equal(currentPlayer(b('xo.......')), X)
})

test('applyMove devolve tabuleiro novo e NÃO altera o recebido', () => {
  const before = createBoard()
  const snapshot = [...before]
  const after = applyMove(before, 4, X)

  assert.deepEqual(before, snapshot, 'o tabuleiro de entrada foi mutado')
  assert.notEqual(after, before, 'deveria devolver um array novo')
  assert.equal(after[4], X)
  assert.equal(after.filter(c => c !== EMPTY).length, 1)
})

test('applyMove rejeita índice fora da faixa, casa ocupada e jogo encerrado', () => {
  assert.throws(() => applyMove(createBoard(), -1, X))
  assert.throws(() => applyMove(createBoard(), 9, X))
  assert.throws(() => applyMove(b('x........'), 0, O), /ocupad|occupied/i)
  assert.throws(() => applyMove(b('xxx' + 'oo.' + '...'), 8, O), /termin|over|acab/i)
})

test('winner reconhece as 8 linhas, para os dois lados', () => {
  for (const line of LINES) {
    for (const player of [X, O]) {
      const board = createBoard()
      const filled = [...board]
      for (const i of line) filled[i] = player
      const w = winner(filled)
      assert.ok(w, `linha ${line} não foi reconhecida para ${player}`)
      assert.equal(w.player, player)
      assert.deepEqual([...w.line].sort(), [...line].sort())
    }
  }
})

test('winner devolve null sem vitória', () => {
  assert.equal(winner(createBoard()), null)
  assert.equal(winner(b('xo.......')), null)
  assert.equal(winner(b('xoxxoooxx')), null)
})

test('isDraw só é verdade com tabuleiro cheio e sem vencedor', () => {
  assert.equal(isDraw(createBoard()), false)
  assert.equal(isDraw(b('xoxxoooxx')), true)
  assert.equal(isDraw(b('xxxoo.o..')), false, 'com vencedor não é empate')
})

test('status consolida o quadro e zera turn quando acabou', () => {
  const fresh = status(createBoard())
  assert.deepEqual(fresh, { over: false, winner: null, line: null, draw: false, turn: X })

  const won = status(b('xxx' + 'oo.' + '...'))
  assert.equal(won.over, true)
  assert.equal(won.winner, X)
  assert.deepEqual([...won.line].sort(), [0, 1, 2])
  assert.equal(won.draw, false)
  assert.equal(won.turn, null)

  const drawn = status(b('xoxxoooxx'))
  assert.equal(drawn.over, true)
  assert.equal(drawn.winner, null)
  assert.equal(drawn.draw, true)
  assert.equal(drawn.turn, null)
})
