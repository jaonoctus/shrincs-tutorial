<script setup>
import { inject, ref, watch, onActivated, onDeactivated } from 'vue'
import { chat, hush, guide } from '../guide.js'
import { transitionDone } from '../transition.js'
import MsgInput from './MsgInput.vue'
import { useSteps } from '../steps.js'
import { finish } from '../progress.js'
// A page of click-to-reveal steps. steps: [{ k, title, action, msg }]; a step with msg needs the message.
// The body of each step is the slot named after its k. prime(k) and play(k, live) drive its animation.
// hello: a line (or several) the character says the first time the page is arrived at, before the first step can be started.
// opening: this is the opening of the whole walk, right after the start animation. The page only shows once it is over.
const props = defineProps({ id: String, n: [String, Number], title: String, steps: Array, prime: Function, play: Function, hello: [String, Array], opening: Boolean, last: { type: Boolean, default: true } })
const emit = defineEmits(['reset', 'before'])
const msg = inject('msg')
const keyOf = n => props.steps[n - 1]?.k
const { shown, ready, pipe, reveal, reset: resetSteps, state } = useSteps({
  prime: n => props.prime?.(keyOf(n)),
  play: (n, live) => props.play?.(keyOf(n), live),
})
// last: these steps are the page's final part. Once all of them are done, the page counts as finished.
watch([shown, ready, () => props.last, () => props.steps.length], () => { if (props.last && shown.value >= props.steps.length && ready.value) finish(props.id) }, { flush: 'post' })
function go(n) { emit('before', keyOf(n)); reveal(n) }
// Reset clears the message only: the steps before the one that takes the message stay done.
function reset() { resetSteps(Math.max(0, props.steps.findIndex(s => s.msg))); emit('reset') }
const hold = ref(false)
let greeted = false
onActivated(async () => {
  // not when the page is opened at a later part (#merkle/tree), and not once a step has been done
  if (!props.hello || greeted || (props.opening && guide.greeted) || shown.value > 0 || location.hash.includes('/')) return
  greeted = true; hold.value = true
  await transitionDone()
  hello()
})
// from: set when the line is gone back to (expert mode), which works as long as no step has been started
async function hello(from = 0) {
  if (from !== 0 && shown.value > 0) return
  hold.value = true
  const lines = [].concat(props.hello)
  const ok = await chat(lines, { from: from < 0 ? lines.length - 1 : 0, reopen: () => hello(-1) })
  if (ok && props.opening) guide.greeted = true
  else if (!ok && props.opening) greeted = false // left in the middle of the opening: it starts over on the way back
  hold.value = false
}
watch(hold, on => { if (props.opening) guide.stage = on })
onDeactivated(() => { hush(); hold.value = false; if (props.opening) guide.stage = false }) // leaving a page silences whatever was being said
defineExpose({ shown, ready, pipe, reveal, reset: resetSteps })
</script>

<template>
  <section :id="id" class="card px" :class="{ waiting: hold && opening }">
    <header class="card-h"><span v-if="n" class="num">{{ n }}</span><h2>{{ title }}</h2></header>
    <ol ref="pipe" class="pipe">
      <li v-for="(st, ix) in steps" :key="st.k" :class="state(ix + 1)">
        <div class="steph">
          <h3>{{ st.title }}</h3>
          <button v-if="state(ix + 1) === 'next'" type="button" class="btn px sm on" :disabled="(hold && ix === 0) || (st.msg && !msg)" @click="go(ix + 1)">{{ st.action }}</button>
        </div>
        <MsgInput v-if="st.msg && state(ix + 1) !== 'locked'" class="stepmsg" :link="false" :locked="state(ix + 1) === 'done'" @reset="reset" />
        <div v-if="state(ix + 1) === 'done'" class="stepbody"><slot :name="st.k" /></div>
      </li>
    </ol>
    <slot name="after" :shown="shown" :ready="ready" />
  </section>
</template>
