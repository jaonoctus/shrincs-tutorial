// What happens when the reader presses start: "PRESS START" flashes quickly to confirm the press, the home screen
// drops out in a few hard steps to a screen full of hash digits, and in a clearing in those digits a tree builds
// itself from the bottom up, one row at a time: hashes first, then the parts, the schemes and the two halves, and
// SHRINCS at the root. The digits cover the whole screen at first and make way as each row arrives. They stay where
// they are and flicker; nothing closes or opens like a curtain. At the end the tree is taken down in the same order,
// leaves first and the root last, and the digits close in where it stood.
// Then the first page comes up. `covered()` runs as soon as the screen is covered, so the page changes underneath.
const FLASH = 420, OUT = 160, STAGE = 80, SHOWN = 6000, STEPS = 4, TICK = 80 // STAGE: one row or set of branches. SHOWN: the tree's whole time on screen, building and then standing finished
const HEX = '0123456789abcdef'

// What SHRINCS is built from, drawn by hand. Under the root are its two halves: the stateless one is SLH-DSA (a forest
// of FORS trees under a hypertree), the stateful one is a tree of WOTS+C keys that is either unbalanced or balanced.
// The unbalanced one is a staircase, a key hanging off every step, and runs deeper than anything else in the drawing.
const ART = String.raw`
                                                   [SHRINCS]
                                                       |
                           .---------------------------'---------------------------.
                           |                                                       |
                       stateless                                               stateful
                           |                                                       |
                       [SLH-DSA]                                                [FXMSS]
                           |                                                       |
             .-------------'-------------.                           .-------------'-------------.
             |                           |                           |            or             |
          [FORS]                    [hypertree]                   [UXMSS]                     [BXMSS]
             |                           |                           |                           |
      .------'------.             .------'------.                .---'---.              .--------'--------.
      |             |             |             |                |       |              |                 |
 [preimages]  [auth paths]    [WOTS-TW]   [auth paths]       .---'---. [WOTS+C]    .----'----.       .----'----.
      |             |             |             |            |       |             |         |       |         |
    .-'-.         .-'-.         .-'-.         .-'-.      .---'---. [WOTS+C]     [WOTS+C] [WOTS+C] [WOTS+C] [WOTS+C]
    |   |         |   |         |   |         |   |      |       |
   [h] [h]       [h] [h]       [h] [h]       [h] [h] .---'---. [WOTS+C]
                                                     |       |
                                                  [WOTS+C] [WOTS+C]
`.split('\n').slice(1, -1)
// the top of the same drawing, for a screen too narrow for all of it
const SMALL = String.raw`
      [SHRINCS]
          |
   .------'------.
   |             |
stateless     stateful
   |             |
[SLH-DSA]     [FXMSS]
`.split('\n').slice(1, -1)
const widest = art => Math.max(...art.map(l => l.length))
export const ART_COLS = widest(ART) + 2

// The drawing as cells of a character grid, centred. Every cell has the stage it appears at, counted from the bottom
// line up: a line with names on it is a stage of its own, and the branch lines between two such lines share one.
// The drawing is much wider than it is tall, so some of its plain vertical lines (rows of nothing but |) are doubled
// to make the branches longer: from the top down, until it takes about half of the screen's height. `aspect` is how
// many grid rows are as tall as one grid column is wide; the drawing never gets taller than it is wide.
function stretch(art, rows, aspect) {
  const plain = l => /^[| ]*$/.test(l.replace(' or ', '    '))
  let extra = Math.min(Math.floor(rows * .52), Math.floor(widest(art) * aspect)) - art.length
  // a line that also carries the word "or" keeps it on one copy only
  return art.flatMap(l => plain(l) && extra-- > 0 ? [l.replace(' or ', '    '), l] : [l])
}

