import { ref, reactive, nextTick, watch } from 'vue'
import { holdScroll, freeScroll } from './scrolllock.js'
import { say, hush, guide, TURN } from './guide.js'
import { nav, expert, pages } from './nav.js'

// Every wait in an animation goes through here, so that all of them can be cut short at once (see hurry).
const naps = new Set()
export const sleep = ms => nav.fast ? nextTick() : new Promise(r => {
  const up = () => { clearTimeout(t); naps.delete(up); r() }
  const t = setTimeout(up, ms)
  naps.add(up)
})
// From now on nothing waits, and whatever is waiting on the clock is let go.
export function hurry() { nav.fast = true; [...naps].forEach(up => up()) }

// A stop: the step waits here for the reader (a "Gotcha", a choice to make). `set` is handed the function that lets
// the step go on. When the stop is skipped it goes on with `auto`, which should stand for the right answer.
let stops = null // the steps being played: counts the stops reached, and knows whether it is standing at one
export function halt(set, auto) {
  const at = stops
  if (at) at.reached++
  return new Promise(r => {
    let open = true
    const skip = () => go(auto)
    const go = v => { if (!open) return; open = false; if (at) at.waiting = false; if (nav.go === skip) nav.go = null; r(v) }
    set(go)
    if (nav.pass > 0) { nav.pass--; go(auto); return }
    nav.fast = false; nav.chain = false
    if (at) at.waiting = true
    nav.go = skip
  })
}
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

