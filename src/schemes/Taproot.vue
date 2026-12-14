<script setup>
import { computed, reactive, ref } from 'vue'
import { merkle } from '../crypto/schemes.js'
import { H, hex, fmt } from '../crypto/hash.js'
import { sleep, useTalk } from '../steps.js'
import StepPage from '../components/StepPage.vue'
import Talk from '../components/Talk.vue'
import Tree from '../components/Tree.vue'

// Four ways to spend one output. pq leaves contain a SHRINCS key; the other holds elliptic curve keys only.
const LEAVES = [
  { name: 'P-521 + secp256k1', pq: false, sigs: [['P-521 signature (estimate)', 132, 67], ['secp256k1 Schnorr signature', 64, 32]] },
  { name: 'SHRINCS, device A', pq: true, sigs: [['SHRINCS signature, first use', 548, 48]] },
  { name: 'SHRINCS + P-521', pq: true, sigs: [['SHRINCS signature, first use', 548, 48], ['P-521 signature (estimate)', 132, 67]] },
  { name: 'SHRINCS, device B', pq: true, sigs: [['SHRINCS signature, first use', 548, 48]] },
]
const lv = merkle(LEAVES.map(l => H('tapleaf', l.name)))
const picked = ref(1)
const witness = computed(() => {
  const l = LEAVES[picked.value], rows = l.sigs.map(s => [s[0], s[1]])
  rows.push([`Script: ${l.sigs.length} public key${l.sigs.length > 1 ? 's' : ''} and opcodes`, l.sigs.reduce((n, s) => n + s[2] + 2, 0)])
  rows.push(['Path: 2 hashes and a header', 65])
  rows.push(['Total, roughly', rows.reduce((n, r) => n + r[1], 0)])
  return rows
})

const STEPS = [
  { k: 'out', title: 'An output commits to a tree of scripts', action: 'build' },
  { k: 'spend', title: 'Spending takes one script, its hashes and its signatures', action: 'spend' },
  { k: 'exit', title: 'Two kinds of scripts', action: 'compare' },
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
  <StepPage id="bitcoin" n="8" title="The proposed Bitcoin output" :steps="STEPS" :prime="prime" :play="play" @reset="reset">
    <template #out>
      <Tree :lv="lv" :text="(l, i, x) => (at('out', order(l, i) + 1) ? label(l, i, x) : null)" :cls="(l) => (l === 2 && a.out === null ? 'rev' : '')" />
      <Talk v-if="a.out !== null" :wait="t.wait" @go="talk.go()">
        <template v-if="t.k === 'o1'">Each box at the bottom is one way to spend the coins. It is a script that names one or more public keys.</template>
        <template v-else-if="t.k === 'o2'">The output stores only the root of the tree, 32 bytes. A 48-byte SHRINCS public key would not fit in an output by itself.</template>
        <template v-else>&nbsp;</template>
      </Talk>
      <p v-else class="narr">The output stores only the root. Each box at the bottom is one way to spend.</p>
    </template>

    <template #spend>
      <Tree :lv="lv" :text="label" :cls="spendCls" @pick="(l, i) => a.spend === null && l === 0 && (picked = i)" />
      <Talk v-if="a.spend !== null" :wait="t.wait" @go="talk.go()">
        <template v-if="t.k === 's1'">To spend, the owner reveals one script and the 2 hashes beside its path, so anyone can climb to the root stored in the output.</template>
        <template v-else-if="t.k === 's2'">Then it adds one signature for each key the script names.</template>
        <template v-else>&nbsp;</template>
      </Talk>
      <p v-else class="narr">Spending with <b>{{ LEAVES[picked].name }}</b>. Click another box at the bottom to spend with that one.</p>
      <div v-if="at('spend', 2)" class="lamwrap">
        <table class="lam fixed">
          <thead><tr><th>what the spender reveals</th><th style="width:120px">bytes</th></tr></thead>
          <tbody><tr v-for="r in witness" :key="r[0]"><td class="sec">{{ r[0] }}</td><td class="sec">{{ fmt(r[1]) }} B</td></tr></tbody>
        </table>
      </div>
      <p v-if="a.spend === null" class="note">The proposal defines no opcodes or encoding yet, so the P-521 sizes and the totals are rough estimates.</p>
    </template>

    <template #exit>
      <Tree :lv="lv" :text="label" :cls="(l, i) => (l === 0 ? (LEAVES[i].pq ? (at('exit', 1) ? 'rev' : '') : at('exit', 1) ? 'dim' : '') : '')" />
      <Talk v-if="a.exit !== null" :wait="t.wait" @go="talk.go()">
        <template v-if="t.k === 'e1'">A script with only elliptic curve keys is cheap to spend today. If those curves ever come under threat, a soft fork can switch such scripts off.</template>
        <template v-else-if="t.k === 'e2'">Scripts that contain a SHRINCS key keep working, because SHRINCS relies only on hashing. A wallet should always include at least one.</template>
        <template v-else>&nbsp;</template>
      </Talk>
      <p v-else class="narr">Elliptic curve scripts can be switched off later. Scripts with a SHRINCS key keep working, so every wallet should include one.</p>
    </template>
  </StepPage>
</template>
