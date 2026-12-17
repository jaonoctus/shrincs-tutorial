<script setup>
import { computed, reactive, ref, inject, nextTick, watch, onMounted } from 'vue'
import { wots, withChecksum, digest, chain } from '../crypto/schemes.js'
import { hex, eq } from '../crypto/hash.js'
import { useSeed } from '../use.js'
import { sleep, calm, read, barText, POINT, circumscribe, indicate, across, sweep, carry, lift, liftCells, liftRow, dropGhost, settle, fillRows, useTalk, useCalc, rndHex } from '../steps.js'
import { nav } from '../nav.js'
import StepPage from '../components/StepPage.vue'
import { useAsides } from '../guide.js'
import Talk from '../components/Talk.vue'

const props = defineProps({ msg: String, part: String })
const msg = inject('msg')
const { seed, reseed } = useSeed('wots')
const kp = computed(() => wots.keygen(seed.value))
// chain 0, link by link: the secret, then each further hash
const links = computed(() => Array.from({ length: 16 }, (_, k) => wots.signDigits([kp.value.sk[0]], [k])[0]))
const digits = computed(() => withChecksum(digest(props.msg)))
const csum = computed(() => digits.value.slice(0, 32).reduce((s, d) => s + 15 - d, 0))
const sig = computed(() => wots.signDigits(kp.value.sk, digits.value))
const v = computed(() => { const r = wots.pkFromSig(sig.value, digits.value); return r.tips.every((t, c) => eq(t, kp.value.tips[c])) })
const X = d => d.toString(16)
const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹'
const sup = n => String(n).split('').map(c => SUP[c]).join('')
const sh = (x, n = 20) => hex(x).slice(0, n) + '…'
const DEMO = 11 // the digit signed by the single chain at the start
const SLOW = 2

const STEPS = {
  one: [
    { k: 'chain', title: 'A chain is a secret hashed again and again', action: 'hash' },
    { k: 'digit', title: 'One hex digit of the message digest picks what to reveal', action: 'pick' },
  ],
  all: [
    { k: 'sk', title: 'The private key is one chain per digit', action: 'generate' },
    { k: 'pk', title: 'The public key is the end of every chain', action: 'hash' },
    { k: 'sign', title: 'Sign by walking each chain by its digit', action: 'sign', msg: true },
    { k: 'sum', title: 'The checksum adds three more chains', action: 'add' },
    { k: 'verify', title: 'Verify by finishing every chain', action: 'verify' },
  ],
}
const phase = ref('one')
const steps = computed(() => STEPS[phase.value])
const page = ref(null)
const box = {}, setters = {} // the scrolling boxes, by step
const setBox = k => (setters[k] ??= e => { box[k] = e })
const rowsOf = k => [...(box[k]?.querySelectorAll('tbody tr') ?? [])]

// Animation state: null means "finished", so a step that never animated shows its final view.
const a = reactive({ st: 9, lit: true, vfl: 0, vRow: null, vHops: 0, guess: null, bad: null, tried: null, vbad: null, chain: null, hl: null, digit: null, sk: null, pk: null, hops: null, hopRow: null, sRow: null, sHops: 0, copied: null, cur: null, done: null, sum: null, vd: null, vs: null, vp: null, vcur: null, vdone: null, vhl: null, ok: null })
const upTo = (k, i) => a[k] === null || i < a[k]
const tell = useAsides() // the character's asides, each said once
const talk = useTalk(), t = talk.t
const calc = useCalc(), c = calc.c

