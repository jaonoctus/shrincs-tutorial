<script setup>
import { inject } from 'vue'
import MsgInput from './MsgInput.vue'
const msg = inject('msg')
defineProps({ id: String, n: [String, Number], title: String, fns: Object })
const step = defineModel('step', { default: 'keygen' })
const STEPS = [['keygen', 'KeyGen'], ['sign', 'Sign'], ['verify', 'Verify']]
</script>

<template>
  <section :id="id" class="card px">
    <header class="card-h">
      <span class="num">{{ n }}</span>
      <h2>{{ title }}</h2>
    </header>
    <div class="intro"><slot name="intro" /></div>
    <div class="steps" role="tablist" :aria-label="title + ' steps'">
      <button v-for="(s, i) in STEPS" :key="s[0]" type="button" class="btn px" :class="{ on: step === s[0] }"
        role="tab" :aria-selected="step === s[0]" @click="step = s[0]">
        <span class="k">{{ i + 1 }}</span>{{ s[1] }}
      </button>
    </div>
    <pre class="fn">{{ fns[step] }}</pre>
    <div :key="step" class="tabbody">
      <MsgInput v-if="step === 'sign'" />
      <slot v-if="step === 'keygen' || msg" />
      <div v-else-if="step === 'verify'" class="actions">
        <p class="note">There is nothing to verify yet.</p>
        <button type="button" class="btn px sm" @click="step = 'sign'">Sign a message first</button>
      </div>
    </div>
  </section>
</template>