function tree(cols, rows, aspect) {
  const art = stretch(cols >= ART_COLS ? ART : SMALL, rows, aspect)
  const cells = [], pocket = new Map() // pocket: the grid squares cleared of digits around the tree, and the stage each is cleared at
  const w = widest(art)
  const x0 = Math.floor((cols - w) / 2), y0 = Math.floor((rows - art.length) / 2)
  const named = l => /\[|[a-z]{3,}/i.test(l)
  let stage = 0
  for (let i = art.length - 1; i >= 0; i--) {
    if (i < art.length - 1 && (named(art[i]) || named(art[i + 1]))) stage++
    let inside = false // between [ and ], where a - belongs to the name and not to a branch
    for (let k = 0; k < art[i].length; k++) {
      const c = art[i][k]
      if (c === ' ') continue
      if (c === '[') inside = true
      const kind = !i ? 'root' : !inside && ".-'|".includes(c) ? 'link' : 'node'
      if (c === ']') inside = false
      const x = x0 + k, y = y0 + i
      cells.push({ x, y, c, kind, stage })
      for (let dy = -1; dy <= 1; dy++) for (let dx = -2; dx <= 2; dx++) { const key = `${x + dx},${y + dy}`; if (!(pocket.get(key) <= stage)) pocket.set(key, stage) }
    }
  }
  return { cells, pocket, last: stage }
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
      // always the dark theme's colours, whichever theme the pages use: Space Grey behind, light blue for what is already
      // built, Blockstream Blue for the branches and digits, and grey for the row just added, the root and the stray digits
      const BG = '#111316', NODE = '#7ee0ff', LINK = '#00c3ff', NEW = '#b5bdc2'
      const DIM = [.1, .16, .22, .16, .13] // how strongly a column of digits shows, in Blockstream Blue: faint, so the tree stands out
      const W = innerWidth, H = innerHeight, d = Math.min(devicePixelRatio || 1, 2)
      canvas.width = Math.ceil(W * d); canvas.height = Math.ceil(H * d)
      ctx.setTransform(d, 0, 0, d, 0, 0)
      // A screen that is tall and too narrow for the drawing (a phone held upright) gets all of it turned on its side:
      // everything is laid out for a screen as wide as this one is tall, and drawn rotated a quarter turn.
      const side = H > W && W / ART_COLS < 6
      const LW = side ? H : W, LH = side ? W : H
      if (side) { ctx.translate(W, 0); ctx.rotate(Math.PI / 2) }
      // Press Start 2P: every glyph is a full em wide, and it is set at a whole number of pixels to stay crisp
      // ...and small enough for the whole drawing to fit across, down to 6px; narrower than that even on its side, only its top is drawn
      const fit = LW / ART_COLS, fs = fit >= 16 ? 16 : fit >= 8 ? 8 : Math.max(6, Math.floor(fit)) // 8px is the size the font was drawn at
      ctx.font = `400 ${fs}px "Press Start 2P", "IBM Plex Mono", ui-monospace, monospace`
      ctx.textBaseline = 'top'
      const cw = ctx.measureText('0').width, ch = Math.round(fs * 1.6)
      const cols = Math.ceil(LW / cw), rows = Math.ceil(LH / ch)
      const { cells, pocket, last } = tree(cols, rows, cw / ch)
      // stage: how far the tree has been built. gone: how far it has been taken down again, also from the bottom up (-1: not at all)
      const draw = (stage, tick, gone = -1) => {
        ctx.globalAlpha = 1
        ctx.fillStyle = BG; ctx.fillRect(0, 0, LW, LH)
        // the field of digits: fixed in place, a third of them changing on every tick, a few standing out in grey
        for (let x = 0; x < cols; x++) for (let y = 0; y < rows; y++) {
          const at = pocket.get(`${x},${y}`)
          if (at <= stage && at > gone) continue // cleared only once the tree has got this far, so nothing shows ahead of time
          const seed = (x * 37 + y * 13) % 97, stray = (seed + tick) % 41 === 0
          ctx.globalAlpha = stray ? .4 : DIM[(x + Math.floor(y / 5)) % DIM.length]
          ctx.fillStyle = LINK
          ctx.fillText(HEX[(seed + (seed % 3 ? 0 : tick)) % 16], x * cw, y * ch)
        }
        ctx.globalAlpha = 1
        for (const c of cells) {
          if (c.stage > stage || c.stage <= gone) continue
          ctx.fillStyle = c.kind === 'link' ? LINK : c.kind === 'root' || c.stage === stage ? NEW : NODE
          ctx.fillText(c.c, c.x * cw, c.y * ch)
        }
      }
      draw(-1, 0)
      document.body.appendChild(canvas)
      await canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: OUT, easing: `steps(${STEPS}, end)`, fill: 'forwards' }).finished
      covered()
      // the digits keep flickering while the tree goes up row by row, and for a moment after it is whole
      // ...then it comes down the way it went up, leaves first and the root last, the digits closing in behind it
      const t0 = performance.now(), build = (last + 1) * STAGE, total = Math.max(SHOWN, 2 * build), down = total - build
      for (let t = 0, tick = 1; t < total; t = performance.now() - t0, tick++) {
        draw(Math.min(last, Math.floor(t / STAGE)), tick, t < down ? -1 : Math.floor((t - down) / STAGE))
        await sleep(TICK)
      }
      draw(last, 0, last) // nothing but digits left
      // no fade at the end: once the root is gone the page is simply there
    } finally { canvas.remove(); free() }
  })()
}