function prime(k) {
  if (k === 'chain') a.chain = 0
  else if (k === 'digit') a.digit = 0
  else if (k === 'sk') a.sk = 0
  else if (k === 'pk') { a.pk = 0; a.hops = 0; a.hopRow = null }
  else if (k === 'sign') { a.done = 0; a.copied = false; a.cur = null; a.st = 9; a.lit = true; a.sRow = null; a.sHops = 0 }
  else if (k === 'sum') a.sum = 0
  else if (k === 'verify') { a.vRow = null; a.vHops = 0; a.vdone = 0; a.vd = false; a.vs = 0; a.vp = 0; a.vcur = a.vhl = null; a.ok = false }
}
async function play(k, live) {
  const ask = m => talk.ask(m, live)
  if (k === 'chain') {
    await sleep(500); if (!live()) return
    if (!await settle(x => { c.tmp.l0 = x }, hex(links.value[0]), live)) return
    a.chain = 1
    await sleep(600); if (!live()) return
    // the second value is the hash of the first, shown as a call; the rest follow directly
    if (!await calc.run({ id: 'l1', fn: 'H', hold: 'value above', from: rowsOf('chain')[0]?.children[1], text: hex(links.value[0]), target: hex(links.value[1]), live })) return
    a.chain = 2
    if (!await ask('l1')) return
    if (!await calc.run({ id: 'l2', fn: 'H', hold: 'value above', from: rowsOf('chain')[1]?.children[1], text: hex(links.value[1]), target: hex(links.value[2]), live })) return
    a.chain = 3
    if (!await ask('l2')) return
    talk.say('lrest')
    if (!await fillRows(box.chain, n => { a.chain = n }, 4, 16, live)) return
  } else if (k === 'digit') {
    await sleep(500); if (!live()) return
    if (!await ask('d1')) return
    a.digit = 1
    // point at that link in the chain above, then bring it down
    const b = box.chain, tr = rowsOf('chain')[DEMO], y0 = scrollY
    // the table goes back to its first column, so the number of hashes of that row can be seen, and stays there for the copy
    if (b && tr) { b.scrollIntoView({ behavior: 'smooth', block: 'center' }); b.scrollTop = Math.max(0, tr.offsetTop - 80); b.scrollTo({ left: 0, behavior: 'smooth' }) }
    await sleep(800); if (!live()) return
    a.hl = DEMO
    await sleep(1000); if (!live()) return
    if (!await carry([{ from: tr?.children[1], to: document.querySelector('.demoslot'), stay: true }], live, y0)) return
    a.digit = 2
    if (!await ask('d2')) return
    if (!await ask('d3')) return
    a.digit = null
  } else if (k === 'sk') {
    await fillRows(box.sk, n => { a.sk = n }, 1, 32, live)
  } else if (k === 'pk') {
    await sleep(600); if (!live()) return
    if (box.sk) box.sk.scrollTop = 0
    // Every row has the strip; a row filled in later gets all 15 at once.
    // The first chain is walked in its row, one hash after the other, a strip of 15 marks along the bottom of the cell
    // counting them. The first hash is shown as the call H(secret), with the secret carried in from the private key;
    // the second as H(of the value it just gave); the rest follow quickly, the value changing with every mark.
    a.hopRow = 0; a.hops = 0
    if (!await calc.run({ id: 'p0', fn: 'H', hold: 'secret', from: rowsOf('sk')[0]?.children[1], text: hex(kp.value.sk[0]), target: hex(links.value[1]), live })) return
    a.hops = 1
    await sleep(500); if (!live()) return
    c.fn = 'H'; c.arg = hex(links.value[1]); c.at = 'p0'
    await sleep(900); if (!live()) return
    c.at = null
    if (!await settle(x => { c.tmp.p0 = x }, hex(links.value[2]), live)) return
    a.hops = 2
    await sleep(500); if (!live()) return
    for (let n = 3; n <= 15; n++) {
      for (let f = 0; f < 3; f++) { c.tmp.p0 = rndHex(32); await sleep(45); if (!live()) return }
      c.tmp.p0 = hex(links.value[n]); a.hops = n
      await sleep(170); if (!live()) return
    }
    a.pk = 1
    if (!await ask('p1')) return
    talk.say('prest')
    // every other chain is walked the same way before the next row starts: its 15 marks come on one by one, the
    // value changing with each, and then the end of the chain stands in the row. The first few slowly, the rest fast.
    for (let r = 1; r < 32; r++) {
      a.hopRow = r; a.hops = 0
      const tr = rowsOf('pk')[r], b = box.pk
      if (tr && b) b.scrollTop = Math.max(0, tr.offsetTop + tr.offsetHeight - b.clientHeight + (b.querySelector(':scope > .hbar')?.offsetHeight ?? 0))
      for (let n = 1; n <= 15; n++) { a.hops = n; c.tmp['p' + r] = rndHex(32); await sleep(r <= 3 ? 45 : 14); if (!live()) return }
      a.pk = r + 1; delete c.tmp['p' + r]
      await sleep(r <= 3 ? 150 : 20); if (!live()) return
    }
    a.pk = null; a.hopRow = null
    await sleep(500); if (!live()) return
    box.pk?.scrollTo({ top: 0, behavior: 'smooth' })
  } else if (k === 'sign') {
    // A row's chain is walked in its signature cell, as in the public key table: the strip of 15 marks lights one mark
    // per hash and stops at the digit, so it shows how far along the chain the revealed value is. The first hash is
    // the call H(secret), with the secret carried in; the others follow quickly. With no hash to do (digit 0) the
    // secret itself is carried over.
    const walkRow = async (i, n, point = false) => {
      const tr = rowsOf('sign')[i], sk = kp.value.sk[i], id = 's' + i
      const link = k => hex(chain(sk, 0, k, i)) // hashed in this row's own chain: every chain hashes differently
      a.sRow = i; a.sHops = 0
      if (!n) {
        if (!await carry([{ from: tr?.children[2], to: tr?.children[3], text: hex(sk) }], live)) return false
        c.tmp[id] = hex(sk)
        return live()
      }
      if (!await calc.run({ point, id, fn: 'H', hold: 'secret', from: tr?.children[2], text: hex(sk), target: link(1), live })) return false
      a.sHops = 1
      await sleep(400); if (!live()) return false
      for (let k = 2; k <= n; k++) {
        for (let f = 0; f < 3; f++) { c.tmp[id] = rndHex(32); await sleep(45); if (!live()) return false }
        c.tmp[id] = link(k); a.sHops = k
        await sleep(170); if (!live()) return false
      }
      return live()
    }
    const signRow = (i, point = false) => walkRow(i, digits.value[i], point)
    await sleep(600); if (!live()) return
    if (!await ask('intro')) return
    talk.say('take')
    // only the secrets go: they rise out of the private key table and land in the secret column
    if (!await liftCells(box.sk, 'td:nth-child(2)', box.sign, r => rowsOf('sign')[r]?.children[2], live, () => { a.copied = null })) return
    await sleep(600); if (!live()) return
    for (let i = 0; i < SLOW; i++) {
      // One row, a thing at a time (a.st says how far it is). The first half of the sentence is written and read; a box
      // is drawn around the digit where it is written, then the digit lights up in the digest with a box, then the row
      // lights up with one box around its chain number and digit. Then the second half is written and read, a box is
      // drawn around its number of hashes, the call is written in the row with a box around it, and only then is the
      // secret carried into the call and hashed.
      a.cur = i; a.st = 0; a.lit = false; talk.say('row')
      await read(); if (!live()) return
      a.st = 1
      await sleep(POINT); if (!live()) return
      a.st = 2
      await sleep(POINT); if (!live()) return
      a.st = 3
      await nextTick()
      const tds = rowsOf('sign')[i]?.children ?? []
      circumscribe(tds[0], tds[1])
      await sleep(POINT); if (!live()) return
      a.lit = true // the row is coloured only once its box has been drawn
      await sleep(500); if (!live()) return
      const had = barText().length
      a.st = 4
      await read(had); if (!live()) return
      a.st = 5
      await sleep(POINT); if (!live()) return
      if (!await signRow(i, true)) return
      if (!await ask('row')) return
      a.done = i + 1
    }
    a.cur = null; a.st = 9
    if (!await ask('rule')) return
    // The reader's turn. A wrong number is carried out too: the secret is hashed that many times, and only
    // then do the number and the result turn red.
    a.tried = [] // wrong numbers already tried stay red
    for (;;) {
      a.cur = SLOW; a.guess = a.bad = null
      if (!await talk.pick('quiz', live)) return
      const d = a.guess
      if (d === null || d === digits.value[SLOW]) break
      if (!await walkRow(SLOW, d)) return
      a.bad = d; a.tried = [...a.tried, d]
      if (!await ask('wrong')) return
      delete c.tmp['s' + SLOW]; a.sHops = 0
    }
    if (!await signRow(SLOW)) return
    if (!await ask('right')) return
    a.done = SLOW + 1; a.cur = null; talk.say('rest')
    await sleep(400); if (!live()) return
    // the rest: each row walks its chain as far as its digit says before the next row starts
    for (let r = SLOW + 1; r < 32; r++) {
      a.sRow = r; a.sHops = 0
      const tr = rowsOf('sign')[r], b = box.sign
      if (tr && b) b.scrollTop = Math.max(0, tr.offsetTop + tr.offsetHeight - b.clientHeight + (b.querySelector(':scope > .hbar')?.offsetHeight ?? 0))
      for (let n = 1; n <= digits.value[r]; n++) { a.sHops = n; c.tmp['s' + r] = rndHex(32); await sleep(r <= SLOW + 3 ? 45 : 14); if (!live()) return }
      a.done = r + 1; delete c.tmp['s' + r]
      await sleep(r <= SLOW + 3 ? 150 : 30); if (!live()) return
    }
    a.done = null; a.sRow = null
    await sleep(500); if (!live()) return
    box.sign?.scrollTo({ top: 0, behavior: 'smooth' })
    tell('hole', 'Looks finished, right? It is not safe yet.')
  } else if (k === 'sum') {
    await sleep(500); if (!live()) return
    if (!await ask('c1')) return
    // The sum is worked out beside the signature table, in labels that float over it. Nothing in them is swapped for something
    // else: a label is made of pieces that open and close, so the others slide to make room, and a value that goes somewhere
    // travels there. The digit leaves its cell, turns into its number, gets "15 −" in front and "= result" behind; the result
    // flies over to the total and is counted into it. The first two digits go slowly, each waiting for a "Gotcha"; the
    // other 30 run through quickly, the table scrolling along.
    talk.say('cadd')
    await read(); if (!live()) return
    const b = box.sign, chips = []
    const chip = (cls = '') => { const e = document.createElement('span'); e.className = 'floatchip ' + cls; e.setAttribute('aria-hidden', 'true'); document.body.appendChild(e); chips.push(e); return e }
    const put = (e, x, y) => { e.style.left = x + scrollX + 'px'; e.style.top = y + scrollY + 'px' }
    try {
      // the table has to be on screen for any of it (the "Gotcha" below may have moved the page since)
      const showTable = async () => { if (!b) return; const r = b.getBoundingClientRect(); if (r.top < 60 || r.bottom > innerHeight - 20) { scrollBy({ top: r.top - 90, behavior: 'smooth' }); await sleep(750) } }
      if (b) { b.scrollTop = 0; b.scrollLeft = 0 }
      await showTable(); if (!live()) return
      if (!await sweep(b, live)) return // if the table has not been shown across yet, it is now, and not in the middle of the sum
      // the label beside a row's digit, and the total right next to it, on the same row: both move down the table together
      const row = chip('wide'), tot = chip('total wide')
      row.style.width = 'calc(12ch + 44px)'; tot.style.width = 'calc(16ch + 40px)' // fixed widths, for the longest thing each has to say: the labels themselves never change size
      const piece = (label, text) => { const e = document.createElement('span'); e.className = 'pc'; e.textContent = text; label.appendChild(e); return e }
      const open = (e, text) => { if (text !== undefined) e.textContent = text; e.style.width = e.scrollWidth + 'px'; e.classList.add('in') }
      const shut = (...es) => es.forEach(e => { e.style.width = '0px'; e.classList.remove('in') })
      const hexa = piece(row, ''), eq1 = piece(row, ' = '), pre = piece(row, '15 − '), num = piece(row, ''), eq2 = piece(row, ' = '), res = piece(row, '')
      piece(tot, 'total = ').classList.add('in'); tot.firstChild.style.width = 'auto'
      const sum = piece(tot, '0'), plus = piece(tot, ' + '), add = piece(tot, '')
      sum.classList.add('in'); sum.style.width = 'auto'
      // a value travels from where it stands (a rectangle) into a piece that has been opened for it and is still blank
      const travel = async (text, src, to) => {
        const f = chip('trip up'), from = src.getBoundingClientRect(); f.textContent = text
        f.style.transition = 'none' // put in its starting place and colour at once, and only then set off
        f.style.color = getComputedStyle(src).color // plain text: it takes on the colour of the text it is going to on the way
        put(f, from.left + (from.width - f.offsetWidth) / 2, from.top + (from.height - f.offsetHeight) / 2)
        void f.offsetWidth; f.style.transition = ''
        const q = to.getBoundingClientRect(); f.style.color = getComputedStyle(to.parentElement).color; put(f, q.left + (q.width - f.offsetWidth) / 2, q.top + (q.height - f.offsetHeight) / 2)
        await sleep(700)
        to.classList.remove('blank'); f.remove()
        return live()
      }
      const beside = i => {
        const c = rowsOf('sign')[i]?.children[1]?.getBoundingClientRect(); if (!c) return
        const vw = document.documentElement.clientWidth
        const x = Math.max(6, Math.min(c.right + 6, vw - row.offsetWidth - 8)), y = c.top + (c.height - row.offsetHeight) / 2
        put(row, x, y)
        const r = { left: x, top: y, right: x + row.offsetWidth, bottom: y + row.offsetHeight } // where it is going, not where it is on the way there
        // on a screen too narrow for the two side by side (a phone), the total goes under the sum, not past the edge
        if (r.right + 10 + tot.offsetWidth > vw - 8) put(tot, Math.max(6, Math.min(r.left, vw - tot.offsetWidth - 8)), r.bottom + 6)
        else put(tot, r.right + 10, r.top)
      }
      let total = 0
      const count = async r => { // the total runs up to its new value while what was added closes
        const ms = Math.max(45, Math.min(110, 700 / Math.max(1, r)))
        shut(plus, add)
        for (let k = 0; k < r; k++) { sum.textContent = ++total; await sleep(ms); if (!live()) return false }
        return true
      }
      for (let i = 0; i < 2; i++) {
        const d = digits.value[i], r = 15 - d, cell = () => rowsOf('sign')[i]?.children[1]
        await showTable(); if (!live()) return
        if (!await across(cell(), live)) return // a table that is still being shown across (on a phone) is waited for
        shut(hexa, eq1, pre, num, eq2, res); beside(i)
        await sleep(600); if (!live()) return
        circumscribe(cell())
        await sleep(POINT); if (!live()) return
        row.classList.add('up'); tot.classList.add('up')
        // the digit, as it is written in the table, goes into the label
        const first = d > 9 ? hexa : num
        first.classList.add('blank'); open(first, X(d))
        await sleep(400); if (!live()) return
        const at = cell()
        if (at) { if (!await travel(X(d), at, first)) return } else first.classList.remove('blank')
        await sleep(700); if (!live()) return
        if (d > 9) { // a letter: its number opens beside it, and then only the number stays
          open(eq1); open(num, d)
          await sleep(1900); if (!live()) return
          shut(hexa, eq1)
          await sleep(900); if (!live()) return
        }
        open(pre) // the number slides over to make room
        await sleep(1700); if (!live()) return
        open(eq2); open(res, r)
        await sleep(1700); if (!live()) return
        // the result goes over to the total, where room opens for it, and is counted in
        add.classList.add('blank'); open(plus); open(add, r)
        await sleep(450); if (!live()) return
        if (!await travel(r, res, add)) return
        await sleep(1100); if (!live()) return
        if (!await count(r)) return
        await sleep(500); if (!live()) return
        if (!await ask('cadd')) return
        row.classList.remove('up')
        await sleep(250); if (!live()) return
      }
      talk.say('crest')
      await read(); if (!live()) return
      await showTable(); if (!live()) return
      // the formula stays as it is and goes down the rows; only the digit and its result change
      shut(hexa, eq1); open(pre); open(num, ' 0'); open(eq2); open(res, ' 0')
      for (let i = 2; i < 32; i++) {
        const d = digits.value[i], r = 15 - d, tr = rowsOf('sign')[i], slow = i < 5
        if (tr && b) b.scrollTop = Math.max(0, tr.offsetTop + tr.offsetHeight - b.clientHeight + (b.querySelector(':scope > .hbar')?.offsetHeight ?? 0))
        num.textContent = String(d).padStart(2); res.textContent = String(r).padStart(2)
        beside(i); row.classList.add('up')
        if (slow) {
          await sleep(800); if (!live()) return
          add.classList.add('blank'); open(plus); open(add, r)
          await sleep(300); if (!live()) return
          if (!await travel(r, res, add)) return
          await sleep(350); if (!live()) return
          if (!await count(r)) return
        } else { total += r; sum.textContent = total }
        await sleep(slow ? 250 : 320); if (!live()) return
      }
      row.classList.remove('up')
      await sleep(700); if (!live()) return
      if (!await ask('c2')) return
      b?.scrollTo({ top: 0, behavior: 'smooth' })
    } finally { chips.forEach(e => e.remove()) }
    for (let i = 1; i <= 3; i++) { a.sum = i; await sleep(500); if (!live()) return }
    a.sum = null
  } else if (k === 'verify') {
    const left = i => 15 - digits.value[i]
    // The chain of a row is walked to its end, a hash at a time, as it was when signing: the marks under the value start
    // with the hashes the signer did (the digit), the value is copied into the next column, and there the hashes follow, each
    // lighting the next mark. n: how many more hashes (the right number ends on the 15th mark).
    const walk = async (i, n) => {
      const tr = rowsOf('verify')[i], d = digits.value[i], id = 'v' + i
      const link = k => hex(chain(sig.value[i], d, d + k, i)).slice(0, 20)
      a.vRow = i; a.vHops = d
      // the table goes to the signature column, the value is carried into the column on its right, and the table follows it there
      if (!await carry([{ from: tr?.children[2], to: tr?.children[3], text: sh(sig.value[i]) }], live)) return false
      c.tmp[id] = sh(sig.value[i])
      if (!n) return live()
      await sleep(700); if (!live()) return false
      // and there it is hashed on, a hash at a time, each lighting the next mark
      for (let k = 1; k <= n; k++) {
        for (let f = 0; f < 3; f++) { c.tmp[id] = rndHex(20) + '…'; await sleep(45); if (!live()) return false }
        c.tmp[id] = link(k) + '…'; a.vHops = d + k
        await sleep(170); if (!live()) return false
      }
      await sleep(500)
      return live()
    }
    const finish = i => walk(i, left(i))
    // scroll up to the public key table, point at the end of chain i, and carry it down
    const fetch = async i => {
      const y0 = scrollY, b = box.pk
      if (b) { b.scrollTop = 0; b.scrollIntoView({ behavior: 'smooth', block: 'center' }) }
      await sleep(800); if (!live()) return false
      a.vhl = i
      await sleep(1100); if (!live()) return false
      if (!await carry([{ from: rowsOf('pk')[i]?.children[1], to: rowsOf('verify')[i]?.children[4], text: sh(kp.value.tips[i]) }], live, y0)) return false
      a.vhl = null; a.vp = i + 1
      await sleep(600)
      return live()
    }
    await sleep(600); if (!live()) return
    // "the message" is pointed at where it is said, then on the page: the message box is up in the sign step, so the
    // page goes up to it and comes back down. Then "its signature" the same way: the signature column of the sign table.
    talk.say('intro')
    if (!calm() && !nav.fast) {
      const was = scrollY, back = async () => { scrollTo({ top: was, behavior: 'smooth' }); await sleep(700); return live() }
      await read(); if (!live()) return
      a.vfl = 3
      await sleep(POINT); a.vfl = 0; if (!live()) return
      const msg = page.value?.pipe?.querySelector('.stepmsg input')
      if (msg) {
        msg.scrollIntoView({ behavior: 'smooth', block: 'center' })
        await sleep(700); if (!live()) return
        circumscribe(msg)
        await sleep(POINT + 300); if (!live()) return
        if (!await back()) return
      }
      a.vfl = 4
      await sleep(POINT); a.vfl = 0; if (!live()) return
      // first the 32 values in the sign table, then the 3 that sign the checksum, in the table under it
      for (const b of [box.sign, box.sum]) {
        if (!b) continue
        b.scrollTop = 0
        b.scrollIntoView({ behavior: 'smooth', block: 'center' })
        await sleep(700); if (!live()) return
        const fb = b.getBoundingClientRect(), cells = [...b.querySelectorAll('td.rev')].filter(e => { const r = e.getBoundingClientRect(); return r.top >= fb.top && r.bottom <= fb.bottom + 1 }) // the ones the table shows
        if (cells[0] && !await across(cells[0], live)) return
        indicate(...cells)
        await sleep(1400); if (!live()) return
      }
      if (!await back()) return
    }
    if (!await talk.hold(live)) return
    // Each copy the same way: its sentence is read, what is copied is pointed at in it, and only then does the page go
    // up to where that is and bring it down.
    const say = async (k, fl) => {
      talk.say(k)
      if (calm() || nav.fast) return live()
      await read(); if (!live()) return false
      a.vfl = fl
      await sleep(POINT); a.vfl = 0
      return live()
    }
    const down = scrollY // where the verify table is in view: the copies are carried back to here
    if (!await say('copy0', 1)) return
    // the digits leave their row, turn into a column, and land in the digit column
    { const grid = page.value?.pipe?.querySelector('.diggrid')
      if (grid && !calm() && !nav.fast) { // the page goes up to the digest, which is pointed at there before its digits leave
        grid.scrollIntoView({ behavior: 'smooth', block: 'center' })
        await sleep(700); if (!live()) return
        circumscribe(grid)
        await sleep(POINT); if (!live()) return
      }
      if (!await liftRow(grid, grid?.children ?? [], box.verify, r => rowsOf('verify')[r]?.children[1], live, () => { a.vd = true }, down)) return }
    if (!await talk.hold(live)) return
    if (!await say('copy1', 2)) return
    // only the signature values go: they rise out of their column and land in the verify table's signature column
    if (!await liftCells(box.sign, 'td.rev', box.verify, r => rowsOf('verify')[r]?.children[2], live, () => { a.vs = 32 })) return
    // and the three values that sign the checksum: they are part of the signature too, so they go under the other 32.
    // The verify table is turned to its last rows for them, and back to its first once they are in.
    if (calm() || nav.fast || !box.verify) a.vs = 35
    else {
      await sleep(500); if (!live()) return
      box.verify.scrollTo({ top: box.verify.scrollHeight, behavior: 'smooth' })
      await sleep(700); if (!live()) return
      if (!await liftCells(box.sum, 'td.rev', box.verify, r => rowsOf('verify')[32 + r]?.children[2], live, () => { a.vs = 35 })) return
      await sleep(700); if (!live()) return
      box.verify.scrollTo({ top: 0, behavior: 'smooth' })
      await sleep(600); if (!live()) return
    }
    await sleep(700); if (!live()) return
    for (let i = 0; i < SLOW; i++) {
      a.vcur = i
      if (!await talk.say('hash') || !live()) return // the digit is pointed at first: the table is only moved on once that is over
      if (!await finish(i)) return
      if (!await ask('look')) return
      if (!await fetch(i)) return
      a.ok = true
      if (!await ask('match')) return
      a.vdone = i + 1; a.ok = false
    }
    a.vcur = null
    if (!await ask('rule')) return
    a.vcur = SLOW
    // The reader's turn. A wrong number is carried out too: the signature value is hashed that many more times,
    // the end of the chain is fetched from the public key, and only then do the number and the two values turn red.
    a.tried = []
    for (;;) {
      a.vcur = SLOW; a.guess = a.vbad = null
      if (!await talk.pick('quiz', live, 'vquiz')) return
      const d = a.guess
      if (d === null || d === left(SLOW)) break
      if (!await walk(SLOW, d)) return
      if (!await fetch(SLOW)) return
      a.vbad = d; a.tried = [...a.tried, d]
      if (!await ask('wrong')) return
      delete c.tmp['v' + SLOW]; a.vp = SLOW; a.vHops = 0
    }
    if (!await finish(SLOW)) return
    if (!await fetch(SLOW)) return
    a.ok = true
    if (!await ask('right')) return
    a.vdone = SLOW + 1; a.ok = false; a.vcur = null; a.vRow = null; talk.say('rest')
    await sleep(400); if (!live()) return
    if (!await fillRows(box.verify, n => { a.vdone = n }, SLOW + 2, 35, live)) return
    tell('valid', '560 bytes, down from 2,048. Same message.', 'The price is time. Every digit costs up to 15 hashes, to sign and again to verify.')
  }
  talk.say(null)
}
function clear() {
  talk.stop(); calc.clear(); dropGhost()
  for (const k in a) a[k] = null
  a.st = 9; a.lit = true
}
async function gotcha() {
  clear(); page.value.reset(); reseed()
  phase.value = 'all'
  await nextTick()
  page.value.reveal(1)
}
// Each part has its own link. The Gotcha bar only changes the link; the page follows it.
const goto = p => { location.hash = 'winternitz' + (p ? '/' + p : '') }
function enter(p) {
  const want = p === 'full' ? 'all' : 'one'
  if (want === phase.value) return
  if (want === 'all') gotcha()
  else { clear(); page.value.reset(); phase.value = 'one' }
}
watch(() => props.part, enter)
onMounted(() => enter(props.part))
function reset() { clear(); msg.value = '' } // the keys stay; only the message and what was made from it go
</script>

