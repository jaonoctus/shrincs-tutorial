<script setup>
import { reactive, ref, computed, nextTick } from 'vue'
import { sha256, TE, hex } from '../crypto/hash.js'
import { sleep, carry, calm, settle, rndHex, readBar, useTalk, circumscribe, POINT } from '../steps.js'
import { chat } from '../guide.js'
import StepPage from '../components/StepPage.vue'
import Talk from '../components/Talk.vue'

const H = text => hex(sha256(TE.encode(text)))
const IN = { one: 'hello', two: 'hellp' }
const OUT = { one: H(IN.one), two: H(IN.two) }
// The last step's input is never shown: random bytes, new on every load.
const hidden = hex(sha256(crypto.getRandomValues(new Uint8Array(32))))

const STEPS = [
  { k: 'one', title: 'Any data in, fixed size out', action: 'compute' },
  { k: 'two', title: 'Avalanche effect', action: 'compute' },
  { k: 'back', title: 'One way', action: 'guess the input' },
]
const HELLO = ["Next, let's talk about cryptographic hash functions!", 'Specifically a famous one that Bitcoin uses, SHA-256.']
// what the character says after each step; the next step waits until it has finished
const AFTER = {
  one: [],
  two: ["It's deterministic: same input, same output."],
  back: ['Easy to compute, impossible to undo.', 'And finding two inputs with the same hash is practically impossible.', "It's like making scrambled eggs. You cannot unscramble them."],
}
const a = reactive({ one: null, two: null, back: null }) // null = finished
const talk = useTalk(), t = talk.t
const arg = reactive({ one: null, two: null })  // while set, the line reads sha256(<this>)
const line = reactive({ one: null, two: null }) // the result while it is being computed
const typed = ref(null) // the first step's input while more text is being written onto it
const MORE = ', this text can be as long as you want and the output still has the same size'
const changed = ref(false) // the letter has been changed in this run: only then does it come in with an animation
const last2 = ref('o') // the last letter of the second step's input: it starts as the first step's and is then changed
const back = ref(null) // the input being looked for in the last step

