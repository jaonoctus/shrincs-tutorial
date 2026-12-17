// Working toy implementations. Every scheme exposes keygen / sign / verify.
// Hashes are real (SHA-256 truncated to 16 bytes); tree sizes are small so
// they fit on screen. Not for production use.
import { H, TE, N, sha256, cat, nib, bitsOf, eq } from './hash.js'

const S = String
const bytes = m => (typeof m === 'string' ? TE.encode(m) : m)
// The digest every scheme signs: plain SHA-256 of the message, first 16 bytes.
export const digest = m => sha256(bytes(m)).slice(0, N)
export const flipBit = b => { const c = b.slice(); c[0] ^= 1; return c }

/* ---------- Merkle helpers ---------- */
export function merkle(leaves) {
  const lv = [leaves]
  while (lv[lv.length - 1].length > 1) {
    const p = lv[lv.length - 1], n = []
    for (let i = 0; i < p.length; i += 2) n.push(H('node', p[i], p[i + 1]))
    lv.push(n)
  }
  return lv
}
export const authPath = (lv, i) => lv.slice(0, -1).map((row, l) => row[(i >> l) ^ 1])
// Returns [leaf, node, ..., root]: everything the verifier recomputes.
export function climb(leaf, i, path) {
  const out = [leaf]
  let cur = leaf
  path.forEach((sib, l) => { cur = (i >> l) & 1 ? H('node', sib, cur) : H('node', cur, sib); out.push(cur) })
  return out
}

/* ---------- 1. Lamport ---------- */
export const lamport = {
  keygen(seed) {
    const sk = [0, 1].map(b => Array.from({ length: 128 }, (_, i) => H('lamport', seed, S(b), S(i))))
    return { sk, pk: sk.map(row => row.map(s => H('lamport-pk', s))) }
  },
  sign(sk, msg) { return bitsOf(digest(msg)).map((bit, i) => sk[bit][i]) },
  verify(pk, msg, sig) {
    const bits = bitsOf(digest(msg))
    const checks = bits.map((bit, i) => eq(H('lamport-pk', sig[i]), pk[bit][i]))
    return { ok: checks.every(Boolean), bits, checks }
  },
}

/* ---------- 2. Winternitz (w = 16, with checksum) ---------- */
export const chain = (v, from, to, c) => { for (let i = from; i < to; i++) v = H('chain', S(c), S(i), v); return v }
export const withChecksum = d => {
  const dg = nib(d), C = dg.reduce((a, x) => a + 15 - x, 0)
  return dg.concat([C >> 8, (C >> 4) & 15, C & 15])
}
export const wots = {
  keygen(seed, n = 35) {
    const sk = Array.from({ length: n }, (_, c) => H('wots', seed, S(c)))
    const tips = sk.map((s, c) => chain(s, 0, 15, c))
    return { sk, tips, pk: H('wots-pk', ...tips) }
  },
  signDigits(sk, dg) { return dg.map((d, c) => chain(sk[c], 0, d, c)) },
  pkFromSig(vals, dg) {
    const tips = vals.map((v, c) => chain(v, dg[c], 15, c))
    return { tips, pk: H('wots-pk', ...tips) }
  },
  sign(sk, msg) { return { vals: this.signDigits(sk, withChecksum(digest(msg))) } },
  verify(pk, msg, sig) {
    const dg = withChecksum(digest(msg)), r = this.pkFromSig(sig.vals, dg)
    return { ok: eq(r.pk, pk), dg, tips: r.tips }
  },
}

