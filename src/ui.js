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

import { EMPTY, X, O, applyMove, createBoard, status } from './engine.js'
import { chooseMove } from './ai.js'
import {
  DEFAULT_PIECES,
  createPieceSequence,
  loadActivePieces,
  loadBundledCatalog,
  processImage,
  resetPieces,
  setPiece,
} from './pieces.js?v=2'

const AI_DELAY_MS = 450
const SIDES = [X, O]

const POSITION_NAMES = [
  'linha 1, coluna 1', 'linha 1, coluna 2', 'linha 1, coluna 3',
  'linha 2, coluna 1', 'linha 2, coluna 2', 'linha 2, coluna 3',
  'linha 3, coluna 1', 'linha 3, coluna 2', 'linha 3, coluna 3',
]

/**
 * Monta o jogo dentro do container.
 * @param {HTMLElement} root
 * @returns {{destroy: () => void}} `destroy` remove listeners e limpa o container
 */
export function mount(root) {
  if (!(root instanceof HTMLElement)) {
    throw new TypeError('mount(root) requer um elemento HTML')
  }

  const controller = new AbortController()
  const { signal } = controller

  let board = createBoard()
  let mode = 'computer'
  let difficulty = 'medium'
  let pieces = {
    X: { ...DEFAULT_PIECES.X },
    O: { ...DEFAULT_PIECES.O },
  }
  let pieceSequences = { X: [pieces.X], O: [pieces.O] }
  let pieceCursors = { X: 0, O: 0 }
  let placedPieces = Array(9).fill(null)
  let focusedCell = 0
  let aiTimer = null
  let aiGeneration = 0
  let aiThinking = false
  let destroyed = false
  let openSide = null
  let catalogPromise = null
  let pieceRevision = { X: 0, O: 0 }

  root.replaceChildren()
  root.classList.add('game')

  const title = element('h1', 'game__title', 'Carol vs Gatos')

  const controls = element('div', 'controls')
  controls.setAttribute('aria-label', 'Controles da partida')

  const modeSelect = document.createElement('select')
  modeSelect.id = scopedId(root, 'mode')
  modeSelect.append(
    option('computer', 'vs Computador'),
    option('local', '2 jogadores'),
  )
  const modeControl = labelledControl('Modo', modeSelect)

  const difficultySelect = document.createElement('select')
  difficultySelect.id = scopedId(root, 'difficulty')
  difficultySelect.append(
    option('easy', 'Fácil'),
    option('medium', 'Médio'),
    option('hard', 'Difícil'),
  )
  difficultySelect.value = difficulty
  const difficultyControl = labelledControl('Dificuldade', difficultySelect)

  const restartButton = element('button', 'button button--restart', 'Reiniciar')
  restartButton.type = 'button'
  controls.append(modeControl, difficultyControl, restartButton)

  const players = element('div', 'players')
  players.setAttribute('aria-label', 'Jogadores e peças')
  const playerButtons = {}
  for (const side of SIDES) {
    const button = element('button', 'player')
    button.type = 'button'
    button.dataset.side = side
    button.setAttribute('aria-haspopup', 'dialog')
    playerButtons[side] = button
    players.append(button)
  }

  const message = element('p', 'game__message')
  message.setAttribute('aria-live', 'polite')
  message.setAttribute('aria-atomic', 'true')

  const notice = element('p', 'game__notice')
  notice.setAttribute('role', 'status')
  notice.setAttribute('aria-live', 'polite')
  notice.setAttribute('aria-atomic', 'true')

  const boardElement = element('div', 'board')
  boardElement.setAttribute('role', 'grid')
  boardElement.setAttribute('aria-label', 'Tabuleiro do jogo da velha')
  const cells = []
  for (let index = 0; index < 9; index += 1) {
    const cell = element('button', 'cell')
    cell.type = 'button'
    cell.dataset.index = String(index)
    cell.setAttribute('role', 'gridcell')
    cells.push(cell)
    boardElement.append(cell)
  }

  const picker = element('div', 'picker')
  picker.hidden = true
  picker.setAttribute('role', 'dialog')
  picker.setAttribute('aria-modal', 'true')
  picker.setAttribute('aria-labelledby', scopedId(root, 'picker-title'))
  const pickerPanel = element('div', 'picker__panel')
  const pickerHeader = element('div', 'picker__header')
  const pickerTitle = element('h2', 'picker__title')
  pickerTitle.id = scopedId(root, 'picker-title')
  const pickerClose = element('button', 'button picker__close', 'Fechar')
  pickerClose.type = 'button'
  const pickerBody = element('div', 'picker__body')
  const pickerFeedback = element('p', 'picker__feedback')
  pickerFeedback.setAttribute('role', 'status')
  pickerFeedback.setAttribute('aria-live', 'polite')
  pickerHeader.append(pickerTitle, pickerClose)
  pickerPanel.append(pickerHeader, pickerBody, pickerFeedback)
  picker.append(pickerPanel)

  root.append(title, controls, players, message, boardElement, notice, picker)

  modeSelect.addEventListener('change', () => {
    mode = modeSelect.value
    difficultyControl.hidden = mode !== 'computer'
    restartGame()
  }, { signal })

  difficultySelect.addEventListener('change', () => {
    difficulty = difficultySelect.value
    restartGame()
  }, { signal })

  restartButton.addEventListener('click', restartGame, { signal })

  players.addEventListener('click', event => {
    const button = event.target.closest('.player')
    if (button) openPicker(button.dataset.side)
  }, { signal })

  boardElement.addEventListener('click', event => {
    const cell = event.target.closest('.cell')
    if (!cell) return
    focusedCell = Number(cell.dataset.index)
    playHumanMove(focusedCell)
  }, { signal })

  boardElement.addEventListener('keydown', event => {
    const cell = event.target.closest('.cell')
    if (!cell || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return

    event.preventDefault()
    const current = Number(cell.dataset.index)
    const row = Math.floor(current / 3)
    const column = current % 3
    const nextRow = event.key === 'ArrowUp'
      ? (row + 2) % 3
      : event.key === 'ArrowDown' ? (row + 1) % 3 : row
    const nextColumn = event.key === 'ArrowLeft'
      ? (column + 2) % 3
      : event.key === 'ArrowRight' ? (column + 1) % 3 : column
    focusedCell = nextRow * 3 + nextColumn
    renderBoard()
    cells[focusedCell].focus()
  }, { signal })

  pickerClose.addEventListener('click', closePicker, { signal })
  picker.addEventListener('click', event => {
    if (event.target === picker) closePicker()
  }, { signal })
  picker.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.preventDefault()
      closePicker()
    }
  }, { signal })

  render()
  loadInitialPieces()

  return { destroy }

  function render() {
    renderPlayers()
    renderBoard()
    renderMessage()
  }

  function renderPlayers() {
    const gameStatus = status(board)
    for (const side of SIDES) {
      const button = playerButtons[side]
      const name = mode === 'computer'
        ? (side === X ? 'Você' : 'Computador')
        : `Jogador ${side}`
      button.classList.toggle('player--active', gameStatus.turn === side)
      button.setAttribute('aria-label', `${name}, lado ${side}. Trocar peça`)
      button.setAttribute('aria-expanded', String(openSide === side))
      button.replaceChildren(
        pieceNode(nextPiece(side), side, 'player__piece'),
        playerText(name, side),
        element('span', 'player__change', 'Próxima figurinha · trocar'),
      )
    }
  }

  function renderBoard() {
    const gameStatus = status(board)
    const winningCells = new Set(gameStatus.line ? [...gameStatus.line] : [])
    const humanCanPlay = !gameStatus.over && !aiThinking &&
      (mode === 'local' || gameStatus.turn === X)

    cells.forEach((cell, index) => {
      const occupant = board[index]
      const occupied = occupant !== EMPTY
      const placedPiece = placedPieces[index] ?? pieces[occupant]
      cell.replaceChildren(occupied ? pieceNode(placedPiece, occupant, 'cell__piece') : '')
      cell.classList.toggle('cell--occupied', occupied)
      cell.classList.toggle('cell--win', winningCells.has(index))
      cell.disabled = false
      cell.setAttribute('aria-disabled', String(occupied || !humanCanPlay))
      cell.tabIndex = index === focusedCell ? 0 : -1
      cell.setAttribute(
        'aria-label',
        `${POSITION_NAMES[index]}, ${occupied ? `ocupada por ${occupant}` : 'vazia'}`,
      )
    })
  }

  function renderMessage() {
    const gameStatus = status(board)
    if (gameStatus.winner) {
      message.textContent = mode === 'computer'
        ? (gameStatus.winner === X ? 'Você venceu!' : 'O computador venceu!')
        : `Jogador ${gameStatus.winner} venceu!`
      return
    }
    if (gameStatus.draw) {
      message.textContent = 'Empate!'
      return
    }
    if (aiThinking) {
      message.textContent = 'Computador pensando…'
      return
    }
    message.textContent = mode === 'computer'
      ? 'Sua vez — jogue com X'
      : `Vez do jogador ${gameStatus.turn}`
  }

  function playHumanMove(index) {
    const gameStatus = status(board)
    if (aiThinking || gameStatus.over || board[index] !== EMPTY) return
    if (mode === 'computer' && gameStatus.turn !== X) return

    const turn = gameStatus.turn
    board = applyMove(board, index, turn)
    placedPieces[index] = takeNextPiece(turn)
    render()
    if (mode === 'computer' && status(board).turn === O) scheduleAiMove()
  }

  function scheduleAiMove() {
    cancelAiMove()
    aiThinking = true
    const generation = aiGeneration
    render()
    aiTimer = setTimeout(() => {
      aiTimer = null
      if (destroyed || generation !== aiGeneration || mode !== 'computer' || status(board).turn !== O) return

      try {
        const move = chooseMove(board, O, difficulty)
        if (generation !== aiGeneration) return
        board = applyMove(board, move, O)
        placedPieces[move] = takeNextPiece(O)
      } catch {
        notice.textContent = 'Não foi possível calcular a jogada do computador. Reinicie para tentar novamente.'
      } finally {
        if (generation === aiGeneration) {
          aiThinking = false
          render()
        }
      }
    }, AI_DELAY_MS)
  }

  function cancelAiMove() {
    aiGeneration += 1
    aiThinking = false
    if (aiTimer !== null) {
      clearTimeout(aiTimer)
      aiTimer = null
    }
  }

  function restartGame() {
    cancelAiMove()
    board = createBoard()
    placedPieces = Array(9).fill(null)
    pieceCursors = { X: 0, O: 0 }
    focusedCell = 0
    notice.textContent = ''
    render()
  }

  async function loadInitialPieces() {
    const revisions = { ...pieceRevision }
    try {
      const [loaded, catalog] = await Promise.all([
        loadActivePieces(),
        loadBundledCatalog(),
      ])
      if (destroyed) return
      for (const side of SIDES) {
        if (pieceRevision[side] === revisions[side] && isPiece(loaded?.[side])) {
          pieces[side] = loaded[side]
          pieceSequences[side] = createPieceSequence(loaded[side], catalog?.[side])
          // Se a pessoa jogou antes do manifest terminar de carregar, avança a
          // sequência para que a próxima casa não repita a primeira figurinha.
          pieceCursors[side] = board.filter(occupant => occupant === side).length
        }
      }
      render()
    } catch {
      // O fallback em glifos já está renderizado; falhas de catálogo não impedem o jogo.
    }
  }

  async function openPicker(side) {
    if (!SIDES.includes(side) || destroyed) return
    openSide = side
    renderPlayers()
    picker.hidden = false
    pickerTitle.textContent = `Peça do lado ${side}`
    pickerBody.replaceChildren(element('p', 'picker__loading', 'Carregando opções…'))
    pickerFeedback.textContent = ''
    pickerClose.focus()

    try {
      catalogPromise ||= loadBundledCatalog()
      const catalog = await catalogPromise
      if (destroyed || openSide !== side) return
      renderPickerOptions(side, catalog?.[side])
    } catch {
      if (destroyed || openSide !== side) return
      renderPickerOptions(side, null)
      pickerFeedback.textContent = 'As figurinhas embutidas não estão disponíveis.'
    }
  }

  function renderPickerOptions(side, sideCatalog) {
    const content = document.createDocumentFragment()
    const bundledOptions = Array.isArray(sideCatalog?.options) ? sideCatalog.options : []

    if (bundledOptions.length > 0) {
      const choices = element('div', 'picker__choices')
      choices.setAttribute('aria-label', `Figurinhas embutidas para ${side}`)
      for (const bundled of bundledOptions) {
        const button = element('button', 'piece-choice')
        button.type = 'button'
        const image = document.createElement('img')
        image.className = 'piece-choice__image'
        image.src = `assets/pieces/${bundled.file}`
        image.alt = `Peça do lado ${side}: ${bundled.label}`
        button.append(image, element('span', 'piece-choice__label', bundled.label))
        button.addEventListener('click', () => chooseBundledPiece(side, bundled, button), { signal })
        choices.append(button)
      }
      content.append(choices)
    } else {
      content.append(element('p', 'picker__empty', 'Nenhuma figurinha embutida disponível.'))
    }

    const actions = element('div', 'picker__actions')
    const uploadInput = document.createElement('input')
    uploadInput.className = 'visually-hidden'
    uploadInput.type = 'file'
    uploadInput.accept = 'image/*'
    uploadInput.id = scopedId(root, `upload-${side}`)
    const uploadLabel = element('label', 'button picker__upload', 'Usar minha imagem')
    uploadLabel.htmlFor = uploadInput.id
    uploadInput.addEventListener('change', () => {
      const file = uploadInput.files?.[0]
      if (file) chooseUploadedPiece(side, file, uploadLabel)
    }, { signal })

    const resetButton = element('button', 'button', 'Usar letra padrão')
    resetButton.type = 'button'
    resetButton.addEventListener('click', () => chooseDefaultPiece(side, resetButton), { signal })
    actions.append(uploadInput, uploadLabel, resetButton)
    content.append(actions)
    pickerBody.replaceChildren(content)
  }

  async function chooseBundledPiece(side, bundled, control) {
    await changePiece(side, control, async () => {
      const piece = await processImage(`assets/pieces/${bundled.file}`, bundled.label)
      const persistence = await setPiece(side, piece)
      return { piece, persistence }
    })
  }

  async function chooseUploadedPiece(side, file, control) {
    await changePiece(side, control, async () => {
      const piece = await processImage(file, file.name || `Imagem do lado ${side}`)
      const persistence = await setPiece(side, piece)
      return { piece, persistence }
    })
  }

  async function chooseDefaultPiece(side, control) {
    await changePiece(side, control, async () => {
      const updated = await resetPieces(side)
      return { piece: updated?.[side] ?? DEFAULT_PIECES[side], persistence: { persisted: true } }
    })
  }

  async function changePiece(side, control, operation) {
    if (openSide !== side) return
    control.classList.add('is-busy')
    pickerPanel.setAttribute('aria-busy', 'true')
    pickerFeedback.textContent = 'Preparando peça…'
    pieceRevision[side] += 1
    const revision = pieceRevision[side]
    try {
      const { piece, persistence } = await operation()
      if (destroyed || revision !== pieceRevision[side] || !isPiece(piece)) return
      pieces[side] = piece
      const catalog = await (catalogPromise ||= loadBundledCatalog())
      if (destroyed || revision !== pieceRevision[side]) return
      pieceSequences[side] = createPieceSequence(piece, catalog?.[side])
      pieceCursors[side] = 0
      render()
      if (openSide === side) closePicker()
      notice.textContent = persistence?.persisted === false
        ? 'A peça foi trocada, mas o navegador não poderá lembrá-la depois que a página fechar.'
        : 'Peça atualizada.'
    } catch {
      if (!destroyed && revision === pieceRevision[side]) {
        pickerFeedback.textContent = 'Não foi possível usar essa imagem. Tente outra.'
      }
    } finally {
      control.classList.remove('is-busy')
      pickerPanel.removeAttribute('aria-busy')
    }
  }

  function closePicker() {
    if (picker.hidden) return
    const side = openSide
    openSide = null
    picker.hidden = true
    renderPlayers()
    playerButtons[side]?.focus()
  }

  function nextPiece(side) {
    const sequence = pieceSequences[side]
    return sequence[pieceCursors[side] % sequence.length] ?? pieces[side]
  }

  function takeNextPiece(side) {
    const piece = nextPiece(side)
    pieceCursors[side] += 1
    return piece
  }

  function destroy() {
    if (destroyed) return
    destroyed = true
    cancelAiMove()
    controller.abort()
    root.classList.remove('game')
    delete root.dataset.gameId
    root.replaceChildren()
  }
}