// The same number written in other bases, each added as a line of its own under the hexadecimal one.
const REPS = { bin: BigInt('0x' + OUT.one).toString(2).padStart(256, '0') }
const reps = reactive({ bin: 0 }) // whether the binary form is on the page
const NB = String.fromCharCode(160)
// Binary: every digit of the output is carried down into a cell of its own, and then the cells flip, one after another,
// into their four bits.
const DIGITS = OUT.one.split('')
const hov = ref(-1) // the group of four bits pointed at: it shows its hexadecimal digit again, and that digit is lit in the output
function hover(e) { const k = e.target?.dataset?.k; if (k !== undefined && !binA.value) hov.value = +k }
// A screen that is touched has no hover: there a tap flips a group, and a finger sliding across flips each group it
// passes over (the one it leaves stays flipped until another is touched).
const TOUCH = matchMedia('(hover: none)').matches
function touch(e) {
  if (e.pointerType === 'mouse' || binA.value) return
  const k = document.elementFromPoint(e.clientX, e.clientY)?.dataset?.k
  if (k !== undefined) hov.value = +k
}
// the pointer drawn for the demonstration: an arrow, or on a touch screen a pointing hand, both as pixel drawings
const HAND = ['    ##       ', '   #oo#      ', '   #oo#      ', '   #oo#      ', '   #oo###    ', '   #oo#oo### ', ' ###oo#oo#oo#', '#oo#oo#oo#oo#', '#oo#oooooooo#', '#ooooooooooo#', '#ooooooooooo#', ' #oooooooooo#', ' #ooooooooo# ', '  #oooooooo# ', '  #ooooooo#  ', '   #######   ']
const handSvg = () => `<svg viewBox="0 0 13 16" width="26" height="32" shape-rendering="crispEdges">${HAND.flatMap((row, y) => [...row].map((c, x) => c === ' ' ? '' : `<rect x="${x}" y="${y}" width="1" height="1" fill="${c === '#' ? '#000' : '#fff'}"/>`)).join('')}</svg>`
// A pointer drawn on the page shows the hover once: it comes onto the first four bits, which flip to their digit, and leaves.
async function showHover(live) {
  const to = document.querySelector('#hash .bitgrid i[data-k="0"]:nth-child(2)') ?? document.querySelector('#hash .bitgrid i')
  if (!to || calm()) return live()
  const r = to.getBoundingClientRect()
  // on the group, beside its digit and not on top of it; the hand's fingertip is 9px in from its left edge
  const x = r.right + r.width * 1.3 + scrollX - (TOUCH ? 9 : 0), y = r.top + r.height * (TOUCH ? .7 : .55) + scrollY
  const m = document.createElement('div')
  m.className = 'fakemouse'; m.setAttribute('aria-hidden', 'true')
  m.innerHTML = TOUCH ? handSvg() : '<svg viewBox="0 0 14 20" width="21" height="30"><path d="M1 1v15l4-4 3 7 3-1-3-7h5z" fill="#fff" stroke="#000" stroke-width="1.2" stroke-linejoin="round"/></svg>'
  Object.assign(m.style, { left: x + 150 + 'px', top: y + 90 + 'px' })
  document.body.appendChild(m)
  try {
    await sleep(60); if (!live()) return false
    Object.assign(m.style, { left: x + 'px', top: y + 'px' })
    await sleep(900); if (!live()) return false
    hov.value = 0
    await sleep(1800); if (!live()) return false
    Object.assign(m.style, { left: x + 150 + 'px', top: y + 90 + 'px' })
    await sleep(350)
    hov.value = -1
    await sleep(550)
    return live()
  } finally { m.remove(); if (hov.value === 0) hov.value = -1 }
}
const mark = ref(null) // the part of the second step's sentence being pointed out: 'a' or 'b'
const ind = ref(null)  // the output that is lighting up: 'one' or 'two'
const binA = ref(null) // { typed: digits that have landed, conv: digits turned, go: the one at conv is flipping away }; null when idle
async function convert(r, A, grid, live) {
  reps[r] = 1
  if (calm()) return live()
  A.value = { typed: 0, conv: 0 }; await nextTick()
  const from = document.querySelectorAll('#hash .outline.one .digs span'), cells = document.querySelectorAll('#hash ' + grid + ' .hx')
  const pairs = [...from].map((f, k) => ({ from: f, to: cells[k] }))
  if (!await carry(pairs, live)) return false
  A.value = { typed: 64, conv: 0 }
  await sleep(1500); if (!live()) return false
  for (let k = 0; k <= 64; k++) { A.value = { typed: 64, conv: k, go: true }; await sleep(50); if (!live()) return false }
  await sleep(250)
  A.value = null
  return live()
}
const toBin = live => convert('bin', binA, '.bitgrid', live)
function prime(k) {
  a[k] = 0
  mark.value = ind.value = null
  if (k === 'back') back.value = ' '
  else { arg[k] = 'input'; line[k] = null; if (k === 'one') { typed.value = null; reps.bin = 0; binA.value = null } else { last2.value = IN.one.at(-1); changed.value = false } }
}
// the input is carried into the call, which then turns into its result
async function compute(k, text, out, live) {
  if (!await carry([{ from: document.querySelector('.hin.' + k), to: document.querySelector('.hslot.' + k) }], live)) return false
  arg[k] = text
  await sleep(600); if (!live()) return false
  arg[k] = null
  return settle(v => { line[k] = v }, out, live)
}
async function play(k, live) {
  await sleep(500); if (!live()) return
  talk.say(k); if (!await readBar(live)) return
  if (k === 'back') {
    for (let f = 0; f < 30; f++) { back.value = rndHex(12); await sleep(70); if (!live()) return }
    back.value = null
  } else if (!calm()) {
    if (k === 'two') {
      // the words are pointed out, then the last letter, and then it changes
      mark.value = 'a'; await sleep(POINT); mark.value = null; if (!live()) return
      circumscribe(document.querySelector('.hin.two .swap'))
      await sleep(POINT); if (!live()) return
      changed.value = true; last2.value = IN.two.at(-1)
      await sleep(900); if (!live()) return
    }
    if (!await compute(k, IN[k], OUT[k], live)) return
  }
  if (k !== 'back') arg[k] = line[k] = null
  if (k === 'two') { last2.value = IN.two.at(-1); line.two = OUT.two }
  if (k === 'two') {
    // the words are pointed out, then the two outputs light up one after the other: this one, and the one from the step before
    if (!calm()) {
      await sleep(400); if (!live()) return
      mark.value = 'b'; await sleep(POINT); mark.value = null; if (!live()) return
      ind.value = 'two'; await sleep(1300); if (!live()) return
      ind.value = 'one'; await sleep(1300)
      ind.value = null; if (!live()) return
    }
  }
  if (!await talk.ask(k, live)) return
  if (k === 'one') {
    // more text is written onto the input: the hash changes with every letter and keeps its size
    await sleep(400); if (!live()) return
    for (let i = 1; i <= MORE.length; i++) { typed.value = IN.one + MORE.slice(0, i); line.one = H(typed.value); await sleep(110); if (!live()) return }
    await sleep(1800); if (!live()) return
    for (let i = MORE.length - 1; i >= 0; i--) { typed.value = IN.one + MORE.slice(0, i); line.one = H(typed.value); await sleep(35); if (!live()) return }
    typed.value = line.one = null
    await sleep(900); if (!live()) return
    // the hash is a number: the character says so, and it is shown again under itself in binary
    talk.say(null)
    await chat(['That output is shown in hexadecimal.', 'We can see it in binary.']); if (!live()) return
    if (!await toBin(live)) return
    talk.say('hover'); await sleep(300); if (!live()) return // the pointer comes at once: it is watched while the sentence is read
    if (!await showHover(live)) return
    if (!await talk.ask('hover', live)) return
    reps.bin = 0; hov.value = -1 // the binary form goes away again
    binA.value = null
    await sleep(500); if (!live()) return
  }
  if (k === 'two') {
    // the typo is fixed: the letter is pointed out, goes back, and the same input gives the first output again
    talk.say(null)
    await chat(['If we fix the typo, from "p" back to "o"...']); if (!live()) return
    if (!calm()) {
      circumscribe(document.querySelector('.hin.two .swap'))
      await sleep(POINT); if (!live()) return
    }
    changed.value = true; last2.value = IN.one.at(-1)
    await sleep(900); if (!live()) return
    if (!calm()) {
      arg.two = 'input'
      await sleep(700); if (!live()) return
      if (!await compute('two', IN.one, OUT.one, live)) return
    }
    arg.two = line.two = null
    await sleep(600); if (!live()) return
  }
  a[k] = null
  talk.say(null)
  if (live() && AFTER[k].length) await chat(AFTER[k])
}
</script>

