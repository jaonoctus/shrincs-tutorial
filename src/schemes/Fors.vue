<script setup>
import { computed, reactive, ref, watch, inject } from 'vue'
import { fors, digest } from '../crypto/schemes.js'
import { hex, bitsOf } from '../crypto/hash.js'
import { useSeed } from '../use.js'
import { sleep, halt, rndHex, carry, useTalk, useCalc } from '../steps.js'
import StepPage from '../components/StepPage.vue'
import Talk from '../components/Talk.vue'
import Tree from '../components/Tree.vue'
import Call from '../components/Call.vue'
import { txt } from '../text/index.js'
import Txt from '../components/Txt.js'

const props = defineProps({ msg: String })
const msg = inject('msg')
const { seed } = useSeed('fors')
const kp = computed(() => fors.keygen(seed.value))
const trees = computed(() => kp.value.sk.trees) // four trees; trees[t][0] = hashes of that tree's 8 secrets
const bits = computed(() => bitsOf(digest(props.msg)).slice(0, 12))
const ix = computed(() => fors.indices(bits.value)) // the leaf each group of 3 bits picks
const sig = computed(() => fors.sign(kp.value.sk, props.msg))
const v = computed(() => fors.verify(kp.value.pk, props.msg, sig.value))
const grp = g => bits.value.slice(g * 3, g * 3 + 3).join('')
// after the signing step the reader may flip any of the 12 bits there: own holds them (null = the message's own)
const own = ref(null)
const fbits = computed(() => own.value ?? bits.value), fix = computed(() => fors.indices(fbits.value))
const fgrp = g => fbits.value.slice(g * 3, g * 3 + 3).join('')
const flipAny = i => { if (a.trees === null) own.value = fbits.value.map((b, j) => (j === i ? 1 - b : b)) }
watch(bits, () => { own.value = null })
const s6 = x => hex(x).slice(0, 4) + '…'

const STEPS = [
  // the keys first, with no message in sight; then the message and what it reveals
  { k: 'one', ...txt('fors.steps.one') },
  { k: 'keys', ...txt('fors.steps.keys') },
  { k: 'pick', ...txt('fors.steps.pick'), msg: true },
  { k: 'forest', ...txt('fors.steps.forest') },
  { k: 'verify', ...txt('fors.steps.verify') },
]
// null = finished. trees: how many trees of the forest have picked their secret. grp: how many have been given their 3 bits.
// flip: the three bits while the reader may flip them (null = the message's own)
const a = reactive({ flip: null, sec: null, busy: null, built: null, pick: null, trees: null, grp: null, pk: null, more: null, climb: null, vpk: null })
const talk = useTalk(), t = talk.t
const calc = useCalc(), c = calc.c
// The order the first tree is built in.
const SEQ = Array.from({ length: 8 }, (_, i) => '0-' + i) // all eight leaves first, then each pair's hash before the node over it
;(function walk(l, i) { if (l > 1) { walk(l - 1, 2 * i); walk(l - 1, 2 * i + 1) } SEQ.push(l + '-' + i) })(3, 0)
const order = (l, i) => SEQ.indexOf(l + '-' + i)
const builtText = (l, i, x) => (a.busy && a.busy.l === l && a.busy.i === i ? a.busy.t : a.built === null || order(l, i) < a.built ? hex(x).slice(0, 4) : null)
// while a node is being computed its two children light up; the finished root stays green
const builtCls = (l, i) => (l === 3 && (a.built === null || a.built >= 15) ? 'rev' : a.busy && a.busy.l === l + 1 && a.busy.i === i >> 1 ? 'rev' : '')
const onPath = (g, l, i, q = ix.value) => (q[g] >> l) === i
const isSib = (g, l, i, q = ix.value) => l < 3 && ((q[g] >> l) ^ 1) === i
const body = k => document.querySelector(`#fors .pipe li:nth-child(${STEPS.findIndex(s => s.k === k) + 1}) .stepbody`)
const ROOTS = [0, 1, 2, 3].map(i => txt('fors.rootN', { i }))
const roots = k => [...(body(k)?.querySelectorAll('.tn[data-l="3"]') ?? [])]

