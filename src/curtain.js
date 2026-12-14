// The transition played when the tutorial starts: two curtains of hash digits close over the page,
// one falling from the top and one rising from the bottom, with one big ASCII Merkle tree standing in them.
// When they meet, `covered()` runs (the page changes underneath), then the curtains open again.

const HEX = '0123456789abcdef'
// Colours of the dark Blockstream theme: Space Grey behind, shades of Blockstream Blue for the digits,
// the light blue for the tree and white for what stands out.
const INK = ['#005f7d', '#0090bd', '#00a8dc', '#0090bd', '#007096']
const BG = '#111316', TREE = '#7ee0ff', LINK = '#00c3ff'
const GOLD = '#b5bdc2' // grey, not white: the root, the moving edges, and a few stray digits
const TIP = GOLD

// What SHRINCS is built from, level by level under the root: its two halves, the schemes each half is made of, and their parts.
// Whatever lies below these is hashes.
const NAMES = [
  ['SHRINCS'],
  ['hypertree', 'lopsided tree'], // the order of their roots in the public key
  ['FORS', 'Merkle', 'WOTS+C', 'Merkle'],
  ['secrets', 'trees', 'WOTS+C', 'path', 'chains', 'counter', 'leaves', 'path'],
]

// One big Merkle tree that fills the whole grid: [hash] nodes joined by | and .---'---. branches,
// with the root named after the scheme. Returns the cells to draw and the pocket kept clear around them.
function tree(cols, rows) {
  const art = new Map(), pocket = new Set()
  const depth = Math.max(1, Math.min(5, Math.floor(Math.log2((cols - 4) / 7))))
  const leaves = 1 << depth, pitch = Math.floor((cols - 4) / leaves)
  const gap = Math.max(2, Math.min(8, Math.floor((rows - 5) / depth)))
  const x0 = Math.floor((cols - leaves * pitch) / 2), y0 = Math.floor((rows - depth * gap - 1) / 2)
  const h4 = () => Array.from({ length: 4 }, () => HEX[Math.random() * 16 | 0]).join('')
  const put = (x, y, c, link, gold) => {
    art.set(`${x},${y}`, { c, link, gold })
    for (let dy = -1; dy <= 1; dy++) for (let dx = -2; dx <= 2; dx++) pocket.add(`${x + dx},${y + dy}`)
  }
  const text = (x, y, s, link = false, gold = false) => { for (let i = 0; i < s.length; i++) put(x + i, y, s[i], link, gold) }
  let centers = Array.from({ length: leaves }, (_, i) => x0 + i * pitch + (pitch >> 1))
  for (let level = depth; level >= 0; level--) {
    const y = y0 + level * gap
    const room = pitch * (1 << (depth - level)) - 1 // columns a node of this level has to itself
    centers.forEach((c, i) => {
      // a node carries the name of its building block where there is one and it fits; below that, and on narrow screens, a hash
      const name = NAMES[level]?.[i], label = name && name.length + 2 <= room ? `[${name}]` : `[${h4()}]`
      text(c - (label.length >> 1), y, label, false, !level)
    })
    if (!level) break
    const bar = y - gap + (gap >> 1), up = []
    for (let i = 0; i < centers.length; i += 2) {
      const l = centers[i], r = centers[i + 1], p = (l + r) >> 1
      for (let x = l + 1; x < r; x++) put(x, bar, '-', true)
      put(l, bar, '.', true); put(r, bar, '.', true); put(p, bar, "'", true)
      for (let yy = bar + 1; yy < y; yy++) { put(l, yy, '|', true); put(r, yy, '|', true) }
      for (let yy = y - gap + 1; yy < bar; yy++) put(p, yy, '|', true)
      up.push(p)
    }
    centers = up
  }
  return { art, pocket }
}

// Resolves when the curtain has fully opened again (at once, if none is playing). Things that should
// not start behind the curtain wait for this.
let opened = Promise.resolve()
export const curtainOpen = () => opened

