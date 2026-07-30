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
  throw new Error('not implemented')
}
