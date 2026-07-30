/**
 * Peças: qual imagem representa cada lado, e como o usuário troca.
 *
 * CONTRATO
 *
 * Uma peça é `{ kind: 'glyph', char }` ou `{ kind: 'image', src, label }`,
 * onde `src` é uma data URL (imagem escolhida pelo usuário, persistida) ou um
 * caminho relativo (figurinha embutida no repo).
 *
 * FALLBACK É OBRIGATÓRIO: com `assets/pieces/manifest.json` ausente, vazio ou
 * inválido, o jogo tem que abrir jogável com os glifos X e O. Nenhuma figurinha
 * embutida pode ser pré-requisito para o jogo funcionar.
 *
 * CATÁLOGO EMBUTIDO: 4 figurinhas por lado — `carol*` para X, `gato*` para O —
 * em `assets/pieces/`, com `carol1` e `gato1` como padrão. O usuário troca entre
 * elas pelo seletor do próprio lado, ou carrega uma imagem dele.
 *
 * CARREGAMENTO SOB DEMANDA: as 8 somam ~1MB, o que é peso demais para a abertura
 * em rede móvel. Só as figurinhas visíveis são carregadas: as próximas entram
 * conforme as jogadas acontecem ou quando o seletor daquele lado é aberto.
 * Nada de `<img>` escondida no HTML nem preload das oito.
 *
 * PROCESSAMENTO DE IMAGEM — as figurinhas de origem são 256x256 com margem
 * transparente larga e o sujeito descentralizado, então renderizar cru numa
 * célula de ~90px desperdiça metade da área e fica ilegível. Ao carregar uma
 * imagem (embutida ou do usuário):
 *   1. recortar pela bounding box dos pixels com alpha > 0 (auto-trim);
 *   2. reenquadrar em canvas quadrado, centralizado, preservando proporção;
 *   3. redimensionar para no máximo 192x192;
 *   4. exportar em WebP; PNG só como fallback se o browser não codificar WebP.
 * A transparência tem que sobreviver aos quatro passos.
 *
 * PERSISTÊNCIA — localStorage, chave `ttc.pieces.v1`. A cota típica é ~5MB e
 * data URL infla ~33% sobre o binário, então as duas peças processadas juntas
 * devem ficar bem abaixo disso. Se a escrita falhar (cota, modo privado), o
 * jogo continua jogável na sessão e avisa que não vai lembrar — nunca quebra.
 */

/** @typedef {{kind:'glyph', char:string} | {kind:'image', src:string, label:string}} Piece */

/** Peças padrão, usadas quando não há nada salvo nem manifest válido. */
export const DEFAULT_PIECES = {
  X: { kind: 'glyph', char: 'X' },
  O: { kind: 'glyph', char: 'O' },
}

const MANIFEST_URL = 'assets/pieces/manifest.json'
const PIECES_BASE_URL = 'assets/pieces/'
const STORAGE_KEY = 'ttc.pieces.v1'
const MAX_IMAGE_SIZE = 192

let manifestPromise
let activePieces
let savedChoices
let activePiecesPromise

/**
 * Lê o manifest de figurinhas embutidas. Nunca lança: falha vira catálogo vazio.
 * @returns {Promise<{X: {label: string, options: Array<{id:string,file:string,label:string}>}, O: {...}}>}
 */
export async function loadBundledCatalog() {
  const manifest = await loadManifest()
  return {
    X: cloneCatalogSide(manifest.X),
    O: cloneCatalogSide(manifest.O),
  }
}

/**
 * Peças ativas: o que estiver salvo, senão o default do manifest, senão glifos.
 * @returns {Promise<{X: Piece, O: Piece}>}
 */
export async function loadActivePieces() {
  await ensureActivePieces()
  return clonePieces(activePieces)
}

/**
 * Monta a sequência circular usada nas jogadas de um lado. A peça escolhida
 * vem primeiro; as outras figurinhas embutidas completam a sequência sem
 * repetir a escolhida. Uma imagem enviada pelo usuário entra antes do catálogo.
 *
 * @param {Piece} activePiece
 * @param {{options?: Array<{file:string,label:string}>}} sideCatalog
 * @returns {Piece[]}
 */