function prime(k) {
  if (k === 'one') { a.built = 0; a.sec = 0; delete c.tmp.leaf }
  else if (k === 'pick') { a.pick = 0; delete c.tmp.chk }
  else if (k === 'keys') { a.more = 1; a.pk = false }
  else if (k === 'forest') { a.trees = a.grp = 0; own.value = null }
  else if (k === 'verify') { a.climb = -1; a.vpk = false; own.value = null }
}
async function play(k, live) {
  const ask = m => talk.ask(m, live)
  if (k === 'one') {
    await sleep(400); if (!live()) return
    // the secrets come first; one of them is hashed into its leaf in view
    for (let n = 1; n <= 8; n++) { a.sec = n; await sleep(110); if (!live()) return }
    if (!await ask('secrets')) return
    const b1 = body('one'), sk0 = kp.value.sk.sks[0]
    if (!await calc.run({ id: 'leaf', fn: 'H', hold: txt('fors.secretN', { i: 0 }), from: b1?.querySelector('.secrets span'), text: hex(sk0[0]), target: hex(trees.value[0][0][0]), live })) return
    await sleep(500); if (!live()) return
    if (!await carry([{ from: b1?.querySelector('.leafval'), to: b1?.querySelector('.tn[data-l="0"][data-i="0"]'), text: s6(trees.value[0][0][0]) }], live)) return
    a.built = 1
    if (!await ask('leaf')) return
    // then the other leaves, and each hash above them computed in view up to the root
    for (let n = 2; n <= 15; n++) {
      const [l, i] = SEQ[n - 1].split('-').map(Number)
      if (l > 0) {
        const target = hex(trees.value[0][l][i]).slice(0, 4)
        for (let f = 0; f < 9; f++) { a.busy = { l, i, t: rndHex(4) }; await sleep(70); if (!live()) return }
        for (let d = 1; d <= 4; d++) { a.busy = { l, i, t: target.slice(0, d) + rndHex(4 - d) }; await sleep(90); if (!live()) return }
        a.busy = null
      }
      a.built = n
      await sleep(l === 0 ? 260 : 450); if (!live()) return
    }
    if (!await ask('leaves')) return
    a.built = a.sec = null
  } else if (k === 'pick') {
    await sleep(500); if (!live()) return
    a.pick = 1
    if (!await ask('bits')) return
    // Shown, not only said: the reader flips one of the three bits, and another box is picked. Then the message's own bits are back.
    a.flip = bits.value.slice(0, 3); talk.say('flip')
    await halt(res => { flipGo = res }); flipGo = null
    if (!live()) return
    if (!await ask('flipped')) return
    a.flip = null
    await sleep(600); if (!live()) return
    // the secret behind that box is taken out of the private key and shown
    const b = body('pick'), i0 = ix.value[0]
    a.pick = 2; await sleep(700); if (!live()) return
    if (!await carry([{ from: b?.querySelectorAll('.secrets span')[i0], to: b?.querySelector('.revsec'), text: hex(sig.value[0].secret) }], live)) return
    a.pick = 3
    if (!await ask('reveal')) return
    // anyone can hash it and land on the same box
    const leaf = trees.value[0][0][i0]
    if (!await calc.run({ id: 'chk', fn: 'H', hold: txt('fors.secretN', { i: i0 }), from: b?.querySelector('.revsec'), text: hex(sig.value[0].secret), target: hex(leaf), live })) return
    await sleep(500); if (!live()) return
    if (!await carry([{ from: b?.querySelector('.chkval'), to: b?.querySelector(`.tn[data-l="0"][data-i="${i0}"]`), text: s6(leaf) }], live)) return
    a.pick = 4
    if (!await ask('check')) return
    a.pick = 5
    if (!await ask('path')) return
    a.pick = null
  } else if (k === 'keys') {
    await sleep(500); if (!live()) return
    for (let n = 2; n <= 4; n++) { a.more = n; await sleep(450); if (!live()) return }
    if (!await ask('four')) return
    talk.say('pk')
    if (!await calc.run({ id: 'pk', fn: 'H', hold: ROOTS, from: roots('keys'), text: trees.value.map(tr => s6(tr[3][0])), target: hex(kp.value.pk), live })) return
    a.pk = true
    if (!await ask('pkdone')) return
    if (!await ask('real')) return
    a.more = a.pk = null
  } else if (k === 'forest') {
    await sleep(500); if (!live()) return
    // each group of 3 bits goes from the digest down to its own tree, which then picks its secret
    const give = async g => {
      const b = body('forest')
      if (!await carry([0, 1, 2].map(j => ({ from: b?.querySelectorAll('.bit')[g * 3 + j], to: b?.querySelectorAll('.fl b i')[g * 3 + j], keep: true })), live)) return false
      a.grp = g + 1
      await sleep(350)
      return live()
    }
    if (!await give(0)) return
    a.trees = 1
    if (!await ask('again')) return
    if (!await give(1)) return
    a.trees = 2
    if (!await ask('second')) return
    if (!await give(2)) return
    if (!await talk.pick('quiz', live)) return
    a.trees = 3
    if (!await ask('right')) return
    if (!await give(3)) return
    a.trees = 4
    await sleep(900); if (!live()) return
    if (!await ask('sig')) return
    if (!await ask('few')) return
    a.trees = a.grp = null
  } else if (k === 'verify') {
    await sleep(500); if (!live()) return
    if (!await ask('start')) return
    for (let l = 0; l <= 3; l++) { a.climb = l; await sleep(800); if (!live()) return }
    talk.say('roots')
    if (!await calc.run({ id: 'vpk', fn: 'H', hold: ROOTS, from: roots('verify'), text: v.value.climbs.map(x => s6(x[3])), target: hex(v.value.pk), live })) return
    a.vpk = true
    if (!await ask('match')) return
    a.climb = a.vpk = null
  }
  talk.say(null)
}
let flipGo = null // resolves when the reader has flipped a bit
function flip(i) { // once: a second flip could bring the same box back
  if (!flipGo || i > 2) return
  const go = flipGo; flipGo = null
  a.flip = a.flip.map((b, j) => (j === i ? 1 - b : b)); go()
}
const pickIx = computed(() => (a.flip ? a.flip[0] * 4 + a.flip[1] * 2 + a.flip[2] : ix.value[0]))
const shownBits = computed(() => (a.flip ? [...a.flip, ...bits.value.slice(3)] : bits.value))
const pickCls = (l, i) => ((a.pick === null || a.pick >= 1) && l === 0 && i === pickIx.value ? 'rev' : (a.pick === null || a.pick >= 5) && isSib(0, l, i) ? 'sib' : '')
function reset() { flipGo?.(); talk.stop(); calc.clear(); for (const k in a) a[k] = null; own.value = null; msg.value = '' }

