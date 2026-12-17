<script setup>
import { computed, reactive, ref, watch, onMounted } from 'vue'
import { xmss, authPath, climb, merkle } from '../crypto/schemes.js'
import { hex, eq, rnd } from '../crypto/hash.js'
import { useSeed } from '../use.js'
import { sleep, halt, carry, rndHex, useTalk, useCalc } from '../steps.js'
import { nextTick } from 'vue'
import StepPage from '../components/StepPage.vue'
import Talk from '../components/Talk.vue'
import Tree from '../components/Tree.vue'
import Call from '../components/Call.vue'
import { txt } from '../text/index.js'
import Txt from '../components/Txt.js'

const props = defineProps({ msg: String, part: String })
const { seed } = useSeed('xmss')
const IDX = 0 // the value whose inclusion is proved
const kp = computed(() => xmss.keygen(seed.value))
const lv = computed(() => kp.value.sk.lv) // lv[0] = the eight values at the bottom ... lv[3] = [root]
const proof = computed(() => authPath(lv.value, IDX)) // the hashes beside the path, bottom first
// what the checker computes: the value itself, then each node above it
const v = computed(() => { const nodes = climb(lv.value[0][IDX], IDX, proof.value); return { nodes, ok: eq(nodes[3], kp.value.pk) } })
const sig = computed(() => ({ path: proof.value }))
const s8 = x => hex(x).slice(0, 4) + '…' // the same 4 digits the boxes show
const onPath = (l, i) => (IDX >> l) === i
const isSib = (l, i) => l < 3 && ((IDX >> l) ^ 1) === i

// Phase one is two values and their hash. After a Gotcha the page starts over with the eight-value tree.
const STEPS = {
  one: [
    { k: 'cat', ...txt('merkle.steps.cat') },
    { k: 'pair', ...txt('merkle.steps.pair') },
  ],
  all: [
  { k: 'tree', ...txt('merkle.steps.tree') },
  { k: 'sign', ...txt('merkle.steps.sign') },
  { k: 'verify', ...txt('merkle.steps.verify') },
  ],
}
const phase = ref('one')
const steps = computed(() => STEPS[phase.value])
const page = ref(null)
// null = finished. built: nodes of the tree shown so far, level by level. path: levels of the path handed over.
const a = reactive({ busy: null, alt: null, hop: null, fill: null, nobar: null, cat: null, pair: null, built: null, path: null, climb: null, ok: null })
const talk = useTalk(), t = talk.t
const calc = useCalc(), c = calc.c
const node = (root, l, i) => root?.querySelector(`.tn[data-l="${l}"][data-i="${i}"]`)
const body = k => document.querySelector(`#merkle .pipe li:nth-child(${steps.value.findIndex(s => s.k === k) + 1}) .stepbody`)
// The order the tree is built in: two leaves, then the hash above them, and so on up to the root.
const SEQ = []
;(function walk(l, i) { if (l) { walk(l - 1, 2 * i); walk(l - 1, 2 * i + 1) } SEQ.push(l + '-' + i) })(3, 0)
const order = (l, i) => SEQ.indexOf(l + '-' + i)