// A page told as numbered steps that are revealed one at a time, in order.
//   prime(n)       puts step n in its opening frame, so nothing final shows while the page scrolls
//   play(n, live)  runs step n's animation; it should stop as soon as live() turns false
// The next step unlocks one second after the current animation has finished.
// Something the reader has to press (a "Gotcha", the next step's button): if any of it is off the screen, the page
// scrolls just enough to show it. The reader cannot scroll while a step plays, so otherwise it could be out of reach.
export async function bringUp(find) {
  await nextTick()
  const el = typeof find === 'string' ? [...document.querySelectorAll(find)].find(e => e.getClientRects().length) : find
  if (!el || nav.fast) return
  const r = el.getBoundingClientRect()
  if (r.top >= 12 && r.bottom <= innerHeight - 12) return
  // only as far as needed: it ends up just inside the bottom of the screen (or the top, if it was above)
  scrollBy({ top: r.bottom > innerHeight - 12 ? r.bottom - innerHeight + 16 : r.top - 16, behavior: calm() ? 'auto' : 'smooth' })
}
export function useSteps({ prime, play }) {
  const shown = ref(0)
  const ready = ref(true)
  const pipe = ref(null) // the <ol> holding one <li> per step
  let gate = 0
  const me = { pipe, reached: 0, waiting: false } // for expert mode: how far into the current step the reader is
  pages.add(me)

  // Before a step animates, scroll so its whole box is on screen.
  async function intoView(n) {
    await nextTick()
    const li = pipe.value?.children[n - 1]
    if (!li) return
    const r = li.getBoundingClientRect()
    if (r.top >= 12 && r.bottom <= innerHeight - 12) return
    // only as far as needed: its bottom comes just inside the bottom of the screen, unless that would push its top off
    const by = r.top < 12 || r.height > innerHeight - 28 ? r.top - 16 : r.bottom - innerHeight + 16
    scrollBy({ top: by, behavior: calm() ? 'auto' : 'smooth' })
    if (!calm()) await sleep(550)
  }

  // lets the page and its bars go back to their natural heights
  function unlock() {
    const el = pipe.value; if (!el) return
    for (const q of [el, ...el.querySelectorAll('.gotcha')]) { q._held = 0; q.style.minHeight = '' }
  }
  async function reveal(n) {
    if (n !== shown.value + 1 || !ready.value) return
    shown.value = n
    ready.value = false
    const g = ++gate
    const live = () => g === gate
    stops = me; me.reached = 0; me.waiting = false
    if (!calm()) prime?.(n)
    const free = holdScroll() // the reader cannot scroll until this step's animation is over
    // While a step plays, nothing on the page gets shorter: the bar keeps the height of its longest sentence and the
    // page the height it has reached. Otherwise what is below jumps up when a sentence is cleared, and at the bottom
    // of the page the browser moves the whole page with it.
    unlock()
    const hold = setInterval(() => {
      const el = pipe.value; if (!el) return
      for (const q of [el, ...el.querySelectorAll('.gotcha')]) {
        const h = q.offsetHeight
        if (h > (q._held ?? 0)) { q._held = h; q.style.minHeight = h + 'px'; if (q !== el) q.style.boxSizing = 'border-box' }
      }
    }, 100)
    try {
      await intoView(n)
      if (!live()) return
      if (!calm()) await play?.(n, live)
    } finally { free(); clearInterval(hold) }
    if (!live()) return
    await sleep(1000)
    if (!live()) return
    ready.value = true
    nav.fast = false; nav.pass = 0
    bringUp(pipe.value?.querySelector('li.next .steph .btn')) // the next step's button, if there is one
    // the arrow key that cut this step short goes straight on to the next one
    if (nav.chain) { nav.chain = false; nextTick(() => press(n + 1)) }
  }

  // back to the state where the first `keep` steps are done and the next one waits
  function reset(keep = 0) { gate++; freeScroll(); unlock(); shown.value = keep; ready.value = true; me.reached = 0; me.waiting = false }

  // ---- expert mode ----
  // Pressing a step's own button, so that whatever the page does before a step is done here too.
  const press = n => { const b = pipe.value?.children[n - 1]?.querySelector('.steph .btn.on:not([disabled])'); b?.click(); return !!b }
  const settled = () => ready.value ? Promise.resolve() : new Promise(r => { const off = watch(ready, v => { if (v) { off(); r() } }) })
  // Step n and everything after it is taken back: it waits to be started again.
  function undo(n) {
    hush(); dropGhost()
    const go = nav.go
    reset(n - 1)
    nav.fast = false; nav.pass = 0; nav.go = null; nav.chain = false
    go?.() // whatever was waiting for the reader is let go, and stops by itself
  }
  // Step n from its start. pass: the stops gone through at once, to arrive at a point inside it; null plays it normally.
  async function replay(n, pass = null) {
    undo(n)
    await nextTick()
    if (pass !== null) { nav.pass = pass; nav.fast = true }
    if (!press(n)) { nav.fast = false; nav.pass = 0 }
  }
  // Everything up to and including step n is done at once.
  async function skipTo(n) {
    hush()
    for (let turns = 0; turns < 40 && (shown.value < n || !ready.value); turns++) {
      nav.pass = Infinity
      if (!ready.value) { hurry(); nav.go?.() }
      else { nav.fast = true; await nextTick(); if (!press(shown.value + 1)) break }
      await settled()
    }
    nav.fast = false; nav.pass = 0
  }
  // A click on a step's number: one that is done (or running) plays again from its start, a later one is skipped to.
  // Either way the reader lands at the beginning of the step that was clicked, and it plays: for a later one, everything
  // before it is finished at once first.
  me.jump = async n => {
    if (n <= shown.value) return replay(n)
    await skipTo(n - 1)
    await nextTick()
    if (shown.value === n - 1 && ready.value) press(n)
  }
  // One animation forward: let the step go on from where it waits, or cut short what is moving. What is cut short runs to
  // the next place it waits; if there is none left in the step, the next step starts right behind it, without its button
  // being pressed. False if nothing is going on.
  me.fwd = () => {
    if (ready.value) return false
    if (me.waiting && nav.go) nav.go(); else { nav.pass = 0; nav.chain = true; hurry() }
    return true
  }
  // One animation back: to the place before this one where the step waited; from its first one, to the start of the step,
  // playing. A step that has no such place: when it is over (the next one has not been started, or the character is
  // saying its closing line) it plays again from its start; while it is still playing, the step before it does. The
  // first step, while playing, is taken back altogether.
  me.back = () => {
    const n = shown.value
    if (!n) return false
    const to = me.waiting ? me.reached - 1 : me.reached
    if (to >= 1) replay(n, to - 1)
    else if (me.reached >= 1 || ready.value || guide.here) replay(n)
    else if (n > 1) replay(n - 1)
    else undo(1)
    return true
  }
  const onClick = e => {
    // the number badge is drawn by the step's ::before, so a click on it arrives at the <li> itself: it counts when it
    // lands inside the badge's square (38px, hanging over the step's left edge)
    const li = e.target
    if (!expert.on || li.parentElement !== pipe.value) return
    const r = li.getBoundingClientRect(), x = e.clientX - (r.left + li.clientLeft) + 18, y = e.clientY - r.top + 2
    if (x >= 0 && x <= 38 && y >= 0 && y <= 38) me.jump([...pipe.value.children].indexOf(li) + 1)
  }
  watch(pipe, el => el?.addEventListener('click', onClick))
  const state = n => (n <= shown.value ? 'done' : n === shown.value + 1 && ready.value ? 'next' : 'locked')
  return { shown, ready, pipe, reveal, reset, state }
}

