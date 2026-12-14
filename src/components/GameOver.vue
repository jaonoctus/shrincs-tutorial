<script setup>
import { nextTick, ref, watch } from 'vue'
import { guide, retry } from '../guide.js'
import skull from '../assets/skull.webp' // the picture from the reference block, used as it is
// The easter egg's ending: a classic "Game Over" screen over the whole window, with the one choice left.
// Retry: back to the first thing the character was saying.
const first = ref(null)
watch(() => guide.over, on => { if (on) nextTick(() => first.value?.focus()) })
// the reference block's retry symbol, pixel for pixel: two bent arrows chasing each other, drawn as 14x14 squares
const RETRY = '184,48 200,64 184,80 184,64 168,32 168,96 168,64 152,64 136,64 120,64 56,112 56,80 88,64 104,64 56,96 72,64 56,176 184,144 56,160 184,160 72,144 40,176 168,176 152,176 136,176 120,176 184,128 56,192 88,176 104,176 72,208 72,176'
  .split(' ').map(q => q.split(','))
</script>

<template>
  <div v-if="guide.over" class="over" role="dialog" aria-modal="true" aria-labelledby="over-h" @keydown.stop @click.stop>
    <!-- no box: title and button on the left, the skull on the right, straight on a page that has the picture's own black -->
    <div class="overcard">
      <div class="overside" role="group" aria-label="Game Over">
        <h2 id="over-h">Game Over</h2>
        <p>Continue?</p>
        <button ref="first" type="button" class="btn px on" @click="retry">
          <svg width="20" height="20" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><rect v-for="(q, k) in RETRY" :key="k" :x="q[0]" :y="q[1]" width="14" height="14" rx="1" /></svg>
          Retry
        </button>
      </div>
      <div class="overpic"><img :src="skull" alt="" width="512" height="512"></div>
    </div>
  </div>
</template>