export function curtain(covered) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { covered(); return }
  const canvas = document.createElement('canvas')
  canvas.className = 'curtain'
  canvas.setAttribute('aria-hidden', 'true')
  document.body.appendChild(canvas)
  const ctx = canvas.getContext('2d')
  if (!ctx) { canvas.remove(); covered(); return }

  let W, H, cw, ch, cols, rows, art // art: Map of "x,y" -> glyph for the tree cells, plus the pockets kept clear around them
  let pocket
  function size() {
    W = innerWidth; H = innerHeight
    const d = Math.min(devicePixelRatio || 1, 2)
    canvas.width = Math.ceil(W * d); canvas.height = Math.ceil(H * d)
    ctx.setTransform(d, 0, 0, d, 0, 0)
    // Press Start 2P: every glyph is a full em wide, so it is set small, at a whole number of pixels to stay crisp
    const fs = Math.round(Math.max(8, Math.min(10, W / 130)))
    ctx.font = `400 ${fs}px "Press Start 2P", "IBM Plex Mono", ui-monospace, monospace`
    ctx.textBaseline = 'top'
    cw = ctx.measureText('0').width; ch = Math.round(fs * 1.6)
    cols = Math.ceil(W / cw); rows = Math.ceil(H / ch)
    ;({ art, pocket } = tree(cols, rows))
  }
  size()
  addEventListener('resize', size)

  const CLOSE = 1100, HOLD = 1100, OPEN = 800
  let t0, last = -100, frame, swapped = false
  let free
  opened = new Promise(r => { free = r })
  function done() { cancelAnimationFrame(frame); removeEventListener('resize', size); canvas.remove(); free() }
  function draw(now) {
    t0 ??= now
    const t = now - t0
    if (t >= CLOSE + HOLD + OPEN) return done()
    if (!swapped && t >= CLOSE) { swapped = true; covered() }
    if (now - last >= 45) {
      last = now
      const p = t < CLOSE ? t / CLOSE : t < CLOSE + HOLD ? 1 : 1 - (t - CLOSE - HOLD) / OPEN
      const tick = Math.floor(t / 90), bulge = Math.sin(p * Math.PI)
      ctx.clearRect(0, 0, W, H)
      for (let x = 0; x < cols; x++) {
        // uneven edges: long drips from the top, a slow wave from the bottom, both flat once they meet
        const top = H * p / 2 + (Math.sin(x * .71) + Math.sin(x * 1.83)) * .5 * ch * 5 * bulge
        const bot = H - H * p / 2 - (Math.sin(x * .6 + t / 190) + Math.sin(x * .21 - t / 280)) * ch * 3 * bulge
        const px = x * cw
        ctx.fillStyle = BG
        if (top >= bot) ctx.fillRect(px, 0, cw + .5, H)
        else { ctx.fillRect(px, 0, cw + .5, Math.max(0, top)); ctx.fillRect(px, bot, cw + .5, Math.max(0, H - bot)) }
        for (let y = 0; y < rows; y++) {
          const py = y * ch
          const up = py < top, down = py + ch > bot
          if (!up && !down) continue
          const key = `${x},${y}`, a = art.get(key)
          if (a) { ctx.fillStyle = a.gold ? GOLD : a.link ? LINK : TREE; ctx.fillText(a.c, px, py); continue }
          if (pocket.has(key)) continue
          const seed = (x * 37 + y * 13) % 97
          const edge = up ? top - py < ch * 2 : py + ch - bot < ch * 2
          ctx.fillStyle = edge || (seed + tick) % 41 === 0 ? TIP : INK[(x + Math.floor(y / 5)) % INK.length]
          ctx.fillText(HEX[(seed + (seed % 3 ? 0 : tick)) % 16], px, py)
        }
      }
    }
    frame = requestAnimationFrame(draw)
  }
  frame = requestAnimationFrame(draw)
}
