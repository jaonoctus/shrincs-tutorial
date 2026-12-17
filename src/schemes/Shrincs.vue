<script setup>
import { computed, reactive, ref, inject } from 'vue'
import { shrincs, merkle, statefulSize, STATELESS_SIZE } from '../crypto/schemes.js'
import { hex, fmt } from '../crypto/hash.js'
import { useSeed } from '../use.js'
import { sleep, carry, useTalk } from '../steps.js'
import StepPage from '../components/StepPage.vue'
import Talk from '../components/Talk.vue'
import SegBar from '../components/SegBar.vue'
import TwoWays from '../components/TwoWays.vue'
import LeanTree from '../components/LeanTree.vue'
import Tree from '../components/Tree.vue'

const props = defineProps({ msg: String })
const msg = inject('msg')
const { seed } = useSeed('shrincs')
const kp = computed(() => shrincs.keygen(seed.value))
// one signature of each kind: with a trusted counter (key 0), and without one
const sf = computed(() => shrincs.sign(kp.value.sk, kp.value.pk, { trusted: true, q: 0 }, props.msg))
const sl = computed(() => shrincs.sign(kp.value.sk, kp.value.pk, { trusted: false, q: 0 }, props.msg))
const vsf = computed(() => shrincs.verify(kp.value.pk, props.msg, sf.value).ok)
const vsl = computed(() => shrincs.verify(kp.value.pk, props.msg, sl.value).ok)

const STEPS = [
  { k: 'two', title: 'Two ways to sign, one public key', action: 'show' },
  { k: 'lean', title: 'In a lopsided tree the first keys have the shortest paths', action: 'compare' },
  { k: 'sign', title: 'Sign with the counter, or without it', action: 'sign', msg: true },
  { k: 'verify', title: 'Verify against the matching root', action: 'verify' },
]
const a = reactive({ two: null, lean: null, sign: null, verify: null }) // null = finished
const at = (k, n) => a[k] === null || a[k] >= n
const talk = useTalk(), t = talk.t
const s4 = x => hex(x).slice(0, 4) + '…'
const roots = computed(() => [s4(kp.value.pk.sfRoot), s4(kp.value.pk.slRoot)])
const sel = ref(0) // the key of the lopsided tree whose way to the root is shown; the reader changes it once the step is over
const way = ref('left') // the side of the public key in use in the sign step; the reader switches it once the step is over

const shape = ref('lean') // the tree on show in that step, once it is over: 'lean' or 'bal'
const balanced = computed(() => a.lean === null ? shape.value === 'bal' : a.lean < 1) // the step starts with the balanced one
const even = computed(() => merkle(kp.value.sk.L)) // the same 8 keys under a balanced tree
const hashes = computed(() => (balanced.value ? 3 : Math.min(sel.value + 1, 7))) // the last two keys share the deepest level
const evenCls = (l, i) => (a.lean === 0 ? '' : i === sel.value >> l ? (l === 0 || l === 3 ? 'rev' : 'calc') : l < 3 && i === ((sel.value >> l) ^ 1) ? 'sib' : '')
// verify: 1-3 the lopsided tree (key, root, root matched), 4-8 the hypertree (forest, three layers, root matched)
const vway = computed(() => (a.verify === null ? 'both' : a.verify === 0 ? null : a.verify < 4 ? 'left' : 'right'))
const vup = computed(() => (a.verify === null ? [2, 4] : [a.verify, a.verify - 3]))
const vroots = computed(() => [at('verify', 2) ? roots.value[0] : '\u00a0', at('verify', 7) ? roots.value[1] : '\u00a0'])

