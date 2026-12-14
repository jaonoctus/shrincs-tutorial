<script setup>
// A call being evaluated in place: fn(arg ‖ arg). Its arguments are the slots values get carried into.
defineProps({ c: Object, sep: { type: String, default: ' ‖ ' }, bare: Boolean }) // bare: the arguments only, no fn( )
</script>

<template><template v-if="!bare">{{ c.fn }}(</template><template v-for="(x, j) in c.args" :key="j"><span class="calcslot">{{ x }}</span><template v-if="j < c.args.length - 1">{{ sep }}</template></template><template v-if="!bare">)</template></template>
