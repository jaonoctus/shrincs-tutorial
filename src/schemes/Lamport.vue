<script setup>
import { invite } from '../typing.js'
import { finish } from '../progress.js'
import { computed, reactive, ref, nextTick, inject, watch, onMounted, onActivated, onDeactivated } from 'vue'
import { say, chat, hush, TURN } from '../guide.js'
import { transitionDone } from '../transition.js'
import { lamport, digest } from '../crypto/schemes.js'
import { H, hex, bitsOf, nib, rnd, fmt } from '../crypto/hash.js'
import { useSeed } from '../use.js'
import { holdScroll } from '../scrolllock.js'
import { nav } from '../nav.js'
import { useSteps, sleep, halt, read, barText, circumscribe, indicate, calm, carry, lift, liftCells, liftRow, dropGhost, useTalk, fillRows, sweep, across } from '../steps.js'
import Talk from '../components/Talk.vue'
import MsgInput from '../components/MsgInput.vue'

const props = defineProps({ msg: String, part: String })
const shared = inject('msg') // the message every page shares; Reset empties it
const { seed, reseed } = useSeed('lamport')

// The page starts from one random secret. It becomes the first entry of the secret key
// (the secret for value 0 of bit 0); the other 255 are generated once the reader moves on.
const first = ref(rnd(16))
const kp = computed(() => {
  const sk = lamport.keygen(seed.value).sk.map(row => row.slice())
  sk[0][0] = first.value
  return { sk, pk: sk.map(row => row.map(x => H('lamport-pk', x))) }
})
const dg = computed(() => digest(props.msg))
const bits = computed(() => bitsOf(dg.value))
const sig = computed(() => lamport.sign(kp.value.sk, props.msg))
const v = computed(() => lamport.verify(kp.value.pk, props.msg, sig.value))
const hashed = computed(() => sig.value.map(s => H('lamport-pk', s)))
const h4 = x => hex(x, 4) + '…'
const digits = computed(() => nib(dg.value))
// As on the Message page: once signing has finished, pointing at four bits flips them back to their hex digit.
const hov = ref(-1), back = ref(-1)
// The verifier computes the digest again, and the sign step's digest shows it: the message goes into sha256(), the hash
// resolves, its digits come down into the grid and each turns into its four bits.
// { arg: what the call holds, or null; line: the hash while it resolves, or null; typed: digits in the grid; conv: digits turned into bits; go }
const redo = ref(null)
async function rehash(live) {
  const line = pipe.value?.querySelector('.dgline'), box = document.querySelector('.stepmsg input')
  if (!line) return true
  const target = hex(dg.value), N = target.length
  line.scrollIntoView({ behavior: 'smooth', block: 'center' })
  redo.value = { arg: 'message', line: null, typed: 0, conv: 0 }
  await sleep(900); if (!live()) return false
  // the message is carried from its box into the call
  await nextTick()
  if (!await carry([{ from: box, to: line.querySelector('.dslot'), text: props.msg }], live)) return false
  redo.value = { ...redo.value, arg: props.msg }
  await sleep(600); if (!live()) return false
  redo.value = { ...redo.value, arg: null, line: rndHex(N) }
  for (let t = 0; t < 8; t++) { redo.value = { ...redo.value, line: rndHex(N) }; await sleep(60); if (!live()) return false }
  for (let k = 2; k <= N; k += 2) { redo.value = { ...redo.value, line: target.slice(0, k) + rndHex(N - k) }; await sleep(45); if (!live()) return false }
  redo.value = { ...redo.value, line: null }
  await sleep(500); if (!live()) return false
  // each digit of the digest is carried down into its own cell
  const cells = pipe.value.querySelectorAll('.bitgrid.pick .hx')
  const node = [...line.childNodes].find(x => x.nodeType === 3 && x.data.includes(target))
  const pairs = []
  if (node) { const off = node.data.indexOf(target); for (let k = 0; k < N; k++) {
    const g = document.createRange(); g.setStart(node, off + k); g.setEnd(node, off + k + 1)
    pairs.push({ from: line, to: cells[k], text: target[k], rect: g.getBoundingClientRect() })
  } }
  if (!await carry(pairs, live)) return false
  redo.value = { ...redo.value, typed: N }
  await sleep(1200); if (!live()) return false
  // each hex cell flips away, then its four bits flip in
  for (let k = 0; k <= N; k++) { redo.value = { ...redo.value, conv: k, go: true }; await sleep(50); if (!live()) return false }
  await sleep(400); if (!live()) return false
  redo.value = null
  await nextTick()
  return true
}
function hover(e) {
  const k = e.target?.dataset?.k
  // not while a step is animating: the digest may be on the move (lifted into the verify table, for one)
  if (k === undefined || a.signed !== null || !ready.value || +k === hov.value) return
  back.value = hov.value
  hov.value = +k
}
// Signing starts from the private key. To make that visible, the page scrolls up to the private key
// table, lifts a copy of it, scrolls back down, and drops the copy into the (still empty) signing table.
const el = r => r.value?.[0] ?? r.value
// Signing starts from the private key: a copy of the private key table is set down in the signing table.
async function copyKey(n, live) {
  a.copying = true
  // the sentence is read and "the private key" is pointed at in it, before the key moves
  if (!calm() && !nav.fast) {
    await read(); if (!live()) { a.copying = false; return }
    a.kfl = 2
    await sleep(POINT); a.kfl = 0
    if (!live()) { a.copying = false; return }
  }
  try { await lift(el(skBox), el(signBox), live, () => { a.copied = null }) } finally {
    a.copying = false
    if (live()) a.copied = null
  }
}
// The reader's turn: clicking the secret for the bit's value is right, the other one is not.
function choose(row, b) {
  if (!a.quiz || row !== a.cur) return
  if (b === bits.value[row]) signGo?.()
  else a.wrong = b
}
function unhover() { back.value = hov.value; hov.value = -1 }

