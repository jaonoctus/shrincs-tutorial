<script setup>
import { reactive } from 'vue'
import { fmt } from '../crypto/hash.js'
import { sleep, useTalk } from '../steps.js'
import StepPage from '../components/StepPage.vue'
import Talk from '../components/Talk.vue'

const SIZES = [
  ['Schnorr, used by Bitcoin today', 64, false], ['WOTS+C, one-time', 514, false], ['SHRINCS with counter, 1st signature', 548, true],
  ['Winternitz with checksum, one-time', 560, false], ['Lamport', 2048, false], ['SHRINCS with counter, 255th signature', 4619, true],
  ['SHRINCS without counter', 5777, true], ['SLH-DSA-SHA2-128s', 7856, false],
]
const STEPS = [{ k: 'bars', title: 'Bytes per signature', action: 'compare' }]
const a = reactive({ bars: null }) // rows shown so far; null = all
const talk = useTalk(), t = talk.t

function prime() { a.bars = 0 }
async function play(k, live) {
  await sleep(400); if (!live()) return
  for (let n = 1; n <= SIZES.length; n++) { a.bars = n; await sleep(380); if (!live()) return }
  if (!await talk.ask('sum', live)) return
  a.bars = null
  talk.say(null)
}
function reset() { talk.stop(); a.bars = null }
</script>

<template>
  <StepPage id="sizes" title="Signature sizes side by side" :steps="STEPS" :prime="prime" :play="play" @reset="reset">
    <template #bars>
      <div class="ladder">
        <template v-for="(r, i) in SIZES" :key="r[0]">
          <span>{{ a.bars === null || i < a.bars ? r[0] : ' ' }}</span>
          <span class="tr"><b v-if="a.bars === null || i < a.bars" :class="r[2] ? 'g2' : 'g1'" :style="{ width: r[1] / 7856 * 100 + '%' }"></b></span>
          <span class="v">{{ a.bars === null || i < a.bars ? fmt(r[1]) + ' B' : ' ' }}</span>
        </template>
      </div>
      <Talk v-if="a.bars !== null" :wait="t.wait" @go="talk.go()">
        <template v-if="t.k === 'sum'">The brighter bars are SHRINCS. With a counter it starts at under 9 times today's Schnorr signature. Without one it is still 26% smaller than the smallest SLH-DSA.</template>
        <template v-else>&nbsp;</template>
      </Talk>
      <p v-else class="narr">The brighter bars are SHRINCS. It is under 9 times Schnorr with a counter, and 26% smaller than the smallest SLH-DSA without one.</p>
    </template>
  </StepPage>
</template>
