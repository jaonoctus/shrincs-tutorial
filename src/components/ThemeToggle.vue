<script setup>
import { computed } from 'vue'
import { theme, flipTheme } from '../theme.js'
import { txt } from '../text/index.js'
// A bare pixel icon, no frame: a sun while the page is dark, a moon while it is light. Each pair is one 14x14 pixel.
const SUN = '120,88 104,88 88,104 88,120 88,136 136,88 120,152 104,152 136,152 152,104 168,72 168,168 72,168 72,72 120,56 56,120 120,184 184,120 40,120 120,40 120,200 184,184 56,184 184,56 56,56 200,120 152,120 152,136'
const MOON = '104,56 88,56 72,72 88,72 88,88 72,88 56,104 88,104 72,104 56,136 88,136 72,136 56,120 88,120 104,120 72,120 104,136 72,152 104,152 120,136 88,152 168,152 184,136 120,152 152,152 136,152 72,168 104,168 88,168 168,168 120,168 152,168 136,168 104,184 120,184 136,184 184,152'
const cells = computed(() => (theme.value === 'dark' ? SUN : MOON).split(' ').map(c => c.split(',')))
const other = computed(() => (theme.value === 'dark' ? 'light' : 'dark'))
</script>

<template>
  <button type="button" class="theme" :aria-label="txt(`common.theme.${other}`)" @click="flipTheme">
    <svg viewBox="0 0 256 256" fill="currentColor" stroke="currentColor" stroke-width=".25" aria-hidden="true">
      <rect v-for="([x, y], i) in cells" :key="i" :x="x" :y="y" width="14" height="14" rx="1" />
    </svg>
  </button>
</template>
