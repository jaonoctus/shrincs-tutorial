<script setup>
import { reactive, ref, nextTick } from 'vue'
import { sleep, readBar, useTalk, circumscribe, POINT } from '../steps.js'
import { chat } from '../guide.js'
import StepPage from '../components/StepPage.vue'
import Talk from '../components/Talk.vue'
import { txt } from '../text/index.js'
import Txt from '../components/Txt.js'

// Each step shows its digits one by one, then counts up to the same number.
const TOP = 21
const BASE = { dec: 10, bin: 2, hex: 16 }
const STEPS = [
  { k: 'dec', ...txt('numbers.steps.dec') },
  { k: 'bin', ...txt('numbers.steps.bin') },
  { k: 'hex', ...txt('numbers.steps.hex') },
]
const a = reactive({ dec: null, bin: null, hex: null }) // null = finished
// seen: how many of the digits are shown. n: the number counted to so far, -1 before the counting starts.
const s = reactive({ dec: { seen: 10, n: TOP }, bin: { seen: 2, n: TOP }, hex: { seen: 16, n: TOP } })
// The counter has only the positions they need so far: a new box comes each time the digits run out
const grow = reactive({ dec: 0, bin: 0, hex: 0 }) // a new box: 1 = the others have moved over to make room for it, 2 = it is there, still empty
const cells = k => { const w = s[k].n < 0 ? '' : s[k].n.toString(BASE[k]); return (grow[k] ? ' ' + w : w || ' ').split('') }
const mark = ref(false) // 'digits' or 'pos': // "a new position starts" is being pointed out in the sentence
const cur = k => (s[k].n < 0 ? -1 : s[k].n % BASE[k]) // the digit lit in the row of digits
const talk = useTalk(), t = talk.t

function prime(k) { a[k] = 0; grow[k] = 0; s[k].seen = 0; s[k].n = -1 }
async function play(k, live) {
  const b = BASE[k]
  await sleep(500); if (!live()) return
  talk.say(k + '1'); if (!await readBar(live)) return
  // the digits come up one after another, as a wave along the row
  for (let i = 1; i <= b; i++) { s[k].seen = i; await sleep(130); if (!live()) return }
  // the words are pointed out, then all the digits together
  await sleep(500); if (!live()) return
  mark.value = 'digits'; await sleep(POINT); mark.value = false; if (!live()) return
  circumscribe(...document.querySelectorAll(`#numbers .pipe > li:nth-child(${STEPS.findIndex(x => x.k === k) + 1}) .places.strip .pl`))
  await sleep(POINT); if (!live()) return
  if (!await talk.ask(k + '1', live)) return
  // the character says what comes next; the counter is shown only then, and the bar stays empty until the digits run out
  talk.say(null)
  await chat([txt(k === 'dec' ? 'numbers.count.first' : 'numbers.count.again', { n: TOP })]); if (!live()) return
  for (let n = 0; n <= TOP; n++) {
    // The digits have run out. The first time, the words are pointed out, the boxes move to the right, the new box
    // comes and is pointed out, it is filled, and the count waits for the reader. After that the boxes just move over.
    if (n >= b && Number.isInteger(Math.log(n) / Math.log(b))) {
      const first = n === b
      if (first) { talk.say(k + '2'); if (!await readBar(live)) return; mark.value = 'pos'; await sleep(POINT); mark.value = false; if (!live()) return }
      grow[k] = 1; await sleep(600); if (!live()) return
      grow[k] = 2; await nextTick()
      await sleep(400); if (!live()) return
      if (first) {
        // around the whole box, its border included, with the usual room outside it
        const r = document.querySelector(`#numbers .pipe > li:nth-child(${STEPS.findIndex(x => x.k === k) + 1}) .places.count .pl:first-child i`)?.getBoundingClientRect()
        if (r) circumscribe({ left: r.left, top: r.top, right: r.right, bottom: r.bottom })
        await sleep(POINT); if (!live()) return
      }
      s[k].n = n; grow[k] = 0
      await sleep(first ? 600 : 1200); if (!live()) return
      if (first && !await talk.ask(k + '2', live)) return // the count goes on once the reader has seen it
      continue
    }
    s[k].n = n
    // a longer look every time a new position starts
    await sleep(n >= b && Number.isInteger(Math.log(n) / Math.log(b)) ? 1500 : b === 2 ? 600 : 500); if (!live()) return
  }
  if (!await talk.ask(k + '2', live)) return
  a[k] = null
  talk.say(null)
  // after each base the character has a word to say; the next step waits until it has finished
  if (live()) await chat(txt(`numbers.after.${k}`))
}
</script>

<template>
  <StepPage id="numbers" :title="txt('numbers.title')" opening :hello="txt('numbers.hello')" :steps="STEPS" :prime="prime" :play="play">
    <template v-for="st in STEPS" :key="st.k" #[st.k]>
      <div class="places strip rise" role="img" :aria-label="txt('numbers.digits', { n: BASE[st.k] })">
        <span v-for="d in BASE[st.k]" :key="d" class="pl" :class="{ off: d > s[st.k].seen }"><i :class="{ one: d - 1 === cur(st.k) }">{{ (d - 1).toString(16) }}</i></span>
      </div>
      <div class="places count rolls" :class="{ off: s[st.k].n < 0 }" role="img" :aria-label="s[st.k].n < 0 ? txt('numbers.counter.empty') : txt('numbers.counter.value', { n: s[st.k].n, digits: s[st.k].n.toString(BASE[st.k]) })">
        <span v-for="(c, i) in cells(st.k)" :key="cells(st.k).length - i" class="pl" :class="{ slot: a[st.k] !== null && i === 0 && cells(st.k).length > 1, off: grow[st.k] === 1 && i === 0 }"><i><b :key="c">{{ c === ' ' ? ' ' : c }}</b></i></span>
        <span v-if="st.k !== 'dec'" class="eq" :class="{ off: s[st.k].n < 0 }">= {{ Math.max(0, s[st.k].n) }}</span>
      </div>
      <Talk v-if="a[st.k] !== null" :wait="t.wait" @go="talk.go()">
        <template v-if="t.k === 'dec1'"><Txt k="numbers.bar.dec1" :tags="{ ten: { class: { circ: mark === 'digits' } } }" /></template>
        <template v-else-if="t.k === 'dec2'"><Txt k="numbers.bar.dec2" :tags="{ new: { class: { circ: mark === 'pos' } } }" /></template>
        <template v-else-if="t.k === 'bin1'"><Txt k="numbers.bar.bin1" :tags="{ two: { class: { circ: mark === 'digits' } } }" /></template>
        <template v-else-if="t.k === 'bin2'"><Txt k="numbers.bar.bin2" :tags="{ new: { class: { circ: mark === 'pos' } } }" /></template>
        <template v-else-if="t.k === 'hex1'"><Txt k="numbers.bar.hex1" :tags="{ sixteen: { class: { circ: mark === 'digits' } } }" /></template>
        <template v-else-if="t.k === 'hex2'"><Txt k="numbers.bar.hex2" :tags="{ new: { class: { circ: mark === 'pos' } } }" /></template>
        <template v-else>&nbsp;</template>
      </Talk>
    </template>
  </StepPage>
</template>
