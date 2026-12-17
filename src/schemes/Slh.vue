<script setup>
import { computed, reactive, ref, inject, nextTick, watch, onMounted } from 'vue'
import { slh } from '../crypto/schemes.js'
import { hex } from '../crypto/hash.js'
import { useSeed } from '../use.js'
import { sleep, carry, useTalk, useCalc } from '../steps.js'
import StepPage from '../components/StepPage.vue'
import Talk from '../components/Talk.vue'
import Call from '../components/Call.vue'
import Tree from '../components/Tree.vue'
import HyperMap from '../components/HyperMap.vue'
import HyperPath from '../components/HyperPath.vue'
import SegBar from '../components/SegBar.vue'

const props = defineProps({ msg: String, part: String })
const msg = inject('msg')
const { seed } = useSeed('slh')
const kp = computed(() => slh.keygen(seed.value))
const sig = computed(() => slh.sign(kp.value.sk, kp.value.pk, props.msg))
const v = computed(() => slh.verify(kp.value.pk, props.msg, sig.value))
// Every tree of the hypertree: all[0] = [the top tree], all[1] = 4 trees, all[2] = 16 trees. Each is its Merkle levels.
const all = computed(() => [0, 1, 2].map(k => Array.from({ length: 4 ** k }, (_, T) => slh.tree(seed.value, 2 - k, T).lv)))
const ends = computed(() => slh.tree(seed.value, 2, 0).keys[0].tips) // the 35 chain ends behind the first box of the top tree
const idx = computed(() => (props.msg ? v.value.idx : 0)) // the forest the message picks, 0 to 63
// Layer by layer (0 = top), the tree on the way to that forest and the key used in it.
const path = computed(() => [{ tree: 0, leaf: idx.value >> 4 }, { tree: idx.value >> 4, leaf: (idx.value >> 2) & 3 }, { tree: idx.value >> 2, leaf: idx.value & 3 }])
const layers = computed(() => path.value.map((p, k) => ({ ...p, lv: all.value[k][p.tree] })))
const s4 = x => hex(x).slice(0, 4) + '…'

// Part one: the two ideas a hypertree is made of. Part two: the hypertree, and signing with it.
const STEPS = {
  one: [
    { k: 'ends', title: 'One hash for all the chain ends', action: 'hash' },
    { k: 'keys', title: 'A tree whose leaves are one-time public keys', action: 'show' },
    { k: 'link', title: 'A key can sign the root of another tree', action: 'link' },
  ],
  all: [
    { k: 'grow', title: 'Three layers of small trees', action: 'grow' },
    { k: 'forests', title: 'Every key at the bottom signs a forest', action: 'plant' },
    { k: 'sign', title: 'The message picks its forest', action: 'sign', msg: true },
    { k: 'verify', title: 'Verify by climbing to the top root', action: 'verify' },
  ],
}
const phase = ref('one')
const steps = computed(() => STEPS[phase.value])
const page = ref(null)
// null = finished. Each counts how far its step has got.
const a = reactive({ e: null, k: null, link: null, grow: null, f: null, s: null, v: null })
const KEY = { ends: 'e', keys: 'k', link: 'link', grow: 'grow', forests: 'f', sign: 's', verify: 'v' }
const talk = useTalk(), t = talk.t
const calc = useCalc(), c = calc.c
const at = (k, n) => a[k] === null || a[k] >= n
const body = k => document.querySelector(`#hypertree .pipe li:nth-child(${steps.value.findIndex(s => s.k === k) + 1}) .stepbody`)

