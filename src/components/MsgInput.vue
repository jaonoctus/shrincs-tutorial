<script setup>
import { invite } from '../typing.js'
import { inject, computed, ref, watch, onMounted, onActivated } from 'vue'
import { digest } from '../crypto/schemes.js'
import { hex } from '../crypto/hash.js'
import { txt } from '../text/index.js'
import Txt from './Txt.js'
// The message is shared by every page; App.vue provides it.
const msg = inject('msg')
const props = defineProps({ link: { type: Boolean, default: true }, locked: Boolean, hold: Boolean }) // hold: not open for typing yet
// Whenever the box is waiting for a message (it appears, the page is returned to, or Reset empties it), it takes the focus.
const box = ref(null)
const wake = () => requestAnimationFrame(() => { const i = box.value; if (i && !props.locked && !props.hold && !i.value) invite(i) })
onMounted(wake); onActivated(wake)
watch(() => [props.locked, props.hold], wake, { flush: 'post' })
defineEmits(['reset'])
const dg = computed(() => hex(digest(msg.value)))
</script>

<template>
  <div class="msgin">
    <label for="msg">{{ txt('common.message') }}</label>
    <input id="msg" ref="box" v-model="msg" class="inp px" type="text" :placeholder="txt('common.messagePlaceholder')" autocomplete="off" spellcheck="false" :readonly="locked || hold" :class="{ locked }">
    <button v-if="locked" type="button" class="btn px sm" @click="$emit('reset')">{{ txt('common.reset') }}</button>
    <a v-if="link && msg" class="dg" href="#message" :title="txt('common.digestTitle')"><Txt k="common.digestIs"><template #value><code>{{ dg }}</code></template></Txt></a>
  </div>
</template>
