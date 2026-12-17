<script setup>
import { reactive } from 'vue'
import { fmt } from '../crypto/hash.js'
import { sleep, useTalk } from '../steps.js'
import StepPage from '../components/StepPage.vue'
import Talk from '../components/Talk.vue'
import { txt } from '../text/index.js'
import Txt from '../components/Txt.js'

// name in the text file, bytes, whether it is SHRINCS
const SIZES = [
  ['schnorr', 64, false],
  ['wotsc', 514, false],
  ['shrincsFirst', 548, true],
  ['winternitz', 560, false],
  ['lamport', 2048, false],
  ['shrincsLast', 4619, true],
  ['shrincsRecovery', 5777, true],
  ['slhdsa', 7856, false],
]
const STEPS = [{ k: 'bars', ...txt('sizes.steps.bars') }]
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
  <StepPage id="sizes" :title="txt('sizes.title')" :steps="STEPS" :prime="prime" :play="play" @reset="reset">
    <template #bars>
      <div class="ladder">
        <template v-for="(r, i) in SIZES" :key="r[0]">
          <span>{{ a.bars === null || i < a.bars ? txt(`sizes.rows.${r[0]}`) : '\u00a0' }}</span>
          <span class="tr"><b v-if="a.bars === null || i < a.bars" :class="r[2] ? 'g2' : 'g1'" :style="{ width: r[1] / 7856 * 100 + '%' }"></b></span>
          <span class="v">{{ a.bars === null || i < a.bars ? txt('common.bytes', { n: fmt(r[1]) }) : '\u00a0' }}</span>
        </template>
      </div>
      <Talk v-if="a.bars !== null" :wait="t.wait" @go="talk.go()">
        <template v-if="t.k === 'sum'"><Txt k="sizes.bars.sum" /></template>
        <template v-else>&nbsp;</template>
      </Talk>
      <p v-else class="narr"><Txt k="sizes.bars.summary" /></p>
    </template>
  </StepPage>
</template>