// Two phases. 'one' walks through a single secret and its hash; after "Gotcha" the same list
// is replaced by the real thing, done for every bit.
const STEPS = {
  one: [
    { k: 'secret', title: 'One secret is a random number', action: 'generate' },
    { k: 'pub', title: 'Hash it to get its public value', action: 'hash' },
  ],
  all: [
    { k: 'sk', title: 'The private key is two secrets for every bit', action: 'generate' },
    { k: 'pk', title: 'The public key is the hash of every secret', action: 'hash' },
    { k: 'sign', title: 'Sign by revealing one secret per bit', action: 'sign' },
    { k: 'verify', title: 'Verify by hashing what was revealed', action: 'verify' },
  ],
  // After verifying: what a second signature with the same key gives away.
  twice: [
    { k: 'first', title: 'The first signature revealed half of the private key', action: 'sign' },
    { k: 'second', title: 'Sign a second message with the same key', action: 'sign' },
    { k: 'forge', title: 'A forger signs a third message', action: 'forge' },
    { k: 'grind', title: 'The forger tries many messages', action: 'grind' },
  ],
}
// The second message is typed on this page only. Its bits pick secrets from the same private key.
const msg2 = ref('')
let m2 = null // the second message box, focused when it appears
const focusSoon = x => requestAnimationFrame(() => invite(x)) // once it is in the page
const bits2 = computed(() => bitsOf(digest(msg2.value)))
const differ = computed(() => bits.value.filter((b, i) => b !== bits2.value[i]).length)
// The forger's message, typed on this page too. Each of its bits needs one secret: the forger has it if either of the
// two signatures revealed it. src: 1 or 2 = the signature it was seen in (3 = in both), 0 = still secret.
const msg3 = ref('')
let m3 = null
const bits3 = computed(() => bitsOf(digest(msg3.value)))
const src3 = computed(() => bits3.value.map((b, i) => (bits.value[i] === b ? 1 : 0) + (bits2.value[i] === b ? 2 : 0)))
const have3 = computed(() => src3.value.filter(Boolean).length)
const FROM = ['missing', 'first signature', 'second signature', 'both signatures']
const forgeBox = ref(null)
// Grinding (optional): the forger adds random bytes to the end of its message and hashes again, over and over, and
// keeps the try that misses the fewest secrets. It is cut short: GRIND_MS of trying, or GRIND_MAX tries.
const GRIND_MS = 15000, GRIND_MAX = 1000000
let gstop = false // the reader pressed Stop
const stopGrind = () => { gstop = true }
// The speed is measured while grinding (tries per second). With n bits that still have one secret hidden, a try misses
// nothing once in 2^n, so 2^n tries are expected for a full forgery: the time that takes at the measured speed, in words.
function timeFor(n, rate) {
  let s = 2 ** n / rate
  const round = v => fmt(Number(v.toPrecision(2))) // two figures are plenty, and they keep the text still while the speed wobbles
  if (s < 1) return 'less than a second'
  for (const [k, name] of [[60, 'second'], [60, 'minute'], [24, 'hour'], [365.25, 'day']]) {
    if (s < k) return 'about ' + round(s) + ' ' + name + (round(s) === '1' ? '' : 's')
    s /= k
  }
  for (const [k, name] of [[1e24, 'septillion'], [1e21, 'sextillion'], [1e18, 'quintillion'], [1e15, 'quadrillion'], [1e12, 'trillion'], [1e9, 'billion'], [1e6, 'million']]) if (s >= k) return 'about ' + round(s / k) + ' ' + name + ' years'
  return 'about ' + round(s) + ' year' + (round(s) === '1' ? '' : 's')
}
// The same time for one to four signatures made with the key. One signature hides a secret in all 128 bits; the two
// made here left `same`; every further one halves that on average.
const ladder = computed(() => {
  const rate = grind.value?.rate
  return rate ? [128, same.value, same.value / 2, same.value / 4].map((n, k) => ({ sigs: k + 1, time: timeFor(n, rate) })) : null
})
const grind = ref(null) // { tries, text, miss: the best try; on: still trying; cur, curMiss: the try on show meanwhile }
const missing = text => { const b = bitsOf(digest(text)); let m = 0; for (let i = 0; i < 128; i++) if (bits.value[i] !== b[i] && bits2.value[i] !== b[i]) m++; return m }
// what the step shows: while it runs, the try just made (one per frame); once it has stopped, the best one
const shownG = computed(() => { const g = grind.value; return g ? (g.on ? { text: g.cur, miss: g.curMiss } : { text: g.text, miss: g.miss }) : { text: msg3.value, miss: 0 } })
const bitsG = computed(() => bitsOf(digest(shownG.value.text)))
const srcG = computed(() => bitsG.value.map((b, i) => (bits.value[i] === b ? 1 : 0) + (bits2.value[i] === b ? 2 : 0)))
const same = computed(() => 128 - differ.value) // bits where the two signatures revealed the same secret: only those can be missing
async function grindRun(live) {
  const base = msg3.value, t0 = performance.now(), limit = nav.fast || calm() ? 250 : GRIND_MS
  let best = { text: base, miss: missing(base) }, tries = 0
  let cur = best
  gstop = false
  // how far along: by tries or by time, whichever limit is nearer
  const rate = () => { const dt = (performance.now() - t0) / 1000; return dt > 0.2 ? tries / dt : 0 }
  const part = () => Math.min(1, Math.max(tries / GRIND_MAX, (performance.now() - t0) / limit))
  grind.value = { tries, ...best, cur: cur.text, curMiss: cur.miss, on: true, part: 0 }
  while (!gstop && best.miss > 0 && tries < GRIND_MAX && performance.now() - t0 < limit) {
    const until = performance.now() + 12 // a short burst of tries, then the page is drawn again
    while (performance.now() < until && best.miss > 0 && tries < GRIND_MAX) {
      const text = base + ' /' + hex(rnd(4)), m = missing(text); tries++
      cur = { text, miss: m }
      if (m < best.miss) best = cur
    }
    grind.value = { tries, ...best, cur: cur.text, curMiss: cur.miss, on: true, part: part(), rate: rate() }
    await new Promise(r => requestAnimationFrame(r)); if (!live()) return false
  }
  grind.value = { tries, ...best, on: false, part: gstop ? part() : 1, rate: rate() || grind.value.rate }
  return true
}
const talk = useTalk(), t = talk.t
const twoBox = ref(null)
const phase = ref('one')
const steps = computed(() => STEPS[phase.value])
const keyOf = n => steps.value[n - 1]?.k


// How far each step's animation has got; null means finished (or never animated).
const a = reactive({ kfl: 0, sb: false, num: null, pub: null, gen: null, hashedTo: null, row0: null, arg: null, arg0: null, cur: null, fl: 3, rv: 3, rule: 0, mute: false, pick: false, wait: false, quiz: false, wrong: null, right: false, copied: null, copying: false, intro: false,
  vs: null, vp: null, vcur: null, vh: null, vpick: null, vwait: null, vask: false, vquiz: null, vwrong: null, vmsg: null, vfl: 0, vhl: null, vb: null, varg: null, signed: null, checked: null, one: null, two: null })
