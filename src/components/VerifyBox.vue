<script setup>
defineProps({ id: String, ok: Boolean, t: Object })
</script>

<template>
  <div class="verify">
    <div class="tamper">
      <label :for="id + '-vmsg'">Message the verifier received</label>
      <input :id="id + '-vmsg'" class="inp px" type="text" :value="t.vmsg" autocomplete="off" spellcheck="false"
        @input="t.setVmsg($event.target.value)">
      <button type="button" class="btn px sm" :class="{ warn: t.flip }" @click="t.flip = !t.flip">
        {{ t.flip ? 'Signature has 1 bit flipped' : 'Flip 1 bit of the signature' }}
      </button>
      <button v-if="t.dirty" type="button" class="btn px sm" @click="t.reset()">Undo tampering</button>
    </div>
    <div class="verdict px" :class="ok ? 'ok' : 'bad'">
      <b>{{ ok ? 'VALID' : 'INVALID' }}</b>
      <span><slot /></span>
    </div>
  </div>
</template>
