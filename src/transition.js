// What happens when the reader presses start: "PRESS START" flashes quickly to confirm the press, and the home screen drops
// out in a few hard steps to a screen full of binary digits that keep changing, in the look of Blockstream's text portraits.
// Some of the digits are a tree, one side lopsided and the other balanced, as in SHRINCS. A pulse climbs it as
// a Merkle proof is checked: two leaves light up and meet in the box above, the box beside that one lights up too, the two
// go on together, and so on up to the root. Only then, after a pause that is never the same, do the next two leaves start. What has been
// lit stays in a lighter colour until then. A box lights up with a burst, as things
// blow up in an 8-bit game: a few hard frames, from a core to a ragged ball to a ring of debris.
// Then the first page comes up. `finished()` runs when the last pulse is over and changes the page; the cover goes once it has.
const FLASH = 420, OUT = 160, STEPS = 4, TICK = 100 // TICK: one frame. As in an 8-bit game there are few of them, and nothing moves or fades in between; the times below are in whole frames
const FIRST = 400, JOIN = 200, RUN = 300, GLOW = 600 // the pulses: when the first one starts, how long after a box the one beside it lights up, how long their lines take to the box above, and how long a digit glows
const RESTS = [600, 1700], LAST = 1300 // the pauses between the root and the next two leaves, in any order, and how long the tree stays after the last one
const GROUND = '#08141f', QUIET = '#1b2a38', LIT = '#0066cd', LINK = '#466d86'
const DONE = { [LIT]: '#8fc1f2', [LINK]: '#77a5b7' } // what a box and a line turn into once a pulse has been there, until the next one starts
const BIG = [3, 2] // a burst is drawn in big pixels, this many digits wide and high, which is about square
// The frames of a burst: which big pixels are hit, by their distance from the box's centre (1: the edge of the burst) and a random number of their own, and in which colour.
const HOT = '#ffffff', WARM = '#8fc1f2', COOL = '#2f86e0'
const FRAMES = [
  (d, q) => d < .45 && HOT,
  (d, q) => d < .6 + .2 * q && (d < .5 ? HOT : WARM),
  (d, q) => d < .8 + .3 * q && (d < .35 ? COOL : q > .45 ? HOT : WARM),
  (d, q) => d > .5 + .2 * q && d < .85 + .35 * q && (q > .5 ? WARM : COOL),
  (d, q) => d > .8 && d < 1.3 && q > .72 && COOL,
]
const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16))
const ramp = c => [0, .3, .65, 1].map(t => `rgb(${rgb(c).map((q, k) => Math.round(q + (rgb(HOT)[k] - q) * t))})`) // the colour itself, and three flat steps up to white
const ramps = Object.fromEntries([LIT, LINK, ...Object.values(DONE)].map(c => [c, ramp(c)]))
const shuffled = a => a.map(v => [Math.random(), v]).sort((p, q) => p[0] - q[0]).map(p => p[1])
const bit = () => (Math.random() < .5 ? '0' : '1')

// The tree: where each box stands across the width (0 to 1), and the two under it. Left, every box has a leaf and the rest
// of the tree under it; right, every leaf is at the same depth.
const n = (x, a, b) => ({ x, kids: a ? [a, b] : [] })
const TREE = n(.46,
  n(.17, n(.06), n(.25, n(.15), n(.34, n(.24), n(.43)))),
  n(.75, n(.63, n(.57), n(.69)), n(.87, n(.81), n(.93))))

