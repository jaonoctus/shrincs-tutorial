<script setup>
import { reactive, ref, nextTick } from 'vue'
import { sleep, readBar, useTalk, circumscribe, POINT } from '../steps.js'
import { chat } from '../guide.js'
import StepPage from '../components/StepPage.vue'
import Talk from '../components/Talk.vue'

// Each step shows its digits one by one, then counts up to the same number.
const TOP = 21
const BASE = { dec: 10, bin: 2, hex: 16 }
const STEPS = [
  { k: 'dec', title: 'Decimal', action: 'count' },
  { k: 'bin', title: 'Binary', action: 'count' },
  { k: 'hex', title: 'Hexadecimal', action: 'count' },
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
const AFTER = {
  dec: ['I hope you already knew decimal from school, lol.', 'We call that base-10.', "Now let's see base-2, or binary!"],
  bin: ["Now let's see base-16, or hexadecimal!"],
  hex: ['These are just different ways of writing the same numbers.', 'The logic is always the same.', 'No more digits? A new position starts.'],
}
const HELLO = ['Hi!', 'I will walk you through SHRINCS, one building block at a time.', "First things first, let's talk about numbers!"]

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
  await chat([k === 'dec' ? "Let's count up to 21." : "Let's count up to 21 again."]); if (!live()) return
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
  if (live()) await chat(AFTER[k])
}
</script>

<template>
  <StepPage id="numbers" title="Numbers" opening :hello="HELLO" :steps="STEPS" :prime="prime" :play="play">
    <template v-for="st in STEPS" :key="st.k" #[st.k]>
      <div class="places strip rise" role="img" :aria-label="'The ' + BASE[st.k] + ' digits'">
        <span v-for="d in BASE[st.k]" :key="d" class="pl" :class="{ off: d > s[st.k].seen }"><i :class="{ one: d - 1 === cur(st.k) }">{{ (d - 1).toString(16) }}</i></span>
      </div>
      <div class="places count rolls" :class="{ off: s[st.k].n < 0 }" role="img" :aria-label="s[st.k].n < 0 ? 'Nothing counted yet' : s[st.k].n + ' written as ' + s[st.k].n.toString(BASE[st.k])">
        <span v-for="(c, i) in cells(st.k)" :key="cells(st.k).length - i" class="pl" :class="{ slot: a[st.k] !== null && i === 0 && cells(st.k).length > 1, off: grow[st.k] === 1 && i === 0 }"><i><b :key="c">{{ c === ' ' ? ' ' : c }}</b></i></span>
        <span v-if="st.k !== 'dec'" class="eq" :class="{ off: s[st.k].n < 0 }">= {{ Math.max(0, s[st.k].n) }}</span>
      </div>
      <Talk v-if="a[st.k] !== null" :wait="t.wait" @go="talk.go()">
        <template v-if="t.k === 'dec1'">Decimal has <span :class="{ circ: mark === 'digits' }">ten digits</span>.</template>
        <template v-else-if="t.k === 'dec2'">After <b>9</b> the digits run out, so <span :class="{ circ: mark === 'pos' }">a new position starts</span>.</template>
        <template v-else-if="t.k === 'bin1'">Binary has <span :class="{ circ: mark === 'digits' }">two digits</span>. Each one is called a bit.</template>
        <template v-else-if="t.k === 'bin2'">After <b>1</b> the digits run out, so <span :class="{ circ: mark === 'pos' }">a new position starts</span>.</template>
        <template v-else-if="t.k === 'hex1'">Hexadecimal has <span :class="{ circ: mark === 'digits' }">sixteen digits</span>.</template>
        <template v-else-if="t.k === 'hex2'">After <b>f</b> the digits run out, so <span :class="{ circ: mark === 'pos' }">a new position starts</span>.</template>
        <template v-else>&nbsp;</template>
      </Talk>
    </template>
  </StepPage>
</template>
