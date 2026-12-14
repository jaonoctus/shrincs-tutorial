<script setup>
import { computed, reactive, inject } from 'vue'
import { wotsc, TARGET } from '../crypto/schemes.js'
import { hex } from '../crypto/hash.js'
import { useSeed } from '../use.js'
import { sleep, fillRows, useTalk } from '../steps.js'
import StepPage from '../components/StepPage.vue'
import Talk from '../components/Talk.vue'

const props = defineProps({ msg: String })
const msg = inject('msg')
const { seed } = useSeed('wotsc')
const kp = computed(() => wotsc.keygen(seed.value))
const g = computed(() => wotsc.grind(props.msg)) // { ctr, dg, tries }: every counter tried and its digit sum
const sig = computed(() => wotsc.sign(kp.value.sk, props.msg))
const ok = computed(() => wotsc.verify(kp.value.pk, props.msg, sig.value).ok)
const d0 = computed(() => wotsc.digits(0, props.msg))
const X = d => d.toString(16)
const row = i => wotsc.digits(i, props.msg).map(X).join('')

const STEPS = [
  { k: 'sum', title: 'No checksum, so the digits must add up to 240', action: 'add up', msg: true },
  { k: 'grind', title: 'A counter, tried until the sum fits', action: 'search' },
  { k: 'sign', title: 'Sign and verify with 32 chains', action: 'sign' },
]
const box = {}, setters = {}
const setBox = k => (setters[k] ??= e => { box[k] = e })
const a = reactive({ sum: null, tries: null, sign: null }) // null = finished
const upTo = (k, i) => a[k] === null || i < a[k]
const talk = useTalk(), t = talk.t
const partial = computed(() => d0.value.slice(0, a.sum ?? 32).reduce((s, d) => s + d, 0))

function prime(k) { a[k === 'grind' ? 'tries' : k] = 0 }
async function play(k, live) {
  const ask = m => talk.ask(m, live)
  if (k === 'sum') {
    await sleep(500); if (!live()) return
    if (!await ask('s1')) return
    for (let i = 1; i <= 32; i++) { a.sum = i; await sleep(70); if (!live()) return }
    if (!await ask('s2')) return
    a.sum = null
  } else if (k === 'grind') {
    const n = g.value.tries.length
    await sleep(500); if (!live()) return
    for (let i = 1; i <= Math.min(2, n - 1); i++) {
      a.tries = i
      if (!await ask('try')) return
    }
    talk.say('rest')
    if (n > 3) { if (!await fillRows(box.grind, x => { a.tries = x ?? n }, Math.min(3, n), n - 1, live)) return }
    a.tries = n
    if (box.grind) box.grind.scrollTop = box.grind.scrollHeight
    await sleep(500); if (!live()) return
    if (!await ask('hit')) return
    a.tries = null
  } else if (k === 'sign') {
    await sleep(500); if (!live()) return
    if (!await ask('same')) return
    if (!await fillRows(box.sign, x => { a.sign = x }, 1, 32, live)) return
  }
  talk.say(null)
}
function reset() { talk.stop(); for (const k in a) a[k] = null; msg.value = '' }
</script>

