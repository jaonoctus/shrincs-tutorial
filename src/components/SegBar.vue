<script setup>
import { fmt } from '../crypto/hash.js'
// parts: [[label, bytes, colorClass]]; scale = bytes that fill the full width
defineProps({ title: String, total: Number, parts: Array, scale: Number })
</script>

<template>
  <div class="barrow">
    <h3>{{ title }}<span>{{ fmt(total) }} B</span></h3>
    <div class="segbar" :style="{ width: Math.max(4, total / scale * 100) + '%' }">
      <b v-for="p in parts" :key="p[0]" :class="p[2]" :style="{ flex: p[1] + ' 0 0' }" :title="p[0] + ': ' + fmt(p[1]) + ' B'"></b>
    </div>
    <div class="seglist">
      <span v-for="p in parts" :key="p[0]"><i :class="p[2]"></i>{{ p[0] }} {{ fmt(p[1]) }} B</span>
    </div>
  </div>
</template>
