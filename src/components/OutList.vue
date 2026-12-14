<script setup>
// rows: [{ k: label, v: value, size: bytes label }]
defineProps({ rows: Array })
</script>

<template>
  <dl class="out">
    <template v-for="r in rows" :key="r.k">
      <dt>{{ r.k }}</dt>
      <dd class="v">{{ r.v }}</dd>
      <dd class="s">{{ r.size }}</dd>
    </template>
  </dl>
</template>
