<script setup>
// A line of chat, drawn as Habbo draws it: a white pill with the speaker's head in a block at its left end, the name in bold, then the line.
// tail: the small point under it, towards the speaker. It is part of the bubble and comes and goes with it; only the newest line of a pile has one.
defineProps({ tail: Boolean })
</script>

<template>
  <p class="bubble" :class="{ tail }"><span class="who" aria-hidden="true"></span><span><b>jaonoctus:</b> <slot /></span></p>
</template>
