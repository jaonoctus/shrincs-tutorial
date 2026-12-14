<script setup>
import { computed } from 'vue'
import { short } from '../crypto/hash.js'
import { treePos } from '../use.js'
// Draws one perfect binary tree as an SVG group. lv[0] = leaves ... lv[h] = [root].
const props = defineProps({
  lv: Array, x: Number, y: Number, w: Number, lh: Number, nw: Number, nh: Number,
  text: Boolean, role: Function, sel: { type: Number, default: null }, litPath: Boolean, clickable: Boolean,
  shown: { type: Function, default: null }, // (level, i) => bytes to print instead of the stored node
})
defineEmits(['leaf'])
const pos = computed(() => treePos(props.lv[0].length, props))
const h = computed(() => props.lv.length - 1)
const edges = computed(() => {
  const out = []
  for (let l = 0; l < h.value; l++)
    props.lv[l].forEach((_, i) => out.push({ c: pos.value[l][i], p: pos.value[l + 1][i >> 1], on: props.litPath && props.sel != null && (props.sel >> l) === i }))
  return out
})
const nodes = computed(() => props.lv.flatMap((row, l) => row.map((v, i) => ({ l, i, ...pos.value[l][i], v: (props.shown && props.shown(l, i)) || v }))))
</script>

<template>
  <g>
    <line v-for="(e, k) in edges" :key="'e' + k" class="e" :class="{ on: e.on }" :x1="e.c.x" :y1="e.c.y" :x2="e.p.x" :y2="e.p.y + nh" />
    <g v-for="n in nodes" :key="n.l + '-' + n.i">
      <rect class="n" :class="[role(n.l, n.i), { click: clickable && n.l === 0 }]" :x="n.x - nw / 2" :y="n.y" :width="nw" :height="nh"
        @click="clickable && n.l === 0 && $emit('leaf', n.i)" />
      <text v-if="text" class="in" :class="role(n.l, n.i)" :x="n.x" :y="n.y + nh / 2 + 4" text-anchor="middle">{{ short(n.v) }}</text>
    </g>
  </g>
</template>
