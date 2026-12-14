<script setup>
import { computed, reactive, inject } from 'vue'
import { shrincs, statefulSize, STATELESS_SIZE } from '../crypto/schemes.js'
import { hex, fmt } from '../crypto/hash.js'
import { useSeed } from '../use.js'
import { sleep, useTalk } from '../steps.js'
import StepPage from '../components/StepPage.vue'
import Talk from '../components/Talk.vue'
import SegBar from '../components/SegBar.vue'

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
  { k: 'lean', title: 'In a lopsided tree the first keys have the shortest paths', action: 'build' },
  { k: 'sign', title: 'Sign with the counter, or without it', action: 'sign', msg: true },
  { k: 'verify', title: 'Verify against the matching root', action: 'verify' },
]
const a = reactive({ two: null, lean: null, sign: null, verify: null }) // null = finished
const at = (k, n) => a[k] === null || a[k] >= n
const talk = useTalk(), t = talk.t

function prime(k) { a[k] = 0 }
async function play(k, live) {
  const ask = m => talk.ask(m, live)
  await sleep(500); if (!live()) return
  if (k === 'two') {
    a.two = 1
    if (!await ask('t1')) return
    a.two = 2
    if (!await ask('t2')) return
    a.two = 3
    if (!await ask('t3')) return
  } else if (k === 'lean') {
    for (let n = 1; n <= 8; n++) { a.lean = n; await sleep(160); if (!live()) return }
    a.lean = 9
    if (!await ask('u1')) return
    a.lean = 10
    if (!await ask('u2')) return
  } else if (k === 'sign') {
    a.sign = 1
    if (!await ask('s1')) return
    a.sign = 2
    if (!await ask('s2')) return
  } else if (k === 'verify') {
    if (!await ask('v1')) return
    a.verify = 1; await sleep(900); if (!live()) return
    a.verify = 2; await sleep(900); if (!live()) return
  }
  a[k] = null
  talk.say(null)
}
function reset() { talk.stop(); for (const k in a) a[k] = null; msg.value = '' }
</script>

