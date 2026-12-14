<script setup>
import { invite } from '../typing.js'
import { finish } from '../progress.js'
import { carry, sleep, calm, useSteps } from '../steps.js'
import { computed, ref, watch, inject, nextTick, onBeforeUnmount, onActivated, onDeactivated } from 'vue'
import { guide, chat, say, hush } from '../guide.js'
import { transitionDone } from '../transition.js'
import { holdScroll, freeScroll } from '../scrolllock.js'
// Arriving on this page, the message box is ready to type in (unless a message is already there).
// Pages are kept alive, so this runs on every arrival; the frame's wait lets the page settle into the document first.
onActivated(() => requestAnimationFrame(() => { const i = document.getElementById('msg'); if (i && !i.readOnly && !i.value) invite(i) }))
import { sha256, TE, hex, nib, bitsOf } from '../crypto/hash.js'
import MsgInput from '../components/MsgInput.vue'

const props = defineProps({ msg: String })

// The first visit opens with a line from the character, in its corner. The message box is not on the page until it is over.
const hold = ref(!props.msg)
let greeting = false
async function greet() {
  if (!hold.value || greeting) return
  greeting = true
  await transitionDone() // not under the start transition: wait until it is over
  await new Promise(r => setTimeout(r, 400))
  if (left) { greeting = false; return }
  await open()
  greeting = false
}
// from: the line to start at. Going back into the chat (expert mode) clears the page for it again, as long as nothing has been done on it.
async function open(from = 0) {
  if (from && shown.value > 0) return
  hold.value = true
  const ok = await chat([
    "Let's name things.",
    'The input of a hash function is often called the preimage.',
    'The output is often called the digest.',
    'Digests can have other names, but more on that later.',
    'Can you type something for me?',
  ], false, { from, reopen: open })
  if (ok) hold.value = false
}
let left = false // the page was left while the chat was waiting to start
onActivated(() => { left = false; greet() })
onDeactivated(() => { left = true; hush() }) // leaving the page mid-chat: it starts over on the way back

// Wait until typing pauses before computing anything, so the steps don't flicker on every keystroke.
const PAUSE = 800
const settled = ref(props.msg)
let wait = null
watch(() => props.msg, now => {
  clearTimeout(wait)
  if (!now) { settled.value = ''; return } // cleared: nothing to wait for
  wait = setTimeout(() => { settled.value = now }, PAUSE)
})
onBeforeUnmount(() => clearTimeout(wait))
// The steps are on the page from the start. The first one can be started once a message has been typed and the typing has paused.
const typedOut = computed(() => !!settled.value && settled.value === props.msg)

const bytes = computed(() => TE.encode(settled.value))
const full = computed(() => hex(sha256(bytes.value)))
const dg = computed(() => sha256(bytes.value)) // the digest: all 32 bytes
const bits = computed(() => bitsOf(dg.value))
const digits = computed(() => nib(dg.value))


// Steps are revealed one at a time, in order, by clicking them. Each starts in its opening frame, so nothing final shows
// while the page scrolls to it.
const { shown, ready, pipe, reveal, reset: resetSteps, state } = useSteps({
  prime(n) {
    if (n === 1) harg.value = 'message'
    else if (n === 2) bitA.value = { typed: 0, conv: 0 }
  },
  async play(n, live) {
    if (n === 1) await hashAnim(live)
    else if (n === 2) await bitAnim(live)
    // after the hash, the character has a word to say; the next step waits until it has finished
  },
})
watch([shown, ready], () => { if (shown.value >= 2 && ready.value) finish('message') })

