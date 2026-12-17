<script setup>
import { computed } from 'vue'
import { hex } from '../crypto/hash.js'
// A perfect binary tree drawn with real elements, so values can be carried into and out of its nodes.
// lv[0] = leaves ... lv[h] = [root]. text(l, i, value) may return a string, or null for a node not computed yet.
const props = defineProps({
  lv: Array,
  text: { type: Function, default: null },
  cls: { type: Function, default: () => '' },
  digits: { type: Number, default: 4 },
  gap: { type: Number, default: 56 },
  full: Boolean, // boxes show whole values, so an empty box reserves that width
  tiny: Boolean, // smaller still: dots, for a tree among many
  mini: Boolean, // small square nodes without text, for several trees side by side
  way: { type: Object, default: null }, // { leaf, to }: a bright line from that leaf up to level `to`, drawn from the bottom. still: each piece at once
})
defineEmits(['pick'])
const NH = props.tiny ? 8 : props.mini ? 16 : 26
const h = computed(() => props.lv.length - 1)
const H = computed(() => h.value * props.gap + NH)
const x = (l, i) => ((i + .5) * (1 << l)) / props.lv[0].length * 100
const y = l => (h.value - l) * props.gap
const nodes = computed(() => props.lv.flatMap((row, l) => row.map((v, i) => {
  let t = props.text ? props.text(l, i, v) : hex(v).slice(0, props.digits)
  if ((props.mini || props.tiny) && t !== null) t = ''
  else if (t !== null && /^[0-9a-f]{4}$/.test(t)) t += '…' // a shortened hash says so
  // an empty box holds its future text, hidden, so it never changes size when filled
  const hold = props.mini || props.tiny ? '' : props.full ? hex(v) : hex(v).slice(0, props.digits) + '…'
  return { l, i, x: x(l, i), y: y(l), t, hold }
})))
const edges = computed(() => props.lv.slice(0, -1).flatMap((row, l) => row.map((_, i) => ({
  k: l + '-' + i, x1: x(l, i), y1: y(l), x2: x(l + 1, i >> 1), y2: y(l + 1) + NH,
}))))
const wayEdges = computed(() => Array.from({ length: props.way?.to ?? 0 }, (_, l) => edges.value.find(e => e.k === l + '-' + (props.way.leaf >> l))))
const d = e => `M${e.x1} ${e.y1}V${(e.y1 + e.y2) / 2}H${e.x2}V${e.y2}`
</script>

<template>
  <div class="tree" :class="{ mini, tiny }" :style="{ height: H + 'px' }">
    <svg :viewBox="`0 0 100 ${H}`" preserveAspectRatio="none" aria-hidden="true">
      <!-- square elbows, like the rest of the site's pixel lines: up from the child, across, up into the parent -->
      <path v-for="e in edges" :key="e.k" :d="d(e)" />
      <path v-for="(e, l) in wayEdges" :key="'w' + way.leaf + '-' + l" class="way" :style="{ '--l': way.still ? 0 : l }" :d="d(e)" />
    </svg>
    <span v-for="n in nodes" :key="n.l + '-' + n.i" class="tn" :class="[cls(n.l, n.i), { empty: n.t === null }]" :data-l="n.l" :data-i="n.i"
      :style="{ left: n.x + '%', top: n.y + 'px' }" @click="$emit('pick', n.l, n.i)"><template v-if="n.t !== null">{{ n.t }}</template><i v-else class="hold" aria-hidden="true">{{ n.hold }}</i></span>
  </div>
</template>