const picked = g => a.trees === null || g < a.trees
const forestCls = g => (l, i) => {
  if (t.quiz && g === 2 && l === 0) return t.wrong === i ? 'choice bad' : 'choice'
  if (!picked(g)) return ''
  return onPath(g, l, i, fix.value) && l === 0 ? 'rev' : isSib(g, l, i, fix.value) ? 'sib' : ''
}
const verText = g => (l, i, x) => (onPath(g, l, i) ? (a.climb === null || l <= a.climb ? '' : null) : isSib(g, l, i) ? '' : null)
const verCls = g => (l, i) => (onPath(g, l, i) ? 'calc' : isSib(g, l, i) ? 'sib' : '')
</script>

<template>
  <StepPage id="fors" n="5" :title="txt('fors.title')" :hello="txt('fors.hello')" :steps="STEPS" :prime="prime" :play="play" @reset="reset">
    <template #one>
      <Tree :lv="trees[0]" :text="builtText" :cls="builtCls" />
      <div class="secrets"><span v-for="(x, i) in kp.sk.sks[0]" :key="i" :class="{ empty: a.sec !== null && i >= a.sec }">{{ s6(x) }}</span></div>
      <p class="caption"><Txt k="fors.one.caption" /></p>
      <p class="hexline"><Txt k="fors.one.leafIs" :v="{ i: 0 }"><template #value><Call v-if="c.at === 'leaf'" :c="c" /><span v-else class="leafval">{{ a.built === null || a.built >= 1 ? hex(trees[0][0][0]) : c.tmp.leaf ?? '\u00a0' }}</span></template></Txt></p>
      <Talk v-if="a.built !== null" :wait="t.wait" @go="talk.go()">
        <template v-if="t.k === 'secrets'"><Txt k="fors.one.secrets" /></template>
        <template v-else-if="t.k === 'leaf'"><Txt k="fors.one.leaf" /></template>
        <template v-else-if="t.k === 'leaves'"><Txt k="fors.one.leaves" /></template>
        <template v-else>&nbsp;</template>
      </Talk>
      <p v-else class="narr"><Txt k="fors.one.summary" /></p>
    </template>

    <template #keys>
      <div class="forest">
        <div v-for="(lv, g) in trees" :key="g">
          <p class="fl">{{ txt('fors.treeN', { i: g }) }}</p>
          <Tree mini :gap="36" :lv="lv" :text="() => (a.more === null || g < a.more ? '' : null)" :cls="l => (l === 3 && (a.more === null || g < a.more) ? 'rev' : '')" />
        </div>
      </div>
      <p class="hexline"><Txt k="fors.keys.publicKey"><template #value><Call v-if="c.at === 'pk'" :c="c" /><span v-else class="pkval">{{ a.pk === null || a.pk ? hex(kp.pk) : c.tmp.pk ?? '\u00a0' }}</span></template></Txt></p>
      <Talk v-if="a.more !== null" :wait="t.wait" @go="talk.go()">
        <template v-if="t.k === 'four'"><Txt k="fors.keys.four" /></template>
        <template v-else-if="t.k === 'pk'"><Txt k="fors.keys.pk" /></template>
        <template v-else-if="t.k === 'pkdone'"><Txt k="fors.keys.pkdone" /></template>
        <template v-else-if="t.k === 'real'"><Txt k="fors.keys.real" /></template>
        <template v-else>&nbsp;</template>
      </Talk>
      <p v-else class="narr"><Txt k="fors.keys.summary" /></p>
    </template>

    <template #pick>
      <div class="bitrow" role="group" :aria-label="txt('fors.bitsLabel', { bits: bits.join('') })">
        <component :is="t.k === 'flip' && i < 3 ? 'button' : 'i'" v-for="(b, i) in shownBits" :key="i" class="bit" :class="{ cur: a.pick !== 0 && i < 3, gap: i && i % 3 === 0 }" @click="flip(i)">{{ b }}</component>
      </div>
      <Tree :lv="trees[0]" :cls="pickCls" :way="a.pick === null || a.pick >= 5 ? { leaf: ix[0], to: 3 } : null" />
      <div class="secrets"><span v-for="(x, i) in kp.sk.sks[0]" :key="i" :class="{ on: i === ix[0] && !a.flip && (a.pick === null || a.pick >= 2) }">{{ s6(x) }}</span></div>
      <p class="caption"><Txt k="fors.pick.caption" /></p>
      <p class="hexline"><Txt k="fors.pick.secretIs" :v="{ i: ix[0] }"><template #value><span class="revsec">{{ a.pick === null || a.pick >= 3 ? hex(sig[0].secret) : '\u00a0' }}</span></template></Txt></p>
      <p class="hexline"><Txt k="fors.one.leafIs" :v="{ i: ix[0] }"><template #value><Call v-if="c.at === 'chk'" :c="c" /><span v-else class="chkval">{{ a.pick === null || a.pick >= 4 ? hex(trees[0][0][ix[0]]) : c.tmp.chk ?? '\u00a0' }}</span></template></Txt></p>
      <Talk v-if="a.pick !== null" :wait="t.wait" @go="talk.go()">
        <template v-if="t.k === 'bits'"><Txt k="fors.pick.bits" :v="{ bits: grp(0), n: ix[0] }" :tags="{ point: { is: 'b', 'data-at': '.tn[data-l=&quot;0&quot;][data-i=&quot;' + ix[0] + '&quot;]', 'data-nth': 0 } }" /></template>
        <template v-else-if="t.k === 'flip'"><Txt k="fors.pick.flip" /></template>
        <template v-else-if="t.k === 'flipped'"><Txt k="fors.pick.flipped" :v="{ bits: shownBits.slice(0, 3).join(''), n: pickIx }" /></template>
        <template v-else-if="t.k === 'reveal'"><Txt k="fors.pick.reveal" /></template>
        <template v-else-if="t.k === 'check'"><Txt k="fors.pick.check" :v="{ n: ix[0] }" :tags="{ point: { is: 'b', 'data-at': '.tn[data-l=&quot;0&quot;][data-i=&quot;' + ix[0] + '&quot;]', 'data-nth': 0 } }" /></template>
        <template v-else-if="t.k === 'path'"><Txt k="fors.pick.path" /></template>
        <template v-else>&nbsp;</template>
      </Talk>
      <p v-else class="narr"><Txt k="fors.pick.summary" :v="{ bits: grp(0), n: ix[0] }" /></p>
    </template>

    <template #forest>
      <div class="bitrow groups" role="group" :aria-label="txt('fors.bitsLabel', { bits: fbits.join('') })">
        <span v-for="g in 4" :key="g" class="bgrp"><component :is="a.trees === null ? 'button' : 'i'" v-for="j in 3" :key="j" class="bit" :class="{ cur: a.grp === g - 1 }" :aria-label="a.trees === null ? txt('fors.flipLabel', { i: g * 3 + j - 3 }) : null" @click="flipAny(g * 3 + j - 4)">{{ fbits[g * 3 + j - 4] }}</component></span>
      </div>
      <div class="forest">
        <div v-for="(lv, g) in trees" :key="g">
          <p class="fl"><b :class="{ blank: a.grp !== null && g >= a.grp }"><i v-for="(x, j) in fgrp(g)" :key="j">{{ x }}</i></b><span :class="{ blank: !picked(g) }"> = {{ fix[g] }}</span></p>
          <Tree mini :gap="36" :lv="lv" :cls="forestCls(g)" :way="picked(g) ? { leaf: fix[g], to: 3 } : null" @pick="(l, i) => g === 2 && l === 0 && talk.answer(i === ix[2], i)" />
        </div>
      </div>
      <Talk v-if="a.trees !== null" :wait="t.wait" :button="!t.quiz" @go="talk.go()">
        <template v-if="t.k === 'again'"><Txt k="fors.forest.again" /></template>
        <template v-else-if="t.k === 'second'"><Txt k="fors.forest.second" :v="{ bits: grp(1), n: ix[1] }" :tags="{ point: { is: 'b', 'data-at': '.tn[data-l=&quot;0&quot;][data-i=&quot;' + ix[1] + '&quot;]', 'data-nth': 1 } }" /></template>
        <template v-else-if="t.k === 'quiz'"><Txt :k="t.wrong === null ? 'fors.forest.quiz' : 'fors.forest.quizWrong'" :v="{ bits: grp(2), n: ix[2] }" /></template>
        <template v-else-if="t.k === 'right'"><Txt k="fors.forest.right" :v="{ bits: grp(2), n: ix[2], lastBits: grp(3) }" /></template>
        <template v-else-if="t.k === 'sig'"><Txt k="fors.forest.sig" /></template>
        <template v-else-if="t.k === 'few'"><Txt k="fors.forest.few" /></template>
        <template v-else>&nbsp;</template>
      </Talk>
      <p v-else class="narr"><Txt k="fors.forest.summary" /></p>
      <p v-if="a.trees === null" class="note"><Txt k="fors.forest.note" /></p>
    </template>

    <template #verify>
      <div class="forest">
        <div v-for="(lv, g) in trees" :key="g">
          <p class="fl"><b>{{ grp(g) }}</b> = {{ ix[g] }}</p>
          <Tree mini :gap="36" :lv="lv" :text="verText(g)" :cls="verCls(g)" :way="{ leaf: ix[g], to: a.climb === null ? 3 : Math.max(0, a.climb), still: true }" />
        </div>
      </div>
      <p class="hexline"><Txt k="fors.verify.rootsHash"><template #value><Call v-if="c.at === 'vpk'" :c="c" /><span v-else class="pkval">{{ a.vpk === null || a.vpk ? hex(v.pk) : c.tmp.vpk ?? ' ' }}</span></template></Txt></p>
      <Talk v-if="a.climb !== null" :wait="t.wait" @go="talk.go()">
        <template v-if="t.k === 'start'"><Txt k="fors.verify.start" /></template>
        <template v-else-if="t.k === 'roots'"><Txt k="fors.verify.roots" /></template>
        <template v-else-if="t.k === 'match'"><Txt k="fors.verify.match" :v="{ hash: hex(v.pk).slice(0, 8) }" /></template>
        <template v-else>&nbsp;</template>
      </Talk>
      <div v-else class="verdict px" :class="{ bad: !v.ok }" role="status">
        <b>{{ txt(v.ok ? 'common.valid' : 'common.invalid') }}</b>
        <span><Txt k="fors.verify.verdict" /></span>
      </div>
    </template>
  </StepPage>
</template>