// Returns draw(t), t in milliseconds, and the time at which the last pulse has died away.
async function pen(ctx, W, H) {
  const cw = Math.max(4, Math.min(W, H) / 90), lh = cw * 1.5, cols = Math.ceil(W / cw), rows = Math.ceil(H / lh)
  const font = `800 ${cw / .6}px "JetBrains Mono"`
  await document.fonts.load(font, '01').catch(() => {}) // the plain monospace stands in if it does not come
  ctx.font = font + ', monospace'; ctx.textBaseline = 'top'
  // the cells of the tree: { colour, of, way }. of: the line or box a cell belongs to. way: how far along it the cell is, from the bottom (0) to the top (1)
  const lit = new Array(cols * rows)
  const put = (x, y, v) => { if (x >= 0 && x < cols && y >= 0 && y < rows) lit[y * cols + x] = v }
  const fit = Math.floor(W / cw), wide = Math.min(fit, rows * 2.6), x0 = (fit - wide) / 2 // fit: the columns that are not cut off
  // the tree has the same proportions on every screen: its height and its boxes follow its width (as drawn at 144 columns)
  const step = Math.min(rows * .185, wide * .077), top = (rows - 4 * step) / 2, size = v => Math.round(v * wide / 144) | 1
  const boxes = [], links = []
  const place = (t, depth) => {
    const b = { x: Math.round(x0 + wide * t.x), y: Math.round(top + step * depth), h: size(depth ? 5 : 7), w: size(t.kids.length ? 11 : 9), glows: [] }
    b.kids = t.kids.map(k => { const c = place(k, depth + 1); c.up = { to: b, glows: [] }; links.push([c, b]); return c })
    boxes.push(b)
    return b
  }
  const root = place(TREE, 0)
  // the links first, so that the boxes lie over their ends
  for (const [c, p] of links) {
    const at = y => p.x + (c.x - p.x) * (y - p.y) / (c.y - p.y), from = c.y - (c.h >> 1), to = p.y + (p.h >> 1)
    for (let y = p.y; y < c.y; y++) {
      const a = Math.round(Math.min(at(y), at(y + 1))), b = Math.round(Math.max(at(y), at(y + 1)))
      const way = Math.min(1, Math.max(0, (from - y) / (from - to)))
      for (let x = a; x <= Math.max(b, a + 1); x++) put(x, y, { colour: LINK, of: c.up, way })
    }
  }
  for (const b of boxes) {
    const x1 = b.x - (b.w >> 1), y1 = b.y - (b.h >> 1)
    for (let y = y1; y < y1 + b.h; y++) for (let x = x1; x < x1 + b.w; x++) put(x, y, { colour: LIT, of: b, way: (y1 + b.h - 1 - y) / b.h })
  }
  // the pulses: one from each pair of leaves, in any order. glows: when a pulse enters a line or a box
  let t = FIRST
  const rests = shuffled(RESTS), starts = []
  for (const pair of shuffled(boxes.filter(b => b.kids.length && b.kids.every(c => !c.kids.length)))) {
    starts.push(t)
    for (const c of pair.kids) c.glows.push(t)
    for (let b = pair; b; b = b.up?.to) { // both boxes under b are lit: their lines run up to it, and then the box beside it joins
      t += JOIN
      for (const c of b.kids) c.up.glows.push(t)
      t += RUN
      b.glows.push(t)
      b.up?.to.kids.find(c => c !== b).glows.push(t + JOIN / 2)
    }
    t += rests.pop() ?? LAST
  }
  const end = t
  const shade = (v, now) => { // at once white, then down in steps to the colour it keeps
    const since = starts.findLast(at => at <= now) ?? 0 // only the pulse that is on its way counts
    let g = 0, done = false
    for (const at of v.of.glows) {
      if (at < since) continue
      const p = (now - at - (v.colour === LINK ? Math.floor(v.way * .99 * RUN / TICK) * TICK : 0)) / GLOW
      if (p >= 0) done = true
      if (p >= 0 && p < 1) g = Math.max(g, 3 - Math.floor(p * 3))
    }
    return ramps[done ? DONE[v.colour] : v.colour][g]
  }
  // the bursts: the digits around each box, with their distance from its centre
  for (const b of boxes) {
    b.near = []
    const rx = b.w * .95, ry = b.h * 1.05
    for (let y = Math.floor(b.y - 1.3 * ry); y <= b.y + 1.3 * ry; y++) for (let x = Math.floor(b.x - 1.3 * rx); x <= b.x + 1.3 * rx; x++) {
      if (x >= 0 && x < cols && y >= 0 && y < rows) {
        const px = Math.round((x - b.x) / BIG[0]), py = Math.round((y - b.y) / BIG[1]) // the big pixel it is part of
        b.near.push([y * cols + x, Math.hypot(px * BIG[0] / rx, py * BIG[1] / ry), px * 31 + py * 17 + b.x])
      }
    }
  }
  const hit = new Map() // the digits hit right now, and their colour
  const burst = now => {
    hit.clear()
    for (const b of boxes) for (const at of b.glows) {
      const f = Math.floor((now - at) / TICK)
      if (f >= 0 && f < FRAMES.length) for (const [k, dist, big] of b.near) { const q = Math.abs(Math.sin(big * 12.9898 + f * 78.233) * 43758.5453) % 1, c = FRAMES[f](dist, q); if (c) hit.set(k, c) }
    }
  }
  const grid = Array.from({ length: cols * rows }, bit), drawn = new Array(cols * rows)
  ctx.fillStyle = GROUND; ctx.fillRect(0, 0, W, H)
  let frame = -1
  // only the digits that have changed are drawn again
  const draw = t => {
    const f = Math.floor(t / TICK)
    if (f === frame) return
    frame = f; t = f * TICK
    burst(t)
    for (let i = grid.length / 40; i > 0; i--) { const k = Math.random() * grid.length | 0; grid[k] = bit(); drawn[k] = null }
    for (let k = 0; k < grid.length; k++) {
      const v = lit[k], colour = hit.get(k) ?? (v ? shade(v, t) : QUIET)
      if (drawn[k] === colour) continue
      drawn[k] = colour
      const x = (k % cols) * cw, y = Math.floor(k / cols) * lh
      ctx.fillStyle = GROUND; ctx.fillRect(x, y, cw, lh)
      ctx.fillStyle = colour; ctx.fillText(grid[k], x, y)
    }
  }
  return { draw, end }
}

// Resolves when the transition is over (at once, if none is playing). Things that should not start under the
// cover, like the character's first words, wait for this.
let over = Promise.resolve()
export const transitionDone = () => over

const sleep = ms => new Promise(r => setTimeout(r, ms))

export function startTransition(finished) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { finished(); return }
  let free
  over = new Promise(r => { free = r })
  ;(async () => {
    const canvas = document.createElement('canvas')
    canvas.className = 'cover'
    canvas.setAttribute('aria-hidden', 'true')
    try {
      document.querySelector('.press')?.classList.add('go')
      await sleep(FLASH)
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      const W = innerWidth, H = innerHeight, d = Math.min(devicePixelRatio || 1, 2)
      canvas.width = Math.ceil(W * d); canvas.height = Math.ceil(H * d)
      ctx.setTransform(d, 0, 0, d, 0, 0)
      const { draw, end } = await pen(ctx, W, H)
      draw(0)
      document.body.appendChild(canvas)
      await canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: OUT, easing: `steps(${STEPS}, end)`, fill: 'forwards' }).finished
      // the digits keep changing while the pulses run; once the last one has died away the page is simply there
      const t0 = performance.now()
      for (let t = 0; t < end; t = performance.now() - t0) { draw(t); await new Promise(requestAnimationFrame) }
    } finally { await finished(); canvas.remove(); free() }
  })()
}
