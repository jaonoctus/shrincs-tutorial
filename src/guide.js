import { reactive } from 'vue'
import { nav } from './nav.js'
// The guide: the author's character, floating in a corner of the page while it has something to say.
// here: the character is on the page. typing: the small "..." bubble is in front of its mouth, before it speaks.
// text: the line being said. lines: what it has said since it arrived, the newest last (they pile up over its head, as chat does in Habbo).
// talking: the mouth is moving (only once the text is up).
// over: the "Game Over" screen is up (the easter egg's ending).
// greeted: the opening chat has been through once (while the page stays loaded).
// center: it stands in the middle of the window, not in the corner. stage: the page is cleared for it (only header and footer stay).
export const guide = reactive({ here: false, typing: false, text: null, lines: [], talking: false, greeted: false, center: false, stage: false, over: false })
let done = null, timers = [], n = 0
// Expert mode moves through the lines by hand (see skip, back, reopen).
let quick = false // the next line is up at once: the character does not stand alone first, and there is no "..."
let now = null    // puts the line that is about to be said up right away, while it is still being waited for
let run = null    // the chat in progress: which of its lines is up
let again = null  // brings back the chat that last ended, at its last line
addEventListener('hashchange', () => { again = null })
const KEEP = 3 // lines kept in the pile
const later = (fn, ms) => timers.push(setTimeout(fn, ms))
const stop = () => { timers.forEach(clearTimeout); timers = [] }
const ALONE = 600 // on arrival the character first stands there by itself,
const TYPING = 1100 // then shows the "..." bubble for this long (before every line, also the later ones of a run),
const BEAT = 150 // and after a short beat with nothing, the line is there
// How long a line stays up: time to notice the bubble, plus reading time for its length.
// 75 ms a character is about 13 characters a second, the slow end of what subtitles use, so nobody has to rush.
const hold = text => 2000 + text.length * 75
// Say a line. It stays for a while and then makes way by itself; there is nothing to press.
// Resolves true when its time is up, false if something silenced it first.
let saying = null // the line being said, or said last
export function say(text, center = false) {
  if (nav.fast && nav.pass > 0) return Promise.resolve(true) // while a page is being skipped through, nothing is said
  // an animation cut short by hand stops at the next line that is said: it is up at once
  if (nav.fast) { nav.fast = false; nav.chain = false; quick = true }
  stop(); done?.(false); done = null; now = null; saying = text
  const fresh = !guide.here
  if (fresh) guide.center = center // decided on arrival, and kept while it fades out
  guide.here = true
  if (fresh) { guide.text = null; guide.lines = []; guide.talking = false }
  guide.typing = false
  return new Promise(r => {
    done = r
    const speak = () => {
      guide.typing = false; guide.text = text; guide.talking = true
      // gone back to (expert mode): the line is still there in the pile, so it is not put up a second time
      if (guide.lines.at(-1)?.text !== text) guide.lines = [...guide.lines, { id: ++n, text }].slice(-KEEP)
      later(() => { guide.talking = false }, Math.min(hold(text) - 600, 500 + text.length * 40)) // the mouth stops; the line stays to be read
      later(() => {
        done = null; r(true)
        // gone a moment later, and only if nothing new was said: in a run of lines the character never leaves between them
        setTimeout(() => { if (!done) leave() }, 0)
      }, hold(text))
    }
    if (quick) { quick = false; speak(); return }
    now = () => { stop(); now = null; speak() }
    const t = fresh ? ALONE : 0
    later(() => { guide.typing = true }, t); later(() => { guide.typing = false }, t + TYPING); later(() => { now = null; speak() }, t + TYPING + BEAT)
  })
}
// force: at once, also in the middle of the easter egg (the page is being left, or the reader is navigating by hand)
function leave(force = false) {
  if (!force && Date.now() < staying) { setTimeout(() => { if (!done) leave() }, staying - Date.now() + 20); return }
  staying = 0
  guide.here = false; guide.typing = false; guide.text = null; guide.lines = []; guide.talking = false
}
// The easter egg: the first time the character is clicked since the page was loaded, it has two things to say about it. They are added
// to the pile of bubbles on top of whatever it has said so far; it stays until both have been read.
let staying = 0 // the character does not leave before this time
let poked = false // not remembered: after a refresh the first click counts again
export function poke() {
  if (poked || !guide.here) return
  poked = true
  rage("DON'T TOUCH ME, *bobba*!")
}
// The other way to get there: trying to hurry a line along (Return, Space, or a click on a bubble or on an empty part
// of the page). That one is not only the first time.
const HURRY = false // switched off for now: hurrying a line does nothing
function hurried() {
  if (!HURRY || !done || guide.over || !guide.here) return false
  rage('Why so anxious? *bobba*', 'The hashes are not going anywhere.')
  return true
}
export const IRIS = 2700 // how long the circle takes to close on the character, its stop included
let raging = false // it is already having its say: nothing more is added until the game is over
function rage(...said) { // what it says, one line after the other; then the game is over
  if (raging) return
  raging = true
  // each of the two is spoken: the mouth moves for as long as it does on any line of that length
  let mouth = 0
  const add = text => {
    if (!guide.here) return
    guide.lines = [...guide.lines, { id: ++n, text }].slice(-KEEP)
    guide.talking = true
    clearTimeout(mouth); mouth = setTimeout(() => { guide.talking = false }, 500 + text.length * 40)
  }
  // each line gets the time to be read before the next one comes
  const at = []; let t = 0
  for (const text of said) { at.push(t); t += 1500 + Math.max(0, text.length - 24) * 45 }
  const end = t + 1600
  staying = Date.now() + end + IRIS + 1000 // it is still there while the circle closes on it (see GameOver.vue)
  // In the middle of a conversation, that is the end of it for now: nothing more is typed. The conversation stays
  // open behind the Game Over screen, so the page does not go on, and "Retry" starts it again from its first line.
  if (done) {
    stop(); now = null; guide.typing = false; guide.talking = false
    egg = { d: done, r: run, text: saying }
  }
  said.forEach((text, i) => { if (i) setTimeout(() => add(text), at[i]); else add(text) })
  setTimeout(() => { raging = false; guide.over = true }, end) // and then the game is over
}
// The circle has closed: the character goes, unseen.
export const closed = () => leave(true)
let egg = null // the conversation that was cut short by the easter egg
// "Retry" on the Game Over screen: back to the first thing the character was saying.
export function retry() {
  guide.over = false
  const e = egg; egg = null
  if (!e || done !== e.d) return
  done = null
  if (e.r && run === e.r) { e.r.i = 0; e.d('again') } // the chat's own loop says its first line again
  else say(e.text).then(e.d) // a single line: said again, and whoever waited for it hears how it ended
}
// One step forward by hand. A line that is still on its way is up at once; a line that is up makes way, and what
// follows it (the next line, or the page) comes right away. False if nothing was being said.
export function skip() {
  if (!done) return false
  if (now) { now(); return true }
  stop(); const d = done; done = null; quick = true; d(true)
  setTimeout(() => { quick = false; if (!done) leave() }, 0)
  return true
}
// Moves on from the line that is up: it makes way, and the next one starts the usual way, with its "..." first.
// Nothing happens while a line is still on its way. False if there was no line to move on from.
export function next() {
  if (!done || now || guide.over || !guide.text) return false
  stop(); guide.talking = false
  const d = done; done = null; d(true)
  setTimeout(() => { if (!done) leave() }, 0)
  return true
}
// A line cannot be hurried along by the reader: trying to (see hurried) ends the game. A click counts on a bubble or
// on any empty part of the page, but not on the character itself (that is its other joke) and not on anything that
// is there to be pressed or typed in.
addEventListener('click', e => {
  if (e.target.closest?.('.guide .body, button, a, input, textarea, select, label, [contenteditable], [role="button"], .over')) return
  hurried()
})
addEventListener('keydown', e => {
  if ((e.key !== 'Enter' && e.key !== ' ') || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
  if (e.target.closest?.('input, textarea, select, button, a, [contenteditable]')) return // the key belongs to that control
  if (hurried()) e.preventDefault()
})
// One step back by hand: the line that is up goes, and the one before it is said again. False if there is no line before
// it to go back to (nothing is being said, or it is the first line): then it is for the page to go back.
export function back() {
  if (!done || !run || run.i === 0) return false
  const up = !now
  stop(); now = null
  if (up) guide.lines = guide.lines.slice(0, -1) // the line before it stays where it is and becomes the current one again
  const d = done; done = null; quick = true; d('back')
  setTimeout(() => { quick = false; if (!done) leave() }, 0)
  return true
}
// One step back from the page a chat led to: the chat is there again, at its last line. False if there is none to bring back.
export function reopen() {
  if (!again || guide.here) return false
  const f = again; again = null; quick = true
  f()
  return true
}
export function hush() { stop(); const d = done; done = null; now = null; run = null; leave(true); d?.(false) }
// A page's asides: tell(key, ...lines) says them once, for as long as the page stays loaded.
// What the character says when it hands a step over to the reader, on every page that has such a moment.
export const TURN = 'Your turn!'

export function useAsides() {
  const told = new Set()
  return (key, ...lines) => { if (told.has(key)) return Promise.resolve(false); told.add(key); return chat(lines) }
}
// Several lines, one after another. from: the line to start at. reopen(from): the caller's way of starting this chat again
// at a given line, with everything around it as it was (the page held back...); it makes the chat one that can be gone back into.
export async function chat(lines, center = false, { from = 0, reopen } = {}) {
  const me = run = { i: from }
  again = null
  while (me.i < lines.length) {
    const r = await say(lines[me.i], center)
    if (run !== me || r === false) { if (run === me) run = null; return false }
    if (r === 'again') continue // started over (the easter egg's Retry): me.i has been set
    if (r === 'back') me.i = Math.max(0, me.i - 1); else me.i++
  }
  run = null
  again = reopen ? () => reopen(lines.length - 1) : null
  return true
}