// Lifts a copy of some text off the page and carries it to the place where it is used next.
// pairs: [{ from, to }] elements; a pair may give its own text and starting rect, to carry a part of `from`. Resolves true once the copies have landed (they are removed again),
// so the caller can put the real text in place in the same frame.
// A value taken from a highlighted cell travels as that cell: the copy has the cell's fill, text colour and shape. On the
// way it turns into what the destination looks like (a plain cell, bare text in a formula...), so its text is never
// recoloured while the fill stays behind. A pair with keep: true stays highlighted, for a destination that will be.
const fills = () => { // the fills that are not a highlight: the page's own surfaces
  const probe = document.createElement('i'); document.body.appendChild(probe)
  const set = new Set(['rgba(0, 0, 0, 0)', 'transparent'])
  for (const v of ['--page', '--surface', '--inset', '--raised', '--code']) { probe.style.background = `var(${v})`; set.add(getComputedStyle(probe).backgroundColor) }
  probe.remove()
  return set
}
const px = v => parseFloat(v) || 0
// the room between an element's edge and its text, borders included
const room = cs => `${px(cs.paddingTop) + px(cs.borderTopWidth)}px ${px(cs.paddingRight) + px(cs.borderRightWidth)}px ${px(cs.paddingBottom) + px(cs.borderBottomWidth)}px ${px(cs.paddingLeft) + px(cs.borderLeftWidth)}px`
// A table can be wider than the frame it scrolls in (on a phone). These find that frame, and how far it has to be
// scrolled sideways for something inside it to show: null when it shows already.
const frame = el => el.closest?.('.scroll, .lamwrap, .hmapwrap')
function sideways(el) {
  const f = frame(el); if (!f || f.scrollWidth - f.clientWidth < 8) return null
  const r = (el.closest('td, th') ?? el).getBoundingClientRect(), b = f.getBoundingClientRect()
  const l = b.left + f.clientLeft, w = f.clientWidth
  if (r.left >= l - 1 && r.right <= l + w + 1) return null
  const want = Math.max(0, Math.min(f.scrollWidth - w, f.scrollLeft + r.left - l - 6))
  return Math.abs(want - f.scrollLeft) > 4 ? { f, want } : null
}
export async function across(el, live) {
  await panning
  const m = sideways(el); if (!m) return live()
  m.f.scrollTo({ left: m.want, behavior: calm() || nav.fast ? 'auto' : 'smooth' })
  await sleep(650)
  return live()
}
// A pair may have land(): called when its copy has landed, to write the value where it now is.
export async function carry(pairs, live, home) { // home: a scroll position to return to before the copies land
  pairs = pairs.filter(p => p.from && p.to)
  if (!pairs.length) return live()
  // Values that cannot all be seen at once, because a table has to be scrolled sideways for some of them, go one at
  // a time: each is brought into view, lifted, and its destination brought into view before it lands.
  if (pairs.length > 1 && pairs.length <= 4 && pairs.some(p => sideways(p.from) || sideways(p.to))) {
    const frames = new Set(pairs.flatMap(p => [frame(p.from), frame(p.to)]).filter(Boolean))
    for (const p of pairs) if (!await carry([p], live, home)) return false
    frames.forEach(f => f.scrollTo({ left: 0, behavior: 'smooth' })) // and the tables go back to their first column
    return live()
  }
  // where an element's text starts: its first line of text, or the corner of its content box while it is still empty
  const at = el => {
    const g = document.createRange(); g.selectNodeContents(el)
    const t = g.getClientRects()[0]
    if (t) return t
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el)
    return { left: r.left + parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth), top: r.top + parseFloat(cs.paddingTop) + parseFloat(cs.borderTopWidth) }
  }
  const seen = el => { const r = el.getBoundingClientRect(); return r.top >= 12 && r.bottom <= innerHeight - 12 }
  const y0 = scrollY, ghosts = [], slots = [], plain = fills()
  let moved = false
  try {
    if (!seen(pairs[0].from)) {
      moved = true
      pairs[0].from.scrollIntoView({ behavior: 'smooth', block: 'center' })
      await sleep(750); if (!live()) return false
    }
    for (const p of pairs) if (!p.stay && !await across(p.from, live)) return false // stay: its table is left where the caller scrolled it
    for (const p of pairs) {
      const r = p.rect ?? at(p.from), cs = getComputedStyle(p.from), g = document.createElement('span')
      g.className = 'flyer'
      g.textContent = p.text ?? p.from.textContent.trim()
      Object.assign(g.style, { left: r.left + 'px', top: r.top + 'px', fontFamily: cs.fontFamily, fontSize: cs.fontSize, fontWeight: cs.fontWeight, lineHeight: cs.lineHeight, fontVariantNumeric: cs.fontVariantNumeric, letterSpacing: cs.letterSpacing, ...(g.textContent.length > p.from.textContent.trim().length ? { whiteSpace: 'nowrap' } : { maxWidth: (p.from.clientWidth || Math.ceil(p.from.getBoundingClientRect().width) + 2) + 'px' }) }) // clientWidth is 0 for inline elements
      if (!p.rect && !plain.has(cs.backgroundColor)) { // a highlighted cell: the copy is the whole cell
        const b = p.from.getBoundingClientRect()
        g.classList.add('cell'); g.cell = true
        Object.assign(g.style, { left: b.left + 'px', top: b.top + 'px', width: b.width + 'px', height: b.height + 'px', maxWidth: '', whiteSpace: 'nowrap',
          background: cs.backgroundColor, color: cs.color, padding: room(cs), textAlign: cs.textAlign })
      }
      // a value that stands on one line stays on one line, however close to the edge of the screen it is
      const lines = new Set([...(() => { const q = document.createRange(); q.selectNodeContents(p.from); return q.getClientRects() })()].map(q => Math.round(q.top)))
      if (lines.size <= 1) Object.assign(g.style, { whiteSpace: 'nowrap', maxWidth: 'none' })
      document.body.appendChild(g)
      ghosts.push(g)
    }
    await sleep(60); if (!live()) return false
    ghosts.forEach(g => g.classList.add('up'))
    await sleep(650); if (!live()) return false
    if (moved || home !== undefined) { scrollTo({ top: home ?? y0, behavior: 'smooth' }); await sleep(750); if (!live()) return false }
    // the destination, if it is off the screen or off to the side of its table, is brought into view before the landing
    { const r = pairs[0].to.getBoundingClientRect()
      if (r.top < 12 || r.bottom > innerHeight - 12) { scrollBy({ top: r.top < 12 ? r.top - 16 : r.bottom - innerHeight + 16, behavior: 'smooth' }); await sleep(750); if (!live()) return false } }
    for (const p of pairs) if (!await across(p.to, live)) return false
    // A slot inside a formula, like the x of H(x), grows to the width of the value on its way in, so what
    // follows it (the closing bracket) slides to its final place during the flight and does not jump on landing.
    pairs.forEach((p, i) => {
      if (getComputedStyle(p.to).display !== 'inline' || !p.to.textContent.trim()) return
      const m = p.to.cloneNode(false); m.textContent = ghosts[i].textContent
      Object.assign(m.style, { position: 'fixed', left: '0', top: '0', visibility: 'hidden', whiteSpace: 'nowrap' }) // fixed in a corner of the window: placed where the slot is, in a table scrolled sideways, it would reach past the window and make the page wider
      p.to.parentNode.appendChild(m); const w1 = m.getBoundingClientRect().width; m.remove()
      const w0 = p.to.getBoundingClientRect().width
      if (Math.abs(w1 - w0) < 1) return
      slots.push({ el: p.to, w0, w1 })
      Object.assign(p.to.style, { display: 'inline-block', whiteSpace: 'nowrap', verticalAlign: 'bottom', width: w1 + 'px' }) // final layout, to aim at
    })
    const ends = pairs.map(p => { const r = at(p.to); return { left: r.left, top: r.top } })
    slots.forEach(q => { q.el.style.width = q.w0 + 'px' })
    if (slots.length) void document.body.offsetWidth
    slots.forEach(q => Object.assign(q.el.style, { transition: 'width .65s ease-in-out, color .3s', width: q.w1 + 'px', color: 'transparent' }))
    pairs.forEach((p, i) => {
      const g = ghosts[i]
      if (!g.cell) { Object.assign(g.style, { left: ends[i].left + 'px', top: ends[i].top + 'px' }); return }
      const cs = getComputedStyle(p.to), b = p.to.getBoundingClientRect()
      const look = p.keep ? {} : { background: cs.backgroundColor, color: cs.color }
      if (cs.display !== 'inline' && b.width > 0 && b.height > 0) // into a cell: it takes that cell's place and look
        Object.assign(g.style, { left: b.left + 'px', top: b.top + 'px', width: b.width + 'px', height: b.height + 'px', padding: room(cs) }, look)
      else { // into running text: the fill shrinks away around the value
        const t = document.createRange(); t.selectNodeContents(g); const tb = t.getBoundingClientRect()
        Object.assign(g.style, { left: ends[i].left + 'px', top: ends[i].top + 'px', width: tb.width + 'px', height: tb.height + 'px', padding: '0' }, p.keep ? {} : { background: 'transparent', color: cs.color })
      }
    })
    await sleep(750)
    if (live()) { pairs.forEach(p => p.land?.()); await nextTick() }
    return live()
  } finally {
    ghosts.forEach(g => g.remove())
    // the caller writes the real text next; once that is painted the slot goes back to its natural size
    requestAnimationFrame(() => slots.forEach(q => { for (const k of ['display', 'whiteSpace', 'verticalAlign', 'width', 'transition', 'color']) q.el.style[k] = '' }))
  }
}

