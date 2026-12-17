<script setup>
import { nextTick, ref, watch } from 'vue'
import { guide, retry, closed, IRIS } from '../guide.js'
import { hole, reach } from '../iris.js'
import { txt } from '../text/index.js'
// The easter egg's ending, as old cartoons end: a black circle closes on the character, stops for a moment around its
// face, and shuts. Then "Game over", with the one choice left. Retry: back to the first thing the character was saying.
const first = ref(null), iris = ref(null), dark = ref(false) // dark: the circle has shut
const FACE = 58 // the circle's radius while it stops (less where the window's edge is nearer)
const ease = t => 1 - (1 - t) ** 2
async function close() {
  const c = iris.value, ctx = c?.getContext('2d'), head = document.querySelector('.guide .avatar')?.getBoundingClientRect()
  if (!ctx || !head || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const W = c.width = innerWidth, H = c.height = innerHeight, x = head.left + head.width / 2, y = head.top + head.height * .24
  const far = reach(W, H, x, y)
  const face = Math.min(FACE, Math.max(32, W - x))
  const radius = t => t < .48 ? far + (face - far) * ease(t / .48) : t < .8 ? face : t < .92 ? face * (1 - (t - .8) / .12) : 0
  ctx.fillStyle = '#000'
  const t0 = performance.now()
  for (let t = 0; t < 1; t = (performance.now() - t0) / IRIS) {
    ctx.fillRect(0, 0, W, H); hole(ctx, x, y, radius(t))
    await new Promise(requestAnimationFrame)
  }
}
watch(() => guide.over, async on => {
  dark.value = false
  if (!on) return
  await nextTick(); await close()
  dark.value = true; closed()
  await nextTick(); first.value?.focus()
})
// the reference block's retry symbol, pixel for pixel: two bent arrows chasing each other, drawn as 14x14 squares
const RETRY = '184,48 200,64 184,80 184,64 168,32 168,96 168,64 152,64 136,64 120,64 56,112 56,80 88,64 104,64 56,96 72,64 56,176 184,144 56,160 184,160 72,144 40,176 168,176 152,176 136,176 120,176 184,128 56,192 88,176 104,176 72,208 72,176'
  .split(' ').map(q => q.split(','))
</script>

<template>
  <div v-if="guide.over" class="over" :class="{ dark }" role="dialog" aria-modal="true" :aria-label="txt('common.gameOver.label')" @keydown.stop @click.stop>
    <canvas v-if="!dark" ref="iris" aria-hidden="true"></canvas>
    <template v-else>
      <h2>{{ txt('common.gameOver.title') }}</h2>
      <button ref="first" type="button" class="btn px on" @click="retry">
        <svg width="20" height="20" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><rect v-for="(q, k) in RETRY" :key="k" :x="q[0]" :y="q[1]" width="14" height="14" rx="1" /></svg>
        {{ txt('common.gameOver.retry') }}
      </button>
    </template>
  </div>
</template>