export function createPieceSequence(activePiece, sideCatalog) {
  if (!isPiece(activePiece)) throw new TypeError('Peça ativa inválida')

  const bundled = Array.isArray(sideCatalog?.options)
    ? sideCatalog.options.map(option => ({
        kind: 'image',
        src: `${PIECES_BASE_URL}${option.file}`,
        label: option.label,
      }))
    : []

  const selectedIndex = bundled.findIndex(piece => (
    piece.src === activePiece.src
    || (activePiece.kind === 'image' && piece.label === activePiece.label)
  ))

  if (selectedIndex < 0) return [clonePiece(activePiece), ...bundled]

  bundled[selectedIndex] = clonePiece(activePiece)
  return [
    ...bundled.slice(selectedIndex),
    ...bundled.slice(0, selectedIndex),
  ]
}

/**
 * Processa uma imagem crua (File do input, Blob de colagem, ou URL embutida)
 * na peça normalizada — auto-trim, reenquadre quadrado, resize, WebP.
 * @param {File|Blob|string} source
 * @param {string} label
 * @returns {Promise<Piece>}
 */
export async function processImage(source, label) {
  if (!isImageSource(source)) {
    throw new TypeError('A origem da imagem deve ser um File, Blob ou URL')
  }
  if (typeof label !== 'string') {
    throw new TypeError('O rótulo da peça deve ser uma string')
  }

  const decoded = await decodeSource(source)
  try {
    const width = decoded.image.naturalWidth || decoded.image.width
    const height = decoded.image.naturalHeight || decoded.image.height
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
      throw new Error('A imagem não tem dimensões válidas')
    }

    const sourceCanvas = createCanvas(width, height)
    const sourceContext = getContext(sourceCanvas, true)
    sourceContext.clearRect(0, 0, width, height)
    sourceContext.drawImage(decoded.image, 0, 0, width, height)

    const bounds = findOpaqueBounds(sourceContext.getImageData(0, 0, width, height), width, height)
    const squareSize = Math.max(bounds.width, bounds.height)
    const scale = Math.min(1, MAX_IMAGE_SIZE / squareSize)
    const outputSize = Math.max(1, Math.round(squareSize * scale))
    const outputCanvas = createCanvas(outputSize, outputSize)
    const outputContext = getContext(outputCanvas)

    outputContext.clearRect(0, 0, outputSize, outputSize)
    outputContext.imageSmoothingEnabled = true
    if ('imageSmoothingQuality' in outputContext) outputContext.imageSmoothingQuality = 'high'

    const drawnWidth = bounds.width * scale
    const drawnHeight = bounds.height * scale
    outputContext.drawImage(
      sourceCanvas,
      bounds.x,
      bounds.y,
      bounds.width,
      bounds.height,
      (outputSize - drawnWidth) / 2,
      (outputSize - drawnHeight) / 2,
      drawnWidth,
      drawnHeight,
    )

    return {
      kind: 'image',
      src: await exportCanvas(outputCanvas),
      label,
    }
  } finally {
    decoded.cleanup()
  }
}

/**
 * Define a peça de um lado e persiste.
 * @param {'X'|'O'} side
 * @param {Piece} piece
 * @returns {Promise<{persisted: boolean, reason?: string}>} `persisted:false` quando
 *   o localStorage recusou — o chamador avisa o usuário e segue jogando.
 */
export async function setPiece(side, piece) {
  assertSide(side)
  if (!isPiece(piece)) throw new TypeError('Peça inválida')

  await ensureActivePieces()
  const normalizedPiece = clonePiece(piece)
  activePieces[side] = normalizedPiece
  savedChoices[side] = clonePiece(normalizedPiece)

  return persistSavedChoices()
}

/**
 * Volta um lado (ou os dois, sem argumento) para o glifo padrão, e limpa o
 * que estava salvo.
 * @param {'X'|'O'} [side]
 * @returns {Promise<{X: Piece, O: Piece}>} as peças resultantes
 */
export async function resetPieces(side) {
  if (side !== undefined) assertSide(side)
  await ensureActivePieces()

  const defaults = defaultsFromManifest(await loadManifest())
  const sides = side === undefined ? ['X', 'O'] : [side]
  for (const currentSide of sides) {
    activePieces[currentSide] = clonePiece(defaults[currentSide])
    delete savedChoices[currentSide]
  }

  persistSavedChoices()
  return clonePieces(activePieces)
}

