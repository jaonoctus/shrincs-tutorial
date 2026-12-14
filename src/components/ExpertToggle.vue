<script setup>
import { expert, flipExpert } from '../nav.js'
</script>

<template>
  <!-- Debug mode: click a step's number to skip to it or play it again; the left and right arrow keys move one animation at a time. -->
  <button type="button" class="xp" role="switch" :aria-checked="expert.on" title="Click a step's number to skip to it or play it again. Left and right arrow keys move one animation at a time." @click="flipExpert">
    <i :class="{ on: expert.on }" aria-hidden="true"></i>debug mode
  </button>
</template>