function prime(k) { a[k] = 0; if (k === 'lean') { sel.value = 0; shape.value = 'lean' } else if (k === 'sign') way.value = 'left' }
async function play(k, live) {
  const ask = m => talk.ask(m, live)
  await sleep(500); if (!live()) return
  if (k === 'two') {
    a.two = 1
    if (!await ask('t1')) return
    a.two = 2
    if (!await ask('t2')) return
    // both roots go from the trees into the key
    const b = document.querySelector('#shrincs .pipe li:nth-child(1) .stepbody'), to = b?.querySelectorAll('.pkr') ?? []
    if (!await carry([{ from: b?.querySelector('.rroot'), to: to[0], text: roots.value[1] }, { from: b?.querySelector('.lroot'), to: to[1], text: roots.value[0] }], live)) return
    a.two = 3
    if (!await ask('t3')) return
  } else if (k === 'lean') {
    a.lean = -1
    if (!await ask('u0')) return
    for (let n = 1; n <= 8; n++) { a.lean = n; await sleep(160); if (!live()) return }
    a.lean = 9
    if (!await ask('u1')) return
    a.lean = 10
    if (!await ask('u2')) return
  } else if (k === 'sign') {
    a.sign = 1
    if (!await ask('s1')) return
    a.sign = 2; way.value = 'right'
    if (!await ask('s2')) return
  } else if (k === 'verify') {
    if (!await ask('v1')) return
    const b = document.querySelector('#shrincs .pipe li:nth-child(4) .stepbody')
    // each climb ends on a root, which is taken down to the same root in the public key
    const climb = async (from, to, root, slot, text) => {
      for (let n = from; n <= to; n++) { a.verify = n; await sleep(700); if (!live()) return false }
      if (!await carry([{ from: b?.querySelector(root), to: b?.querySelectorAll('.pkr')[slot], text, keep: true }], live)) return false
      a.verify = to + 1
      return true
    }
    if (!await climb(1, 2, '.lroot', 1, roots.value[0])) return
    if (!await ask('v2')) return
    if (!await climb(4, 7, '.rroot', 0, roots.value[1])) return
    if (!await ask('v3')) return
  }
  a[k] = null
  talk.say(null)
}
function reset() { talk.stop(); for (const k in a) a[k] = null; msg.value = '' }
</script>

