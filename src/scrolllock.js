// While a step's animation runs, the reader cannot scroll the page: the animation scrolls it itself, lifts values
// from one place and sets them down in another, and a scroll in between would break what it is showing.
// The hold ends when the animation finishes. It covers the moments where the animation waits for a click.
// In expert mode there is no hold at all.
// Only the reader's own scrolling is stopped (wheel, touch, keys); the page can still be scrolled by code.
import { expert } from './nav.js'
const holds = new Set()
const KEYS = new Set([' ', 'PageUp', 'PageDown', 'Home', 'End', 'ArrowUp', 'ArrowDown'])
// What an animation may be waiting on. If it is waiting and none of these is on screen, scrolling is let through, so the reader is never stuck.
const AWAITED = '.gotcha .btn:not(:disabled):not(.hid), .choice'
const seen = el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.top < innerHeight }
function stuck() {
  const w = [...document.querySelectorAll(AWAITED)].filter(el => el.getClientRects().length)
  return w.length > 0 && !w.some(seen)
}
function block(e) {
  if (!holds.size || expert.on) return // in expert mode the page can be scrolled at any time
  if (e.type === 'keydown') {
    if (!KEYS.has(e.key) || e.target.closest?.('button, a, input, textarea, select, [contenteditable]')) return // keys keep working on controls
  }
  if (stuck()) return
  e.preventDefault()
}
// Switched off: the reader may scroll the page at any time, on any device. Set LOCK to true to hold it again.
const LOCK = false
if (LOCK && typeof window !== 'undefined') {
  addEventListener('wheel', block, { passive: false })
  addEventListener('touchmove', block, { passive: false })
  addEventListener('keydown', block)
}
// Hold the page still. Returns the function that lets it go (safe to call more than once).
export function holdScroll() {
  const h = {}
  holds.add(h)
  return () => holds.delete(h)
}
// Let go of everything, for when the page is left or reset.
export const freeScroll = () => holds.clear()
export const scrollHeld = () => holds.size > 0
