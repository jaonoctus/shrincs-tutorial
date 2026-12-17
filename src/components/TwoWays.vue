<script setup>
import { txt } from '../text/index.js'
import Txt from './Txt.js'
// The two trees a SHRINCS key is made of, side by side: the lopsided tree of one-time keys, and the hypertree.
// left, right: is that side there. way: the side in use ('left', 'right', or 'both'), or null for neither.
// up: how far the climb on each side has got, [left, right]. Left: 1 = the key, 2 = the root. Right: 1 = the forest, then one per layer.
const props = defineProps({ left: Boolean, right: Boolean, way: { type: String, default: null }, roots: Array, sizes: { type: Array, default: () => [] }, up: { type: Array, default: () => [2, 4] } })
const lean = Array.from({ length: 6 }, (_, j) => j) // spine places, for a small drawing
const LX = 16, LY = 17
const box = (x, y) => ({ x: x - 4.5, y: y - 4.5, width: 9, height: 9 })
const lit = side => props.way === side || props.way === 'both'
const onL = n => ({ on: lit('left') && props.up[0] >= n }), onR = n => ({ on: lit('right') && props.up[1] >= n })
const KEYX = [75, 35, 55] // the key used in each layer, top first
</script>

<template>
  <div class="ways">
    <div class="sides">
      <div :class="{ off: !left, faded: way === 'right' }">
        <p><Txt k="tree.rootIs" :v="{ value: roots[0] }" :tags="{ point: { is: 'b', class: ['wroot lroot', onL(2)] } }" /></p>
        <svg viewBox="0 0 130 116" aria-hidden="true">
          <g v-for="j in lean" :key="j">
            <path :d="`M${25 + j * LX} ${6 + j * LY}V${14 + j * LY}H${13 + j * LX}V${6 + (j + 1) * LY}M${25 + j * LX} ${14 + j * LY}H${25 + (j + 1) * LX}V${6 + (j + 1) * LY}`" />
          </g>
          <path v-if="onL(2).on" class="way" d="M13 23V14H25V6" />
          <rect v-for="j in 7" :key="'n' + j" :class="j === 1 && onL(2)" v-bind="box(25 + (j - 1) * LX, 6 + (j - 1) * LY)" />
          <rect v-for="j in 6" :key="'k' + j" class="leaf" :class="j === 1 && onL(1)" v-bind="box(13 + (j - 1) * LX, 6 + j * LY)" />
        </svg>
        <p>{{ txt('tree.lopsided') }}</p><p class="sz">{{ sizes[0] ?? ' ' }}</p>
      </div>
      <div :class="{ off: !right, faded: way === 'left' }">
        <p><Txt k="tree.rootIs" :v="{ value: roots[1] }" :tags="{ point: { is: 'b', class: ['wroot rroot', onR(4)] } }" /></p>
        <svg viewBox="0 0 130 116" aria-hidden="true">
          <g v-for="k in 3" :key="k">
            <path :d="`M65 ${6 + (k - 1) * 36}V${14 + (k - 1) * 36}M35 ${24 + (k - 1) * 36}V${14 + (k - 1) * 36}H95V${24 + (k - 1) * 36}M55 ${24 + (k - 1) * 36}V${14 + (k - 1) * 36}M75 ${24 + (k - 1) * 36}V${14 + (k - 1) * 36}`" />
            <path class="dash" :class="onR(5 - k)" :d="`M${KEYX[k - 1]} ${24 + (k - 1) * 36}V${33 + (k - 1) * 36}H65V${k === 3 ? 103 : 38 + (k - 1) * 36}`" />
            <path v-if="onR(5 - k).on" class="way" :d="`M${KEYX[k - 1]} ${24 + (k - 1) * 36}V${14 + (k - 1) * 36}H65V${6 + (k - 1) * 36}`" />
            <rect :class="onR(5 - k)" v-bind="box(65, 6 + (k - 1) * 36)" />
            <rect v-for="x in [35, 55, 75, 95]" :key="x" class="leaf" :class="x === KEYX[k - 1] && onR(5 - k)" v-bind="box(x, 24 + (k - 1) * 36)" />
          </g>
          <path class="tri" :class="onR(1)" d="M65 103L58 114H72Z" />
        </svg>
        <p>{{ txt('tree.hypertree') }}</p><p class="sz">{{ sizes[1] ?? ' ' }}</p>
      </div>
    </div>
  </div>
</template>
