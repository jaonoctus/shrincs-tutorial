import { ref, reactive } from 'vue'
import { H, rnd } from './crypto/hash.js'

// A fixed demo seed per scheme, so the page looks the same on every load.
export function useSeed(name) {
  const seed = ref(H('demo-seed', name))
  return { seed, reseed: () => { seed.value = rnd(16) } }
}

// What the verifier receives: by default the signed message and an intact signature.
export function useTamper(msgRef) {
  const s = reactive({
    own: null,
    flip: false,
    get vmsg() { return s.own ?? msgRef.value },
    get dirty() { return s.flip || (s.own !== null && s.own !== msgRef.value) },
    setVmsg(v) { s.own = v },
    reset() { s.own = null; s.flip = false },
  })
  return s
}

// Layout of a perfect binary tree: pos[level][i] = {x, y}, level 0 = leaves.
export function treePos(n, o) {
  const h = Math.log2(n), pos = []
  for (let l = 0; l <= h; l++) {
    pos[l] = []
    for (let i = 0; i < n >> l; i++)
      pos[l][i] = { x: l === 0 ? o.x + (i + 0.5) * o.w / n : (pos[l - 1][2 * i].x + pos[l - 1][2 * i + 1].x) / 2, y: o.y + (h - l) * o.lh }
  }
  return pos
}

// Role of a tree node for a given step. sel = leaf on the signing path.
export const pathRole = (sel, h, step, top) => (l, i) => {
  if (l === h) return top
  if (step === 'keygen' || sel == null) return ''
  if ((sel >> l) === i) return l === 0 ? 'rev' : step === 'verify' ? 'der' : ''
  if (((sel >> l) ^ 1) === i) return 'auth'
  return ''
}
