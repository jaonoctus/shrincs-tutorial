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
  { k: 'one', title: 'The private key is secrets, hashed into a tree', action: 'build' },
  { k: 'keys', title: 'The public key is the hash of four roots', action: 'hash' },
  { k: 'pick', title: 'Three bits of the digest pick one secret', action: 'pick', msg: true },
  { k: 'forest', title: 'Every tree reveals one secret', action: 'sign' },
  { k: 'verify', title: 'Verify by rebuilding the four roots', action: 'verify' },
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
    if (!await calc.run({ id: 'leaf', fn: 'H', hold: 'secret 0', from: b1?.querySelector('.secrets span'), text: hex(sk0[0]), target: hex(trees.value[0][0][0]), live })) return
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
    if (!await calc.run({ id: 'chk', fn: 'H', hold: 'secret ' + i0, from: b?.querySelector('.revsec'), text: hex(sig.value[0].secret), target: hex(leaf), live })) return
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
    if (!await calc.run({ id: 'pk', fn: 'H', hold: ['root 0', 'root 1', 'root 2', 'root 3'], from: roots('keys'), text: trees.value.map(tr => s6(tr[3][0])), target: hex(kp.value.pk), live })) return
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
    if (!await calc.run({ id: 'vpk', fn: 'H', hold: ['root 0', 'root 1', 'root 2', 'root 3'], from: roots('verify'), text: v.value.climbs.map(x => s6(x[3])), target: hex(v.value.pk), live })) return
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
  <StepPage id="fors" n="5" title="FORS" hello="2017. It arrived as part of SPHINCS+." :steps="STEPS" :prime="prime" :play="play" @reset="reset">
    <template #one>
      <Tree :lv="trees[0]" :text="builtText" :cls="builtCls" />
      <div class="secrets"><span v-for="(x, i) in kp.sk.sks[0]" :key="i" :class="{ empty: a.sec !== null && i >= a.sec }">{{ s6(x) }}</span></div>
      <p class="caption">8 secrets, known only to the signer</p>
      <p class="hexline">leaf 0 = <Call v-if="c.at === 'leaf'" :c="c" /><span v-else class="leafval">{{ a.built === null || a.built >= 1 ? hex(trees[0][0][0]) : c.tmp.leaf ?? '\u00a0' }}</span></p>
      <Talk v-if="a.built !== null" :wait="t.wait" @go="talk.go()">
        <template v-if="t.k === 'secrets'">The private key starts as eight secrets. Only the signer knows them.</template>
        <template v-else-if="t.k === 'leaf'">A leaf of the tree is the hash of a secret. The leaf can be shown to anyone, and the secret stays hidden behind it.</template>
        <template v-else-if="t.k === 'leaves'">The other seven leaves are made the same way, and pairs of hashes are hashed up to one root.</template>
        <template v-else>&nbsp;</template>
      </Talk>
      <p v-else class="narr">Each leaf is the hash of a secret. Eight secrets, one root.</p>
    </template>

    <template #keys>
      <div class="forest">
        <div v-for="(lv, g) in trees" :key="g">
          <p class="fl">tree {{ g }}</p>
          <Tree mini :gap="36" :lv="lv" :text="() => (a.more === null || g < a.more ? '' : null)" :cls="l => (l === 3 && (a.more === null || g < a.more) ? 'rev' : '')" />
        </div>
      </div>
      <p class="hexline">public key = <Call v-if="c.at === 'pk'" :c="c" /><span v-else class="pkval">{{ a.pk === null || a.pk ? hex(kp.pk) : c.tmp.pk ?? '\u00a0' }}</span></p>
      <Talk v-if="a.more !== null" :wait="t.wait" @go="talk.go()">
        <template v-if="t.k === 'four'">The private key has four of these trees, each with its own eight secrets. Each tree has its own root.</template>
        <template v-else-if="t.k === 'pk'">The four roots are hashed together.</template>
        <template v-else-if="t.k === 'pkdone'">That one hash is the public key. It is fixed before any message exists.</template>
        <template v-else-if="t.k === 'real'">The forest drawn here is small so that it fits on the page. A real one is much larger, for example 14 trees with 4,096 secrets each.</template>
        <template v-else>&nbsp;</template>
      </Talk>
      <p v-else class="narr">Four trees of 8 secrets are the private key here, and the hash of their four roots is the public key. A real forest has, for example, 14 trees of 4,096 secrets.</p>
    </template>

    <template #pick>
      <div class="bitrow" role="group" :aria-label="'First bits of the digest: ' + bits.join('')">
        <component :is="t.k === 'flip' && i < 3 ? 'button' : 'i'" v-for="(b, i) in shownBits" :key="i" class="bit" :class="{ cur: a.pick !== 0 && i < 3, gap: i && i % 3 === 0 }" @click="flip(i)">{{ b }}</component>
      </div>
      <Tree :lv="trees[0]" :cls="pickCls" :way="a.pick === null || a.pick >= 5 ? { leaf: ix[0], to: 3 } : null" />
      <div class="secrets"><span v-for="(x, i) in kp.sk.sks[0]" :key="i" :class="{ on: i === ix[0] && !a.flip && (a.pick === null || a.pick >= 2) }">{{ s6(x) }}</span></div>
      <p class="caption">8 secrets, known only to the signer</p>
      <p class="hexline">revealed secret {{ ix[0] }} = <span class="revsec">{{ a.pick === null || a.pick >= 3 ? hex(sig[0].secret) : '\u00a0' }}</span></p>
      <p class="hexline">leaf {{ ix[0] }} = <Call v-if="c.at === 'chk'" :c="c" /><span v-else class="chkval">{{ a.pick === null || a.pick >= 4 ? hex(trees[0][0][ix[0]]) : c.tmp.chk ?? '\u00a0' }}</span></p>
      <Talk v-if="a.pick !== null" :wait="t.wait" @go="talk.go()">
        <template v-if="t.k === 'bits'">The first 3 bits of the digest are <b>{{ grp(0) }}</b>, which is the number <b>{{ ix[0] }}</b>. They point at box <b :data-at="'.tn[data-l=&quot;0&quot;][data-i=&quot;' + ix[0] + '&quot;]'" data-nth="0">{{ ix[0] }}</b> at the bottom.</template>
        <template v-else-if="t.k === 'flip'">Click one of the 3 highlighted bits to flip it.</template>
        <template v-else-if="t.k === 'flipped'">Now they are <b>{{ shownBits.slice(0, 3).join('') }}</b>, which is <b>{{ pickIx }}</b>, so another box is picked. A different message has different bits and reveals different secrets.</template>
        <template v-else-if="t.k === 'reveal'">The signer reveals the secret behind that box. The message did not create it, the message only chose which of the eight to reveal.</template>
        <template v-else-if="t.k === 'check'">Anyone can hash the revealed secret and get box <b :data-at="'.tn[data-l=&quot;0&quot;][data-i=&quot;' + ix[0] + '&quot;]'" data-nth="0">{{ ix[0] }}</b>. That shows it is the right secret.</template>
        <template v-else-if="t.k === 'path'">The signer adds the 3 hashes beside the path, so the box can be tied to the root.</template>
        <template v-else>&nbsp;</template>
      </Talk>
      <p v-else class="narr">The bits <b>{{ grp(0) }}</b> = <b>{{ ix[0] }}</b> pick the secret to reveal. Its hash is box <b>{{ ix[0] }}</b>, and 3 hashes tie that box to the root.</p>
    </template>

    <template #forest>
      <div class="bitrow groups" role="group" :aria-label="'First bits of the digest: ' + fbits.join('')">
        <span v-for="g in 4" :key="g" class="bgrp"><component :is="a.trees === null ? 'button' : 'i'" v-for="j in 3" :key="j" class="bit" :class="{ cur: a.grp === g - 1 }" :aria-label="a.trees === null ? 'Flip bit ' + (g * 3 + j - 3) : null" @click="flipAny(g * 3 + j - 4)">{{ fbits[g * 3 + j - 4] }}</component></span>
      </div>
      <div class="forest">
        <div v-for="(lv, g) in trees" :key="g">
          <p class="fl"><b :class="{ blank: a.grp !== null && g >= a.grp }"><i v-for="(x, j) in fgrp(g)" :key="j">{{ x }}</i></b><span :class="{ blank: !picked(g) }"> = {{ fix[g] }}</span></p>
          <Tree mini :gap="36" :lv="lv" :cls="forestCls(g)" :way="picked(g) ? { leaf: fix[g], to: 3 } : null" @pick="(l, i) => g === 2 && l === 0 && talk.answer(i === ix[2], i)" />
        </div>
      </div>
      <Talk v-if="a.trees !== null" :wait="t.wait" :button="!t.quiz" @go="talk.go()">
        <template v-if="t.k === 'again'">Three bits only cover a small part of the digest. Every further group of 3 bits picks a secret in the next tree.</template>
        <template v-else-if="t.k === 'second'">The next 3 bits are <b>{{ grp(1) }}</b> = <b>{{ ix[1] }}</b>, so the second tree reveals its secret <b :data-at="'.tn[data-l=&quot;0&quot;][data-i=&quot;' + ix[1] + '&quot;]'" data-nth="1">{{ ix[1] }}</b>.</template>
        <template v-else-if="t.k === 'quiz'">The next 3 bits are <b>{{ grp(2) }}</b> = <b>{{ ix[2] }}</b>. In the third tree, click the numbered box whose secret is revealed.<template v-if="t.wrong !== null">{{ ' ' }}<span class="no">Not that one, try again.</span></template></template>
        <template v-else-if="t.k === 'right'">Right, <b>{{ grp(2) }}</b> is <b>{{ ix[2] }}</b>. The last tree does the same with the bits <b>{{ grp(3) }}</b>.</template>
        <template v-else-if="t.k === 'sig'">The signature is these 4 secrets, each with its 3 hashes.</template>
        <template v-else-if="t.k === 'few'">Every signature gives away one secret per tree. A forger needs a digest that points only at secrets already given away, which stays unlikely for a few signatures. So one forest may sign a few messages, not many.</template>
        <template v-else>&nbsp;</template>
      </Talk>
      <p v-else class="narr">The signature is 4 secrets, each with 3 hashes. One forest may sign a few messages, not many.</p>
      <p v-if="a.trees === null" class="note">Click any bit to flip it and see another secret picked.</p>
    </template>

    <template #verify>
      <div class="forest">
        <div v-for="(lv, g) in trees" :key="g">
          <p class="fl"><b>{{ grp(g) }}</b> = {{ ix[g] }}</p>
          <Tree mini :gap="36" :lv="lv" :text="verText(g)" :cls="verCls(g)" :way="{ leaf: ix[g], to: a.climb === null ? 3 : Math.max(0, a.climb), still: true }" />
        </div>
      </div>
      <p class="hexline">H(roots) = <Call v-if="c.at === 'vpk'" :c="c" /><span v-else class="pkval">{{ a.vpk === null || a.vpk ? hex(v.pk) : c.tmp.vpk ?? ' ' }}</span></p>
      <Talk v-if="a.climb !== null" :wait="t.wait" @go="talk.go()">
        <template v-if="t.k === 'start'">The verifier computes the same bits from the message, hashes each revealed secret, and climbs each tree with its 3 hashes.</template>
        <template v-else-if="t.k === 'roots'">The four roots it found are hashed together.</template>
        <template v-else-if="t.k === 'match'">The result is <b>{{ hex(v.pk).slice(0, 8) }}…</b>, the same as the public key.</template>
        <template v-else>&nbsp;</template>
      </Talk>
      <div v-else class="verdict px" :class="{ bad: !v.ok }" role="status">
        <b>{{ v.ok ? 'VALID' : 'INVALID' }}</b>
        <span>The four rebuilt roots hash to the public key.</span>
      </div>
    </template>
  </StepPage>
</template>
