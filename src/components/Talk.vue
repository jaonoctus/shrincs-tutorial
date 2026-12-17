<script setup>
import { txt } from '../text/index.js'
// The explanation bar: one sentence, and a "Gotcha" button while the step waits for the reader.
defineProps({ wait: Boolean, button: { type: Boolean, default: true } })
defineEmits(['go'])
</script>

<template>
  <div v-write class="gotcha" role="status">
    <p><slot /></p>
    <button v-if="button" type="button" class="btn px on" :class="{ hid: !wait }" :disabled="!wait" @click="$emit('go')">{{ txt('common.gotcha') }}</button>
    <div v-if="$slots.extra" class="extra"><slot name="extra" /></div>
  </div>
</template>