function element(tagName, className, text) {
  const node = document.createElement(tagName)
  if (className) node.className = className
  if (text !== undefined) node.textContent = text
  return node
}

function option(value, label) {
  const node = document.createElement('option')
  node.value = value
  node.textContent = label
  return node
}

function labelledControl(label, control) {
  const wrapper = element('label', 'control')
  wrapper.append(element('span', 'control__label', label), control)
  return wrapper
}

function playerText(name, side) {
  const text = element('span', 'player__text')
  text.append(
    element('span', 'player__name', name),
    element('span', 'player__side', side),
  )
  return text
}

function pieceNode(piece, side, className) {
  if (piece?.kind === 'image') {
    const image = document.createElement('img')
    image.className = className
    image.src = piece.src
    image.alt = `Peça do lado ${side}`
    image.draggable = false
    return image
  }

  const glyph = element('span', `${className} ${className}--glyph`, piece?.char ?? side)
  glyph.setAttribute('aria-hidden', 'true')
  return glyph
}

function isPiece(piece) {
  return piece?.kind === 'glyph'
    ? typeof piece.char === 'string'
    : piece?.kind === 'image' && typeof piece.src === 'string' && typeof piece.label === 'string'
}

function scopedId(root, suffix) {
  if (!root.dataset.gameId) {
    root.dataset.gameId = `ttc-${Math.random().toString(36).slice(2, 9)}`
  }
  return `${root.dataset.gameId}-${suffix}`
}
