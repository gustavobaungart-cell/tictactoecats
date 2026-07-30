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
 * CARREGAMENTO SOB DEMANDA, e isto é critério de aceite: as 8 somam ~1MB, o que
 * é peso demais para a abertura em rede móvel. Só os dois padrão (~260KB) podem
 * ser carregados de saída. As outras 6 carregam quando o seletor daquele lado
 * abrir — nunca antes. Nada de `<img>` escondida no HTML nem preload das seis.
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

/**
 * Lê o manifest de figurinhas embutidas. Nunca lança: falha vira catálogo vazio.
 * @returns {Promise<{X: {label: string, options: Array<{id:string,file:string,label:string}>}, O: {...}}>}
 */
export async function loadBundledCatalog() {
  throw new Error('not implemented')
}

/**
 * Peças ativas: o que estiver salvo, senão o default do manifest, senão glifos.
 * @returns {Promise<{X: Piece, O: Piece}>}
 */
export async function loadActivePieces() {
  throw new Error('not implemented')
}

/**
 * Processa uma imagem crua (File do input, Blob de colagem, ou URL embutida)
 * na peça normalizada — auto-trim, reenquadre quadrado, resize, WebP.
 * @param {File|Blob|string} source
 * @param {string} label
 * @returns {Promise<Piece>}
 */
export async function processImage(source, label) {
  throw new Error('not implemented')
}

/**
 * Define a peça de um lado e persiste.
 * @param {'X'|'O'} side
 * @param {Piece} piece
 * @returns {Promise<{persisted: boolean, reason?: string}>} `persisted:false` quando
 *   o localStorage recusou — o chamador avisa o usuário e segue jogando.
 */
export async function setPiece(side, piece) {
  throw new Error('not implemented')
}

/**
 * Volta um lado (ou os dois, sem argumento) para o glifo padrão, e limpa o
 * que estava salvo.
 * @param {'X'|'O'} [side]
 * @returns {Promise<{X: Piece, O: Piece}>} as peças resultantes
 */
export async function resetPieces(side) {
  throw new Error('not implemented')
}
