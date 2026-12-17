<script setup>
// The author as a pixel character. The picture was supplied by the author; the mouth-open frame is made from it.
// Talking swaps two frames, mouth closed and mouth open, and the head lifts one pixel with each open mouth,
// the way chat-room sprites bob while they speak.
import { ref, watch, onBeforeUnmount } from 'vue'
import shut from '../assets/author.png'
import open from '../assets/author-talk.png'
import { txt } from '../text/index.js'
const props = defineProps({ talking: Boolean })
const mouth = ref(false) // true = mouth open, head up
let tm = null
watch(() => props.talking, on => {
  clearInterval(tm); mouth.value = false
  if (on && !matchMedia('(prefers-reduced-motion: reduce)').matches) { mouth.value = true; tm = setInterval(() => { mouth.value = !mouth.value }, 150) }
}, { immediate: true })
onBeforeUnmount(() => clearInterval(tm))
</script>

<template>
  <span class="avatar" role="img" :aria-label="txt('common.guide.avatar')">
    <img :src="shut" width="47" height="132" alt="" class="on">
    <!-- the head again, on top: it carries the mouth and the bob. Both frames stay loaded, so swapping never flickers. -->
    <span class="head" :class="{ up: mouth }">
      <img :src="shut" width="47" height="132" alt="" :class="{ on: !mouth }">
      <img :src="open" width="47" height="132" alt="" :class="{ on: mouth }">
    </span>
  </span>
</template>
