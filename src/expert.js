import { watchEffect } from 'vue'
import { expert, current } from './nav.js'
import { skip, back, reopen, guide } from './guide.js'
// Expert mode's keys. Right: one animation forward. Left: one back.
// Back: the character's previous line; or the step's previous stop; or, from a page that has not been started, its opening lines again.
// Forward means, in this order: the character's line is cut short; a step that waits for the reader goes on; a step that is
// moving jumps to its next stop; otherwise the next thing on the page is pressed (a "Gotcha", or the next step's button).
const pressNext = () => (document.querySelector('.gotcha .btn:not(.hid):not([disabled])') ?? document.querySelector('.pipe li.next .steph .btn.on:not([disabled])'))?.click()
addEventListener('keydown', e => {
  if (guide.over) return // the Game Over screen is up
  if (!expert.on || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return
  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
  // in a text box the keys move the cursor first: right navigates only from the end of the text, left only when there is
  // nothing to move through (the box is empty or locked)
  const box = e.target.closest?.('input, textarea, select, [contenteditable]')
  if (box) {
    const free = e.key === 'ArrowRight' ? box.selectionStart === box.value?.length && box.selectionEnd === box.selectionStart : box.readOnly || !box.value
    if (!free) return
  }
  const page = current()
  if (!page && !guide.here && location.hash.length < 2) return // the home screen
  e.preventDefault()
  if (e.key === 'ArrowRight') { if (!skip() && !page?.fwd()) pressNext() }
  else if (!back() && !page?.back()) reopen()
})
// the page knows, for its styles
watchEffect(() => { document.documentElement.toggleAttribute('data-expert', expert.on) })
