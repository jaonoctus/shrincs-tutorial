// A table wider than its frame gets a scrollbar along its bottom. Desktop browsers draw one (styled in the styles);
// phones draw none that stays, so there this adds one of our own: a strip that sticks to the bottom of the frame,
// with a thumb showing which part of the table is in view. It only shows the position; the table is moved by swiping.
function sync(f) {
  const over = f.scrollWidth - f.clientWidth
  const native = f.offsetHeight - f.clientHeight - f.clientTop * 2 > 6 // the browser's own bar takes room: nothing to add
  let bar = f.querySelector(':scope > .hbar')
  if (over < 8 || native) { bar?.remove(); return }
  if (!bar) { bar = document.createElement('div'); bar.className = 'hbar'; bar.setAttribute('aria-hidden', 'true'); bar.appendChild(document.createElement('i')); f.appendChild(bar) }
  const w = f.clientWidth, thumb = Math.max(24, w * w / f.scrollWidth)
  bar.style.width = w + 'px'
  Object.assign(bar.firstChild.style, { width: thumb + 'px', transform: `translateX(${(w - thumb) * f.scrollLeft / over}px)` })
}
const all = () => document.querySelectorAll('.lamwrap.scroll').forEach(sync)
if (typeof document !== 'undefined') {
  document.addEventListener('scroll', e => { if (e.target?.classList?.contains('lamwrap')) sync(e.target) }, true)
  setInterval(all, 500)
  addEventListener('resize', all)
}