<template>
  <StepPage id="shrincs" n="7" title="SHRINCS" hello="2025. This is the new one, a proposal from Blockstream Research." :steps="STEPS" :prime="prime" :play="play" @reset="reset">
    <template #two>
      <TwoWays :left="at('two', 1)" :right="at('two', 2)" :roots="roots" />
      <p class="hexline">public key = seed ‖ <span class="pkr">{{ at('two', 3) ? roots[1] : 'hypertree root' }}</span> ‖ <span class="pkr">{{ at('two', 3) ? roots[0] : 'tree root' }}</span>{{ at('two', 3) ? ' = 48 bytes' : '' }}</p>
      <Talk v-if="a.two !== null" :wait="t.wait" @go="talk.go()">
        <template v-if="t.k === 't1'">A tree of one-time keys gives small signatures, but the signer must never lose count of the keys it has used.</template>
        <template v-else-if="t.k === 't2'">A hypertree needs no counter, but its signatures are large.</template>
        <template v-else-if="t.k === 't3'">SHRINCS keeps both, and calls a signature from the hypertree a recovery signature. Its public key holds the two roots, next to a public seed.</template>
        <template v-else>&nbsp;</template>
      </Talk>
      <p v-else class="narr">One public key holds two roots. One is a tree of one-time keys for small signatures, the other a hypertree for recovery signatures, which need no counter.</p>
    </template>

    <template #lean>
      <div class="shape">
        <Tree v-if="balanced" class="even" :gap="46" :lv="even" :text="(l, i) => (l === 0 ? 'key ' + i : l === 3 ? 'root' : 'hash')" :cls="(l, i) => evenCls(l, i) + (l === 0 && a.lean === null ? ' pickable' : '')"
          :way="a.lean === 0 ? null : { leaf: sel, to: 3 }" @pick="(l, i) => { if (l === 0 && a.lean === null) sel = i }" />
        <LeanTree v-else :built="a.lean === null ? 8 : Math.min(8, a.lean)" :sel="at('lean', 9) ? sel : -1" :pickable="a.lean === null" @pick="j => { sel = j }" />
      </div>
      <div v-if="a.lean === null" class="wayrow" role="group" aria-label="The shape of the tree">
        <button type="button" class="btn px sm" :class="{ on: shape === 'bal' }" :aria-pressed="shape === 'bal'" @click="shape = 'bal'">Balanced</button>
        <button type="button" class="btn px sm" :class="{ on: shape === 'lean' }" :aria-pressed="shape === 'lean'" @click="shape = 'lean'">Lopsided</button>
      </div>
      <p class="hexline">key {{ sel }} needs {{ at('lean', 9) || a.lean === -1 ? hashes + (hashes > 1 ? ' hashes' : ' hash') : '\u00a0' }}{{ at('lean', 10) ? ', ' + fmt(statefulSize(hashes - 1)) + ' bytes' : '' }}</p>
      <Talk v-if="a.lean !== null" :wait="t.wait" @go="talk.go()">
        <template v-if="t.k === 'u0'">In a balanced tree every key needs the same number of hashes to reach the root. With 8 keys that is <b>3</b>.</template>
        <template v-else-if="t.k === 'u1'">In a lopsided tree key <b>0</b> hangs right under the root and needs only <b>1</b>.</template>
        <template v-else-if="t.k === 'u2'">Each later key sits one level deeper and needs one more hash. So the first signature is the smallest, <b>548</b> bytes, and each one after is <b>16</b> bytes bigger.</template>
        <template v-else>&nbsp;</template>
      </Talk>
      <p v-else-if="balanced" class="narr">Every key needs the same 3 hashes, so every signature is <b>{{ statefulSize(2) }}</b> bytes.</p>
      <p v-else class="narr">The first signature is the smallest, <b>548</b> bytes. Each one after is <b>16</b> bytes bigger.</p>
      <p v-if="a.lean === null" class="note">Click a key to see the hashes its signature needs.</p>
    </template>

    <template #sign>
      <TwoWays left right :way="at('sign', 1) ? way : null" :roots="roots" :sizes="[at('sign', 1) ? fmt(statefulSize(0)) + ' bytes' : undefined, at('sign', 2) ? fmt(STATELESS_SIZE) + ' bytes' : undefined]" />
      <div v-if="a.sign === null" class="wayrow" role="group" aria-label="Does the signer still have its counter">
        <button type="button" class="btn px sm" :class="{ on: way === 'left' }" :aria-pressed="way === 'left'" @click="way = 'left'">Counter kept</button>
        <button type="button" class="btn px sm" :class="{ on: way === 'right' }" :aria-pressed="way === 'right'" @click="way = 'right'">Counter lost</button>
      </div>
      <SegBar v-if="at('sign', 1)" title="With a trusted counter (key 0 of the lopsided tree)" :total="statefulSize(0)" :scale="STATELESS_SIZE"
        :parts="[['header and counter', 20, 'g1'], ['32 chain values', 512, 'g2'], ['1 hash', 16, 'g3']]" />
      <SegBar v-if="at('sign', 2)" title="Recovery signature (the hypertree)" :total="STATELESS_SIZE" :scale="STATELESS_SIZE"
        :parts="[['header', 17, 'g1'], ['forest', 2240, 'g2'], ['hypertree', 3520, 'g3']]" />
      <Talk v-if="a.sign !== null" :wait="t.wait" @go="talk.go()">
        <template v-if="t.k === 's1'">A device that has kept its counter signs with the next unused key of the lopsided tree. For the first message that is key <b>0</b>, at <b>548</b> bytes.</template>
        <template v-else-if="t.k === 's2'">A wallet restored from its seed words has no counter. It cannot know which keys are used up, so it makes a recovery signature, at <b>{{ fmt(STATELESS_SIZE) }}</b> bytes.</template>
        <template v-else>&nbsp;</template>
      </Talk>
      <p v-else class="narr">Small signatures while the counter is safe, and a larger recovery signature that always works when it is not. The seed words alone are enough to keep signing.</p>
    </template>

    <template #verify>
      <TwoWays left right :way="vway" :up="vup" :roots="vroots" />
      <p class="hexline">public key = seed ‖ <span class="pkr" :class="{ hit: at('verify', 8) }">{{ roots[1] }}</span> ‖ <span class="pkr" :class="{ hit: at('verify', 3) }">{{ roots[0] }}</span></p>
      <Talk v-if="a.verify !== null" :wait="t.wait" @go="talk.go()">
        <template v-if="t.k === 'v1'">The first byte of a signature says which kind it is. That tells the verifier which tree to climb.</template>
        <template v-else-if="t.k === 'v2'">This signature was made with key <b>0</b> of the lopsided tree. The root it leads to is in the public key.</template>
        <template v-else-if="t.k === 'v3'">This one is a recovery signature. It climbs the hypertree and ends on the other root.</template>
        <template v-else>&nbsp;</template>
      </Talk>
      <div v-if="a.verify === null" class="verdict px" :class="{ bad: !(vsf && vsl) }" role="status">
        <b>{{ vsf && vsl ? 'VALID' : 'INVALID' }}</b>
        <span>Both kinds of signature verify under the same 48-byte public key.</span>
      </div>
    </template>
  </StepPage>
</template>