/* ---------- 3. WOTS+C (no checksum, digits must sum to 240) ---------- */
export const TARGET = 240
export const wotsc = {
  keygen: seed => wots.keygen(seed, 32),
  digits: (ctr, msg) => nib(H('wotsc', new Uint8Array([ctr >> 8, ctr & 255]), bytes(msg))),
  grind(msg) {
    const tries = []
    for (let ctr = 0; ctr < 65536; ctr++) {
      const dg = this.digits(ctr, msg), sum = dg.reduce((a, b) => a + b, 0)
      tries.push(sum)
      if (sum === TARGET) return { ctr, dg, tries }
    }
    throw new Error('no counter found')
  },
  sign(sk, msg) {
    const g = this.grind(msg)
    return { ctr: g.ctr, vals: wots.signDigits(sk, g.dg), tries: g.tries }
  },
  pkFromSig(sig, msg) {
    const dg = this.digits(sig.ctr, msg), sum = dg.reduce((a, b) => a + b, 0)
    return { dg, sum, ...wots.pkFromSig(sig.vals, dg) }
  },
  verify(pk, msg, sig) {
    const r = this.pkFromSig(sig, msg)
    return { ok: r.sum === TARGET && eq(r.pk, pk), ...r }
  },
}

/* ---------- 4. XMSS: a Merkle tree of WOTS+C keys ---------- */
export const xmss = {
  keygen(seed, h = 3) {
    const keys = Array.from({ length: 1 << h }, (_, i) => wotsc.keygen(H('xmss', seed, S(i))))
    const lv = merkle(keys.map(k => k.pk))
    return { sk: { keys, lv }, pk: lv[h][0] }
  },
  // idx is the signer's state: it must never be used twice.
  sign(sk, idx, msg) { return { idx, w: wotsc.sign(sk.keys[idx].sk, msg), path: authPath(sk.lv, idx) } },
  verify(pk, msg, sig) {
    const r = wotsc.pkFromSig(sig.w, msg), nodes = climb(r.pk, sig.idx, sig.path)
    return { ok: r.sum === TARGET && eq(nodes[nodes.length - 1], pk), sum: r.sum, nodes }
  },
}

/* ---------- 5. FORS (toy: k = 4 trees of height a = 3) ---------- */
export const fors = {
  K: 4, A: 3,
  keygen(seed) {
    const sks = Array.from({ length: this.K }, (_, t) => Array.from({ length: 1 << this.A }, (_, i) => H('fors', seed, S(t), S(i))))
    const trees = sks.map(row => merkle(row.map(s => H('fors-leaf', s))))
    return { sk: { sks, trees }, pk: H('fors-pk', ...trees.map(t => t[this.A][0])) }
  },
  indices(bits) { return Array.from({ length: this.K }, (_, t) => parseInt(bits.slice(t * this.A, (t + 1) * this.A).join(''), 2)) },
  signBits(sk, bits) { return this.indices(bits).map((i, t) => ({ secret: sk.sks[t][i], path: authPath(sk.trees[t], i) })) },
  pkFromSig(sig, bits) {
    const ix = this.indices(bits)
    const climbs = sig.map((s, t) => climb(H('fors-leaf', s.secret), ix[t], s.path))
    return { ix, climbs, pk: H('fors-pk', ...climbs.map(c => c[c.length - 1])) }
  },
  sign(sk, msg) { return this.signBits(sk, bitsOf(digest(msg))) },
  verify(pk, msg, sig) {
    const r = this.pkFromSig(sig, bitsOf(digest(msg)))
    return { ok: eq(r.pk, pk), ...r }
  },
}

