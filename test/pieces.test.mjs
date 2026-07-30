import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

const manifest = JSON.parse(await readFile(
  new URL('../assets/pieces/manifest.json', import.meta.url),
  'utf8',
))

let importNumber = 0

function freshPiecesModule() {
  importNumber += 1
  return import(`../src/pieces.js?test=${importNumber}`)
}

function memoryStorage({ failWrites = false } = {}) {
  const values = new Map()
  return {
    getItem: key => values.get(key) ?? null,
    setItem(key, value) {
      if (failWrites) throw new DOMException('Quota excedida', 'QuotaExceededError')
      values.set(key, value)
    },
    removeItem(key) {
      if (failWrites) throw new DOMException('Quota excedida', 'QuotaExceededError')
      values.delete(key)
    },
  }
}

async function withBrowserGlobals(storage, callback) {
  const originalFetch = Object.getOwnPropertyDescriptor(globalThis, 'fetch')
  const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const requests = []

  Object.defineProperty(globalThis, 'fetch', {
    configurable: true,
    value: async url => {
      requests.push(url)
      return { ok: true, json: async () => manifest }
    },
  })
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: storage,
  })

  try {
    await callback(requests)
  } finally {
    if (originalFetch) Object.defineProperty(globalThis, 'fetch', originalFetch)
    else delete globalThis.fetch
    if (originalStorage) Object.defineProperty(globalThis, 'localStorage', originalStorage)
    else delete globalThis.localStorage
  }
}

test('catálogo e peças ativas carregam só metadados e usam os defaults do manifest', async () => {
  await withBrowserGlobals(memoryStorage(), async requests => {
    const pieces = await freshPiecesModule()
    const catalog = await pieces.loadBundledCatalog()
    const active = await pieces.loadActivePieces()

    assert.equal(catalog.X.options.length, 4)
    assert.equal(catalog.O.options.length, 4)
    assert.deepEqual(active, {
      X: { kind: 'image', src: 'assets/pieces/carol1.webp', label: 'Carol 1' },
      O: { kind: 'image', src: 'assets/pieces/gato1.webp', label: 'Gato 1' },
    })
    assert.deepEqual(requests, ['assets/pieces/manifest.json'])
  })
})

test('setPiece persiste e resetPieces remove só as escolhas pedidas', async () => {
  const storage = memoryStorage()
  await withBrowserGlobals(storage, async () => {
    const pieces = await freshPiecesModule()
    const customX = { kind: 'image', src: 'data:image/webp;base64,eA==', label: 'Minha peça' }

    assert.deepEqual(await pieces.setPiece('X', customX), { persisted: true })
    assert.deepEqual((await pieces.loadActivePieces()).X, customX)

    const reloadedPieces = await freshPiecesModule()
    assert.deepEqual((await reloadedPieces.loadActivePieces()).X, customX)

    const reset = await reloadedPieces.resetPieces('X')
    assert.deepEqual(reset.X, {
      kind: 'image',
      src: 'assets/pieces/carol1.webp',
      label: 'Carol 1',
    })
    assert.equal(storage.getItem('ttc.pieces.v1'), null)
  })
})

test('falha do localStorage não impede a troca durante a sessão', async () => {
  await withBrowserGlobals(memoryStorage({ failWrites: true }), async () => {
    const pieces = await freshPiecesModule()
    const glyph = { kind: 'glyph', char: '★' }
    const result = await pieces.setPiece('O', glyph)

    assert.equal(result.persisted, false)
    assert.match(result.reason, /Quota excedida/)
    assert.deepEqual((await pieces.loadActivePieces()).O, glyph)
  })
})