const rndHex = n => hex(crypto.getRandomValues(new Uint8Array(n / 2)))
let srun = 0
// The random number scrambles through values, then settles digit by digit.
async function scramble(live = () => true) {
  const id = ++srun
  const ok = () => id === srun && live()
  if (calm()) { a.num = null; return }
  const target = hex(first.value)
  for (let t = 0; t < 10; t++) { a.num = rndHex(32); await sleep(60); if (!ok()) return }
  for (let k = 2; k <= 32; k += 2) { a.num = target.slice(0, k) + rndHex(32 - k); await sleep(45); if (!ok()) return }
  a.num = null
}
// The hash starts as the call H(secret), swaps in the real secret, then resolves into its hash.
async function pubAnim(live) {
  const secret = hex(first.value), target = hex(kp.value.pk[0][0])
  a.arg = 'secret'
  await sleep(800); if (!live()) return
  // the secret from the step above is carried down into the call
  if (!await carry([{ from: el(numEl), to: el(pubSlot) }], live)) return
  a.arg = secret
  await sleep(700); if (!live()) return
  a.arg = null
  for (let t = 0; t < 8; t++) { a.pub = rndHex(32); await sleep(60); if (!live()) return }
  for (let k = 2; k <= 32; k += 2) { a.pub = target.slice(0, k) + rndHex(32 - k); await sleep(45); if (!live()) return }
  a.pub = null
}
const { shown, ready, pipe, reveal, reset: resetSteps, state } = useSteps({
  prime(n) {
    const k = keyOf(n)
    if (k === 'secret') a.num = rndHex(32)
    else if (k === 'pub') a.arg = 'secret'
    else if (k === 'sk') a.gen = 0
    else if (k === 'pk') { a.hashedTo = 0; a.arg0 = ['s[0][0]', 's[0][1]'] }
    else if (k === 'sign') { a.sb = false; a.signed = 0; a.cur = null; a.pick = false; a.copied = false; a.copying = false }
    else if (k === 'first') a.one = 0
    else if (k === 'second') a.two = 0
    else if (k === 'forge') a.three = 0
    else if (k === 'grind') { a.four = 0; grind.value = { tries: 0, text: msg3.value, miss: missing(msg3.value), on: false } }
    else if (k === 'verify') { a.checked = 0; a.vfl = 0; redo.value = null; a.vs = a.vb = a.vpick = a.vwait = a.vquiz = a.vask = false; a.vp = 0; a.vcur = a.vh = a.vwrong = a.vhl = a.varg = null; a.vmsg = 'start' }
  },
  async play(n, live) {
    const k = keyOf(n)
    if (k === 'first') {
      await sleep(500); if (!live()) return
      if (!await talk.ask('f1', live)) return
      a.one = null; talk.say(null)
      return
    }
    if (k === 'second') {
      await sleep(500); if (!live()) return
      if (!await talk.ask('s0', live)) return
      talk.say('fill')
      if (!await fillRows(el(twoBox), n => { a.two = n }, 1, 128, live)) return
      if (!await talk.ask('s1', live)) return
      talk.say(null)
      // before the forger's step: the character sets the scene
      if (live()) await tell('pretend', "Now let's pretend we are someone else.", 'All we saw were those two signatures.', "Let's try to impersonate the signer.")
      return
    }
    if (k === 'grind') {
      await sleep(500); if (!live()) return
      if (!await talk.ask('k0', live)) return
      talk.say('krun')
      if (!await grindRun(live)) return
      a.four = null
      if (!await talk.ask('k1', live)) return
      talk.say(null)
      return
    }
    if (k === 'forge') {
      await sleep(500); if (!live()) return
      if (!await talk.ask('g0', live)) return
      talk.say('gfill')
      if (!await fillRows(el(forgeBox), n => { a.three = n }, 1, 128, live)) return
      if (!await talk.ask('g1', live)) return
      talk.say(null)
      return
    }
    if (k === 'secret') await scramble(live)
    else if (k === 'pub') await pubAnim(live)
    else if (k === 'sk') await fill(skBox, 'gen', 1, live)
    else if (k === 'pk') {
      // the first row starts as the calls H(s[0][0]) and H(s[0][1]), resolves, then the rest follow directly
      const sec = [0, 1].map(b => hex(kp.value.sk[b][0])), out = [0, 1].map(b => hex(kp.value.pk[b][0]))
      const both = f => { a.row0 = [f(0), f(1)] }
      await sleep(900); if (!live()) return
      // the two secrets of the first row are carried down from the private key table
      const from = el(skBox), to = el(pkBox)
      if (from) from.scrollTop = 0
      const cells = from?.querySelectorAll('tbody tr:first-child td:not(.ix)') ?? [], slots = to?.querySelectorAll('.slot0') ?? []
      if (!await carry([0, 1].map(b => ({ from: cells[b], to: slots[b], land: () => { a.arg0 = a.arg0.map((v, i) => i === b ? sec[b] : v) } })), live)) return
      a.arg0 = sec
      await sleep(700); if (!live()) return
      both(() => rndHex(32)); a.arg0 = null
      for (let t = 0; t < 8; t++) { both(() => rndHex(32)); await sleep(60); if (!live()) return }
      for (let k = 2; k <= 32; k += 2) { both(b => out[b].slice(0, k) + rndHex(32 - k)); await sleep(45); if (!live()) return }
      a.row0 = null
      a.hashedTo = 1
      await sleep(600); if (!live()) return
      await fill(pkBox, 'hashedTo', 2, live)
    } else if (k === 'sign') {
      // the first bits are explained one at a time, and each explanation waits for a "Gotcha"
      const pause = async () => { a.wait = true; await halt(r => { signGo = r }); a.wait = false }
      await sleep(600); if (!live()) return
      a.intro = true
      const grid = pipe.value?.querySelector('.bitgrid.pick')
      if (!calm() && !nav.fast) { // "The digest" is pointed at in its sentence once that has been read, and then the digest's bits themselves
        await read(); if (!live()) return
        a.kfl = 1
        await sleep(POINT); a.kfl = 0
        if (!live()) return
        circumscribe(grid)
        await sleep(POINT); if (!live()) return
      }
      // the digest goes into the table first, before the private key: its bits leave their row, turn into a column, and land in the value column
      if (!await liftRow(grid, grid?.children ?? [], el(signBox), r => el(signBox)?.querySelectorAll('tbody tr')[r]?.querySelectorAll('td')[1], live, () => { a.sb = true })) return
      await pause(); if (!live()) return
      a.intro = false
      await copyKey(n, live); if (!live()) return
      await sleep(700); if (!live()) return
      // A bit is brought up: its sentence is read first. Then a box is drawn around the bit's value where it is written,
      // then around it in the digest, and only after that the table row is coloured and its value filled in.
      // Gives the row's cells, or null if the step was left meanwhile.
      const bring = async i => {
        a.cur = i; a.pick = false; a.fl = 0
        await read(); if (!live()) return null
        a.fl = 1
        await sleep(POINT); if (!live()) return null
        a.fl = 2
        await sleep(POINT); if (!live()) return null
        a.fl = 3
        await nextTick()
        const tds = el(signBox)?.querySelectorAll('tbody tr')[i]?.querySelectorAll('td') ?? []
        circumscribe(tds[0], tds[1]) // one box around the bit and its value together
        await sleep(POINT); if (!live()) return null
        a.fl = 4 // the row is coloured only once its box has been drawn
        await sleep(500)
        return live() ? tds : null
      }
      for (let i = 0; i < SLOW; i++) {
        const tds = await bring(i); if (!tds) return
        // the same for the secret it picks: the sentence goes on and is read, a box is drawn around "secret for ..."
        // there, and then the secret is revealed in the table with a box drawn around it too
        const had = barText().length
        a.rv = 0; a.pick = true
        await read(had); if (!live()) return
        a.rv = 1
        await sleep(POINT); if (!live()) return
        a.rv = 2
        await nextTick()
        circumscribe(tds[2 + bits.value[i]])
        await sleep(POINT); if (!live()) return
        a.rv = 3 // the secret is coloured as revealed only once its box has been drawn
        await sleep(500); if (!live()) return
        await pause(); if (!live()) return
        a.signed = i + 1
      }
      a.cur = null
      // then the rule in general, before the rest of the table fills. Once it has been written and read, a box is drawn
      // around its 0 and then around the whole "secret for 0" column; after a moment the same for 1
      // While it is about the 0s, every 0 of the digest is lit; then every 1.
      a.rule = 1
      await read(); if (!live()) return
      for (const v of [0, 1]) {
        a.rule = 2 + v
        await sleep(POINT); if (!live()) return
        const box = el(signBox), th = box?.querySelectorAll('thead th')[2 + v]
        if (th) { // the column as far as the table shows it: from its heading down to the bottom of the frame
          box.scrollTop = 0
          if (!await across(th, live)) return // on a narrow screen the table is scrolled sideways to the column first
          const r = th.getBoundingClientRect(), f = box.getBoundingClientRect()
          circumscribe({ left: r.left + th.clientLeft, top: r.top, right: r.right, bottom: f.bottom - box.clientTop })
        }
        await sleep(POINT); if (!live()) return
        a.rule = 1 // its bits go dark again once the column's box is done
        if (!v) { await sleep(600); if (!live()) return }
      }
      await pause(); if (!live()) return
      a.rule = 0
      // the character hands over, the first time: the bar is empty while it speaks
      a.mute = true
      await tell('turn', TURN); if (!live()) return
      a.mute = false
      // now the reader picks the next one themselves. The bit is brought up like the two before it; only then is the
      // question written, and one box is drawn around the row's two secrets, the ones to choose between
      a.rv = 3; a.wrong = null
      const tds = await bring(SLOW); if (!tds) return
      a.quiz = true
      sleep(900).then(() => { if (live() && a.quiz) circumscribe(tds[2], tds[3]) })
      await halt(r => { signGo = r })
      a.quiz = false
      if (!live()) return
      a.pick = true
      a.right = true
      await pause(); if (!live()) return
      a.right = false
      a.signed = SLOW + 1
      a.cur = null
      await sleep(400); if (!live()) return
      await fill(signBox, 'signed', SLOW + 2, live)
      // the character has a word about what was just done; the next step waits until it has finished
      if (live()) await tell('signed', 'You just signed a message using nothing but a hash function.', '2,048 bytes for one signature. A Bitcoin signature today is 64.')
    } else if (k === 'verify') {
      // same shape as signing: bring in what the verifier has, check two rows, let the reader do one, then the rest
      const pause = async () => { a.vwait = true; await halt(r => { verGo = r }); a.vwait = false }
      const rowsOf = box => [...(el(box)?.querySelectorAll('tbody tr') ?? [])]
      const hashRow = async (r, mine = false) => { // mine: it is the reader's turn, so the hashing waits for their click
        const target = h8(hashed.value[r])
        a.vcur = r; a.vpick = false; a.vmsg = 'hash'
        // the sentence is read and "hashes the signature" is pointed at in it, before the hash is shown
        if (!calm() && !nav.fast) {
          await read(); if (!live()) return false
          a.vfl = 5
          await sleep(POINT); if (!live()) return false
          a.vfl = 0
        }
        // on the reader's turn the hashing is theirs to start: a "hash" button comes up in the row's H(signature) cell and is waited for
        if (mine) {
          a.vask = true
          await nextTick()
          if (!await across(rowsOf(verBox)[r]?.querySelectorAll('td')[3], live)) return false
          await halt(g => { verGo = g })
          a.vask = false
          if (!live()) return false
        }
        // the cell starts as the call H(signature); the row's signature value is carried into it, then it resolves
        const short = hex(sig.value[r]).slice(0, NV - 4) + '…'
        a.varg = 'signature'
        await sleep(900); if (!live()) return false
        await nextTick()
        if (!await carry([{ from: rowsOf(verBox)[r]?.querySelectorAll('td')[2], to: el(verBox)?.querySelector('.vslot'), text: short }], live)) return false
        a.varg = short
        await sleep(700); if (!live()) return false
        a.varg = null
        for (let t = 0; t < 8; t++) { a.vh = rndHex(NV) + '…'; await sleep(60); if (!live()) return false }
        for (let n = 2; n <= NV; n += 2) { a.vh = target.slice(0, n) + rndHex(NV - n) + '…'; await sleep(45); if (!live()) return false }
        a.vh = target
        await sleep(900); if (!live()) return false
        await pause() // the hash is there: on with the next sentence after a "Gotcha"
        return live()
      }
      // scroll up to the public key table, so its row r can be pointed at
      const toPk = async () => {
        const box = el(pkBox); if (!box) return live()
        box.scrollTop = 0
        box.scrollIntoView({ behavior: 'smooth', block: 'center' })
        await sleep(800)
        return live()
      }
      // highlight the public key value for row r's bit, then carry it down into the verify table
      const fetchPk = async (r, home) => {
        a.vhl = r
        await sleep(1100); if (!live()) return false
        const from = rowsOf(pkBox)[r]?.querySelectorAll('td:not(.ix)')[bits.value[r]], to = rowsOf(verBox)[r]?.querySelectorAll('td')[4]
        if (!await carry([{ from, to, text: h8(kp.value.pk[bits.value[r]][r]) }], live, home)) return false
        a.vhl = null; a.vp = r + 1
        await sleep(600)
        return live()
      }
      await sleep(600); if (!live()) return
      a.vmsg = 'intro'
      // "the message" is pointed at where it is said, then on the page: the message box is up in the sign step, so the
      // page goes up to it and comes back down
      if (!calm() && !nav.fast) {
        await read(); if (!live()) return
        a.vfl = 1
        await sleep(POINT); if (!live()) return
        a.vfl = 0
        const box = document.querySelector('.stepmsg input'), was = window.scrollY
        if (box) {
          box.scrollIntoView({ behavior: 'smooth', block: 'center' })
          await sleep(700); if (!live()) return
          circumscribe(box)
          await sleep(POINT + 300); if (!live()) return
          window.scrollTo({ top: was, behavior: 'smooth' })
          await sleep(700); if (!live()) return
        }
        // then "its signature", the same way: on the page it is the revealed secrets in the sign step's table
        a.vfl = 2
        await sleep(POINT); if (!live()) return
        a.vfl = 0
        const sig = [signBox.value].flat()[0] // a ref inside the steps' loop comes as a list
        if (sig) {
          sig.scrollIntoView({ behavior: 'smooth', block: 'center' })
          await sleep(700); if (!live()) return
          indicate(...sig.querySelectorAll('td.rev'))
          await sleep(1400); if (!live()) return
          window.scrollTo({ top: was, behavior: 'smooth' })
          await sleep(700); if (!live()) return
        }
      }
      await pause(); if (!live()) return
      // first the digest's bits, then the signature: each is lifted as a whole and set down on the table
      hov.value = back.value = -1
      await nextTick()
      a.vmsg = 'copy0'
      const down = scrollY // where the verifier's table is in view: the bits are carried back to here
      // the sentence is read, its second half is pointed at, and the digest is computed again up in the sign step
      if (!calm() && !nav.fast) {
        await read(); if (!live()) return
        a.vfl = 3
        await sleep(POINT); if (!live()) return
        a.vfl = 0
        if (!await rehash(live)) { redo.value = null; return }
        await sleep(400); if (!live()) return
      }
      { // the bits leave their row, turn into a column, and land in the value column
        const grid = pipe.value?.querySelector('.bitgrid.pick')
        if (!await liftRow(grid, grid?.children ?? [], el(verBox), r => rowsOf(verBox)[r]?.querySelectorAll('td')[1], live, () => { a.vb = true }, down)) return }
      await pause(); if (!live()) return
      a.vmsg = 'copy1'
      // the sentence is read and "the signature" is pointed at in it, before anything moves
      if (!calm() && !nav.fast) {
        await read(); if (!live()) return
        a.vfl = 4
        await sleep(POINT); if (!live()) return
        a.vfl = 0
      }
      // only the revealed secrets go: they rise, line up in one column, and land in the signature column
      if (!await liftCells(el(signBox), 'td.rev', el(verBox), r => rowsOf(verBox)[r]?.querySelectorAll('td')[2], live, () => { a.vs = true })) return
      a.vs = true
      await sleep(700); if (!live()) return
      await pause(); if (!live()) return // the signature is in the table: on after a "Gotcha"
      for (let i = 0; i < SLOW; i++) {
        if (!await hashRow(i)) return
        a.vmsg = 'look'
        await pause(); if (!live()) return
        const home = scrollY
        if (!await toPk() || !await fetchPk(i, home)) return
        a.vpick = true; a.vmsg = 'match'
        await pause(); if (!live()) return
        a.checked = i + 1; a.vh = null
      }
      a.vcur = null; a.vmsg = 'rule'
      await pause(); if (!live()) return
      a.vmsg = null
      await tell('turn2', TURN); if (!live()) return
      // the reader's turn: pick the public key value this hash must equal, in the public key table
      if (!await hashRow(SLOW, true)) return
      a.vmsg = 'quiz'
      await pause(); if (!live()) return
      const home = scrollY
      if (!await toPk()) return
      // a wrong pick is carried down too: the verify table shows it does not match, then the reader tries again
      for (;;) {
        a.vwrong = null; a.vquiz = true
        const b = await halt(r => { verGo = r })
        a.vquiz = false
        if (!live()) return
        if (b === bits.value[SLOW] || b === undefined) break
        const text = h8(kp.value.pk[b][SLOW])
        const from = rowsOf(pkBox)[SLOW]?.querySelectorAll('td:not(.ix)')[b], to = rowsOf(verBox)[SLOW]?.querySelectorAll('td')[4]
        if (!await carry([{ from, to, text }], live, home)) return
        a.vwrong = text; a.vmsg = 'wrong'
        await pause(); if (!live()) return
        a.vwrong = null; a.vmsg = 'quiz2'
        if (!await toPk()) return
      }
      if (!await fetchPk(SLOW, home)) return
      a.vpick = true; a.vmsg = 'right'
      await pause(); if (!live()) return
      a.checked = SLOW + 1; a.vh = null; a.vcur = null; a.vmsg = 'rest'
      await sleep(400); if (!live()) return
      await fill(verBox, 'checked', SLOW + 2, live)
    }
  },
})
// a group that is flipped to hex when a step starts goes back to bits
watch(() => ready.value, on => { if (!on) hov.value = back.value = -1 })
const numEl = ref(null), pubSlot = ref(null)
const verBox = ref(null)
let verGo = null // resolves the pauses in the verify step
const NV = 20 // hex digits shown per value in the verify table
const h8 = x => hex(x).slice(0, NV) + '…'
function vchoose(row, b) {
  if (!a.vquiz || row !== a.vcur) return
  verGo?.(b) // right or wrong, the chosen value is carried down; the verify table shows whether it matches
}
let signGo = null // resolves the pause in the signing step
const SLOW = 2 // how many bits the signing step walks through slowly
const READ = 1500 // time to read a sentence before anything is pointed out in it
const POINT = 1100 // one circumscribe, and a short rest after it
const skBox = ref(null), pkBox = ref(null), signBox = ref(null) // the scrolling boxes around the tables
// Fill a 128-row table from row `from` on, scrolling it along so the newest row stays in view.
async function fill(boxRef, key, from, live) {
  const box = boxRef.value?.[0] ?? boxRef.value
  const trs = box?.querySelectorAll('tbody tr') ?? []
  for (let i = from; i <= 128; i++) {
    a[key] = i
    if (i === from) { await nextTick(); if (!await sweep(box, live)) return } // shown across once its first row is in
    const tr = trs[i - 1]
    if (tr) box.scrollTop = Math.max(0, tr.offsetTop + tr.offsetHeight - box.clientHeight + (box.querySelector(':scope > .hbar')?.offsetHeight ?? 0)) // above our own bottom bar, if there is one
    await sleep(i <= 8 ? 110 : 28); if (!live()) return
  }
  a[key] = null
  await sleep(500); if (!live()) return
  box?.scrollTo({ top: 0, behavior: 'smooth' })
}
const upTo = (key, i) => a[key] === null || i < a[key]

