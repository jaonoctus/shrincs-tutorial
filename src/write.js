// v-write, for an explanation bar: whenever its sentence changes, the new text is written out letter by letter, each letter
// drawn as an outline first and then filled in (after Manim's Write). When a sentence only grows, the part that was already
// there stays and only the addition is written.
//
// The sentence itself belongs to Vue and is left untouched. It is made invisible while a copy of it, laid exactly on top,
// plays the animation; the copy is then removed. So the bar never changes size and screen readers get the real text.
const PER = 14   // ms from one letter to the next...
const MAX = 1100 // ...made shorter for a long sentence, so the whole of it takes no longer than this
const CH = 300   // ms one letter takes: outline, then fill

const state = new WeakMap()

function clear(st) {
  clearTimeout(st.timer)
  st.copy?.remove(); st.copy = null
  if (st.p) st.p.style.opacity = ''
  st.p = null
}

function run(box, st) {
  const p = box.querySelector(':scope > p'), text = p ? p.textContent : ''
  if (text === st.text) return
  // Words that get pointed out together (the spans of a sentence) are kept on one line, see the styles. A group that is
  // wider than the bar itself cannot be, so that one is allowed to break after all.
  if (p) for (const sp of p.querySelectorAll('span')) {
    sp.style.whiteSpace = ''
    if (sp.getBoundingClientRect().width > p.clientWidth) sp.style.whiteSpace = 'normal'
  }
  // what was there before stays only if the new sentence continues it
  const old = st.text.replace(/[.\s ]+$/, '')
  const keep = old && text.length > old.length && text.startsWith(old) ? old.length : 0
  st.text = text
  clear(st)
  if (!p || !text.trim() || matchMedia('(prefers-reduced-motion: reduce)').matches) return

  const copy = p.cloneNode(true)
  const per = Math.min(PER, MAX / Math.max(1, text.length - keep))
  const nodes = [], walk = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT)
  while (walk.nextNode()) nodes.push(walk.currentNode)
  let at = 0
  for (const node of nodes) {
    const start = at, s = node.data, frag = document.createDocumentFragment()
    at += s.length
    if (start + s.length <= keep) continue
    const kept = Math.max(0, keep - start)
    if (kept) frag.append(s.slice(0, kept))
    for (let i = kept; i < s.length; i++) {
      if (/\s/.test(s[i])) { frag.append(s[i]); continue }
      const ch = document.createElement('span')
      ch.className = 'ch'; ch.textContent = s[i]; ch.style.setProperty('--d', `${Math.round((start + i - keep) * per)}ms`)
      frag.append(ch)
    }
    // a highlighted value's box comes in with its first letter
    const b = node.parentElement.closest('b')
    if (b && copy.contains(b) && !b.classList.contains('wb') && start >= keep) { b.classList.add('wb'); b.style.setProperty('--d', `${Math.round((start - keep) * per)}ms`) }
    node.replaceWith(frag)
  }
  copy.querySelectorAll('.circ').forEach(e => e.classList.remove('circ'))
  copy.classList.add('writing'); copy.setAttribute('aria-hidden', 'true')
  Object.assign(copy.style, { left: p.offsetLeft + 'px', top: p.offsetTop + 'px', width: p.offsetWidth + 'px' })
  box.append(copy)
  p.style.opacity = '0'
  st.p = p; st.copy = copy
  st.timer = setTimeout(() => clear(st), (text.length - keep) * per + CH + 60)
}

export default {
  mounted(box) {
    const st = { text: '', p: null, copy: null, timer: 0 }
    st.seen = new MutationObserver(() => run(box, st))
    st.seen.observe(box, { childList: true, characterData: true, subtree: true })
    state.set(box, st)
    run(box, st)
  },
  unmounted(box) { const st = state.get(box); if (st) { st.seen.disconnect(); clear(st) } },
}