<template>
  <StepPage id="hash" title="Cryptographic hash function" :hello="HELLO" :steps="STEPS" :prime="prime" :play="play">
    <template v-for="k in ['one', 'two']" :key="k" #[k]>
      <p class="hexline hin" :class="k"><template v-if="k === 'two'">{{ IN.two.slice(0, -1) }}<b :key="last2" class="swap" :class="{ go: changed }">{{ last2 }}</b></template><template v-else>{{ typed ?? IN[k] }}</template></p>
      <p v-if="arg[k] !== null" class="hexline conv">sha256(<span class="hslot" :class="k">{{ arg[k] }}</span>)</p>
      <p v-else class="hexline conv outline" :class="k"><span class="digs" :class="{ lit: ind === k }"><span v-for="(c, n) in (line[k] ?? OUT.one)" :key="n" :class="{ kept: k === 'one' && hov === n }">{{ c }}</span></span></p>
      <template v-if="k === 'one'">
        <div v-if="reps.bin" class="bitgrid plain" role="img" :aria-label="'The output in binary: ' + REPS.bin" @mouseover="hover" @mouseleave="hov = -1" @pointerdown="touch" @pointermove="touch">
          <template v-for="(d, n) in DIGITS" :key="n">
            <template v-if="binA ? n < binA.conv : hov !== n">
              <i v-for="j in 4" :key="j" class="flipin" :data-k="n">{{ REPS.bin[n * 4 + j - 1] }}</i>
            </template>
            <i v-else class="hx" :class="binA ? { flipout: binA.go && n === binA.conv } : 'flipin one'" :data-k="n">{{ !binA || n < binA.typed ? d : NB }}</i>
          </template>
        </div>
      </template>
      <Talk v-if="a[k] !== null && t.k" :wait="t.wait" @go="talk.go()">
        <template v-if="t.k === 'one'">This hash function turns data of any size into an output of fixed size.</template>
        <template v-else-if="t.k === 'hover'">{{ TOUCH ? 'Click on' : 'Hover the mouse over' }} any four bits to flip them back to their hexadecimal digit.</template>
        <template v-else-if="t.k === 'two'"><span :class="{ circ: mark === 'a' }">One letter changed</span>, and <span :class="{ circ: mark === 'b' }">the output is completely different</span>.</template>
        <template v-else>&nbsp;</template>
      </Talk>
    </template>

    <template #back>
      <p class="hexline">{{ hidden }}</p>
      <p class="hexline conv">input = {{ back ?? '?' }}</p>
      <Talk v-if="a.back !== null" :wait="t.wait" @go="talk.go()">
        <template v-if="t.k === 'back'">There is no way back from the hash to the input.</template>
        <template v-else>&nbsp;</template>
      </Talk>
    </template>
  </StepPage>
</template>
