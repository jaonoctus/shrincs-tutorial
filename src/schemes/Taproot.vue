<script setup>
import { computed, reactive, ref } from 'vue'
import { merkle } from '../crypto/schemes.js'
import { H, hex, fmt } from '../crypto/hash.js'
import { sleep, useTalk } from '../steps.js'
import StepPage from '../components/StepPage.vue'
import Talk from '../components/Talk.vue'
import Tree from '../components/Tree.vue'
import { txt } from '../text/index.js'
import Txt from '../components/Txt.js'

// Four ways to spend one output. id: what the box's hash is made from (the name on screen may be translated). pq leaves contain a SHRINCS key; the other holds elliptic curve keys only.
const LEAVES = [
  { id: 'P-521 + secp256k1', name: txt('bitcoin.scripts.both'), pq: false, sigs: [[txt('bitcoin.witness.p521'), 132, 67], [txt('bitcoin.witness.schnorr'), 64, 32]] },
  { id: 'SHRINCS, device A', name: txt('bitcoin.scripts.deviceA'), pq: true, sigs: [[txt('bitcoin.witness.shrincs'), 548, 48]] },
  { id: 'SHRINCS + P-521', name: txt('bitcoin.scripts.mixed'), pq: true, sigs: [[txt('bitcoin.witness.shrincs'), 548, 48], [txt('bitcoin.witness.p521'), 132, 67]] },
  { id: 'SHRINCS, device B', name: txt('bitcoin.scripts.deviceB'), pq: true, sigs: [[txt('bitcoin.witness.shrincs'), 548, 48]] },
]
const lv = merkle(LEAVES.map(l => H('tapleaf', l.id)))
const picked = ref(1)
const witness = computed(() => {
  const l = LEAVES[picked.value], rows = l.sigs.map(s => [s[0], s[1]])
  rows.push([txt('bitcoin.witness.script', { n: l.sigs.length }), l.sigs.reduce((n, s) => n + s[2] + 2, 0)])
  rows.push([txt('bitcoin.witness.path'), 65])
  rows.push([txt('bitcoin.witness.total'), rows.reduce((n, r) => n + r[1], 0)])
  return rows
})

const STEPS = [
  { k: 'out', ...txt('bitcoin.steps.out') },
  { k: 'spend', ...txt('bitcoin.steps.spend') },
  { k: 'exit', ...txt('bitcoin.steps.exit') },
]
const a = reactive({ out: null, spend: null, exit: null }) // null = finished
const at = (k, n) => a[k] === null || a[k] >= n
const talk = useTalk(), t = talk.t
const order = (l, i) => (l === 0 ? i : l === 1 ? 4 + i : 6)

function prime(k) { a[k] = 0 }
async function play(k, live) {
  const ask = m => talk.ask(m, live)
  await sleep(500); if (!live()) return
  if (k === 'out') {
    for (let n = 1; n <= 7; n++) { a.out = n; await sleep(n <= 4 ? 200 : 450); if (!live()) return }
    if (!await ask('o1')) return
    if (!await ask('o2')) return
  } else if (k === 'spend') {
    a.spend = 1
    if (!await ask('s1')) return
    a.spend = 2
    if (!await ask('s2')) return
  } else if (k === 'exit') {
    if (!await ask('e1')) return
    a.exit = 1
    if (!await ask('e2')) return
  }
  a[k] = null
  talk.say(null)
}
function reset() { talk.stop(); for (const k in a) a[k] = null; picked.value = 1 }
const label = (l, i, x) => (l === 0 ? LEAVES[i].name : hex(x).slice(0, 4))
const spendCls = (l, i) => {
  if (!at('spend', 1)) return ''
  if (l === 0 && i === picked.value) return 'rev'
  if (l < 2 && ((picked.value >> l) ^ 1) === i) return 'sib'
  return a.spend === null && l === 0 ? 'pickable' : ''
}
</script>

<template>
  <StepPage id="bitcoin" n="8" :title="txt('bitcoin.title')" :steps="STEPS" :prime="prime" :play="play" @reset="reset">
    <template #out>
      <Tree :lv="lv" :text="(l, i, x) => (at('out', order(l, i) + 1) ? label(l, i, x) : null)" :cls="(l) => (l === 2 && a.out === null ? 'rev' : '')" />
      <Talk v-if="a.out !== null" :wait="t.wait" @go="talk.go()">
        <template v-if="t.k === 'o1'"><Txt k="bitcoin.out.o1" /></template>
        <template v-else-if="t.k === 'o2'"><Txt k="bitcoin.out.o2" /></template>
        <template v-else>&nbsp;</template>
      </Talk>
      <p v-else class="narr"><Txt k="bitcoin.out.summary" /></p>
    </template>

    <template #spend>
      <Tree :lv="lv" :text="label" :cls="spendCls" @pick="(l, i) => a.spend === null && l === 0 && (picked = i)" />
      <Talk v-if="a.spend !== null" :wait="t.wait" @go="talk.go()">
        <template v-if="t.k === 's1'"><Txt k="bitcoin.spend.s1" /></template>
        <template v-else-if="t.k === 's2'"><Txt k="bitcoin.spend.s2" /></template>
        <template v-else>&nbsp;</template>
      </Talk>
      <p v-else class="narr"><Txt k="bitcoin.spend.summary" :v="{ script: LEAVES[picked].name }" /></p>
      <div v-if="at('spend', 2)" class="lamwrap">
        <table class="lam fixed">
          <thead><tr><th>{{ txt('bitcoin.table.whatTheSpenderReveals') }}</th><th style="width:120px">{{ txt('bitcoin.table.bytes') }}</th></tr></thead>
          <tbody><tr v-for="r in witness" :key="r[0]"><td class="sec">{{ r[0] }}</td><td class="sec">{{ txt('common.bytes', { n: fmt(r[1]) }) }}</td></tr></tbody>
        </table>
      </div>
      <p v-if="a.spend === null" class="note"><Txt k="bitcoin.spend.note" /></p>
    </template>

    <template #exit>
      <Tree :lv="lv" :text="label" :cls="(l, i) => (l === 0 ? (LEAVES[i].pq ? (at('exit', 1) ? 'rev' : '') : at('exit', 1) ? 'dim' : '') : '')" />
      <Talk v-if="a.exit !== null" :wait="t.wait" @go="talk.go()">
        <template v-if="t.k === 'e1'"><Txt k="bitcoin.exit.e1" /></template>
        <template v-else-if="t.k === 'e2'"><Txt k="bitcoin.exit.e2" /></template>
        <template v-else>&nbsp;</template>
      </Talk>
      <p v-else class="narr"><Txt k="bitcoin.exit.summary" /></p>
    </template>
  </StepPage>
</template>
