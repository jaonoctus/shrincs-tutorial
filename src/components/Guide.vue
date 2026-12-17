<script setup>
import { guide, poke } from '../guide.js'
import Bubble from './Bubble.vue'
import Avatar from './Avatar.vue'
import dots from '../assets/typing.png'
import { txt } from '../text/index.js'
</script>

<template>
  <!-- The character is only there while it has something to say. It arrives by itself, then a small "..." bubble shows in front of its mouth,
       then the bubble with the line; the mouth moves only once the line is up. Lines of one chat pile up, the newest lowest. -->
  <!-- While it speaks the lights go off on the rest of the page, at once like a switch, so only the character and its words stand out. They come back on for the game over circle to close on. -->
  <div v-if="guide.here && !guide.over" class="lights" aria-hidden="true"></div>
  <aside v-if="guide.here" class="guide" :aria-label="txt('common.guide.label')">
    <TransitionGroup name="chat" tag="div" class="says" aria-live="polite">
      <Bubble v-for="(l, i) in guide.lines" :key="l.id" :tail="i === guide.lines.length - 1">{{ l.text }}</Bubble>
    </TransitionGroup>
    <div class="body" @click="poke">
      <img v-if="guide.typing" class="typing" :src="dots" alt="" width="22" height="18">
      <Avatar :talking="guide.talking" />
    </div>
  </aside>
</template>
