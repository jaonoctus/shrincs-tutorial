<script setup>
import { ref, computed, provide, nextTick, onMounted, onBeforeUnmount, watch } from 'vue'
import Numbers from './schemes/Numbers.vue'
import Hash from './schemes/Hash.vue'
import Message from './schemes/Message.vue'
import Lamport from './schemes/Lamport.vue'
import Winternitz from './schemes/Winternitz.vue'
import WotsC from './schemes/WotsC.vue'
import Xmss from './schemes/Xmss.vue'
import Fors from './schemes/Fors.vue'
import Slh from './schemes/Slh.vue'
import Shrincs from './schemes/Shrincs.vue'
import Taproot from './schemes/Taproot.vue'
import Sizes from './schemes/Sizes.vue'
import logoOnDark from './assets/blockstream-on-dark.svg'
import logoOnLight from './assets/blockstream-on-light.svg'
import vinteumOnDark from './assets/vinteum-light.svg'
import vinteumOnLight from './assets/vinteum-dark.svg'
import { theme } from './theme.js'
import ThemeToggle from './components/ThemeToggle.vue'
import Spotlight from './components/Spotlight.vue'
import ExpertToggle from './components/ExpertToggle.vue'
import GameOver from './components/GameOver.vue'
import { startTransition } from './transition.js'
import Guide from './components/Guide.vue'
import { guide } from './guide.js'
import { freeScroll } from './scrolllock.js'
import { finished, ended, GATED } from './progress.js'
import { expert } from './nav.js'

// For now the walk ends here: this page has no button to the next one.
const END = 'fors'

