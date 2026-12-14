// SHA-256, synchronous, so every diagram can recompute on each keystroke.
const K = (() => {
  const k = []
  const isPrime = n => { for (let i = 2; i * i <= n; i++) if (n % i === 0) return false; return true }
  for (let n = 2; k.length < 64; n++) if (isPrime(n)) k.push(Math.floor((Math.cbrt(n) % 1) * 4294967296) >>> 0)
  return new Uint32Array(k)
})()

export function sha256(m) {
  const l = m.length, n = ((l + 72) >> 6) << 6, b = new Uint8Array(n)
  b.set(m); b[l] = 0x80
  const dv = new DataView(b.buffer); dv.setUint32(n - 4, l * 8)
  const h = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19])
  const w = new Uint32Array(64)
  for (let o = 0; o < n; o += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(o + i * 4)
    for (let i = 16; i < 64; i++) {
      const a = w[i - 15], c = w[i - 2]
      w[i] = (w[i - 16] + ((a >>> 7 | a << 25) ^ (a >>> 18 | a << 14) ^ (a >>> 3)) + w[i - 7] + ((c >>> 17 | c << 15) ^ (c >>> 19 | c << 13) ^ (c >>> 10))) | 0
    }
    let A = h[0], B = h[1], C = h[2], D = h[3], E = h[4], F = h[5], G = h[6], I = h[7]
    for (let i = 0; i < 64; i++) {
      const t1 = (I + ((E >>> 6 | E << 26) ^ (E >>> 11 | E << 21) ^ (E >>> 25 | E << 7)) + ((E & F) ^ (~E & G)) + K[i] + w[i]) | 0
      const t2 = (((A >>> 2 | A << 30) ^ (A >>> 13 | A << 19) ^ (A >>> 22 | A << 10)) + ((A & B) ^ (A & C) ^ (B & C))) | 0
      I = G; G = F; F = E; E = (D + t1) | 0; D = C; C = B; B = A; A = (t1 + t2) | 0
    }
    h[0] += A; h[1] += B; h[2] += C; h[3] += D; h[4] += E; h[5] += F; h[6] += G; h[7] += I
  }
  const out = new Uint8Array(32), od = new DataView(out.buffer)
  for (let i = 0; i < 8; i++) od.setUint32(i * 4, h[i])
  return out
}

export const TE = new TextEncoder()
export const N = 16 // bytes kept from every hash, as in SHRINCS

export function cat(...parts) {
  const bs = parts.map(p => (typeof p === 'string' ? TE.encode(p) : p))
  const t = new Uint8Array(bs.reduce((a, b) => a + b.length, 0))
  let o = 0
  for (const b of bs) { t.set(b, o); o += b.length }
  return t
}

// H(tag, data...) = SHA-256 truncated to 16 bytes. String parts are domain tags.
// The real scheme uses F(pk_seed, ADRS, M) for the same purpose.
export const H = (...parts) => sha256(cat(...parts.map(p => (typeof p === 'string' ? p + '|' : p)))).slice(0, N)

export const hex = (b, n = b.length) => Array.from(b.slice(0, n), x => x.toString(16).padStart(2, '0')).join('')
export const short = b => hex(b, 2)
export const nib = d => { const o = []; for (const x of d) o.push(x >> 4, x & 15); return o }
export const bitsOf = d => { const o = []; for (const x of d) for (let i = 7; i >= 0; i--) o.push((x >> i) & 1); return o }
export const eq = (a, b) => a.length === b.length && a.every((x, i) => x === b[i])
export const rnd = n => crypto.getRandomValues(new Uint8Array(n))
export const fmt = n => n.toLocaleString('en-US')