// The first step draws a fresh random number each time it is pressed.
function go(n) {
  if (keyOf(n) === 'secret' && state(n) === 'next') first.value = rnd(16)
  reveal(n)
}
// Regenerate: the new number settles first; only then is its hash recomputed below it.
const busy = ref(false)
let rrun = 0
async function regen() {
  const id = ++rrun
  const live = () => id === rrun
  first.value = rnd(16)
  if (calm()) return
  busy.value = true
  const free = holdScroll()
  try {
    if (shown.value >= 2) a.arg = 'secret' // the hash waits in its opening frame
    await scramble(live)
    if (live() && shown.value >= 2) { await sleep(400); if (live()) await pubAnim(live) }
  } finally { free() }
  if (live()) busy.value = false
}

function clear() {
  resetSteps()
  srun++; rrun++
  busy.value = false
  for (const k in a) a[k] = null
  a.pick = a.wait = a.quiz = a.copying = a.intro = a.right = a.mute = false; a.fl = 4; a.rv = 3
  dropGhost()
  hov.value = back.value = -1
  signGo?.(); verGo?.(); talk.stop()
}
// The character's asides. Each is said once, for as long as the page stays loaded.
const told = new Set()
const tell = (key, ...lines) => { if (told.has(key)) return Promise.resolve(false); told.add(key); return chat(lines) }
// Arriving on the page for the first time, it has a word to say before the first step can be started.
const hold = ref(false)
onActivated(async () => {
  if (phase.value !== 'one' || shown.value > 0 || told.has('hello')) return
  hold.value = true; told.add('hello')
  await transitionDone()
  hello()
})
// again: the line is gone back to (expert mode), which works as long as no step has been started
async function hello(again = false) {
  if (again && (phase.value !== 'one' || shown.value > 0)) return
  hold.value = true
  await chat(['Lamport is a digital signature scheme.', 'It relies solely on hash functions.', 'This one is from 1979!'], false, { reopen: () => hello(true) })
  hold.value = false
}
onDeactivated(() => { hush(); hold.value = false })
// The page is finished once the last part, the second signature, has been gone through.
watch([shown, ready, phase], () => { if (phase.value === 'twice' && shown.value >= STEPS.twice.length - 1 && ready.value) finish('lamport', shown.value >= STEPS.twice.length) /* the last step is optional: the next page opens without it, but is only pointed at once it is done */ })
// After verifying: keep the key and the message, and look at what signing again would give away.
function again() {
  clear()
  msg2.value = msg3.value = ''
  phase.value = 'twice'
  // the part opens with a word from the character, the first time; its first step waits until that is over
  hold.value = true
  transitionDone().then(() => tell('ots', 'This scheme is called a One-Time Signature (OTS).', 'Here we are going to understand why.')).then(() => {
    hold.value = false
    if (phase.value === 'twice' && shown.value === 0 && shared.value) reveal(1) // opened straight at this part with no message yet: the first step waits for one to be typed
  })
}
// Each part has its own link. The Gotcha bars only change the link; the page follows it.
const PARTS = { '': 'one', 'key-pair': 'all', 'one-time': 'twice' }
const goto = p => { location.hash = 'lamport' + (p ? '/' + p : '') }
function enter(p) {
  const want = PARTS[p ?? ''] ?? 'one'
  if (want === phase.value) return
  if (want === 'all') gotcha()
  else if (want === 'twice') again()
  else { clear(); reseed(); first.value = rnd(16); msg2.value = ''; phase.value = 'one' }
}
watch(() => props.part, enter)
onMounted(() => enter(props.part))
// "Gotcha": swap the two warm-up steps for the full scheme and generate the whole key.
function gotcha() {
  clear()
  reseed()
  phase.value = 'all'
  reveal(1)
}
// In the last part, Reset empties the second message only: the first signature stays, and the box waits for another message.
function reset2() {
  talk.stop(); dropGhost()
  a.two = a.three = a.four = null; grind.value = null
  msg2.value = msg3.value = ''
  resetSteps(1)
  nextTick(() => m2 && focusSoon(m2))
}
// And in the forger's step, only the forger's message: both signatures stay.
function reset3() {
  talk.stop(); dropGhost()
  a.three = a.four = null; grind.value = null
  msg3.value = ''
  resetSteps(2)
  nextTick(() => m3 && focusSoon(m3))
}
// Reset clears the message only: the key pair stays, and the sign step waits for a new message.
function reset() {
  clear()
  msg2.value = ''
  shared.value = ''
  phase.value = 'all'
  resetSteps(2)
}
</script>