<template>
  <StepPage id="shrincs" n="7" title="SHRINCS" hello="2025. This is the new one." :steps="STEPS" :prime="prime" :play="play" @reset="reset">
    <template #two>
      <p class="hexline">root of a tree of one-time keys = {{ at('two', 1) ? hex(kp.pk.sfRoot) : ' ' }}</p>
      <p class="hexline">root of a hypertree = {{ at('two', 2) ? hex(kp.pk.slRoot) : ' ' }}</p>
      <p class="hexline">public key = seed ‖ hypertree root ‖ tree root{{ at('two', 3) ? ' = 48 bytes' : '' }}</p>
      <Talk v-if="a.two !== null" :wait="t.wait" @go="talk.go()">
        <template v-if="t.k === 't1'">A tree of one-time keys gives small signatures, but the signer must never lose count of the keys it has used.</template>
        <template v-else-if="t.k === 't2'">A hypertree needs no counter, but its signatures are large.</template>
        <template v-else-if="t.k === 't3'">SHRINCS keeps both. Its public key holds the two roots, next to a public seed.</template>
        <template v-else>&nbsp;</template>
      </Talk>
      <p v-else class="narr">One public key holds two roots. One is a tree of one-time keys for small signatures, the other a hypertree that needs no counter.</p>
    </template>

    <template #lean>
      <div class="lean" role="img" aria-label="A lopsided tree: key 0 hangs directly under the root, each later key one level deeper">
        <span v-for="j in 7" :key="'s' + j" class="sp" :class="{ rev: j === 1 }">{{ at('lean', 9 - j) ? (j === 1 ? 'root' : 'hash') : ' ' }}</span>
        <span :class="{ dim: !at('lean', 1) }">{{ at('lean', 1) ? 'key 7' : ' ' }}</span>
        <span v-for="j in 7" :key="'l' + j" :class="{ rev: j === 1 && at('lean', 9) }">{{ at('lean', 9 - j) ? 'key ' + (j - 1) : ' ' }}</span>
        <small v-for="j in 7" :key="'b' + j" :style="{ gridColumn: j }">{{ at('lean', 10) ? fmt(statefulSize(j - 1)) + ' B' : ' ' }}</small>
      </div>
      <Talk v-if="a.lean !== null" :wait="t.wait" @go="talk.go()">
        <template v-if="t.k === 'u1'">In a balanced tree every key needs the same number of hashes to reach the root. Here key <b>0</b> hangs right under the root and needs only <b>1</b>.</template>
        <template v-else-if="t.k === 'u2'">Each later key sits one level deeper and needs one more hash. So the first signature is the smallest, <b>548</b> bytes, and each one after is <b>16</b> bytes bigger.</template>
        <template v-else>&nbsp;</template>
      </Talk>
      <p v-else class="narr">The first signature is the smallest, <b>548</b> bytes. Each one after is <b>16</b> bytes bigger.</p>
    </template>

    <template #sign>
      <SegBar v-if="at('sign', 1)" title="With a trusted counter (key 0 of the lopsided tree)" :total="statefulSize(0)" :scale="STATELESS_SIZE"
        :parts="[['header and counter', 20, 'g1'], ['32 chain values', 512, 'g2'], ['1 hash', 16, 'g3']]" />
      <SegBar v-if="at('sign', 2)" title="Without a counter (the hypertree)" :total="STATELESS_SIZE" :scale="STATELESS_SIZE"
        :parts="[['header', 17, 'g1'], ['forest', 2240, 'g2'], ['hypertree', 3520, 'g3']]" />
      <Talk v-if="a.sign !== null" :wait="t.wait" @go="talk.go()">
        <template v-if="t.k === 's1'">A device that has kept its counter signs with the next unused key of the lopsided tree. For the first message that is key <b>0</b>, at <b>548</b> bytes.</template>
        <template v-else-if="t.k === 's2'">A wallet restored from its seed words has no counter. It cannot know which keys are used up, so it signs with the hypertree, at <b>{{ fmt(STATELESS_SIZE) }}</b> bytes.</template>
        <template v-else>&nbsp;</template>
      </Talk>
      <p v-else class="narr">Small signatures while the counter is safe, and a larger one that always works when it is not. The seed words alone are enough to keep signing.</p>
    </template>

    <template #verify>
      <Talk v-if="a.verify !== null" :wait="t.wait" @go="talk.go()">
        <template v-if="t.k === 'v1'">The first byte of a signature says which kind it is. The verifier checks it against the matching root in the public key.</template>
        <template v-else>&nbsp;</template>
      </Talk>
      <div class="lamwrap">
        <table class="lam fixed">
          <thead><tr><th>signature</th><th>checked against</th><th style="width:110px">size</th><th style="width:110px">result</th></tr></thead>
          <tbody>
            <tr><td class="sec">key 0 of the lopsided tree</td><td class="sec">{{ at('verify', 1) ? 'tree root ' + hex(kp.pk.sfRoot).slice(0, 8) + '…' : ' ' }}</td><td class="sec">{{ fmt(statefulSize(0)) }} B</td><td :class="at('verify', 1) ? 'ok' : 'sec'">{{ at('verify', 1) ? (vsf ? 'VALID' : 'INVALID') : ' ' }}</td></tr>
            <tr><td class="sec">hypertree</td><td class="sec">{{ at('verify', 2) ? 'hypertree root ' + hex(kp.pk.slRoot).slice(0, 8) + '…' : ' ' }}</td><td class="sec">{{ fmt(STATELESS_SIZE) }} B</td><td :class="at('verify', 2) ? 'ok' : 'sec'">{{ at('verify', 2) ? (vsl ? 'VALID' : 'INVALID') : ' ' }}</td></tr>
          </tbody>
        </table>
      </div>
      <div v-if="a.verify === null" class="verdict px" :class="{ bad: !(vsf && vsl) }" role="status">
        <b>{{ vsf && vsl ? 'VALID' : 'INVALID' }}</b>
        <span>Both kinds of signature verify under the same 48-byte public key.</span>
      </div>
    </template>
  </StepPage>
</template>
