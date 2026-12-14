import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { sha256, H, hex, TE } from '../src/crypto/hash.js'
import { lamport, wots, wotsc, xmss, fors, slh, shrincs, flipBit, statefulSize } from '../src/crypto/schemes.js'

for (const m of ['', 'abc', 'x'.repeat(200)])
  assert.equal(hex(sha256(TE.encode(m))), createHash('sha256').update(m).digest('hex'))

const seed = H('test-seed'), msg = 'send 1 BTC to alice', other = 'send 9 BTC to mallory'
let k, s

k = lamport.keygen(seed); s = lamport.sign(k.sk, msg)
assert(lamport.verify(k.pk, msg, s).ok); assert(!lamport.verify(k.pk, other, s).ok)
assert(!lamport.verify(k.pk, msg, [flipBit(s[0]), ...s.slice(1)]).ok)

k = wots.keygen(seed); s = wots.sign(k.sk, msg)
assert(wots.verify(k.pk, msg, s).ok); assert(!wots.verify(k.pk, other, s).ok)
assert(!wots.verify(k.pk, msg, { vals: [flipBit(s.vals[0]), ...s.vals.slice(1)] }).ok)

k = wotsc.keygen(seed); s = wotsc.sign(k.sk, msg)
assert(wotsc.verify(k.pk, msg, s).ok); assert(!wotsc.verify(k.pk, other, s).ok)

k = xmss.keygen(seed)
for (let i = 0; i < 8; i++) {
  s = xmss.sign(k.sk, i, msg)
  assert(xmss.verify(k.pk, msg, s).ok); assert(!xmss.verify(k.pk, other, s).ok)
  assert(!xmss.verify(k.pk, msg, { ...s, path: [flipBit(s.path[0]), ...s.path.slice(1)] }).ok)
}

k = fors.keygen(seed); s = fors.sign(k.sk, msg)
assert(fors.verify(k.pk, msg, s).ok); assert(!fors.verify(k.pk, other, s).ok)

k = slh.keygen(seed)
for (const m of [msg, other, 'a', 'b', 'c']) {
  s = slh.sign(k.sk, k.pk, m)
  assert(slh.verify(k.pk, m, s).ok); assert(!slh.verify(k.pk, m + '!', s).ok)
  assert(!slh.verify(k.pk, m, { ...s, R: flipBit(s.R) }).ok)
}

k = shrincs.keygen(seed)
for (let q = 0; q <= 8; q++) {
  s = shrincs.sign(k.sk, k.pk, { trusted: true, q }, msg)
  assert.equal(s.type, q < 8 ? 'stateful' : 'stateless')
  assert(shrincs.verify(k.pk, msg, s).ok, 'q=' + q); assert(!shrincs.verify(k.pk, other, s).ok)
}
s = shrincs.sign(k.sk, k.pk, { trusted: false, q: 2 }, msg)
assert.equal(s.type, 'stateless'); assert(shrincs.verify(k.pk, msg, s).ok)

assert.deepEqual([0, 1, 7, 15, 31, 63, 254].map(statefulSize), [548, 564, 660, 789, 1047, 1563, 4619])
console.log('all crypto tests pass')
