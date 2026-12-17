<script setup>
import { txt } from '../text/index.js'
// A lopsided tree of 8 keys: key 0 hangs right under the root, every later key one level deeper.
// built: how many levels are there, from the bottom up (8 = all, key 7 alone is 1). sel: the key whose way to the root is shown.
const props = defineProps({ built: Number, sel: { type: Number, default: -1 }, pickable: Boolean })
defineEmits(['pick'])
const GAP = 46, nx = j => 17 + j * 10.5, H = 7 * GAP + 26
// node 0 is the root; node j + 1 stands beside key j. Place 7 of the spine is the last key.
const keyAt = j => (j === 7 ? { x: nx(7), y: 7 * GAP } : { x: nx(j) - 9, y: (j + 1) * GAP })
const there = j => props.built >= 8 - j // key j, and node j over it
const edge = (j, to) => `M${to.x} ${to.y}V${j * GAP + 36}H${nx(j)}V${j * GAP + 26}`
const keyCls = j => (props.sel === j ? 'rev' : props.sel > j || (props.sel === 6 && j === 7) ? 'sib' : '')
const nodeCls = j => (props.sel < 0 ? '' : j <= props.sel ? (j ? 'calc' : 'rev') : j === props.sel + 1 ? 'sib' : '')
// the line from the chosen key up to the root, from the bottom
const way = () => {
  const j = props.sel, s = Math.min(j, 6)
  if (j < 0) return []
  const node = k => ({ x: nx(k), y: k * GAP })
  return [j === 7 ? edge(6, node(7)) : edge(s, keyAt(s)), ...Array.from({ length: s }, (_, k) => edge(s - 1 - k, node(s - k)))]
}
</script>

<template>
  <div class="tree leantree" :style="{ height: H + 'px' }" role="group" :aria-label="txt('tree.lopsidedLabel')">
    <svg :viewBox="`0 0 100 ${H}`" preserveAspectRatio="none" aria-hidden="true">
      <template v-for="j in 7" :key="j">
        <path v-if="there(j - 1)" :d="edge(j - 1, keyAt(j - 1))" />
        <path v-if="there(j - 1)" :d="edge(j - 1, { x: nx(j), y: j * GAP })" />
      </template>
      <path v-for="(e, l) in way()" :key="'w' + sel + '-' + l" class="way" :style="{ '--l': l }" :d="e" />
    </svg>
    <span v-for="j in 7" :key="'n' + j" class="tn" :class="[nodeCls(j - 1), { empty: !there(j - 1) }]" :style="{ left: nx(j - 1) + '%', top: (j - 1) * GAP + 'px' }">{{ there(j - 1) ? txt(j === 1 ? 'tree.root' : 'tree.hash') : ' ' }}</span>
    <component :is="pickable ? 'button' : 'span'" v-for="j in 8" :key="'k' + j" :type="pickable ? 'button' : null" class="tn" :class="[keyCls(j - 1), { empty: !there(j - 1), pickable }]"
      :style="{ left: keyAt(j - 1).x + '%', top: keyAt(j - 1).y + 'px' }" @click="pickable && $emit('pick', j - 1)">{{ there(j - 1) ? txt('tree.key', { i: j - 1 }) : ' ' }}</component>
  </div>
</template>
