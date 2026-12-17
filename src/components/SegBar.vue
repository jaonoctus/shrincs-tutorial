<script setup>
import { fmt } from '../crypto/hash.js'
import { txt } from '../text/index.js'
const size = n => txt('common.bytes', { n: fmt(n) })
// parts: [[label, bytes, colorClass]]; scale = bytes that fill the full width
defineProps({ title: String, total: Number, parts: Array, scale: Number })
</script>

<template>
  <div class="barrow">
    <h3>{{ title }}<span>{{ size(total) }}</span></h3>
    <div class="segbar" :style="{ width: Math.max(4, total / scale * 100) + '%' }">
      <b v-for="p in parts" :key="p[0]" :class="p[2]" :style="{ flex: p[1] + ' 0 0' }" :title="txt('common.partTitle', { name: p[0], size: size(p[1]) })"></b>
    </div>
    <div class="seglist">
      <span v-for="p in parts" :key="p[0]"><i :class="p[2]"></i>{{ txt('common.part', { name: p[0], size: size(p[1]) }) }}</span>
    </div>
  </div>
</template>