/* ---------- 6. SLH-DSA shape (toy: d = 3 layers of height 2, 64 FORS keys) ---------- */
export const slh = {
  D: 3,
  tree(seed, L, T) {
    const keys = [0, 1, 2, 3].map(i => wots.keygen(H('ht', seed, S(L), S(T), S(i))))
    return { keys, lv: merkle(keys.map(k => k.pk)) }
  },
  keygen(seed) { return { sk: { seed }, pk: this.tree(seed, this.D - 1, 0).lv[2][0] } },
  hmsg(R, pk, msg) { const d = H('hmsg', R, pk, bytes(msg)); return { bits: bitsOf(d), idx: d[15] >> 2 } },
  sign(sk, pk, msg) {
    const R = H('prf', sk.seed, bytes(msg)) // randomizer; no stored state
    const { bits, idx } = this.hmsg(R, pk, msg)
    const fk = fors.keygen(H('fors-key', sk.seed, S(idx)))
    const fsig = fors.signBits(fk.sk, bits)
    const layers = []
    let cur = fk.pk, t = idx
    for (let L = 0; L < this.D; L++) {
      const leaf = t & 3; t >>= 2
      const tr = this.tree(sk.seed, L, t)
      layers.push({ w: wots.signDigits(tr.keys[leaf].sk, withChecksum(cur)), path: authPath(tr.lv, leaf) })
      cur = tr.lv[2][0]
    }
    return { R, fsig, layers }
  },
  verify(pk, msg, sig) {
    const { bits, idx } = this.hmsg(sig.R, pk, msg)
    const f = fors.pkFromSig(sig.fsig, bits)
    const steps = []
    let cur = f.pk, t = idx
    for (let L = 0; L < this.D; L++) {
      const leaf = t & 3; t >>= 2
      const wpk = wots.pkFromSig(sig.layers[L].w, withChecksum(cur)).pk
      const nodes = climb(wpk, leaf, sig.layers[L].path)
      steps.push({ L, tree: t, leaf, nodes })
      cur = nodes[nodes.length - 1]
    }
    return { ok: eq(cur, pk), idx, forsPk: f.pk, steps }
  },
}

/* ---------- 7. SHRINCS (toy: 8 stateful leaves, toy hypertree for recovery signatures) ---------- */
export const shrincs = {
  LEAVES: 8,
  keygen(seed) {
    const n = this.LEAVES
    const sl = slh.keygen(H('shrincs-sl', seed))
    const keys = Array.from({ length: n }, (_, i) => wotsc.keygen(H('shrincs-sf', seed, S(i))))
    const L = keys.map(k => k.pk)
    // Unbalanced tree: spine[j] = H(L[j], spine[j+1]); the last spine node joins the last two leaves.
    const spine = []
    spine[n - 2] = H('node', L[n - 2], L[n - 1])
    for (let j = n - 3; j >= 0; j--) spine[j] = H('node', L[j], spine[j + 1])
    return { sk: { keys, L, spine, sl }, pk: { pkSeed: H('pk-seed', seed), slRoot: sl.pk, sfRoot: spine[0] } }
  },
  path(sk, q) {
    const n = this.LEAVES, p = []
    if (q === n - 1) p.push(sk.L[n - 2])
    else p.push(q === n - 2 ? sk.L[n - 1] : sk.spine[q + 1])
    for (let j = Math.min(q, n - 2) - 1; j >= 0; j--) p.push(sk.L[j])
    return p
  },
  // state = { trusted, q }. The caller must persist q + 1 before releasing a stateful signature.
  sign(sk, pk, state, msg) {
    if (state.trusted && state.q < this.LEAVES) {
      const q = state.q
      return { type: 'stateful', q, w: wotsc.sign(sk.keys[q].sk, cat(pk.slRoot, bytes(msg))), path: this.path(sk, q) }
    }
    return { type: 'stateless', s: slh.sign(sk.sl.sk, pk.slRoot, cat(pk.sfRoot, bytes(msg))) }
  },
  verify(pk, msg, sig) {
    if (sig.type === 'stateless') {
      const r = slh.verify(pk.slRoot, cat(pk.sfRoot, bytes(msg)), sig.s)
      return { ok: r.ok, type: 'stateless', root: 'sl_root' }
    }
    const r = wotsc.pkFromSig(sig.w, cat(pk.slRoot, bytes(msg)))
    let cur = r.pk
    sig.path.forEach((sib, k) => {
      cur = k === 0 && sig.q !== this.LEAVES - 1 ? H('node', cur, sib) : H('node', sib, cur)
    })
    return { ok: r.sum === TARGET && eq(cur, pk.sfRoot), type: 'stateful', root: 'sf_root', sum: r.sum }
  },
}

// Real SHRINCS signature sizes in bytes.
export const statefulSize = q => { const d = q + 1; return 1 + 16 + Math.ceil(Math.min(d, 64) / 8) + 2 + 512 + 16 * d }
export const STATELESS_SIZE = 5777