<template>
  <StepPage id="wotsc" n="3" title="WOTS+C" hello="This one is from 2022. WOTS is the Winternitz scheme you just saw." :steps="STEPS" :prime="prime" :play="play" @reset="reset">
    <template #sum>
      <div class="diggrid" role="img" :aria-label="'Digits: ' + d0.map(X).join('')">
        <i v-for="(d, i) in d0" :key="i" :class="{ cur: a.sum !== null && i === a.sum - 1 }">{{ X(d) }}</i>
      </div>
      <p class="hexline">sum of the 32 digits = {{ a.sum === 0 ? ' ' : partial }}</p>
      <Talk v-if="a.sum !== null" :wait="t.wait" @go="talk.go()">
        <template v-if="t.k === 's1'">Drop the three checksum chains. The new rule is that the 32 digits must add up to exactly <b>{{ TARGET }}</b>. Then raising one digit still forces another one down.</template>
        <template v-else-if="t.k === 's2'">These digits add up to <b>{{ partial }}</b><template v-if="partial !== TARGET">, not <b>{{ TARGET }}</b>, so they cannot be signed</template>.</template>
        <template v-else>&nbsp;</template>
      </Talk>
      <p v-else class="narr">The 32 digits must add up to exactly <b>{{ TARGET }}</b>. These add up to <b>{{ partial }}</b>.</p>
    </template>

    <template #grind>
      <p class="hexline">digits = H(counter ‖ message)</p>
      <Talk v-if="a.tries !== null" :wait="t.wait" @go="talk.go()">
        <template v-if="t.k === 'try'">Counter <b>{{ a.tries - 1 }}</b> gives digits that add up to <b :data-at="'table.lam tbody tr:nth-child(' + a.tries + ') td:last-child'">{{ g.tries[a.tries - 1] }}</b>. That is not <b>{{ TARGET }}</b>, so the signer tries the next counter.</template>
        <template v-else-if="t.k === 'rest'">Trying one counter after another.</template>
        <template v-else-if="t.k === 'hit'">Counter <b>{{ g.ctr }}</b> gives exactly <b :data-at="'table.lam tbody tr:nth-child(' + (g.ctr + 1) + ') td:last-child'">{{ TARGET }}</b>. The signer keeps it and puts it in the signature.</template>
        <template v-else>&nbsp;</template>
      </Talk>
      <p v-else class="narr">Counter <b>{{ g.ctr }}</b> gives exactly <b>{{ TARGET }}</b>, after <b>{{ g.tries.length }}</b> tries. It goes into the signature.</p>
      <div :ref="setBox('grind')" class="lamwrap scroll" tabindex="0" role="region" aria-label="Every counter tried and the sum of its digits">
        <table class="lam fixed">
          <thead><tr><th style="width:80px">counter</th><th>digits</th><th style="width:80px">sum</th></tr></thead>
          <tbody>
            <tr v-for="i in g.tries.length" :key="i">
              <td class="ix ctr">{{ i - 1 }}</td>
              <td :class="upTo('tries', i - 1) && g.tries[i - 1] === TARGET ? 'rev' : upTo('tries', i - 1) ? 'sec dim' : 'sec'">{{ upTo('tries', i - 1) ? row(i - 1) : ' ' }}</td>
              <td class="ctr" :class="upTo('tries', i - 1) && g.tries[i - 1] === TARGET ? 'rev' : 'sec'">{{ upTo('tries', i - 1) ? g.tries[i - 1] : ' ' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>

    <template #sign>
      <Talk v-if="a.sign !== null" :wait="t.wait" @go="talk.go()">
        <template v-if="t.k === 'same'">The digits of counter <b>{{ g.ctr }}</b> are signed with 32 chains, exactly as before. The verifier recomputes the digits from the counter, checks that they add up to <b>{{ TARGET }}</b>, and finishes every chain.</template>
        <template v-else>&nbsp;</template>
      </Talk>
      <p v-else class="narr">The signature is the counter <b>{{ g.ctr }}</b> and 32 chain values, three chains fewer than with a checksum.</p>
      <div :ref="setBox('sign')" class="lamwrap scroll" tabindex="0" role="region" aria-label="Signature and verification, one row per chain">
        <table class="lam fixed">
          <thead><tr><th style="width:60px">chain</th><th style="width:60px">digit</th><th>signature</th><th>hashed to the end = public key</th></tr></thead>
          <tbody>
            <tr v-for="i in 32" :key="i">
              <td class="ix ctr">{{ i - 1 }}</td>
              <td class="ix bitv ctr">{{ X(g.dg[i - 1]) }}</td>
              <td class="sec">{{ upTo('sign', i - 1) ? hex(sig.vals[i - 1]) : ' ' }}</td>
              <td :class="upTo('sign', i - 1) ? 'rev' : 'sec'">{{ upTo('sign', i - 1) ? hex(kp.tips[i - 1]) : ' ' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-if="a.sign === null" class="verdict px" :class="{ bad: !ok }" role="status">
        <b>{{ ok ? 'VALID' : 'INVALID' }}</b>
        <span>The digits add up to {{ TARGET }} and all 32 chains end on the public key.</span>
      </div>
    </template>
  </StepPage>
</template>