function prime(k) {
  if (k === 'cat') a.cat = 0
  else if (k === 'pair') a.pair = 0
  else if (k === 'tree') a.built = 0
  else if (k === 'sign') a.path = -1

  else if (k === 'verify') { a.climb = -1; a.ok = false }
}
async function play(k, live) {
  const ask = m => talk.ask(m, live)
  if (k === 'cat') {
    // L|R as written, then the two values carried in
    const b = body('cat')
    c.at = 'cat'; c.args = ['L', 'R']; a.fill = a.nobar = false
    await sleep(1500); if (!live()) return
    a.fill = true // the placeholder fades as the two values come in; once it is invisible its bar is taken out, so what lands is one run of digits
    setTimeout(() => { if (live() && a.fill) a.nobar = true }, 300)
    await nextTick()
    const slots = b?.querySelectorAll('.calcslot') ?? []
    if (!await carry([{ from: node(b, 0, 0), to: slots[0] }, { from: node(b, 0, 1), to: slots[1] }], live)) return
    c.at = null // the two values land as one run of digits, with no bar between them
    a.cat = null
  } else if (k === 'pair') {
    await sleep(600); if (!live()) return
    const from = body('cat')?.querySelector('.joined')
    if (!await calc.run({ id: 'pair', fn: 'H', hold: 'L|R', before: 1500, after: 1300, from, text: hex(lv.value[0][0]) + hex(lv.value[0][1]), target: hex(lv.value[1][0]), live })) return
    await sleep(900); if (!live()) return
    // the finished hash is carried up into the root's box
    const b = body('pair')
    if (!await carry([{ from: b?.querySelector('.rootval'), to: node(b, 1, 0), text: hex(lv.value[1][0]) }], live)) return
    a.pair = null
  } else if (k === 'tree') {
    await sleep(400); if (!live()) return
    // a value computed in view: digits tumble in the node's box (its two children light up), then the result settles
    const tumble = async (l, i, value) => {
      const target = hex(value).slice(0, 4)
      for (let f = 0; f < 9; f++) { a.busy = { l, i, t: rndHex(4) }; await sleep(70); if (!live()) return false }
      for (let d = 1; d <= 4; d++) { a.busy = { l, i, t: target.slice(0, d) + rndHex(4 - d) }; await sleep(90); if (!live()) return false }
      a.busy = null
      return true
    }
    for (let n = 1; n <= 15; n++) {
      const [l, i] = SEQ[n - 1].split('-').map(Number)
      if (l > 0 && !await tumble(l, i, lv.value[l][i])) return
      a.built = n
      await sleep(l === 0 ? 260 : 450); if (!live()) return
    }
    if (!await ask('root')) return
    // Shown, not only said: one leaf hops until it is pressed, gets another value, and every hash above it is computed again.
    const other = merkle(lv.value[0].map((x, i) => (i === CH ? rnd(16) : x)))
    a.alt = { lv: other, up: -1 }; a.hop = true; talk.say('hop')
    await halt(r => { leafGo = r }) // the leaf is a button now: it waits to be pressed
    if (!live()) return
    a.hop = false
    for (let l = 0; l <= 3; l++) {
      if (!await tumble(l, CH >> l, other[l][CH >> l])) return
      a.alt = { lv: other, up: l }
      await sleep(500); if (!live()) return
    }
    if (!await ask('changed')) return
    a.alt = null
    a.built = null
  } else if (k === 'sign') {
    await sleep(500); if (!live()) return
    if (!await ask('key')) return
    a.path = 0
    if (!await ask('sib')) return
    if (!await ask('rule')) return
    a.path = 1
    if (!await talk.pick('quiz', live)) return
    a.path = 2
    if (!await ask('right')) return
    a.path = 3
    if (!await ask('top')) return
    a.path = null
  } else if (k === 'verify') {
    const b = body('verify')
    await sleep(500); if (!live()) return
    if (!await ask('leaf')) return
    a.climb = 0
    await sleep(700); if (!live()) return
    for (let l = 0; l < 3; l++) {
      const i = IDX >> l, right = i & 1
      const cur = node(b, l, i), sib = node(b, l, i ^ 1)
      const pair = right ? [sib, cur] : [cur, sib]
      const txt = right ? [s8(sig.value.path[l]), s8(v.value.nodes[l])] : [s8(v.value.nodes[l]), s8(sig.value.path[l])]
      talk.say('up')
      if (!await calc.run({ id: 'up', fn: 'H', hold: ['L', 'R'], before: 1500, after: 1300, from: pair, text: txt, target: hex(v.value.nodes[l + 1]), live })) return
      await sleep(900); if (!live()) return
      // the finished hash is carried up into the box of the node above
      if (!await carry([{ from: b?.querySelector('.upval'), to: node(b, l + 1, i >> 1), text: s8(v.value.nodes[l + 1]) }], live)) return
      a.climb = l + 1
      if (l === 0 && !await ask('one')) return
      await sleep(500); if (!live()) return
    }
    a.ok = true
    if (!await ask('match')) return
    a.climb = null
  }
  talk.say(null)
}
let leafGo = null // resolves when the reader presses the hopping leaf
function clear() { leafGo?.(); talk.stop(); calc.clear(); for (const k in a) a[k] = null }
async function gotcha() {
  clear(); page.value.reset()
  phase.value = 'all'
  await nextTick()
  page.value.reveal(1)
}
// Each part has its own link. The Gotcha bar only changes the link; the page follows it.
const goto = p => { location.hash = 'merkle' + (p ? '/' + p : '') }
function enter(p) {
  const want = p === 'tree' ? 'all' : 'one'
  if (want === phase.value) return
  if (want === 'all') gotcha()
  else { clear(); page.value.reset(); phase.value = 'one' }
}
watch(() => props.part, enter)
onMounted(() => enter(props.part))
function reset() { clear(); phase.value = 'one' }