// Step 1 starts as the call sha256(message), takes the message from its box, then resolves into the hash.
const hline = ref(null) // text shown while the animation runs; null when idle
const harg = ref(null) // while set, the line reads sha256(<this>)
let hrun = 0
const rndHex = n => hex(crypto.getRandomValues(new Uint8Array(Math.ceil(n / 2)))).slice(0, n)
async function hashAnim(on = () => true) {
  const id = ++hrun
  const live = () => id === hrun && on()
  if (calm()) { hline.value = harg.value = null; return }
  const target = full.value
  harg.value = 'message'
  await sleep(800); if (!live()) return
  // the message is carried from its box into the call
  if (!await carry([{ from: document.getElementById('msg'), to: document.querySelector('.hslot'), text: settled.value }], live)) return
  harg.value = settled.value
  await sleep(600); if (!live()) return
  harg.value = null
  for (let t = 0; t < 8; t++) { hline.value = rndHex(64); await sleep(60); if (!live()) return }
  for (let k = 2; k <= 64; k += 2) { hline.value = target.slice(0, k) + rndHex(64 - k); await sleep(45); if (!live()) return }
  hline.value = null
}
// Step 2 starts from the digest (64 hex digits) and turns each digit into its 4 bits, in place.
const bitA = ref(null) // { typed: digits written so far, conv: digits turned into bits }; null when idle
let brun = 0
async function bitAnim(on = () => true) {
  const id = ++brun
  const live = () => id === brun && on()
  if (calm()) { bitA.value = null; return }
  bitA.value = { typed: 0, conv: 0 }
  await sleep(500); if (!live()) return
  // each digit of the digest is carried down from step 1 into its own cell
  const from = document.querySelectorAll('.hashsrc .digs span'), cells = document.querySelectorAll('.bitgrid .hx')
  const pairs = [...from].map((f, k) => ({ from: f, to: cells[k] }))
  if (!await carry(pairs, live)) return
  bitA.value = { typed: 64, conv: 0 }
  await sleep(2000); if (!live()) return
  // each hex cell flips away (go marks the one on its way out), then its four bits flip in
  for (let k = 0; k <= 64; k++) { bitA.value = { typed: 64, conv: k, go: true }; await sleep(50); if (!live()) return }
  await sleep(250); if (!live()) return
  bitA.value = null
}

// Once step 2 has finished, pointing at a group of four bits flips it back to its hex digit.
const hov = ref(-1)
function hover(e) {
  const k = e.target?.dataset?.k
  if (k !== undefined && !bitA.value && ready.value) hov.value = +k // not while a step is animating
}

// Reset: stop every animation, hide the steps, and hand back an empty, editable input.
const sharedMsg = inject('msg')
function reset() {
  clearTimeout(wait)
  hrun++; brun++; resetSteps()
  hush()
  hline.value = harg.value = bitA.value = null
  sharedMsg.value = ''
  settled.value = ''
  nextTick(() => invite(document.getElementById('msg')))
}
const ACTIONS = ['hash', 'split into bits']
const TITLES = ['Hash it with SHA-256 to get the digest', 'The digest, as bits']

</script>

<template>
  <section id="message" class="card px">
    <header class="card-h"><span class="num">0</span><h2>The message and its digest</h2></header>
    <MsgInput v-if="!hold" :link="false" :locked="shown >= 1" @reset="reset" />

    <ol ref="pipe" class="pipe">
      <li v-for="n in 2" :key="n" :class="state(n)">
        <div class="steph">
          <h3>{{ TITLES[n - 1] }}</h3>
          <button v-if="state(n) === 'next'" type="button" class="btn px sm on" :disabled="n === 1 && !typedOut" @click="reveal(n)">{{ ACTIONS[n - 1] }}</button>
        </div>
        <div v-if="state(n) === 'done'" class="stepbody">
          <template v-if="n === 1">
            <p class="hexline conv hashsrc"><template v-if="harg !== null">sha256(<span class="hslot">{{ harg }}</span>)</template><span v-else class="digs"><span v-for="(c, k) in (hline ?? full)" :key="k" :class="{ kept: hov === k }">{{ c }}</span></span></p>
            <p class="note">The result is always 32 bytes, whatever the length of the message. It is called the digest.</p>
          </template>
          <template v-else>
            <div class="bitgrid" role="img" :aria-label="'Digest bits: ' + bits.join('')" @mouseover="hover" @mouseleave="hov = -1">
              <template v-for="(d, k) in digits" :key="k">
                <template v-if="bitA ? k < bitA.conv : hov !== k">
                  <i v-for="j in 4" :key="j" class="flipin" :data-k="k">{{ bits[k * 4 + j - 1] }}</i>
                </template>
                <i v-else class="hx" :class="bitA ? { flipout: bitA.go && k === bitA.conv } : 'flipin one'" :data-k="k">{{ !bitA || k < bitA.typed ? d.toString(16) : '\u00a0' }}</i>
              </template>
            </div>
            <p class="note">32 bytes are 256 bits. Every hex digit becomes four bits.</p>
          </template>
        </div>
      </li>
    </ol>
  </section>
</template>