// The circumscribe box (see .circ in the styles) around one or more elements together, drawn on top of the page so that
// a scrolling frame around them cannot cut it off. It has the same 5px of room around the content, and removes itself.
// An item may also be a plain rectangle { left, top, right, bottom } in window coordinates, for a part of something.
// the lines an inline element is laid out on: one rectangle per line
const lineRects = el => {
  const out = []
  for (const r of el.getClientRects()) {
    if (r.width < 1) continue
    const o = out.find(q => Math.abs(q.top - r.top) < 3)
    if (o) { o.left = Math.min(o.left, r.left); o.right = Math.max(o.right, r.right); o.bottom = Math.max(o.bottom, r.bottom) }
    else out.push({ left: r.left, top: r.top, right: r.right, bottom: r.bottom })
  }
  return out
}
// Words in a sentence are circumscribed by giving them the class .circ, which draws the box with CSS. That box cannot
// follow words that run over two lines (on a phone), so there the class is marked as split, which switches the CSS box
// off, and the boxes are drawn here, one per line.
if (typeof MutationObserver !== 'undefined') new MutationObserver(ms => {
  for (const m of ms) {
    const e = m.target
    if (!e.classList || e.classList.contains('circbox')) continue
    if (!e.classList.contains('circ')) { delete e.dataset.split; continue }
    if (e.dataset.split || e.closest('.writing') || getComputedStyle(e).display !== 'inline') continue
    const lines = lineRects(e)
    if (lines.length < 2) continue
    e.dataset.split = '1'
    lines.forEach(r => circumscribe(r))
  }
}).observe(document.documentElement, { attributes: true, attributeFilter: ['class'], subtree: true })
let arrived = false // the table has been scrolled to the target already
export function circumscribe(...els) {
  els = els.filter(Boolean)
  if (!els.length || calm() || nav.fast) return
  // a piece of text that runs over more than one line gets a box around each line of it, not one around all of them
  if (els.length === 1 && els[0].getClientRects && getComputedStyle(els[0]).display === 'inline') {
    const lines = lineRects(els[0])
    if (lines.length > 1) { lines.forEach(r => circumscribe(r)); return }
  }
  // what is pointed at is brought into view first: its table is scrolled sideways to it, and the page up or down
  const first = els.find(e => e.getBoundingClientRect)
  if (first) {
    // sideways it is scrolled to, not jumped to: the box is drawn once the table has arrived
    const m = !arrived && sideways(first)
    if (m) { m.f.scrollTo({ left: m.want, behavior: 'smooth' }); setTimeout(() => { arrived = true; try { circumscribe(...els) } finally { arrived = false } }, 520); return }
    const q = els.filter(e => e.getBoundingClientRect).map(e => e.getBoundingClientRect())
    const top = Math.min(...q.map(r => r.top)), bottom = Math.max(...q.map(r => r.bottom))
    if (bottom - top < innerHeight - 40 && (top < 12 || bottom > innerHeight - 12)) scrollBy({ top: top < 12 ? top - 16 : bottom - innerHeight + 16, behavior: 'smooth' }) // the box is fixed to the page, so it goes along
  }
  // measured from the filled part of each element, inside its borders: a table cell carries its border on some sides
  // only, and counting it would leave the box closer to the fill on one side than on the other
  const rs = els.map(e => {
    if (!e.getBoundingClientRect) return e
    const r = e.getBoundingClientRect(), cs = getComputedStyle(e), w = k => parseFloat(cs[k]) || 0
    return { left: r.left + w('borderLeftWidth'), top: r.top + w('borderTopWidth'), right: r.right - w('borderRightWidth'), bottom: r.bottom - w('borderBottomWidth') }
  })
  let l = Math.min(...rs.map(r => r.left)), r = Math.max(...rs.map(r => r.right))
  const t = Math.min(...rs.map(r => r.top)), b = Math.max(...rs.map(r => r.bottom))
  // The box stops at the sides of the scrolling frame its target is in, and of the window: what is scrolled out of sight
  // gets no box, and a box reaching past the window would make the whole page wider for as long as it is there.
  const f = first && frame(first)
  if (f) { const q = f.getBoundingClientRect(), fl = q.left + f.clientLeft; l = Math.max(l, fl + 5); r = Math.min(r, fl + f.clientWidth - 5) }
  l = Math.max(l, 7); r = Math.min(r, document.documentElement.clientWidth - 7)
  const box = document.createElement('div')
  box.className = 'circbox'; box.setAttribute('aria-hidden', 'true')
  Object.assign(box.style, { left: l - 5 + scrollX + 'px', top: t - 5 + scrollY + 'px', width: r - l + 10 + 'px', height: b - t + 10 + 'px' })
  document.body.appendChild(box)
  setTimeout(() => box.remove(), 1100)
}