function emptyManifest() {
  return {
    X: { label: '', default: '', options: [] },
    O: { label: '', default: '', options: [] },
  }
}

async function loadManifest() {
  if (!manifestPromise) {
    manifestPromise = (async () => {
      try {
        const response = await fetch(MANIFEST_URL)
        if (!response.ok) return emptyManifest()
        return normalizeManifest(await response.json()) ?? emptyManifest()
      } catch {
        return emptyManifest()
      }
    })()
  }
  return manifestPromise
}

function normalizeManifest(value) {
  if (!isRecord(value) || value.version !== 1 || !isRecord(value.bundled)) return null

  const X = normalizeCatalogSide(value.bundled.X)
  const O = normalizeCatalogSide(value.bundled.O)
  return X && O ? { X, O } : null
}

function normalizeCatalogSide(value) {
  if (
    !isRecord(value)
    || typeof value.label !== 'string'
    || typeof value.default !== 'string'
    || !Array.isArray(value.options)
  ) return null

  const options = []
  const ids = new Set()
  for (const option of value.options) {
    if (
      !isRecord(option)
      || typeof option.id !== 'string'
      || option.id.length === 0
      || ids.has(option.id)
      || typeof option.file !== 'string'
      || !isSafeRelativePath(option.file)
      || typeof option.label !== 'string'
    ) return null

    ids.add(option.id)
    options.push({ id: option.id, file: option.file, label: option.label })
  }

  if (options.length > 0 && !ids.has(value.default)) return null
  return { label: value.label, default: value.default, options }
}

function isSafeRelativePath(path) {
  if (path.length === 0 || path.includes('\\')) return false
  const segments = path.split('/')
  return segments.every(segment => segment !== '' && segment !== '.' && segment !== '..')
}

function cloneCatalogSide(side) {
  return {
    label: side.label,
    options: side.options.map(option => ({ ...option })),
  }
}

function defaultsFromManifest(manifest) {
  return {
    X: defaultForSide('X', manifest.X),
    O: defaultForSide('O', manifest.O),
  }
}

function defaultForSide(side, catalogSide) {
  const option = catalogSide.options.find(candidate => candidate.id === catalogSide.default)
  return option
    ? { kind: 'image', src: `${PIECES_BASE_URL}${option.file}`, label: option.label }
    : clonePiece(DEFAULT_PIECES[side])
}

async function ensureActivePieces() {
  if (activePieces) return
  if (!activePiecesPromise) {
    activePiecesPromise = (async () => {
      const defaults = defaultsFromManifest(await loadManifest())
      const stored = readSavedChoices()
      savedChoices = stored
      activePieces = {
        X: clonePiece(stored.X ?? defaults.X),
        O: clonePiece(stored.O ?? defaults.O),
      }
    })()
  }
  await activePiecesPromise
}

function readSavedChoices() {
  try {
    const storage = getStorage()
    if (!storage) return {}
    const serialized = storage.getItem(STORAGE_KEY)
    if (serialized === null) return {}
    const value = JSON.parse(serialized)
    if (!isRecord(value)) return {}

    const choices = {}
    if (isPiece(value.X)) choices.X = clonePiece(value.X)
    if (isPiece(value.O)) choices.O = clonePiece(value.O)
    return choices
  } catch {
    return {}
  }
}

function persistSavedChoices() {
  try {
    const storage = getStorage()
    if (!storage) return { persisted: false, reason: 'localStorage indisponível' }

    if (savedChoices.X === undefined && savedChoices.O === undefined) {
      storage.removeItem(STORAGE_KEY)
    } else {
      storage.setItem(STORAGE_KEY, JSON.stringify(savedChoices))
    }
    return { persisted: true }
  } catch (error) {
    return { persisted: false, reason: errorReason(error) }
  }
}

function getStorage() {
  try {
    return globalThis.localStorage ?? null
  } catch {
    return null
  }
}

function errorReason(error) {
  if (error instanceof Error && error.message) return error.message
  return 'Não foi possível salvar as peças'
}

function assertSide(side) {
  if (side !== 'X' && side !== 'O') throw new TypeError(`Lado inválido: ${side}`)
}