function prime(k) { a[KEY[k]] = 0; if (k === 'ends') delete c.tmp.ends }
async function play(k, live) {
  const ask = m => talk.ask(m, live)
  await sleep(500); if (!live()) return
  if (k === 'ends') {
    if (!await ask('e1')) return
    const cells = body('ends')?.querySelectorAll('.ends span') ?? [], e = ends.value
    if (!await calc.run({ id: 'ends', fn: 'H', hold: ['end 0', 'end 1', '…', 'end 34'], from: [cells[0], cells[1], cells[17], cells[34]], text: [s4(e[0]), s4(e[1]), '…', s4(e[34])], target: hex(all.value[0][0][0][0]), live })) return
    a.e = 1
    if (!await ask('e2')) return
    a.e = null
  } else if (k === 'keys') {
    if (!await ask('k1')) return
    a.k = 1
    if (!await ask('k2')) return
    if (!await ask('k3')) return
    a.k = null
  } else if (k === 'link') {
    a.link = 1
    if (!await ask('l1')) return
    // the lower tree's root is carried up to the key that signs it
    const b = body('link')
    if (!await carry([{ from: b?.querySelectorAll('.tree')[1]?.querySelector('.tn[data-l="2"]'), to: b?.querySelector('.sgn'), text: s4(all.value[1][0][2][0]) }], live)) return
    a.link = 2
    if (!await ask('l2')) return
    if (!await ask('l3')) return
    a.link = null
  } else if (k === 'grow') {
    a.grow = 1
    if (!await ask('g1')) return
    a.grow = 2
    if (!await ask('g2')) return
    a.grow = 3
    if (!await ask('g3')) return
    if (!await ask('g4')) return
    if (!await ask('g5')) return
    a.grow = null
  } else if (k === 'forests') {
    a.f = 1
    if (!await ask('f1')) return
    if (!await ask('f2')) return
    a.f = null
  } else if (k === 'sign') {
    a.s = 1
    if (!await ask('s1')) return
    if (!await ask('s2')) return
    a.s = 2
    if (!await ask('s3')) return
    a.s = 3; await sleep(1100); if (!live()) return
    a.s = 4
    if (!await ask('s4')) return
    if (!await ask('s5')) return
    a.s = null
  } else if (k === 'verify') {
    if (!await ask('v1')) return
    a.v = 1
    if (!await ask('v2')) return
    a.v = 2
    if (!await ask('v3')) return
    a.v = 3; await sleep(1300); if (!live()) return
    a.v = 4
    if (!await ask('v4')) return
    a.v = 5
    if (!await ask('v5')) return
    a.v = null
  }
  talk.say(null)
}
function clear() { talk.stop(); calc.clear(); for (const k in a) a[k] = null }
async function gotcha() {
  clear(); page.value.reset()
  phase.value = 'all'
  await nextTick()
  page.value.reveal(1)
}
// Each part has its own link. The Gotcha bar only changes the link; the page follows it.
const goto = p => { location.hash = 'hypertree' + (p ? '/' + p : '') }
function enter(p) {
  const want = p === 'slh-dsa' ? 'all' : 'one'
  if (want === phase.value) return
  if (want === 'all') gotcha()
  else { clear(); page.value.reset(); phase.value = 'one' }
}
watch(() => props.part, enter)
onMounted(() => enter(props.part))
function reset() { clear(); msg.value = '' }

// Signing: the used key of each layer lights up from the bottom, and the tree it belongs to is marked.
const need = k => 4 - k // the stage at which layer k joins in: bottom 2, middle 3, top 4
const signCls = (k, T) => (l, i) => {
  if (k === 0 && l === 2) return 'rev' // the public key
  if (T !== path.value[k].tree || !at('s', need(k))) return ''
  return l === 0 && i === path.value[k].leaf ? 'rev' : ''
}
const signDim = (k, T) => at('s', 1) && T !== path.value[k].tree
const signTick = (k, j) => {
  const used = k < 2 ? j === path.value[k + 1].tree : j === idx.value
  return used && at('s', need(k)) ? 'on' : at('s', 1) ? 'faint' : ''
}
const signForest = j => (!at('s', 1) ? '' : j === idx.value ? 'on' : 'dim')
// Verifying: the verifier only ever sees the trees on the path, and in them only the nodes it computes or is given.
const onPath = (k, l, i) => (path.value[k].leaf >> l) === i
const isSib = (k, l, i) => l < 2 && ((path.value[k].leaf >> l) ^ 1) === i
const verText = (k, T) => (l, i, x) => (T === path.value[k].tree && at('v', need(k)) && (onPath(k, l, i) || isSib(k, l, i)) ? hex(x).slice(0, 4) : null)
const verCls = (k, T) => (l, i) => (T !== path.value[k].tree || !at('v', need(k)) ? '' : onPath(k, l, i) ? (k === 0 && l === 2 && at('v', 5) ? 'rev' : 'calc') : isSib(k, l, i) ? 'sib' : '')
// what the verifier has worked out so far
const reached = computed(() => {
  if (!at('v', 1)) return ['', ' ']
  if (!at('v', 2)) return ['forest public key', hex(v.value.forsPk)]
  const n = a.v === null ? 3 : Math.min(a.v, 4) - 1 // how many layers climbed
  return [['bottom tree root', 'middle tree root', 'top root'][n - 1], hex(v.value.steps[n - 1].nodes[2])]
})
</script>

