<script setup>
// The home screen when the site is opened: it is empty, and a searchlight looks around the title in a diamond, runs along the
// line with the logos, goes back to the first of them, and comes back to the middle of the title, where the light opens. A moment later "press start" is
// there too. The cover is the page's own colour, so only what is written shows up in the light, and no colour changes when
// it is over. The theme switch is under it too, and shows when the light gets there. Nothing moves before the page, its fonts and the logos are there. A key or a click skips it.
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { hole, reach } from '../iris.js'
const emit = defineEmits(['done'])
const canvas = ref(null)
const TICK = 33, GRID = 4 // one step of the light, and the pixels it moves on
const DARK = 300, STOP = 550, LOOK = 350, AIM = 700, OPEN = 1100, REST = 600 // empty at first; a stop on the way; a shorter one on a logo; the stop before the light opens; the opening; the wait for the rest
const PACE = .95, READ = .42, BACK = .5 // how fast it moves, in widths of the title a second; along the line with the logos; back to the first logo
let timer = 0
const text = el => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect() } // the letters only, not the box they are in
const around = (...b) => {
  const l = Math.min(...b.map(q => q.left)), r = Math.max(...b.map(q => q.right)), t = Math.min(...b.map(q => q.top)), e = Math.max(...b.map(q => q.bottom))
  return { l, r, w: r - l, h: e - t, x: (l + r) / 2, y: (t + e) / 2 }
}
const snap = v => Math.round(v / GRID) * GRID
// Where the light is at t: { x, y, r }, or null once everything is lit. Worked out again at every step: the lines move when the fonts arrive.
function light(t, title, line, logos, W, H) {
  const r = Math.min(104, Math.max(48, title.h * .85)), dx = title.w * .36, dy = r * .8
  const left = [title.x - dx, title.y], near = Math.min(line.w / 2, r * .5)
  const way = [ // the points it goes to, how long it stops there, and at what pace it gets there
    [left, STOP], [[title.x, title.y + dy]], [[title.x + dx, title.y]], [[title.x, title.y - dy]], [left],
    [[line.l + near, line.y], STOP], [[logos[1].x, line.y], LOOK, READ],
    // back to the first logo, just far enough to show all of it
    [[Math.max(logos[0].x, logos[0].l + r - 8), line.y], LOOK, BACK],
    [[title.x, title.y], AIM],
  ]
  let at = way[0][0]
  for (const [to, stop = 0, pace = PACE] of way) {
    const ms = Math.hypot(to[0] - at[0], to[1] - at[1]) / (title.w * pace) * 1000
    if (t < ms) return { x: snap(at[0] + (to[0] - at[0]) * t / ms), y: snap(at[1] + (to[1] - at[1]) * t / ms), r }
    t -= ms; at = to
    if (t < stop) return { x: snap(at[0]), y: snap(at[1]), r }
    t -= stop
  }
  const far = reach(W, H, ...at)
  return t < OPEN + REST ? { x: snap(at[0]), y: snap(at[1]), r: t < OPEN ? r + (far - r) * (t / OPEN) ** 1.6 : far } : null
}
function draw(t) {
  const c = canvas.value, ctx = c.getContext('2d'), hero = c.parentElement, W = innerWidth, H = innerHeight
  if (c.width !== W || c.height !== H) { c.width = W; c.height = H }
  ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--page'); ctx.fillRect(0, 0, W, H)
  if (t < DARK) return true
  const logos = [...hero.querySelectorAll('.by img')].map(i => i.getBoundingClientRect())
  const l = light(t - DARK, around(text(hero.querySelector('h1').firstChild)), around(text(hero.querySelector('.by > span')), ...logos), logos.map(q => around(q)), W, H)
  if (l) hole(ctx, l.x, l.y, l.r)
  return !!l
}
// The page, the fonts of the home screen and the logos; after four seconds it goes on without them.
const loaded = () => Promise.race([
  new Promise(r => setTimeout(r, 4000)),
  Promise.all([
    document.readyState === 'complete' || new Promise(r => addEventListener('load', r, { once: true })),
    document.fonts.load('400 1em "Press Start 2P"'), document.fonts.load('500 1em "Manrope"'),
    ...[...canvas.value.parentElement.querySelectorAll('img')].map(i => i.decode()),
  ]).catch(() => {}),
])
onMounted(async () => {
  draw(0)
  await loaded()
  if (!canvas.value) return // skipped meanwhile
  const t0 = performance.now()
  timer = setInterval(() => { if (!draw(performance.now() - t0)) emit('done') }, TICK)
})
onBeforeUnmount(() => clearInterval(timer))
</script>

<template><canvas ref="canvas" class="spot" aria-hidden="true" @click.stop="emit('done')"></canvas></template>
