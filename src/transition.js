// What happens when the reader presses start: "PRESS START" flashes quickly to confirm the press, and the home screen drops
// out in a few hard steps to a screen full of binary digits that keep changing, in the look of Blockstream's text portraits.
// The digits of a tree light up in it, one row at a time from the leaves to the root. At the end the tree is taken down in
// the same order, leaves first and the root last.
// Then the first page comes up. `covered()` runs as soon as the screen is covered, so the page changes underneath.
const FLASH = 420, OUT = 160, STAGE = 220, SHOWN = 6000, STEPS = 4, TICK = 80 // STAGE: one row or set of branches. SHOWN: the tree's whole time on screen, building and then standing finished
const GROUND = '#08141f', QUIET = '#1b2a38', LIT = '#0066cd', LINK = '#466d86'
const bit = () => (Math.random() < .5 ? '0' : '1')

// Returns draw(stage, gone) and the last stage.
async function pen(ctx, W, H) {
  const cw = Math.max(7, Math.min(W, H) / 90), lh = cw * 1.5, cols = Math.ceil(W / cw), rows = Math.ceil(H / lh)
  const font = `800 ${cw / .6}px "JetBrains Mono"`
  await document.fonts.load(font, '01').catch(() => {}) // the plain monospace stands in if it does not come
  ctx.font = font + ', monospace'; ctx.textBaseline = 'top'
  const cells = new Map() // the lit cells: 'x,y' -> { colour, stage }
  const put = (x, y, v) => cells.set(x + ',' + y, v)
  const top = rows * .16, step = rows * .64 / 3, last = 6 // stages from the bottom: the leaves, links, a row, links, a row, links, the root
  const whole = Math.floor(W / cw), wide = Math.min(whole, rows * 2.6), x0 = (whole - wide) / 2 // whole: the columns that fit without being cut off
  const block = (l, i) => {
    const room = Math.floor(wide / 2 ** l) - 1
    return { x: Math.round(x0 + wide * (i + .5) / 2 ** l), y: Math.round(top + step * l), w: Math.min(room, l < 3 ? 11 : Math.max(5, Math.round(wide / 20))) | 1, h: l ? 5 : 7 }
  }
  // the links first, so that the blocks lie over their ends
  for (let l = 1; l < 4; l++) for (let i = 0; i < 2 ** l; i++) {
    const c = block(l, i), p = block(l - 1, i >> 1), at = y => p.x + (c.x - p.x) * (y - p.y) / (c.y - p.y)
    for (let y = p.y; y < c.y; y++) {
      const a = Math.round(Math.min(at(y), at(y + 1))), b = Math.round(Math.max(at(y), at(y + 1)))
      for (let x = a; x <= Math.max(b, a + 1); x++) put(x, y, { colour: LINK, stage: 2 * (3 - l) + 1 })
    }
  }
  for (let l = 0; l < 4; l++) for (let i = 0; i < 2 ** l; i++) {
    const b = block(l, i), x1 = b.x - (b.w >> 1), y1 = b.y - (b.h >> 1)
    for (let y = y1; y < y1 + b.h; y++) for (let x = x1; x < x1 + b.w; x++) put(x, y, { colour: LIT, stage: 2 * (3 - l) })
  }
  const grid = Array.from({ length: cols * rows }, bit)
  // stage: how far the tree has been built. gone: how far it has been taken down again, also from the bottom up
  const draw = (stage, gone = -1) => {
    for (let n = grid.length / 40; n > 0; n--) grid[Math.random() * grid.length | 0] = bit()
    ctx.fillStyle = GROUND; ctx.fillRect(0, 0, W, H)
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const v = cells.get(x + ',' + y), on = v && v.stage <= stage && v.stage > gone
      ctx.fillStyle = on ? v.colour : QUIET
      ctx.fillText(grid[y * cols + x], x * cw, y * lh)
    }
  }
  return { draw, last }
}

// Resolves when the transition is over (at once, if none is playing). Things that should not start under the
// cover, like the character's first words, wait for this.
let over = Promise.resolve()
export const transitionDone = () => over

const sleep = ms => new Promise(r => setTimeout(r, ms))

export function startTransition(covered) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { covered(); return }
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
      if (!ctx) { covered(); return }
      const W = innerWidth, H = innerHeight, d = Math.min(devicePixelRatio || 1, 2)
      canvas.width = Math.ceil(W * d); canvas.height = Math.ceil(H * d)
      ctx.setTransform(d, 0, 0, d, 0, 0)
      const { draw, last } = await pen(ctx, W, H)
      draw(-1)
      document.body.appendChild(canvas)
      await canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: OUT, easing: `steps(${STEPS}, end)`, fill: 'forwards' }).finished
      covered()
      // the digits keep flickering while the tree goes up row by row, and for a moment after it is whole
      // ...then it comes down the way it went up, leaves first and the root last, the digits closing in behind it
      const t0 = performance.now(), build = (last + 1) * STAGE, total = Math.max(SHOWN, 2 * build), down = total - build
      for (let t = 0; t < total; t = performance.now() - t0) {
        draw(Math.min(last, Math.floor(t / STAGE)), t < down ? -1 : Math.floor((t - down) / STAGE))
        await sleep(TICK)
      }
      draw(last, last) // nothing but digits left
      // no fade at the end: once the root is gone the page is simply there
    } finally { canvas.remove(); free() }
  })()
}