<template>
  <StepPage ref="page" id="hypertree" :last="phase === 'all'" n="6" title="Hypertrees and SLH-DSA" hello="The hypertree is from 2015. It became a standard in 2024." :steps="steps" :prime="prime" :play="play" @reset="reset">
    <template #ends>
      <div class="ends" role="group" aria-label="The ends of 35 chains"><span v-for="(x, i) in ends" :key="i">{{ s4(x) }}</span></div>
      <p class="hexline">one-time public key = <Call v-if="c.at === 'ends'" :c="c" /><template v-else>{{ at('e', 1) ? hex(all[0][0][0][0]) : c.tmp.ends ?? '\u00a0' }}</template></p>
      <Talk v-if="a.e !== null" :wait="t.wait" @go="talk.go()">
        <template v-if="t.k === 'e1'">These are the ends of the 35 chains of one Winternitz key. Keeping all of them for every key would take a lot of room.</template>
        <template v-else-if="t.k === 'e2'">One hash now stands for the whole key. A verifier who works out the 35 ends can hash them and get the same value.</template>
        <template v-else>&nbsp;</template>
      </Talk>
      <p v-else class="narr">The hash of its 35 chain ends is the one-time public key, a single value.</p>
    </template>

    <template #keys>
      <Tree :lv="all[0][0]" :cls="(l, i) => (!at('k', 1) ? '' : l === 0 && i === 1 ? 'rev' : (l === 0 && i === 0) || (l === 1 && i === 1) ? 'sib' : '')" :way="at('k', 1) ? { leaf: 1, to: 2 } : null" />
      <Talk v-if="a.k !== null" :wait="t.wait" @go="talk.go()">
        <template v-if="t.k === 'k1'">Each box at the bottom of this tree is a one-time public key. The root stands for all 4 of them, so the root is one public key for 4 one-time keys.</template>
        <template v-else-if="t.k === 'k2'">A signature made with key <b>1</b> comes with that key's proof of inclusion. Whoever knows the root can check both.</template>
        <template v-else-if="t.k === 'k3'">Each key signs once, so this root is good for 4 signatures. Many more keys would mean one very big tree, and the signer would have to build all of it.</template>
        <template v-else>&nbsp;</template>
      </Talk>
      <p v-else class="narr">One root for 4 one-time keys. A signature is a one-time signature plus that key's proof of inclusion.</p>
    </template>

    <template #link>
      <p class="caption">a tree of 4 one-time keys</p>
      <Tree :lv="all[0][0]" :cls="(l, i) => (l === 0 && i === 0 && at('link', 2) ? 'rev' : '')" />
      <p class="hexline">key 0 signs <span class="sgn">{{ at('link', 2) ? s4(all[1][0][2][0]) : ' ' }}</span></p>
      <p class="caption">a second tree, with 4 keys of its own</p>
      <Tree :lv="all[1][0]" :text="(l, i, x) => (at('link', 1) ? hex(x).slice(0, 4) : null)" :cls="(l) => (l === 2 && at('link', 1) ? 'rev' : '')" />
      <Talk v-if="a.link !== null" :wait="t.wait" @go="talk.go()">
        <template v-if="t.k === 'l1'">Here is a second tree, with 4 one-time keys of its own and its own root.</template>
        <template v-else-if="t.k === 'l2'">Key <b>0</b> of the first tree signs that root, not a message. Whoever trusts the top root can now trust the second tree's keys too.</template>
        <template v-else-if="t.k === 'l3'">With a tree like that under every key, one root stands for 16 keys, and no tree is bigger than 4.</template>
        <template v-else>&nbsp;</template>
      </Talk>
      <p v-else class="narr">A one-time key signs the root of another tree, so the top root vouches for the keys of both.</p>
    </template>

    <template #grow>
      <HyperMap :all="all" :shown="k => at('grow', k + 1)" :forests="false" :cls="k => l => (k === 0 && l === 2 ? 'rev' : '')" />
      <Talk v-if="a.grow !== null" :wait="t.wait" @go="talk.go()">
        <template v-if="t.k === 'g1'">The top tree has 4 one-time keys. Its root, the highlighted one, is the public key.</template>
        <template v-else-if="t.k === 'g2'">Each of those keys signs the root of the tree drawn under it. That makes 4 more trees and 16 keys.</template>
        <template v-else-if="t.k === 'g3'">One layer further down there are 16 trees and 64 keys. All 64 are vouched for by the one root at the top.</template>
        <template v-else-if="t.k === 'g4'">This stack of trees is called a hypertree. No tree in it has more than 4 keys, and each one can be rebuilt from the seed when it is needed.</template>
        <template v-else-if="t.k === 'g5'">The one drawn here is small so that it fits on the page. SLH-DSA-SHA2-128s has 7 layers, and each of its trees has 512 keys.</template>
        <template v-else>&nbsp;</template>
      </Talk>
      <p v-else class="narr">Here one root at the top stands for 64 keys at the bottom, through 3 layers of 4 keys. SLH-DSA-SHA2-128s has 7 layers of 512 keys.</p>
    </template>

    <template #forests>
      <HyperMap :all="all" :forests="at('f', 1)" :cls="k => l => (k === 0 && l === 2 ? 'rev' : '')" />
      <Talk v-if="a.f !== null" :wait="t.wait" @go="talk.go()">
        <template v-if="t.k === 'f1'">Each of the 64 keys at the bottom signs the public key of one forest. A forest is what signs a message.</template>
        <template v-else-if="t.k === 'f2'">One forest can sign only a few messages. With many forests, and a different one used each time, no forest is used too often. There are 64 here, and about 2⁶³ in SLH-DSA-SHA2-128s.</template>
        <template v-else>&nbsp;</template>
      </Talk>
      <p v-else class="narr">The 64 forests drawn here sign the messages, where SLH-DSA-SHA2-128s has about 2⁶³. The top root vouches for each of them through one one-time signature per layer.</p>
    </template>

    <template #sign>
      <HyperMap v-if="a.s !== null && a.s < 2" :all="all" :cls="signCls" :dim="signDim" :tick="signTick" :forest="signForest" />
      <HyperPath v-else :layers="layers" :forest="idx" :shown="k => k === 3 || at('s', need(k))" :cls="k => signCls(k, path[k].tree)" :link="k => at('s', need(k))" :way="k => at('s', need(k))" />
      <Talk v-if="a.s !== null" :wait="t.wait" @go="talk.go()">
        <template v-if="t.k === 's1'">A hash of the message is turned into a number from 0 to 63. For this message it is <b>{{ idx }}</b>, so forest <b>{{ idx }}</b> signs it.</template>
        <template v-else-if="t.k === 's2'">Nothing was counted or remembered to choose that forest. This is why the signer keeps no record of what it has used.</template>
        <template v-else-if="t.k === 's3'">Key <b>{{ path[2].leaf }}</b> of the tree above signs that forest's public key.</template>
        <template v-else-if="t.k === 's4'">That tree's root is signed by a key one layer up, and that tree's root by a key of the top tree.</template>
        <template v-else-if="t.k === 's5'">The signature is the forest's signature plus, for each of the 3 layers, a one-time signature and its proof of inclusion.</template>
        <template v-else>&nbsp;</template>
      </Talk>
      <p v-else class="narr">Forest <b>{{ idx }}</b> signs the message, and one key in each layer signs what is below it. A different message picks a different forest.</p>
    </template>

    <template #verify>
      <HyperPath :layers="layers" :forest="idx" :shown="k => at('v', k === 3 ? 1 : need(k))" :text="k => verText(k, path[k].tree)" :cls="k => verCls(k, path[k].tree)" :link="k => at('v', need(k))" :way="k => at('v', need(k))" />
      <p class="hexline">{{ reached[0] }}{{ reached[0] ? ' = ' : '' }}{{ reached[1] }}</p>
      <Talk v-if="a.v !== null" :wait="t.wait" @go="talk.go()">
        <template v-if="t.k === 'v1'">The verifier has the message, the signature and the public key. It computes the same number, <b>{{ idx }}</b>, so it knows which forest and which keys were used.</template>
        <template v-else-if="t.k === 'v2'">From the forest's signature it rebuilds that forest's public key.</template>
        <template v-else-if="t.k === 'v3'">The one-time signature on that public key gives back the key that made it, a leaf of a bottom tree. Its proof of inclusion leads to that tree's root.</template>
        <template v-else-if="t.k === 'v4'">The same two moves, twice more, reach the root of the top tree.</template>
        <template v-else-if="t.k === 'v5'">That root is <b>{{ s4(v.steps[2].nodes[2]) }}</b>, the same as the public key.</template>
        <template v-else>&nbsp;</template>
      </Talk>
      <div v-else class="verdict px" :class="{ bad: !v.ok }" role="status">
        <b>{{ v.ok ? 'VALID' : 'INVALID' }}</b>
        <span>Climbing three layers from forest {{ idx }} ends on the public key.</span>
      </div>
      <template v-if="a.v === null">
        <SegBar title="SLH-DSA-SHA2-128s, real size" :total="7856" :scale="7856" :parts="[['randomizer', 16, 'g1'], ['forest', 2912, 'g2'], ['hypertree', 4928, 'g3']]" />
      </template>
    </template>

    <template #after="{ shown, ready }">
      <div v-if="phase === 'one' && shown >= 3 && ready" v-write class="gotcha">
        <p>That was two trees. Stacked in layers, the same idea reaches a very large number of keys.</p>
        <button type="button" class="btn px on" @click="goto('slh-dsa')">Gotcha</button>
      </div>
    </template>
  </StepPage>
</template>