// What each tree shows.
const builtText = (l, i, x) => (a.busy && a.busy.l === l && a.busy.i === i ? a.busy.t : a.alt && i === CH >> l && l <= a.alt.up ? hex(a.alt.lv[l][i]).slice(0, 4) : a.built === null || order(l, i) < a.built ? hex(x).slice(0, 4) : null)
// while a node is being computed, its two children are marked as what goes into the hash
const CH = 2 // the leaf the reader changes, to see the root change
const builtCls = (l, i) => (a.hop && l === 0 && i === CH ? 'rev hop' : a.alt && i === CH >> l && l <= a.alt.up ? 'rev' : l === 3 && (a.built === null || a.built >= 15) ? 'rev' : a.busy && a.busy.l === l + 1 && a.busy.i === i >> 1 ? 'rev' : '')
const signCls = (l, i) => {
  if (t.quiz && l === 1) return t.wrong === i ? 'choice bad' : 'choice'
  if (l === 0 && i === IDX) return 'rev'
  if (isSib(l, i) && (a.path === null || l < a.path || (l === a.path && l === 0))) return 'sib'
  return ''
}
// the verifier only has the path hashes and what it computes itself
const verText = (l, i, x) => {
  if (onPath(l, i)) return a.climb === null || l <= a.climb ? hex(v.value.nodes[l]).slice(0, 4) : null
  if (isSib(l, i)) return hex(x).slice(0, 4)
  return null
}
const verCls = (l, i) => (onPath(l, i) ? (l === 3 && (a.climb === null || a.ok) ? 'rev' : l && (a.climb === null || l <= a.climb) ? 'calc' : '') : isSib(l, i) ? 'sib' : '')
</script>