<template>
  <section id="lamport" class="card px">
    <header class="card-h"><span class="num">1</span><h2>Lamport</h2></header>
    <ol ref="pipe" class="pipe">
      <li v-for="(st, ix) in steps" :key="st.k" :class="state(ix + 1)">
        <div class="steph">
          <h3>{{ st.title }}</h3>
          <button v-if="state(ix + 1) === 'next'" type="button" class="btn px sm on" :disabled="(hold && ix === 0) || ((st.k === 'sign' || st.k === 'first') && !msg) || (st.k === 'second' && (!msg2 || msg2 === msg)) || (st.k === 'forge' && (!msg3 || msg3 === msg || msg3 === msg2))" @click="go(ix + 1)">{{ st.action }}</button>
          <!-- Once the number exists, the same spot offers a redraw; its hash below follows. -->
          <button v-else-if="st.k === 'secret'" type="button" class="btn px sm on" :disabled="!ready || busy" @click="regen">regenerate</button>
        </div>
        <!-- The message is only needed from the signing step on. -->
        <MsgInput v-if="st.k === 'sign' && state(ix + 1) !== 'locked'" class="stepmsg" :link="false" :locked="state(ix + 1) === 'done'" @reset="reset" />

        <MsgInput v-if="st.k === 'first' && state(ix + 1) === 'next'" class="stepmsg" :link="false" />
        <div v-if="st.k === 'first' && state(ix + 1) === 'done'" class="msgin stepmsg">
          <label for="msg1">Message</label>
          <input id="msg1" class="inp px locked" type="text" readonly :value="msg">
        </div>
        <div v-if="st.k === 'second' && state(ix + 1) !== 'locked'" class="msgin stepmsg">
          <label for="msg2">Second message</label>
          <input id="msg2" v-model="msg2" :ref="x => { if (x && x !== m2) { m2 = x; focusSoon(x) } }" class="inp px" style="--ph: 24" type="text" placeholder="type a different message" autocomplete="off" spellcheck="false" :readonly="state(ix + 1) === 'done'" :class="{ locked: state(ix + 1) === 'done' }">
          <button v-if="state(ix + 1) === 'done'" type="button" class="btn px sm" @click="reset2">Reset</button>
        </div>
        <div v-if="st.k === 'forge' && state(ix + 1) !== 'locked'" class="msgin stepmsg">
          <label for="msg3">Forger's message</label>
          <input id="msg3" v-model="msg3" :ref="x => { if (x && x !== m3) { m3 = x; focusSoon(x) } }" class="inp px" style="--ph: 21" type="text" placeholder="type a third message" autocomplete="off" spellcheck="false" :readonly="state(ix + 1) === 'done'" :class="{ locked: state(ix + 1) === 'done' }">
          <button v-if="state(ix + 1) === 'done'" type="button" class="btn px sm" @click="reset3">Reset</button>
        </div>

        <div v-if="state(ix + 1) === 'done'" class="stepbody">
          <template v-if="st.k === 'secret'">
            <p ref="numEl" class="hexline">{{ a.num ?? hex(first) }}</p>
            <p class="note">16 random bytes that only the signer knows.</p>
          </template>

          <template v-else-if="st.k === 'pub'">
            <p class="hexline"><template v-if="a.arg !== null">H(<span ref="pubSlot">{{ a.arg }}</span>)</template><template v-else>{{ a.pub ?? hex(kp.pk[0][0]) }}</template></p>
            <p class="note">The hash of the secret can be shown to anyone.</p>
          </template>

          <template v-else-if="st.k === 'sk'">
            <div ref="skBox" class="lamwrap scroll" tabindex="0" role="region" aria-label="Private key, one row per digest bit. Scroll to see all 128 rows.">
              <table class="lam">
                <thead><tr><th>bit</th><th>secret for 0</th><th>secret for 1</th></tr></thead>
                <tbody>
                  <tr v-for="i in 128" :key="i">
                    <td class="ix">{{ i - 1 }}</td>
                    <td v-for="b in 2" :key="b" class="sec">{{ upTo('gen', i - 1) ? hex(kp.sk[b - 1][i - 1]) : ' ' }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </template>

          <template v-else-if="st.k === 'pk'">
            <div v-if="a.vquiz" v-write class="gotcha" role="status">
              <p>Bit <b>{{ a.vcur }}</b> of the digest is <b>{{ bits[a.vcur] }}</b>. Click the value in that row that the verifier compares the hash with.</p>
            </div>
            <div ref="pkBox" class="lamwrap scroll" tabindex="0" role="region" aria-label="Public key, one row per digest bit. Scroll to see all 128 rows.">
              <table class="lam calls">
                <thead><tr><th>bit</th><th>H(secret for 0)</th><th>H(secret for 1)</th></tr></thead>
                <tbody>
                  <tr v-for="i in 128" :key="i" :class="{ cur: a.vquiz && a.vcur === i - 1 }">
                    <td class="ix">{{ i - 1 }}</td>
                    <template v-for="b in 2" :key="b">
                      <td v-if="upTo('hashedTo', i - 1)" :class="[a.vhl === i - 1 && bits[i - 1] === b - 1 ? 'rev' : 'sec', a.vquiz && a.vcur === i - 1 ? 'choice' : '']"
                        :tabindex="a.vquiz && a.vcur === i - 1 ? 0 : undefined" :role="a.vquiz && a.vcur === i - 1 ? 'button' : undefined"
                        @click="vchoose(i - 1, b - 1)" @keydown.enter="vchoose(i - 1, b - 1)"><span :class="{ 'btn px on cellbtn': a.vquiz && a.vcur === i - 1 }">{{ hex(kp.pk[b - 1][i - 1]) }}</span></td>
                      <td v-else class="sec"><template v-if="i === 1 && a.arg0">H(<span class="slot0">{{ a.arg0[b - 1] }}</span>)</template><template v-else>{{ i === 1 && a.row0 ? a.row0[b - 1] : '\u00a0' }}</template></td>
                    </template>
                  </tr>
                </tbody>
              </table>
            </div>
          </template>

          <template v-else-if="st.k === 'sign'">
            <p class="hexline dgline">digest = <template v-if="redo?.arg != null">sha256(<span class="dslot">{{ redo.arg }}</span>)</template><template v-else>{{ redo?.line ?? hex(dg) }}</template></p>
            <div class="bitgrid pick" :class="{ focus: a.cur !== null }" role="img" :aria-label="'Digest bits: ' + bits.join('')" @mouseover="hover" @mouseleave="unhover">
              <template v-for="(d, k) in digits" :key="k">
                <template v-if="redo ? k < redo.conv : hov !== k">
                  <i v-for="j in 4" :key="j" :class="{ one: bits[k * 4 + j - 1], cur: (a.cur === k * 4 + j - 1 && a.fl >= 2) || (a.rule >= 2 && bits[k * 4 + j - 1] === a.rule - 2) || (a.cur === null && a.signed > SLOW + 1 && a.signed - 1 === k * 4 + j - 1), flipin: back === k || redo, circ: a.fl === 2 && a.cur === k * 4 + j - 1 }" :data-k="k">{{ bits[k * 4 + j - 1] }}</i>
                </template>
                <i v-else class="hx" :class="redo ? { flipout: redo.go && k === redo.conv } : 'flipin'" :data-k="k">{{ !redo || k < redo.typed ? d.toString(16) : '\u00a0' }}</i>
              </template>
            </div>
            <div v-if="a.signed !== null" v-write class="gotcha" role="status">
              <p v-if="a.quiz">Bit <b>{{ a.cur }}</b> of the digest is <b>{{ bits[a.cur] }}</b>. <span class="keep">Click the secret the signer reveals for it in the table.</span><template v-if="a.wrong !== null">{{ ' ' }}<span class="no">Not that one, try the other.</span></template></p>
              <p v-else-if="a.right">Right. Bit <b>{{ a.cur }}</b> is <b>{{ bits[a.cur] }}</b>, so the signer reveals the <b>secret for {{ bits[a.cur] }}</b>.</p>
              <p v-else-if="a.cur !== null">Bit <b>{{ a.cur }}</b> of the digest is <b :class="{ circ: a.fl === 1 }">{{ bits[a.cur] }}</b><template v-if="a.pick">, so the signer reveals the <b :class="{ circ: a.rv === 1 }">secret for {{ bits[a.cur] }}</b></template>.</p>
              <p v-else-if="a.intro"><span :class="{ circ: a.kfl === 1 }">The digest</span> of the message, as bits.</p>
              <p v-else-if="a.rule">A <b :class="{ circ: a.rule === 2 }">0</b> reveals the <b>secret for 0</b>, a <b :class="{ circ: a.rule === 3 }">1</b> reveals the <b>secret for 1</b>.</p>
              <p v-else-if="a.mute">&nbsp;</p>
              <p v-else-if="!a.signed && a.copying">The signer takes <span :class="{ circ: a.kfl === 2 }">the private key</span>.</p>
              <p v-else>{{ a.signed ? 'Now the rest of the bits.' : '\u00a0' }}</p>
              <button type="button" class="btn px on" :class="{ hid: !a.wait }" :disabled="!a.wait" @click="signGo?.()">Gotcha</button>
            </div>
            <p v-else class="narr">These 128 secrets are the signature.</p>
            <div ref="signBox" class="lamwrap scroll" tabindex="0" role="region" aria-label="Signature, one row per digest bit. Scroll to see all 128 rows.">
              <table class="lam">
                <thead><tr><th>bit</th><th>value</th><th>secret for 0</th><th>secret for 1</th></tr></thead>
                <tbody>
                  <tr v-for="i in 128" :key="i" :class="{ cur: a.cur === i - 1 && a.fl >= 4 }">
                    <td class="ix">{{ i - 1 }}</td>
                    <td class="ix bitv">{{ a.sb || upTo('signed', i - 1) || (a.cur === i - 1 && a.fl >= 3) ? bits[i - 1] : '\u00a0' }}</td>
                    <td v-for="b in 2" :key="b" :class="[(upTo('signed', i - 1) || (a.cur === i - 1 && a.pick && a.rv >= 3)) && bits[i - 1] === b - 1 ? 'rev' : 'sec', a.quiz && a.cur === i - 1 ? (a.wrong === b - 1 ? 'choice bad' : 'choice') : '']"
                      :tabindex="a.quiz && a.cur === i - 1 ? 0 : undefined" :role="a.quiz && a.cur === i - 1 ? 'button' : undefined"
                      @click="choose(i - 1, b - 1)" @keydown.enter="choose(i - 1, b - 1)"><span :class="{ 'btn px on cellbtn': a.quiz && a.cur === i - 1 }">{{ a.copied === false ? '\u00a0' : hex(kp.sk[b - 1][i - 1]) }}</span></td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p v-if="a.signed === null" class="note">Half of the private key is now public.</p>
          </template>

          <template v-else-if="st.k === 'first'">
            <!-- one bar for the whole step: its last sentence simply stays, without the button, once the step is done (a.one === null) -->
            <Talk :wait="t.wait && a.one !== null" :button="a.one !== null" @go="talk.go()">
              <template v-if="a.one === null || t.k === 'f1'">This is the signature made before. One secret of every pair is now public.</template>
              <template v-else>&nbsp;</template>
            </Talk>
            <div class="lamwrap scroll" tabindex="0" role="region" aria-label="First signature, one row per digest bit. Scroll to see all 128 rows.">
              <table class="lam fixed">
                <thead><tr><th style="width:44px">bit</th><th style="width:66px">value</th><th>secret for 0</th><th>secret for 1</th></tr></thead>
                <tbody>
                  <tr v-for="i in 128" :key="i">
                    <td class="ix">{{ i - 1 }}</td>
                    <td class="ix bitv">{{ bits[i - 1] }}</td>
                    <td v-for="b in 2" :key="b" :class="bits[i - 1] === b - 1 ? 'rev' : 'sec dim'">{{ hex(kp.sk[b - 1][i - 1]) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </template>

          <template v-else-if="st.k === 'second'">
            <Talk v-if="['s0', 'fill', 's1'].includes(t.k)" :wait="t.wait" :button="t.k !== 'fill'" @go="talk.go()">
              <template v-if="t.k === 's0'">The second digest has other bits, so it picks other secrets.</template>
              <template v-else-if="t.k === 'fill'">One more secret revealed for each bit.</template>
              <template v-else-if="t.k === 's1'">The two digests differ in <b>{{ differ }}</b> bits. For those, both secrets are now public.</template>
              <template v-else>&nbsp;</template>
            </Talk>
            <div ref="twoBox" class="lamwrap scroll" tabindex="0" role="region" aria-label="Second signature, one row per digest bit. Scroll to see all 128 rows.">
              <table class="lam fixed">
                <thead><tr><th style="width:44px">bit</th><th style="width:66px">value</th><th>secret for 0</th><th>secret for 1</th></tr></thead>
                <tbody>
                  <tr v-for="i in 128" :key="i">
                    <td class="ix">{{ i - 1 }}</td>
                    <td class="ix bitv">{{ upTo('two', i - 1) ? bits2[i - 1] : '\u00a0' }}</td>
                    <td v-for="b in 2" :key="b" :class="upTo('two', i - 1) ? (bits2[i - 1] === b - 1 ? 'rev' : 'sec dim') : 'sec'">{{ hex(kp.sk[b - 1][i - 1]) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </template>

          <template v-else-if="st.k === 'forge'">
            <Talk v-if="['g0', 'gfill', 'g1'].includes(t.k)" :wait="t.wait" :button="t.k !== 'gfill'" @go="talk.go()">
              <template v-if="t.k === 'g0'">The forger's message needs one secret per bit.</template>
              <template v-else-if="t.k === 'gfill'">The forger looks for each secret in the two signatures.</template>
              <template v-else-if="t.k === 'g1'">The forger found <b>{{ have3 }}</b> of them. Only <b class="miss">{{ 128 - have3 }}</b> are missing.</template>
              <template v-else>&nbsp;</template>
              <!-- both signatures together, one pair of squares per bit; shown inside the bar once the forger's table is in -->
              <template v-if="a.three === null" #extra>
                <div class="pubrows" role="img" :aria-label="differ + ' of 128 bits have both secrets public, and the forger misses ' + (128 - have3) + ' secrets'">
                  <span v-for="i in 128" :key="i" :class="{ hit: bits[i - 1] !== bits2[i - 1] }" :title="'bit ' + (i - 1)">
                    <i :class="{ on: bits[i - 1] === 0 || bits2[i - 1] === 0, miss: !src3[i - 1] && bits3[i - 1] === 0 }"></i><i :class="{ on: bits[i - 1] === 1 || bits2[i - 1] === 1, miss: !src3[i - 1] && bits3[i - 1] === 1 }"></i>
                  </span>
                </div>
                <p class="key">Every bit is a pair of squares, its secret for 0 above its secret for 1. A lit square is public, and a bright pair has both public. Red is a secret the forger needs and does not have.</p>
              </template>
            </Talk>
            <div v-else-if="a.three === null" v-write class="gotcha">
              <p>The forger found <b>{{ have3 }}</b> of them. Only <b class="miss">{{ 128 - have3 }}</b> are missing.</p>
              <div class="extra">
                <div class="pubrows" role="img" :aria-label="differ + ' of 128 bits have both secrets public, and the forger misses ' + (128 - have3) + ' secrets'">
                  <span v-for="i in 128" :key="i" :class="{ hit: bits[i - 1] !== bits2[i - 1] }" :title="'bit ' + (i - 1)">
                    <i :class="{ on: bits[i - 1] === 0 || bits2[i - 1] === 0, miss: !src3[i - 1] && bits3[i - 1] === 0 }"></i><i :class="{ on: bits[i - 1] === 1 || bits2[i - 1] === 1, miss: !src3[i - 1] && bits3[i - 1] === 1 }"></i>
                  </span>
                </div>
                <p class="key">Every bit is a pair of squares, its secret for 0 above its secret for 1. A lit square is public, and a bright pair has both public. Red is a secret the forger needs and does not have.</p>
              </div>
            </div>
            <div ref="forgeBox" class="lamwrap scroll" tabindex="0" role="region" aria-label="Forgery attempt, one row per digest bit. Scroll to see all 128 rows.">
              <table class="lam fixed">
                <thead><tr><th style="width:44px">bit</th><th style="width:66px">value</th><th>secret needed</th><th>found in</th></tr></thead>
                <tbody>
                  <tr v-for="i in 128" :key="i">
                    <td class="ix">{{ i - 1 }}</td>
                    <td class="ix bitv">{{ upTo('three', i - 1) ? bits3[i - 1] : '\u00a0' }}</td>
                    <template v-if="upTo('three', i - 1)">
                      <td :class="src3[i - 1] ? 'rev' : 'bad'">{{ src3[i - 1] ? hex(kp.sk[bits3[i - 1]][i - 1]) : 'unknown' }}</td>
                      <td :class="src3[i - 1] ? 'sec' : 'bad'">{{ FROM[src3[i - 1]] }}</td>
                    </template>
                    <template v-else><td class="sec">&nbsp;</td><td class="sec">&nbsp;</td></template>
                  </tr>
                </tbody>
              </table>
            </div>
          </template>

          <template v-else-if="st.k === 'grind'">
            <Talk v-if="['k0', 'krun', 'k1'].includes(t.k)" :wait="t.wait" :button="t.k !== 'krun'" @go="talk.go()">
              <template v-if="t.k === 'k0'">The forger adds random bytes to the message and hashes it again.</template>
              <template v-else-if="t.k === 'krun'">The forger keeps the try that misses the fewest secrets.</template>
              <template v-else-if="t.k === 'k1' && grind?.miss === 0">After <b>{{ fmt(grind.tries) }}</b> tries a message misses nothing. The forger can sign it without the private key.</template>
              <template v-else-if="t.k === 'k1'">After <b>{{ fmt(grind?.tries ?? 0) }}</b> tries the best message still misses <b>{{ grind?.miss }}</b> secrets. Every signature made with this key makes it easier, so a Lamport key signs one message and no more.</template>
              <template v-else>&nbsp;</template>
            </Talk>
            <dl class="hexline stats">
              <div><dt>tries</dt><dd>{{ fmt(grind?.tries ?? 0) }}</dd></div>
              <div><dt>message</dt><dd>{{ shownG.text }}</dd></div>
              <div><dt>missing</dt><dd>{{ shownG.miss }} of 128</dd></div>
              <div><dt>speed</dt><dd>{{ grind?.rate ? fmt(Math.round(grind.rate)) + ' tries per second' : 'measuring' }}</dd></div>
              <template v-if="ladder"><div v-for="l in ladder" :key="l.sigs"><dt>full forgery after {{ l.sigs }} signature{{ l.sigs > 1 ? 's' : '' }}</dt><dd>{{ l.time }}{{ l.sigs === 2 ? ' (now)' : '' }}</dd></div></template>
            </dl>
            <div v-if="grind?.on || a.four !== null" class="grindbar">
              <div class="gbar" role="progressbar" aria-label="Grinding progress" aria-valuemin="0" aria-valuemax="100" :aria-valuenow="Math.round((grind?.part ?? 0) * 100)"><i :style="{ width: (grind?.part ?? 0) * 100 + '%' }"></i></div>
              <button type="button" class="btn px sm" :disabled="!grind?.on" @click="stopGrind">Stop</button>
            </div>
            <!-- both signatures together, with the secrets the best try still misses in red; it changes as better tries are found -->
            <div class="pubrows" role="img" :aria-label="'This try misses ' + shownG.miss + ' of the 128 secrets it needs'">
              <span v-for="i in 128" :key="i" :class="{ hit: bits[i - 1] !== bits2[i - 1] }" :title="'bit ' + (i - 1)">
                <i :class="{ on: bits[i - 1] === 0 || bits2[i - 1] === 0, miss: !srcG[i - 1] && bitsG[i - 1] === 0 }"></i><i :class="{ on: bits[i - 1] === 1 || bits2[i - 1] === 1, miss: !srcG[i - 1] && bitsG[i - 1] === 1 }"></i>
              </span>
            </div>
            <p class="key">Red is a secret this message needs and does not have.</p>
          </template>

          <template v-else>
            <div v-if="a.checked !== null" v-write class="gotcha" role="status">
              <p v-if="a.vmsg === 'intro'">The verifier receives <span :class="{ circ: a.vfl === 1 }">the message</span> and <span :class="{ circ: a.vfl === 2 }">its signature</span>.</p>
              <p v-else-if="a.vmsg === 'copy0'">The verifier <span :class="{ circ: a.vfl === 3 }">computes the digest of the message.</span></p>
              <p v-else-if="a.vmsg === 'copy1'">The verifier takes <span :class="{ circ: a.vfl === 4 }">the signature</span>.</p>
              <p v-else-if="a.vmsg === 'hash'">The verifier <span :class="{ circ: a.vfl === 5 }">hashes the signature</span> value for bit <b>{{ a.vcur }}</b>.</p>
              <p v-else-if="a.vmsg === 'look'">Bit <b>{{ a.vcur }}</b> of the digest is <b>{{ bits[a.vcur] }}</b>, so this hash must equal <b>H(secret for {{ bits[a.vcur] }})</b> in the public key.</p>
              <p v-else-if="a.vmsg === 'match'">They are the same, so bit <b>{{ a.vcur }}</b> checks out.</p>
              <p v-else-if="a.vmsg === 'rule'">The hash is compared with <b>H(secret for 0)</b> when the bit is <b>0</b>, <b>H(secret for 1)</b> when it is <b>1</b>.</p>
              <p v-else-if="a.vmsg === 'quiz'">Bit <b>{{ a.vcur }}</b> of the digest is <b>{{ bits[a.vcur] }}</b>. Next, pick the value this hash must equal in the public key table.</p>
              <p v-else-if="a.vmsg === 'wrong'">Not that one. The values are different, so try the other.</p>
              <p v-else-if="a.vmsg === 'right'">Right. They are the same, so bit <b>{{ a.vcur }}</b> checks out.</p>
              <p v-else-if="a.vmsg === 'rest'">Now the rest of the bits.</p>
              <p v-else>&nbsp;</p>
              <button type="button" class="btn px on" :class="{ hid: !a.vwait }" :disabled="!a.vwait" @click="verGo?.()">Gotcha</button>
            </div>
            <div ref="verBox" class="lamwrap scroll" tabindex="0" role="region" aria-label="Verification, one row per digest bit. Scroll to see all 128 rows.">
              <table class="lam fixed">
                <thead><tr><th style="width:44px">bit</th><th style="width:66px">value</th><th>signature</th><th>H(signature)</th><th>public key</th></tr></thead>
                <tbody>
                  <tr v-for="i in 128" :key="i" :class="{ cur: a.vcur === i - 1 }">
                    <td class="ix">{{ i - 1 }}</td>
                    <td class="ix bitv">{{ a.checked === null || a.vb ? bits[i - 1] : '\u00a0' }}</td>
                    <td class="sec">{{ a.checked === null || a.vs ? h8(sig[i - 1]) : '\u00a0' }}</td>
                    <td :class="upTo('checked', i - 1) || (a.vcur === i - 1 && a.vpick) ? 'rev' : 'sec'"><button v-if="a.vcur === i - 1 && a.vask" type="button" class="btn px on cellbtn" @click="verGo?.()">hash</button><template v-else-if="a.vcur === i - 1 && a.varg !== null">H(<span class="vslot">{{ a.varg }}</span>)</template><template v-else>{{ upTo('checked', i - 1) ? h8(hashed[i - 1]) : a.vcur === i - 1 && a.vh !== null ? a.vh : '\u00a0' }}</template></td>
                    <td :class="a.vcur === i - 1 && a.vwrong ? 'bad' : upTo('checked', i - 1) || (a.vcur === i - 1 && a.vpick) ? 'rev' : 'sec'">{{ a.vcur === i - 1 && a.vwrong ? a.vwrong : upTo('checked', i - 1) || i - 1 < a.vp ? h8(kp.pk[bits[i - 1]][i - 1]) : '\u00a0' }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div v-if="a.checked === null" class="verdict px" :class="{ bad: !v.ok }" role="status">
              <b>{{ v.ok ? 'VALID' : 'INVALID' }}</b>
              <span>{{ v.checks.filter(Boolean).length }} of 128 revealed secrets hash to the public key.</span>
            </div>
          </template>
        </div>
      </li>
    </ol>

    <div v-if="phase === 'all' && shown >= 4 && ready && a.checked === null" v-write class="gotcha">
      <p>Now see what a second signature with the same key gives away.</p>
      <button type="button" class="btn px on" @click="goto('one-time')">Gotcha</button>
    </div>
    <div v-if="phase === 'one' && shown >= 2 && ready && !busy" v-write class="gotcha">
      <p>That was one secret and its hash. A real Lamport key does this 256 times, with two secrets for each of the 128 bits in a message digest.</p>
      <button type="button" class="btn px on" @click="goto('key-pair')">Gotcha</button>
    </div>
  </section>
</template>