<template>
  <StepPage ref="page" id="winternitz" :last="phase === 'all'" n="2" title="Winternitz" hello="1979 as well. Robert Winternitz suggested it to Ralph Merkle, who put it in his paper." :steps="steps" :prime="prime" :play="play" @reset="reset">
    <template #chain>
      <Talk v-if="a.chain !== null" :wait="t.wait" @go="talk.go()">
        <template v-if="t.k === 'l1'">The first value is a secret. The second is the hash of the first.</template>
        <template v-else-if="t.k === 'l2'">The third is the hash of the second. Every value is the hash of the one above it.</template>
        <template v-else-if="t.k === 'lrest'">And so on, 15 hashes in all.</template>
        <template v-else>&nbsp;</template>
      </Talk>
      <p v-else class="narr">Every value is the hash of the one above it. The first is the secret, the last is public.</p>
      <div :ref="setBox('chain')" class="lamwrap scroll" tabindex="0" role="region" aria-label="One hash chain, 16 values">
        <table class="lam fixed">
          <thead><tr><th style="width:70px">hashes</th><th>value</th></tr></thead>
          <tbody>
            <tr v-for="k in 16" :key="k">
              <td class="ix ctr">{{ k - 1 }}</td>
              <td :class="a.hl === k - 1 ? 'rev' : 'sec'"><template v-if="c.at === 'l' + (k - 1)">{{ c.fn }}(<span class="calcslot">{{ c.arg }}</span>)</template><template v-else>{{ upTo('chain', k - 1) ? hex(links[k - 1]) : c.tmp['l' + (k - 1)] ?? ' ' }}</template></td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>

    <template #digit>
      <div class="strip" aria-hidden="true"><i v-for="d in 16" :key="d" :class="{ on: a.digit !== 0 && d - 1 === DEMO }">{{ X(d - 1) }}</i></div>
      <p class="hexline">signature for digit {{ X(DEMO) }} = <span class="demoslot">{{ a.digit === null || a.digit >= 2 ? hex(links[DEMO]) : ' ' }}</span></p>
      <Talk v-if="a.digit !== null" :wait="t.wait" @go="talk.go()">
        <template v-if="t.k === 'd1'">A hex digit is a number from 0 to 15. Take the digit <b>{{ X(DEMO) }}</b>, which is <b>{{ DEMO }}</b>.</template>
        <template v-else-if="t.k === 'd2'">To sign the digit <b>{{ X(DEMO) }}</b>, the signer reveals the value after <b>{{ DEMO }}</b> hashes.</template>
        <template v-else-if="t.k === 'd3'">Anyone can hash it <b>{{ 15 - DEMO }}</b> more times and reach the public end of the chain. Nobody can go back up toward the secret.</template>
        <template v-else>&nbsp;</template>
      </Talk>
      <p v-else class="narr">The digit is the number of hashes. From the revealed value anyone can reach the end of the chain, and nobody can go back up.</p>
    </template>

    <template #sk>
      <div :ref="setBox('sk')" class="lamwrap scroll" tabindex="0" role="region" aria-label="Private key, one chain per digit">
        <table class="lam fixed">
          <thead><tr><th style="width:70px">chain</th><th>secret</th></tr></thead>
          <tbody><tr v-for="i in 32" :key="i"><td class="ix ctr">{{ i - 1 }}</td><td class="sec">{{ upTo('sk', i - 1) ? hex(kp.sk[i - 1]) : ' ' }}</td></tr></tbody>
        </table>
      </div>
    </template>

    <template #pk>
      <Talk v-if="a.pk !== null" :wait="t.wait" @go="talk.go()">
        <template v-if="t.k === 'p1'">The secret of chain <b data-at="table.lam tbody tr:nth-child(1) td:nth-child(2)">0</b>, hashed 15 times, gives the end of that chain. The signer does the same for all 32 chains.</template>
        <template v-else-if="t.k === 'prest'">Now the rest of the chains.</template>
        <template v-else>&nbsp;</template>
      </Talk>
      <div :ref="setBox('pk')" class="lamwrap scroll" tabindex="0" role="region" aria-label="Public key, the end of every chain">
        <table class="lam fixed">
          <thead><tr><th style="width:70px">chain</th><th>end of the chain (secret hashed 15 times)</th></tr></thead>
          <tbody>
            <tr v-for="i in 32" :key="i">
              <td class="ix ctr">{{ i - 1 }}</td>
              <td class="hopcell" :class="a.vhl === i - 1 ? 'rev' : 'sec'"><span class="hops" aria-hidden="true"><i v-for="h in 15" :key="h" :class="{ on: a.hopRow === i - 1 ? h <= a.hops : upTo('pk', i - 1) }"></i></span><template v-if="c.at === 'p' + (i - 1)">{{ c.fn }}(<span class="calcslot">{{ c.arg }}</span>)</template><template v-else>{{ upTo('pk', i - 1) ? hex(kp.tips[i - 1]) : c.tmp['p' + (i - 1)] ?? ' ' }}</template></td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>

    <template #sign>
      <p class="hexline">digest = {{ hex(digest(props.msg)) }}</p>
      <div class="diggrid half" role="img" :aria-label="'Digest digits: ' + digits.slice(0, 32).map(X).join('')">
        <i v-for="(d, i) in digits.slice(0, 32)" :key="i" :class="{ cur: (a.cur === i && a.st >= 2) || (a.cur === null && a.done > SLOW + 1 && a.done - 1 === i), circ: a.st === 2 && a.cur === i }">{{ X(d) }}</i>
      </div>
      <Talk v-if="a.done !== null" :wait="t.wait" :button="!t.quiz" @go="talk.go()">
        <template v-if="t.k === 'intro'">The digest of the message, as 32 hex digits. To sign it, the signer needs the private key.</template>
        <template v-else-if="t.k === 'take'">The signer takes the private key.</template>
        <template v-else-if="t.k === 'row'">Digit <b>{{ a.cur }}</b> is <b :class="{ circ: a.st === 1 }">{{ X(digits[a.cur]) }}</b><template v-if="a.st >= 4">, so the signer hashes that chain's secret <b :class="{ circ: a.st === 5 }">{{ digits[a.cur] }}</b> times and reveals the result</template>.</template>
        <template v-else-if="t.k === 'rule'">Every digit says how many times its chain's secret is hashed. The signer does the same for all 32 digits.</template>
        <template v-else-if="t.k === 'quiz'">Digit <b>{{ a.cur }}</b> of the digest is <b :data-at="'.diggrid > :nth-child(' + (a.cur + 1) + ')'">{{ X(digits[a.cur]) }}</b>. Click how many times its secret is hashed.</template>
        <template v-else-if="t.k === 'wrong'"><span class="no">Not that one.</span> Digit <b>{{ a.cur }}</b> is <b>{{ X(digits[a.cur]) }}</b><template v-if="digits[a.cur] > 9"> (<b>{{ digits[a.cur] }}</b>)</template>, but this secret was hashed <b>{{ a.bad }}</b> times. Try again.</template>
        <template v-else-if="t.k === 'right'">Right. Digit <b>{{ a.cur }}</b> is <b>{{ X(digits[a.cur]) }}</b>, so the secret is hashed <b :data-at="'table.lam tbody tr:nth-child(' + (a.cur + 1) + ') td:nth-child(4)'">{{ digits[a.cur] }}</b> times. The other 29 digits work the same way.</template>
        <template v-else-if="t.k === 'rest'">Now the rest of the digits.</template>
        <template v-else>&nbsp;</template>
      </Talk>
      <p v-else class="narr">One value revealed for each digit. These 32 values are the signature.</p>
      <div v-if="(t.quiz || a.bad !== null) && a.done !== null && a.cur !== null" class="pickrow" role="group" aria-label="Number of hashes">
        <button v-for="d in 16" :key="d" type="button" class="btn px sm on" :class="{ warn: a.tried?.includes(d - 1) }" :disabled="a.bad !== null || a.tried?.includes(d - 1)" :style="{ animationDelay: (d - 1) * 45 + 'ms' }" @click="a.guess = d - 1; talk.answer(true)">{{ d - 1 }}</button>
      </div>
      <div :ref="setBox('sign')" class="lamwrap scroll" tabindex="0" role="region" aria-label="Signature, one row per digest digit">
        <table class="lam fixed">
          <thead><tr><th style="width:60px">chain</th><th style="width:60px">digit</th><th>secret</th><th>signature</th></tr></thead>
          <tbody>
            <tr v-for="i in 32" :key="i" :class="{ cur: a.cur === i - 1 && a.st >= 3 && a.lit }">
              <td class="ix ctr">{{ i - 1 }}</td>
              <td class="ix bitv ctr">{{ upTo('done', i - 1) || (a.cur === i - 1 && a.st >= 3) ? X(digits[i - 1]) : ' ' }}</td>
              <td class="sec" :class="{ dim: upTo('done', i - 1) }">{{ a.copied === false ? ' ' : hex(kp.sk[i - 1]) }}</td>
              <td class="hopcell" :class="a.bad !== null && a.cur === i - 1 ? 'bad' : upTo('done', i - 1) ? 'rev' : 'sec'">
                <span class="hops" aria-hidden="true"><i v-for="h in 15" :key="h" :class="{ on: h <= (upTo('done', i - 1) ? digits[i - 1] : a.sRow === i - 1 ? a.sHops : 0) }"></i></span>
                <template v-if="c.at === 's' + (i - 1)">{{ c.fn }}(<span class="calcslot">{{ c.arg }}</span>)</template>
                <template v-else>{{ upTo('done', i - 1) ? hex(sig[i - 1]) : c.tmp['s' + (i - 1)] ?? ' ' }}</template>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>

    <template #sum>
      <Talk v-if="a.sum !== null" :wait="t.wait" @go="talk.go()">
        <template v-if="t.k === 'c1'">Anyone can hash a signature value once more. That gives the value for the next digit up, so the signature would also fit a different digest.</template>
        <template v-else-if="t.k === 'cadd'">For every digit, the signer takes <b class="nb">15 − digit</b> and adds it to a running total.</template>
        <template v-else-if="t.k === 'crest'">The same for the other 30 digits.</template>
        <template v-else-if="t.k === 'c2'">So the signer adds up <b class="nb">15 − digit</b> over all 32 digits. Here the sum is <b>{{ csum }}</b>, which is <b>{{ digits.slice(32).map(X).join('') }}</b> in hex. If any digit goes up, this sum goes down.</template>
        <template v-else>&nbsp;</template>
      </Talk>
      <p v-else class="narr">The checksum <b>{{ csum }}</b> = <b>{{ digits.slice(32).map(X).join('') }}</b> is signed by three more chains, so no digit can be raised without another one having to go down.</p>
      <div :ref="setBox('sum')" class="lamwrap scroll" tabindex="0" role="region" aria-label="The three checksum chains">
        <table class="lam fixed">
          <thead><tr><th style="width:60px">chain</th><th style="width:60px">digit</th><th>end of the chain (public)</th><th>signature</th></tr></thead>
          <tbody>
            <tr v-for="i in 3" :key="i">
              <td class="ix ctr">{{ 31 + i }}</td>
              <td class="ix bitv ctr">{{ upTo('sum', i - 1) ? X(digits[31 + i]) : ' ' }}</td>
              <td class="sec hopcell"><span class="hops" aria-hidden="true"><i v-for="h in 15" :key="h" :class="{ on: upTo('sum', i - 1) }"></i></span>{{ upTo('sum', i - 1) ? hex(kp.tips[31 + i]) : ' ' }}</td>
              <td class="hopcell" :class="upTo('sum', i - 1) ? 'rev' : 'sec'"><span class="hops" aria-hidden="true"><i v-for="h in 15" :key="h" :class="{ on: upTo('sum', i - 1) && h <= digits[31 + i] }"></i></span>{{ upTo('sum', i - 1) ? hex(sig[31 + i]) : ' ' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>

    <template #verify>
      <Talk v-if="a.vdone !== null" :wait="t.wait" :button="!t.quiz" @go="talk.go()">
        <template v-if="t.k === 'intro'">The verifier receives <span :class="{ circ: a.vfl === 3 }">the message</span> and <span :class="{ circ: a.vfl === 4 }">its signature</span>, which is 35 values, one per chain.</template>
        <template v-else-if="t.k === 'copy0'">The verifier <span :class="{ circ: a.vfl === 1 }">computes the digest of the message.</span></template>
        <template v-else-if="t.k === 'copy1'">The verifier takes <span :class="{ circ: a.vfl === 2 }">the signature</span>.</template>
        <template v-else-if="t.k === 'hash'">Digit <b>{{ a.vcur }}</b> is <b :data-at="'table.lam tbody tr:nth-child(' + (a.vcur + 1) + ') td:nth-child(2)'">{{ X(digits[a.vcur]) }}</b>, so <b>{{ digits[a.vcur] }}</b> hashes are already done. The verifier does the other <b>{{ 15 - digits[a.vcur] }}</b>.</template>
        <template v-else-if="t.k === 'look'">That must be the end of chain <b>{{ a.vcur }}</b> in the public key.</template>
        <template v-else-if="t.k === 'match'">The two values are the same, so digit <b :data-at="'table.lam tbody tr:nth-child(' + (a.vcur + 1) + ') td:nth-child(n+4)'">{{ a.vcur }}</b> checks out.</template>
        <template v-else-if="t.k === 'rule'">Every signature value is hashed <b class="nb">15 − digit</b> more times and compared with the end of its chain. The verifier does the same for all 35 chains.</template>
        <template v-else-if="t.k === 'quiz'">Digit <b>{{ a.vcur }}</b> is <b>{{ X(digits[a.vcur]) }}</b><template v-if="digits[a.vcur] > 9">, which is <b>{{ digits[a.vcur] }}</b></template>. Click how many more hashes finish its chain.</template>
        <template v-else-if="t.k === 'wrong'"><span class="no">Not that one.</span> After <b>{{ a.vbad }}</b> more hashes the result is not the end of chain <b>{{ a.vcur }}</b> in the public key. Try again.</template>
        <template v-else-if="t.k === 'right'">Right, <b>{{ 15 - digits[a.vcur] }}</b> more hashes, and the result equals the end of chain <b :data-at="'table.lam tbody tr:nth-child(' + (a.vcur + 1) + ') td:nth-child(n+4)'">{{ a.vcur }}</b>. The other chains work the same way.</template>
        <template v-else-if="t.k === 'rest'">Now the rest of the chains, including the three checksum chains.</template>
        <template v-else>&nbsp;</template>
      </Talk>
      <div v-if="(t.quiz || a.vbad !== null) && a.vdone !== null && a.vcur !== null" class="pickrow" role="group" aria-label="Number of hashes">
        <button v-for="d in 16" :key="d" type="button" class="btn px sm on" :class="{ warn: a.tried?.includes(d - 1) }" :disabled="a.vbad !== null || a.tried?.includes(d - 1)" :style="{ animationDelay: (d - 1) * 45 + 'ms' }" @click="a.guess = d - 1; talk.answer(true)">{{ d - 1 }}</button>
      </div>
      <div :ref="setBox('verify')" class="lamwrap scroll" tabindex="0" role="region" aria-label="Verification, one row per chain">
        <table class="lam fixed">
          <thead><tr><th style="width:60px">chain</th><th style="width:60px">digit</th><th>signature</th><th>hashed to the end</th><th>public key</th></tr></thead>
          <tbody>
            <tr v-for="i in 35" :key="i" :class="{ cur: a.vcur === i - 1 }">
              <td class="ix ctr">{{ i - 1 }}</td>
              <td class="ix bitv ctr">{{ a.vdone === null || a.vd ? X(digits[i - 1]) : ' ' }}</td>
              <td class="sec hopcell"><span class="hops" aria-hidden="true"><i v-for="h in 15" :key="h" :class="{ on: (a.vdone === null || i - 1 < a.vs) && h <= digits[i - 1] }"></i></span>{{ a.vdone === null || i - 1 < a.vs ? sh(sig[i - 1]) : ' ' }}</td>
              <td class="hopcell" :class="a.vbad !== null && a.vcur === i - 1 ? 'bad' : upTo('vdone', i - 1) || (a.vcur === i - 1 && a.ok) ? 'rev' : 'sec'">
                <span class="hops" aria-hidden="true"><i v-for="h in 15" :key="h" :class="{ on: h <= (upTo('vdone', i - 1) ? 15 : a.vRow === i - 1 ? a.vHops : 0) }"></i></span>
                <template v-if="c.at === 'v' + (i - 1)">{{ c.fn }}(<span class="calcslot">{{ c.arg }}</span>)</template>
                <template v-else>{{ upTo('vdone', i - 1) ? sh(kp.tips[i - 1]) : c.tmp['v' + (i - 1)] ?? ' ' }}</template>
              </td>
              <td :class="a.vbad !== null && a.vcur === i - 1 ? 'bad' : upTo('vdone', i - 1) || (a.vcur === i - 1 && a.ok) ? 'rev' : 'sec'">{{ upTo('vdone', i - 1) || i - 1 < a.vp ? sh(kp.tips[i - 1]) : ' ' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-if="a.vdone === null" class="verdict px" :class="{ bad: !v }" role="status">
        <b>{{ v ? 'VALID' : 'INVALID' }}</b>
        <span>All 35 chains end on the public key.</span>
      </div>
    </template>

    <template #after="{ shown, ready }">
      <div v-if="phase === 'one' && shown >= 2 && ready" v-write class="gotcha">
        <p>That was one chain signing one digit. A message digest has 32 hex digits, so a real key has one chain for each of them.</p>
        <button type="button" class="btn px on" @click="goto('full')">Gotcha</button>
      </div>
    </template>
  </StepPage>
</template>