// Refs inside v-for come back as arrays: this gives the element either way.
export const el = r => r.value?.[0] ?? r.value
export const rndHex = n => Array.from(crypto.getRandomValues(new Uint8Array(Math.ceil(n / 2))), x => x.toString(16).padStart(2, '0')).join('').slice(0, n)

// A value "being computed": random digits first, then the real ones lock in from the left.
export async function settle(set, target, live, tail = '') {
  const n = target.length, per = Math.max(2, Math.ceil(n / 16))
  for (let t = 0; t < 8; t++) { set(rndHex(n) + tail); await sleep(60); if (!live()) return false }
  for (let k = per; k < n + per; k += per) { set(target.slice(0, k) + rndHex(Math.max(0, n - k)) + tail); await sleep(45); if (!live()) return false }
  set(target + tail)
  return live()
}

// Lifts a copy of a whole block off the page, scrolls back to where the page was, and sets the copy down on
// `to`. With `fade` the copy keeps its own shape and dissolves into the target; otherwise it takes its shape.
let ghost = null
const chips = new Set() // single cells in flight, see liftCells
export const dropGhost = () => { ghost?.remove(); ghost = null; chips.forEach(c => c.remove()); chips.clear() }
export async function lift(from, to, live, landed, fade = false) {
  if (!from || !to) { landed(); return live() }
  const y0 = scrollY
  try {
    if (from.classList.contains('scroll')) from.scrollTop = 0
    from.scrollIntoView({ behavior: 'smooth', block: 'center' })
    await sleep(800); if (!live()) return false
    const r = from.getBoundingClientRect()
    ghost = from.cloneNode(true)
    ghost.removeAttribute('tabindex')
    ghost.setAttribute('aria-hidden', 'true')
    ghost.className = from.className.replace('scroll', '') + ' ghost'
    Object.assign(ghost.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' })
    document.body.appendChild(ghost)
    await sleep(60); if (!live()) return false
    ghost.classList.add('up') // lifts off the page
    await sleep(800); if (!live()) return false
    scrollTo({ top: y0, behavior: 'smooth' })
    await sleep(800); if (!live()) return false
    const t = to.getBoundingClientRect()
    Object.assign(ghost.style, { left: t.left + 'px', top: t.top + 'px' }, fade ? {} : { width: t.width + 'px', height: t.height + 'px' })
    await sleep(700); if (!live()) return false
    landed()
    ghost.classList.remove('up')
    if (fade) ghost.style.opacity = 0
    await sleep(fade ? 400 : 250)
    return live()
  } finally {
    dropGhost()
  }
}

// Lifts single items off the page as chips, lines them up in one column, then carries them to the cells
// `slot(row)` gives in the box `to`. `srcs` = [{ el, row }]; `view` is what to scroll to first.
// stack: the items sit side by side (a row of digits), so the column is built by stacking them downwards.
// home: the scroll position to carry them to, when the page is not there now (it went up to the source earlier).
async function liftChips(view, srcs, to, slot, live, landed, stack = false, keep = Infinity, more = false, home) {
  if (!view || !to || !srcs.length) { landed(); return live() }
  const y0 = home ?? scrollY
  try {
    view.scrollIntoView({ behavior: 'smooth', block: 'center' })
    await sleep(800); if (!live()) return false
    if (!await across(srcs[0].el, live)) return false // a table wider than its frame is scrolled sideways to what is lifted
    const made = srcs.map(({ el, row }) => {
      const r = el.getBoundingClientRect(), c = document.createElement('div'), cs = getComputedStyle(el)
      c.className = 'ghost chip'; c.textContent = el.textContent; c.setAttribute('aria-hidden', 'true')
      Object.assign(c.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', background: cs.backgroundColor, textAlign: cs.textAlign,
        fontFamily: cs.fontFamily, fontSize: cs.fontSize, fontWeight: cs.fontWeight, lineHeight: cs.lineHeight, color: cs.color, padding: cs.padding })
      document.body.appendChild(c); chips.add(c)
      return { c, row, r }
    })
    // the column stands for a longer list: one extra box, "…", sits after its last value for the trip.
    // From a table it is there from the start, under the last cell; from a grid it is part of the column as that forms.
    const last = made[Math.min(keep, made.length) - 1]
    let dots = null
    if (last && (more || made.length > keep)) {
      dots = last.c.cloneNode(false); dots.textContent = '…'
      const below = made.length > 1 ? made[1].r.top - made[0].r.top : last.r.height
      Object.assign(dots.style, { textAlign: 'center', zIndex: 41 }, stack ? { opacity: 0 } : { top: last.r.top + below + 'px' })
      document.body.appendChild(dots); chips.add(dots)
    }
    await sleep(60); if (!live()) return false
    made.forEach(m => m.c.classList.add('up')) // they lift off the page
    if (dots && !stack) dots.classList.add('up')
    await sleep(900); if (!live()) return false
    const xs = made.map(m => m.r.left), x = Math.min(...xs)
    if (stack) { // a row of items turns into a column, top to bottom
      // the column already has the shape of the one it is going to: same cell size, same distance between rows
      const top = Math.min(...made.map(m => m.r.top)), cell = slot(0)?.getBoundingClientRect(), next = slot(1)?.getBoundingClientRect()
      const w = cell?.width ?? made[0].r.width, h = cell?.height ?? made[0].r.height, pitch = cell && next ? next.top - cell.top : h + 3
      // in the same move the column is cut to the rows the table shows: the rest fold in behind the last one and fade
      made.forEach((m, k) => Object.assign(m.c.style, { left: x + 'px', top: top + Math.min(k, keep - 1) * pitch + 'px', width: w + 'px', height: h + 'px', lineHeight: h - 3 + 'px', padding: '0' }, k >= keep ? { opacity: 0, zIndex: 39 } : {}))
      if (dots) { dots.classList.add('up'); Object.assign(dots.style, { left: x + 'px', top: top + Math.min(keep, made.length) * pitch + 'px', width: w + 'px', height: h + 'px', lineHeight: h - 3 + 'px', padding: '0', opacity: 1 }) }
      await sleep(900); if (!live()) return false
    } else if (xs.some(v => v !== x)) { // spread over several columns: bring them into one
      made.forEach(m => { m.c.style.left = x + 'px' })
      if (dots) dots.style.left = x + 'px'
      await sleep(900); if (!live()) return false
    }
    scrollTo({ top: y0, behavior: 'smooth' })
    await sleep(800); if (!live()) return false
    { const s0 = slot(made[0].row); if (s0 && !await across(s0, live)) return false } // and the table it lands in, to the column it lands in
    const tb = to.getBoundingClientRect()
    made.forEach(m => {
      const t = slot(m.row)?.getBoundingClientRect()
      if (!t || t.bottom > tb.bottom + 1) { m.c.style.opacity = 0; return }
      Object.assign(m.c.style, { left: t.left + 'px', top: t.top + 'px', width: t.width + 'px', height: t.height + 'px' })
    })
    if (dots) { // it travels along, one row below the last value, and goes when the column lands
      const t = slot(last.row)?.getBoundingClientRect(), n = slot(last.row + 1)?.getBoundingClientRect()
      if (t) Object.assign(dots.style, { left: t.left + 'px', top: (n ? n.top : t.bottom) + 'px', width: t.width + 'px', height: t.height + 'px' })
    }
    await sleep(750); if (!live()) return false
    landed()
    if (dots) { dots.classList.remove('up'); dots.style.opacity = 0 }
    made.forEach(m => { m.c.classList.remove('up'); m.c.style.opacity = 0 })
    await sleep(400)
    return live()
  } finally {
    dropGhost()
  }
}
// Some cells of a table (`pick`: a selector inside the scrolling box `from`), for the rows in view.
export function liftCells(from, pick, to, slot, live, landed) {
  if (!from) { landed(); return live() }
  from.scrollTop = 0
  const top = from.querySelector('thead')?.offsetHeight ?? 0, srcs = []
  ;[...from.querySelectorAll('tbody tr')].forEach((tr, row) => {
    const el = tr.querySelector(pick)
    if (el && tr.offsetTop >= top && tr.offsetTop + tr.offsetHeight <= from.clientHeight + 1) srcs.push({ el, row })
  })
  return liftChips(from, srcs, to, slot, live, landed, false, Infinity, from.querySelectorAll('tbody tr').length > srcs.length)
}
// A whole grid of boxes (digits, bits): every one lifts, they turn into a column shaped like the table's, and
// the column lands in the table `to`. While turning, the column is trimmed to the rows the table shows.
export function liftRow(grid, items, to, slot, live, landed, home) {
  if (!to) { landed(); return live() }
  to.scrollTop = 0
  const head = to.querySelector('thead')?.offsetHeight ?? 0 // how many rows the table shows without scrolling
  const keep = [...to.querySelectorAll('tbody tr')].filter(tr => tr.offsetTop >= head && tr.offsetTop + tr.offsetHeight <= to.clientHeight + 1).length
  return liftChips(grid, [...items].map((el, row) => ({ el, row })), to, slot, live, landed, true, keep || Infinity, false, home)
}

