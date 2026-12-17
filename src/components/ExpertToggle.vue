<script setup>
import { expert, flipExpert } from '../nav.js'
import { txt } from '../text/index.js'
</script>

<template>
  <!-- Debug mode: click a step's number to skip to it or play it again; the left and right arrow keys move one animation at a time. -->
  <button type="button" class="xp" role="switch" :aria-checked="expert.on" :title="txt('common.debug.title')" @click="flipExpert">
    <i :class="{ on: expert.on }" aria-hidden="true"></i>{{ txt('common.debug.label') }}
  </button>
</template>