// One page per entry. The route is the plain URL hash (#lamport), so every page has its own link.
const PAGES = [
  { id: 'numbers', n: '', label: 'Numbers', is: Numbers },
  { id: 'hash', n: '', label: 'Hash', is: Hash },
  { id: 'message', n: '0', label: 'Message', is: Message, msg: true },
  { id: 'lamport', n: '1', label: 'Lamport', is: Lamport, msg: true, parts: true },
  { id: 'winternitz', n: '2', label: 'Winternitz', is: Winternitz, msg: true, parts: true },
  { id: 'wotsc', n: '3', label: 'WOTS+C', is: WotsC, msg: true },
  { id: 'merkle', n: '4', label: 'Merkle', is: Xmss, msg: true, parts: true },
  { id: 'fors', n: '5', label: 'FORS', is: Fors, msg: true },
  { id: 'hypertree', n: '6', label: 'SLH-DSA', is: Slh, msg: true, parts: true },
  { id: 'shrincs', n: '7', label: 'SHRINCS', is: Shrincs, msg: true },
  { id: 'bitcoin', n: '8', label: 'Bitcoin', is: Taproot },
  { id: 'sizes', n: '', label: 'Sizes', is: Sizes },
]
// A page can have parts (its intro, then the full scheme...). Each part has its own link, #lamport/key-pair,
// so it can be bookmarked or skipped to. The pager always goes to a page's first part.
const fromHash = () => { const [h, part = ''] = location.hash.slice(1).split('/'); return PAGES.some(p => p.id === h) ? [h, part] : ['home', ''] }
const route = ref(fromHash()[0]), part = ref(fromHash()[1])
const link = id => '#' + id
// Start flashes "PRESS START", drops the home screen out and brings the first page up.
let starting = false
function begin() {
  if (starting) return
  starting = true
  startTransition(async () => {
    if (route.value === 'home') { // not if the address was changed meanwhile
      const moved = new Promise(r => addEventListener('hashchange', r, { once: true }))
      location.hash = 'numbers'
      await moved; await nextTick()
    }
    starting = false
  })
}
// The searchlight over the home screen, only when the site is opened there. The first key or click then only ends it.
const intro = ref(route.value === 'home' && !matchMedia('(prefers-reduced-motion: reduce)').matches)
// On the home screen any key or any click starts. Not a key held with Ctrl, Cmd or Alt (those are the browser's),
// not a bare modifier or Tab, and not while a control (the theme switch, the Vinteum link) has the focus or is clicked.
const onKey = e => {
  if (route.value !== 'home' || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return
  if (['Shift', 'Control', 'Alt', 'Meta', 'Tab', 'CapsLock', 'Escape'].includes(e.key) || e.target.closest?.('a, button')) return
  e.preventDefault()
  if (intro.value) { intro.value = false; return }
  begin()
}
const onPress = e => { if (e.button === 0 && !e.target.closest('a, button')) begin() }
// Blockstream's colour logo: the version for dark backgrounds on the dark theme, the one for light backgrounds on the light theme
const logo = computed(() => (theme.value === 'dark' ? logoOnDark : logoOnLight))
const vinteum = computed(() => (theme.value === 'dark' ? vinteumOnDark : vinteumOnLight))
const at = computed(() => PAGES.findIndex(p => p.id === route.value))
const page = computed(() => PAGES[at.value])
const onHash = () => { freeScroll(); [route.value, part.value] = fromHash(); nextTick(() => scrollTo(0, 0)) }
onMounted(() => {
  addEventListener('hashchange', onHash)
  addEventListener('keydown', onKey)
  // A page opened straight at #lamport would otherwise scroll past the header to the card with that id.
  const top = () => scrollTo(0, 0)
  top(); requestAnimationFrame(top); addEventListener('load', top, { once: true })
})
onBeforeUnmount(() => { removeEventListener('hashchange', onHash); removeEventListener('keydown', onKey) })

// The message is shared by every page while you move between them. It starts empty on every load.
const msg = ref('')
provide('msg', msg)
</script>

<template>
  <main v-if="route === 'home'" class="hero" :class="{ searching: intro }" @click="onPress">
    <h1>SHRINCS<span class="h1sub">one building block at a time</span></h1>
    <p class="by">
      <span>an educational project supported by</span>
      <a href="https://blockstream.com" target="_blank" rel="noopener"><img class="bs" :src="logo" alt="Blockstream" width="133" height="28"></a>
      <span class="amp">and</span>
      <a href="https://www.vinteum.org" target="_blank" rel="noopener"><img :src="vinteum" alt="Vinteum" width="120" height="22"></a>
    </p>
    <p class="press">PRESS START</p>
    <ThemeToggle />
    <Spotlight v-if="intro" @done="intro = false" />
  </main>

  <template v-else>
  <main class="wrap">
    <header class="top">
      <a class="ttl" href="#"><b>SHRINCS</b><span>one building block at a time</span></a>
      <ThemeToggle />
    </header>

    <Transition name="page" mode="out-in">
      <KeepAlive>
        <component :is="page.is" :key="page.id" v-bind="{ ...(page.msg ? { msg } : {}), ...(page.parts ? { part } : {}) }" />
      </KeepAlive>
    </Transition>

    <div class="pager" :class="{ waiting: guide.stage }">
      <a v-if="at > 0" class="btn px" :href="link(PAGES[at - 1].id)">← {{ PAGES[at - 1].label }}</a>
      <a v-else class="btn px" href="#">← Home</a>
      <template v-if="at < PAGES.length - 1 && page.id !== END">
        <a v-if="!GATED || finished[page.id]" class="btn px" :class="{ 'on go': ended[page.id] }" :href="link(PAGES[at + 1].id)">{{ PAGES[at + 1].label }} →</a>
        <button v-else type="button" class="btn px" disabled>{{ PAGES[at + 1].label }} →</button>
      </template>
    </div>

    <ExpertToggle v-if="expert.shown" />
    <footer>
      <p class="pby">
        <span>an educational project supported by</span>
        <a href="https://blockstream.com" target="_blank" rel="noopener"><img :src="logo" alt="Blockstream" width="95" height="20"></a>
        <span class="amp">and</span>
        <a href="https://www.vinteum.org" target="_blank" rel="noopener"><img :src="vinteum" alt="Vinteum" width="87" height="16"></a>
      </p>
      <p>Reference: <a href="https://github.com/SHRINCS/shrincs-bip/blob/main/SHRINCS.md" target="_blank" rel="noopener">SHRINCS specification</a>.</p>
      <p>
        This work is licensed under <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener license">CC BY 4.0</a>.
        by <a href="https://jaonoctus.dev" target="_blank" rel="noopener"><b>jaonoctus</b></a> with <b class="love">love</b> | <a href="https://github.com/jaonoctus/shrincs-tutorial" target="_blank" rel="noopener">Github</a>
      </p>
    </footer>
  </main>
  <Guide />
  </template>
  <GameOver />
</template>