// The explanation bar of a step: one sentence at a time, each waiting for "Gotcha", plus the reader's turn.
// t.k names the sentence being shown; the page's template decides what each name says.
// Indicate (after Manim's): the elements grow a little and come back, to say "these". No change of colour.
export function indicate(...els) {
  if (calm() || nav.fast) return
  // a scrolling box around them must not answer the growth with scrollbars: its table is cut off at its own edges while they grow
  const boxes = new Set(els.map(el => el?.closest('.scroll')).filter(Boolean))
  boxes.forEach(b => b.classList.add('still'))
  setTimeout(() => boxes.forEach(b => b.classList.remove('still')), 1100)
  for (const el of els) {
    if (!el) continue
    el.classList.remove('indicate'); void el.offsetWidth; el.classList.add('indicate')
    setTimeout(() => el.classList.remove('indicate'), 1050)
  }
}
export const READ = 1500  // the least time to read a sentence before anything is pointed out in it
// Reading time follows the length of what there is to read: a long sentence gets longer.
export const reading = n => Math.max(READ, n * 42)
// what the step's bar says now
export function barText() {
  const ps = [...document.querySelectorAll('.pipe .gotcha > p')].filter(p => p.getClientRects().length && p.textContent.trim())
  return ps.at(-1)?.textContent.trim() ?? ''
}
// Waits while the bar's sentence is read. had: when the sentence only grew, the length it had before, so that only
// the new part is timed.
export async function read(had = 0) {
  await nextTick()
  await sleep(reading(barText().length - had))
}
// The sentence is written out first; the reading time starts once it is all there.
export async function readBar(live) {
  await nextTick()
  for (let i = 0; i < 40 && document.querySelector('.pipe .gotcha > p.writing'); i++) { await sleep(80); if (!live()) return false }
  await read()
  return live()
}
export const POINT = 1100 // one circumscribe, and a short rest after it
export function useTalk() {
  const t = reactive({ k: null, wait: false, quiz: false, wrong: null })
  let res = null
  // Pointing out what a sentence talks about. A value in the sentence marked <b data-at="selector"> is, once the
  // sentence has been written and read, circumscribed where it stands in the bar, and then the thing it refers to is
  // circumscribed on the page: whatever the selector finds inside the same step (one box around all of it; data-nth
  // picks a single match; a leading ^ looks in the whole card). One value after another, in the order they are written.
  // Resolves false if the sentence was replaced or the step left meanwhile.
  async function point(k, live) {
    const on = () => live() && t.k === k
    await nextTick()
    const bs = [...document.querySelectorAll('.pipe .gotcha > p:not(.writing) b[data-at]')].filter(b => b.getClientRects().length)
    if (!bs.length || calm() || nav.fast) return on()
    await read(); if (!on()) return false
    for (const b of bs) {
      if (!b.isConnected) continue
      circumscribe(b)
      await sleep(POINT); if (!on()) return false
      const wide = b.dataset.at.startsWith('^'), scope = b.closest(wide ? '.card' : '.pipe > li')
      let els = [...(scope?.querySelectorAll(wide ? b.dataset.at.slice(1) : b.dataset.at) ?? [])].filter(e => e.getClientRects().length)
      if (b.dataset.nth !== undefined) els = [els[+b.dataset.nth]]
      if (!els.filter(Boolean).length) continue
      circumscribe(...els)
      await sleep(POINT); if (!on()) return false
    }
    return on()
  }
  const handed = new Set() // the reader's turns the character has already announced
  return {
    t,
    // resolves once the sentence's values have been pointed out, for a caller that has to wait for that before moving a table
    say(k) { t.k = k; return k ? point(k, () => true) : Promise.resolve(true) },
    // the "Gotcha" comes once the sentence's values have been pointed out
    async ask(k, live) { t.k = k; if (!await point(k, live)) return false; t.wait = true; bringUp('.pipe .gotcha .btn:not(.hid)'); await halt(r => { res = r }); t.wait = false; return live() },
    // the "Gotcha" for the sentence that is already up, once what it announced has been done
    async hold(live) { t.wait = true; bringUp('.pipe .gotcha .btn:not(.hid)'); await halt(r => { res = r }); t.wait = false; return live() },
    go() { res?.() },
    // The reader's turn. The first time (per `id`, for a page with several) the character says so, over an empty bar; then the bar asks.
    async pick(k, live, id = k) {
      if (!handed.has(id)) { handed.add(id); t.k = null; await say(TURN); if (!live()) return false }
      t.k = k; t.wrong = null; t.quiz = true; bringUp('.pipe .gotcha > p:not(.writing)'); point(k, live); await halt(r => { res = r }); t.quiz = false; return live()
    },
    answer(ok, v) { if (!t.quiz) return; if (ok) res?.(); else t.wrong = v },
    stop() { t.k = null; t.wait = t.quiz = false; t.wrong = null; res?.() },
  }
}