function isPiece(value) {
  if (!isRecord(value)) return false
  if (value.kind === 'glyph') return typeof value.char === 'string' && value.char.length > 0
  return value.kind === 'image'
    && typeof value.src === 'string'
    && value.src.length > 0
    && typeof value.label === 'string'
}

function clonePiece(piece) {
  return piece.kind === 'glyph'
    ? { kind: 'glyph', char: piece.char }
    : { kind: 'image', src: piece.src, label: piece.label }
}

function clonePieces(pieces) {
  return { X: clonePiece(pieces.X), O: clonePiece(pieces.O) }
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function isImageSource(source) {
  return typeof source === 'string'
    ? source.length > 0
    : typeof Blob !== 'undefined' && source instanceof Blob
}

async function decodeSource(source) {
  let blob
  if (typeof source === 'string') {
    const response = await fetch(source)
    if (!response.ok) throw new Error(`Não foi possível carregar a imagem (${response.status})`)
    blob = await response.blob()
  } else {
    blob = source
  }

  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(blob)
      return {
        image: bitmap,
        cleanup: () => bitmap.close?.(),
      }
    } catch {
      // Alguns browsers expõem createImageBitmap, mas não aceitam todos os formatos.
    }
  }

  if (typeof Image !== 'function' || typeof URL?.createObjectURL !== 'function') {
    throw new Error('Este navegador não oferece um decodificador de imagem compatível')
  }

  const objectUrl = URL.createObjectURL(blob)
  const image = new Image()
  try {
    await new Promise((resolve, reject) => {
      image.onload = resolve
      image.onerror = () => reject(new Error('Não foi possível decodificar a imagem'))
      image.src = objectUrl
    })
  } catch (error) {
    URL.revokeObjectURL(objectUrl)
    throw error
  }

  return {
    image,
    cleanup: () => URL.revokeObjectURL(objectUrl),
  }
}

function createCanvas(width, height) {
  if (typeof OffscreenCanvas === 'function') return new OffscreenCanvas(width, height)
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    return canvas
  }
  throw new Error('Este navegador não oferece canvas compatível')
}

function getContext(canvas, willReadFrequently = false) {
  const context = canvas.getContext('2d', willReadFrequently ? { willReadFrequently: true } : undefined)
  if (!context) throw new Error('Não foi possível criar o contexto de imagem')
  return context
}

function findOpaqueBounds(imageData, width, height) {
  const pixels = imageData.data
  let minX = width
  let minY = height
  let maxX = -1
  let maxY = -1

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (pixels[(y * width + x) * 4 + 3] > 0) {
        minX = Math.min(minX, x)
        minY = Math.min(minY, y)
        maxX = Math.max(maxX, x)
        maxY = Math.max(maxY, y)
      }
    }
  }

  return maxX === -1
    ? { x: 0, y: 0, width, height }
    : { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 }
}

async function exportCanvas(canvas) {
  const webp = await canvasToBlob(canvas, 'image/webp')
  if (webp?.type.toLowerCase() === 'image/webp') return blobToDataUrl(webp)

  const png = await canvasToBlob(canvas, 'image/png')
  if (png) return blobToDataUrl(png)

  if (typeof canvas.toDataURL === 'function') {
    const webpUrl = canvas.toDataURL('image/webp')
    return webpUrl.startsWith('data:image/webp') ? webpUrl : canvas.toDataURL('image/png')
  }
  throw new Error('O navegador não conseguiu exportar a imagem')
}

async function canvasToBlob(canvas, type) {
  if (typeof canvas.convertToBlob === 'function') {
    try {
      return await canvas.convertToBlob({ type })
    } catch {
      return null
    }
  }
  if (typeof canvas.toBlob === 'function') {
    return new Promise(resolve => {
      try {
        canvas.toBlob(resolve, type)
      } catch {
        resolve(null)
      }
    })
  }
  return null
}

function blobToDataUrl(blob) {
  if (typeof FileReader === 'function') {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result)
      reader.onerror = () => reject(reader.error ?? new Error('Falha ao ler a imagem processada'))
      reader.readAsDataURL(blob)
    })
  }
  throw new Error('O navegador não conseguiu converter a imagem processada')
}
