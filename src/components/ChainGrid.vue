<script setup>
import { computed } from 'vue'
// One column per hash chain: secret at the bottom, public tip at the top.
const props = defineProps({ digits: Array, nMsg: Number, step: String, badTip: { type: Array, default: () => [] } })
const cw = 15, ch = 11, gx = 4, gy = 3, L = 72, T = 24, gap = 16
const X = c => L + c * (cw + gx) + (c >= props.nMsg ? gap : 0)
const Y = s => T + (15 - s) * (ch + gy)
const W = computed(() => X(props.digits.length - 1) + cw + 10)
const Ht = Y(0) + ch + 22
const steps = Array.from({ length: 16 }, (_, i) => i)
function cls(c, s) {
  const d = props.digits[c]
  if (props.step === 'keygen') return s === 15 ? 'pub' : 'sec'
  if (props.step === 'sign') return s === d ? 'rev' : s < d ? 'sec' : s === 15 ? 'pub' : ''
  if (s === 15) return props.badTip[c] ? 'bad' : 'ok'
  return s === d ? 'rev' : s > d ? 'der' : ''
}
</script>

<template>
  <div class="scroll">
    <svg class="dia wide" :viewBox="`0 0 ${W} ${Ht}`" role="img" aria-label="Hash chains, one column per digit of the message digest">
      <text class="m" :x="L - 8" :y="Y(15) + 9" text-anchor="end">tip H¹⁵</text>
      <text class="m" :x="L - 8" :y="Y(0) + 9" text-anchor="end">secret</text>
      <text class="m" :x="X(0)" y="14">{{ nMsg }} message digits</text>
      <text v-if="digits.length > nMsg" class="m" :x="X(nMsg)" y="14">checksum</text>
      <g v-for="(d, c) in digits" :key="c">
        <rect v-for="s in steps" :key="s" class="n" :class="cls(c, s)" :x="X(c)" :y="Y(s)" :width="cw" :height="ch" />
        <text v-if="step !== 'keygen'" :x="X(c) + cw / 2" :y="Y(0) + ch + 14" text-anchor="middle">{{ d.toString(16) }}</text>
      </g>
    </svg>
  </div>
</template>