// A table wider than its box (on a phone): before it is filled (with its first row in) it is shown across, from its left end to its right
// end and back, so the reader knows there are more columns than fit.
const swept = new WeakSet() // the tables shown across already
let panning = Promise.resolve() // the pan that is running, if any: copies and boxes wait for it
export async function sweep(box, live) {
  const far = box ? box.scrollWidth - box.clientWidth : 0
  if (far < 8 || swept.has(box) || nav.fast || calm()) return live()
  swept.add(box)
  const ms = Math.min(1400, 500 + far * 2)
  panning = (async () => {
    box.scrollTo({ left: far, behavior: 'smooth' }); await sleep(ms + 300); if (!live()) return
    box.scrollTo({ left: 0, behavior: 'smooth' }); await sleep(ms)
  })()
  await panning
  return live()
}
// The same for any table that appears wider than its frame, or grows wider than it, wherever on the site: it is shown
// across once, as soon as it is on screen and nothing else is moving it. A table that is emptied again gets it again.
if (typeof document !== 'undefined') setInterval(() => {
  for (const box of document.querySelectorAll('.lamwrap.scroll')) {
    if (box.scrollWidth - box.clientWidth < 8) { swept.delete(box); continue }
    if (swept.has(box) || box.scrollLeft > 2 || document.querySelector('.flyer')) continue
    const r = box.getBoundingClientRect()
    if (r.height > 0 && r.top < innerHeight - 60 && r.bottom > 60) sweep(box, () => true)
  }
}, 400)
// Fills a scrolling table row by row: set(i) says how many rows are shown, set(null) that all are.
export async function fillRows(box, set, from, to, live) {
  const trs = box?.querySelectorAll('tbody tr') ?? []
  for (let i = from; i <= to; i++) {
    set(i)
    // an empty table is no wider than its frame: its width is known once the first row is in, so it is shown across then
    if (i === from) { await nextTick(); if (!await sweep(box, live)) return false }
    const tr = trs[i - 1]
    if (tr) box.scrollTop = Math.max(0, tr.offsetTop + tr.offsetHeight - box.clientHeight + (box.querySelector(':scope > .hbar')?.offsetHeight ?? 0)) // above our own bottom bar, if there is one
    await sleep(i <= 8 ? 110 : 28); if (!live()) return false
  }
  set(null)
  await sleep(500); if (!live()) return false
  box?.scrollTo({ top: 0, behavior: 'smooth' })
  return true
}