<template>
  <StepPage ref="page" id="merkle" :last="phase === 'all'" n="4" :title="txt('merkle.title')" :hello="txt('merkle.hello')" :steps="steps" :prime="prime" :play="play" @reset="reset">
    <template #cat>
      <Tree full :lv="[lv[0].slice(0, 2), [lv[1][0]]]" :text="(l, i, x) => (l === 0 ? hex(x) : null)" />
      <p class="hexline"><Txt k="merkle.cat.preimage"><template #value><span class="joined" :class="{ gone: a.fill && c.at === 'cat' }"><Call v-if="c.at === 'cat'" :c="c" :sep="a.nobar ? '' : ' | '" bare /><template v-else>{{ a.cat === null ? hex(lv[0][0]) + hex(lv[0][1]) : '\u00a0' }}</template></span></template></Txt></p>
      <p v-if="a.cat === null" class="note"><Txt k="merkle.cat.note" /></p>
    </template>

    <template #pair>
      <Tree full :lv="[lv[0].slice(0, 2), [lv[1][0]]]" :text="(l, i, x) => (l === 0 || a.pair === null ? hex(x) : null)" :cls="(l) => (l === 1 && a.pair === null ? 'rev' : '')" />
      <p class="hexline"><Txt k="merkle.pair.root"><template #value><Call v-if="c.at === 'pair'" :c="c" /><span v-else class="rootval">{{ a.pair === null ? hex(lv[1][0]) : c.tmp.pair ?? '\u00a0' }}</span></template></Txt></p>
      <p v-if="a.pair === null" class="note"><Txt k="merkle.pair.note" /></p>
    </template>

    <template #tree>
      <Tree :lv="lv" :text="builtText" :cls="builtCls" @pick="(l, i) => a.hop && l === 0 && i === CH && leafGo?.()" />
      <Talk v-if="a.built !== null" :wait="t.wait" @go="talk.go()">
        <template v-if="t.k === 'root'"><Txt k="merkle.tree.root" /></template>
        <template v-else-if="t.k === 'hop'"><Txt k="merkle.tree.hop" :v="{ leaf: hex(lv[0][CH]).slice(0, 4) }" /></template>
        <template v-else-if="t.k === 'changed'"><Txt k="merkle.tree.changed" /></template>
        <template v-else>&nbsp;</template>
      </Talk>
      <p v-else class="narr"><Txt k="merkle.tree.summary" :v="{ root: hex(kp.pk).slice(0, 4) }" /></p>
    </template>

    <template #sign>
      <Tree :lv="lv" :cls="signCls" :way="{ leaf: IDX, to: a.path === null ? 3 : Math.max(0, a.path), still: true }" @pick="(l, i) => l === 1 && talk.answer(i === ((IDX >> 1) ^ 1), i)" />
      <Talk v-if="a.path !== null" :wait="t.wait" :button="!t.quiz" @go="talk.go()">
        <template v-if="t.k === 'key'"><Txt k="merkle.sign.key" :v="{ leaf: hex(lv[0][IDX]).slice(0, 4) }" :tags="{ point: { is: 'b', 'data-at': '.tn[data-l=&quot;0&quot;][data-i=&quot;' + (IDX) + '&quot;]' } }" /></template>
        <template v-else-if="t.k === 'sib'"><Txt k="merkle.sign.sib" :v="{ hash: hex(lv[0][IDX ^ 1]).slice(0, 4) }" :tags="{ point: { is: 'b', 'data-at': '.tn[data-l=&quot;0&quot;][data-i=&quot;' + (IDX ^ 1) + '&quot;]' } }" /></template>
        <template v-else-if="t.k === 'rule'"><Txt k="merkle.sign.rule" /></template>
        <template v-else-if="t.k === 'quiz'"><Txt :k="t.wrong === null ? 'merkle.sign.quiz' : 'merkle.sign.quizWrong'" /></template>
        <template v-else-if="t.k === 'right'"><Txt k="merkle.sign.right" :v="{ hash: hex(lv[1][(IDX >> 1) ^ 1]).slice(0, 4) }" :tags="{ point: { is: 'b', 'data-at': '.tn[data-l=&quot;1&quot;][data-i=&quot;' + ((IDX >> 1) ^ 1) + '&quot;]' } }" /></template>
        <template v-else-if="t.k === 'top'"><Txt k="merkle.sign.top" /></template>
        <template v-else>&nbsp;</template>
      </Talk>
      <p v-else class="narr"><Txt k="merkle.sign.summary" /></p>
    </template>

    <template #verify>
      <Tree :lv="lv" :text="verText" :cls="verCls" :way="{ leaf: IDX, to: a.climb === null ? 3 : Math.max(0, a.climb), still: true }" />
      <p class="hexline"><Txt k="merkle.verify.nodeAbove"><template #value><Call v-if="c.at === 'up'" :c="c" sep="|" /><span v-else class="upval">{{ c.tmp.up ?? (a.climb === null ? hex(kp.pk) : ' ') }}</span></template></Txt></p>
      <Talk v-if="a.climb !== null" :wait="t.wait" @go="talk.go()">
        <template v-if="t.k === 'leaf'"><Txt k="merkle.verify.leaf" :v="{ leaf: hex(lv[0][IDX]).slice(0, 4) }" :tags="{ point: { is: 'b', 'data-at': '.tn[data-l=&quot;0&quot;][data-i=&quot;' + (IDX) + '&quot;]' } }" /></template>
        <template v-else-if="t.k === 'up'"><Txt k="merkle.verify.up" /></template>
        <template v-else-if="t.k === 'one'"><Txt k="merkle.verify.one" /></template>
        <template v-else-if="t.k === 'match'"><Txt k="merkle.verify.match" :v="{ root: hex(v.nodes[3]).slice(0, 4) }" :tags="{ point: { is: 'b', 'data-at': '.tn[data-l=&quot;3&quot;]' } }" /></template>
        <template v-else>&nbsp;</template>
      </Talk>
      <div v-else class="verdict px" :class="{ bad: !v.ok }" role="status">
        <b>{{ txt(v.ok ? 'common.valid' : 'common.invalid') }}</b>
        <span><Txt k="merkle.verify.verdict" /></span>
      </div>
    </template>

    <template #after="{ shown, ready }">
      <div v-if="phase === 'one' && shown >= 2 && ready" v-write class="gotcha">
        <p>{{ txt('merkle.after') }}</p>
        <button type="button" class="btn px on" @click="goto('tree')">{{ txt('common.gotcha') }}</button>
      </div>
    </template>
  </StepPage>
</template>
