<script setup>
import { computed, reactive, inject } from 'vue'
import { wotsc, TARGET } from '../crypto/schemes.js'
import { hex } from '../crypto/hash.js'
import { useSeed } from '../use.js'
import { sleep, fillRows, useTalk } from '../steps.js'
import StepPage from '../components/StepPage.vue'
import Talk from '../components/Talk.vue'
import { txt } from '../text/index.js'
import Txt from '../components/Txt.js'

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
  { k: 'sum', ...txt('wotsc.steps.sum'), msg: true },
  { k: 'grind', ...txt('wotsc.steps.grind') },
  { k: 'sign', ...txt('wotsc.steps.sign') },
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
  <StepPage id="wotsc" n="3" :title="txt('wotsc.title')" :hello="txt('wotsc.hello')" :steps="STEPS" :prime="prime" :play="play" @reset="reset">
    <template #sum>
      <div class="diggrid" role="img" :aria-label="txt('wotsc.sum.digits', { digits: d0.map(X).join('') })">
        <i v-for="(d, i) in d0" :key="i" :class="{ cur: a.sum !== null && i === a.sum - 1 }">{{ X(d) }}</i>
      </div>
      <p class="hexline">{{ txt('wotsc.sum.total', { sum: a.sum === 0 ? '\u00a0' : partial }) }}</p>
      <Talk v-if="a.sum !== null" :wait="t.wait" @go="talk.go()">
        <template v-if="t.k === 's1'"><Txt k="wotsc.sum.s1" :v="{ target: TARGET }" /></template>
        <template v-else-if="t.k === 's2'"><Txt :k="partial !== TARGET ? 'wotsc.sum.s2' : 'wotsc.sum.s2fits'" :v="{ partial, target: TARGET }" /></template>
        <template v-else>&nbsp;</template>
      </Talk>
      <p v-else class="narr"><Txt k="wotsc.sum.summary" :v="{ target: TARGET, partial }" /></p>
    </template>

    <template #grind>
      <p class="hexline">{{ txt('wotsc.grind.rule') }}</p>
      <Talk v-if="a.tries !== null" :wait="t.wait" @go="talk.go()">
        <template v-if="t.k === 'try'"><Txt k="wotsc.grind.try" :v="{ counter: a.tries - 1, sum: g.tries[a.tries - 1], target: TARGET }" :tags="{ point: { is: 'b', 'data-at': 'table.lam tbody tr:nth-child(' + a.tries + ') td:last-child' } }" /></template>
        <template v-else-if="t.k === 'rest'"><Txt k="wotsc.grind.rest" /></template>
        <template v-else-if="t.k === 'hit'"><Txt k="wotsc.grind.hit" :v="{ counter: g.ctr, target: TARGET }" :tags="{ point: { is: 'b', 'data-at': 'table.lam tbody tr:nth-child(' + (g.ctr + 1) + ') td:last-child' } }" /></template>
        <template v-else>&nbsp;</template>
      </Talk>
      <p v-else class="narr"><Txt k="wotsc.grind.summary" :v="{ counter: g.ctr, target: TARGET, n: g.tries.length }" /></p>
      <div :ref="setBox('grind')" class="lamwrap scroll" tabindex="0" role="region" :aria-label="txt('wotsc.grind.tableLabel')">
        <table class="lam fixed">
          <thead><tr><th style="width:80px">{{ txt('wotsc.table.counter') }}</th><th>{{ txt('wotsc.table.digits') }}</th><th style="width:80px">{{ txt('wotsc.table.sum') }}</th></tr></thead>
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
        <template v-if="t.k === 'same'"><Txt k="wotsc.sign.same" :v="{ counter: g.ctr, target: TARGET }" /></template>
        <template v-else>&nbsp;</template>
      </Talk>
      <p v-else class="narr"><Txt k="wotsc.sign.summary" :v="{ counter: g.ctr }" /></p>
      <div :ref="setBox('sign')" class="lamwrap scroll" tabindex="0" role="region" :aria-label="txt('wotsc.sign.tableLabel')">
        <table class="lam fixed">
          <thead><tr><th style="width:60px">{{ txt('wotsc.table.chain') }}</th><th style="width:60px">{{ txt('wotsc.table.digit') }}</th><th>{{ txt('wotsc.table.signature') }}</th><th>{{ txt('wotsc.table.hashedToPublicKey') }}</th></tr></thead>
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
        <b>{{ txt(ok ? 'common.valid' : 'common.invalid') }}</b>
        <span><Txt k="wotsc.sign.verdict" :v="{ target: TARGET }" /></span>
      </div>
    </template>
  </StepPage>
</template>