// A cell that computes its value in view: it starts as the call fn(hold), the argument is carried in from
// `from`, and then it resolves into `target`. The cell renders c.at / c.fn / c.arg and c.tmp[id].
export function useCalc() {
  const c = reactive({ at: null, fn: '', arg: '', args: [], tmp: {} })
  // hold / from / text may each be one value or a list, for a call with several arguments
  // point: once the call is written in its cell, a box is drawn around it before the argument is carried in
  async function run({ id, fn, hold, from, text, target, tail = '', live, before = 800, after = 700, point = false }) {
    const holds = [].concat(hold), froms = [].concat(from), texts = [].concat(text)
    c.at = id; c.fn = fn; c.args = holds.slice(); c.arg = holds[0]
    if (point) {
      await nextTick()
      await sleep(400); if (!live()) return false
      circumscribe(document.querySelector('.calcslot')?.parentElement)
      await sleep(POINT); if (!live()) return false
    } else { await sleep(before); if (!live()) return false }
    await nextTick()
    const slots = document.querySelectorAll('.calcslot')
    if (!await carry(froms.map((f, i) => ({ from: f, to: slots[i], text: texts[i] })), live)) return false
    c.args = texts.slice(); c.arg = texts[0]
    await sleep(after); if (!live()) return false
    c.at = null
    return settle(v => { c.tmp[id] = v }, target, live, tail)
  }
  return { c, run, clear() { c.at = null; c.tmp = {} } }
}
