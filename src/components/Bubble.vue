<script setup>
// A line of chat, drawn as Habbo draws it: a white pill with the speaker's head in a block at its left end, the name in bold, then the line.
// tail: the small point under it, towards the speaker. It is part of the bubble and comes and goes with it; only the newest line of a pile has one.
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { txt } from '../text/index.js'
defineProps({ tail: Boolean })
// Text that wraps leaves its box as wide as it may be, with empty space after the lines. The box is made as wide as the longest line.
const words = ref(null)
function fit() {
  const el = words.value
  if (!el) return
  el.style.width = ''
  const r = document.createRange(); r.selectNodeContents(el)
  el.style.width = Math.ceil(r.getBoundingClientRect().width) + 'px'
}
onMounted(() => { fit(); document.fonts?.ready.then(fit); addEventListener('resize', fit) })
onBeforeUnmount(() => removeEventListener('resize', fit))
</script>

<template>
  <p class="bubble" :class="{ tail }"><span class="who" aria-hidden="true"></span><span ref="words"><b>{{ txt('common.guide.says', { name: 'jaonoctus' }) }}</b> <slot /></span></p>
</template>
