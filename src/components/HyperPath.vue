<script setup>
import Tree from './Tree.vue'
import { txt } from '../text/index.js'
// The way through a hypertree that one signature takes, at full size: one tree per layer, the key used in each joined by a
// dashed line to the root (or the forest) it signs.
const props = defineProps({
  layers: Array, // top first: { lv, tree, of, leaf }
  forest: Number,
  shown: { type: Function, default: () => true }, // shown(k): is layer k there yet (3 = the forest)
  text: { type: Function, default: () => undefined }, // text(k) -> a Tree text function
  cls: { type: Function, default: () => () => '' }, // cls(k) -> a Tree class function
  way: { type: Function, default: () => false }, // way(k): draw the line from the used key of layer k to its root
  link: { type: Function, default: () => true }, // link(k): has the key of layer k signed what is under it
})
const x = k => (props.layers[k].leaf + .5) / props.layers[k].lv[0].length * 100
</script>

<template>
  <div class="hpath">
    <template v-for="(L, k) in layers" :key="k">
      <div :class="{ off: !shown(k) }">
        <Tree :gap="40" :lv="L.lv" :text="text(k)" :cls="cls(k)" :way="way(k) ? { leaf: L.leaf, to: 2 } : null" />
      </div>
      <svg class="hlink" :class="{ off: !shown(k) || !shown(k + 1), on: link(k) }" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true"><path :d="`M${x(k)} 0V15H50V30`" /></svg>
    </template>
    <div class="hforest" :class="{ off: !shown(3) }"><i v-for="j in 4" :key="j" aria-hidden="true"></i><b>{{ txt('tree.forest', { i: forest }) }}</b></div>
  </div>
</template>
