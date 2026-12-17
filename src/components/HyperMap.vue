<script setup>
import Tree from './Tree.vue'
import { txt } from '../text/index.js'
// The whole hypertree at a glance: 1 tree, then 4, then 16, and the 64 forests under them. Every leaf of a tree
// sits exactly above the tree (or forest) that its key signs, joined by a short tick.
// all[k] = the trees of layer k (0 = top), each as Merkle levels. The functions decide what each part shows.
defineProps({
  all: Array,
  shown: { type: Function, default: () => true }, // shown(k): is layer k there yet
  forests: { type: Boolean, default: true },
  text: { type: Function, default: () => undefined }, // text(k, T) -> a Tree text function
  cls: { type: Function, default: () => () => '' }, // cls(k, T) -> a Tree class function
  dim: { type: Function, default: () => false }, // dim(k, T)
  tick: { type: Function, default: () => '' }, // tick(k, j): the tick under leaf j of layer k: '', 'on', 'faint'
  forest: { type: Function, default: () => '' }, // forest(j): '', 'on', 'dim', 'faint'
})
const CAPS = txt('tree.layers')
const cols = n => ({ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` })
</script>

<template>
  <div class="hmapwrap">
    <div class="hmap">
      <template v-for="k in 3" :key="k">
        <p class="cap" :class="{ off: !shown(k - 1) }">{{ CAPS[k - 1] }}</p>
        <div class="lay" :class="{ off: !shown(k - 1) }" :style="cols(4 ** (k - 1))">
          <div v-for="(lv, T) in all[k - 1]" :key="T" :class="{ dim: dim(k - 1, T) }">
            <Tree :mini="k < 3" :tiny="k === 3" :gap="k === 3 ? 15 : 24" :lv="lv" :text="text(k - 1, T)" :cls="cls(k - 1, T)" />
          </div>
        </div>
        <div class="ticks" :class="{ off: k < 3 ? !shown(k) : !forests }" :style="cols(4 ** k)">
          <i v-for="j in 4 ** k" :key="j" :class="tick(k - 1, j - 1)"></i>
        </div>
      </template>
      <div class="frs" :class="{ off: !forests }"><i v-for="j in 64" :key="j" :class="forest(j - 1)"></i></div>
      <p class="cap" :class="{ off: !forests }">{{ txt('tree.forests') }}</p>
    </div>
  </div>
</template>
