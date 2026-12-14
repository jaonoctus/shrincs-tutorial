// A box that waits for the reader to type. With a keyboard it takes the focus, so typing can start at once. On a touch
// screen it does not (that would open the on-screen keyboard over the page before the reader asked for it): the page
// scrolls just far enough for the box to be on screen, and the reader taps it when ready.
const TOUCH = typeof matchMedia !== 'undefined' && matchMedia('(hover: none)').matches
export function invite(i) {
  if (!i) return
  if (!TOUCH) { i.focus({ preventScroll: true }); return }
  const r = i.getBoundingClientRect()
  if (r.top >= 12 && r.bottom <= innerHeight - 12) return
  scrollBy({ top: r.top < 12 ? r.top - 16 : r.bottom - innerHeight + 16, behavior: 'smooth' })
}
