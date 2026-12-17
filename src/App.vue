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
import { guide } from './guide.js'
import ThemeToggle from './components/ThemeToggle.vue'
import Spotlight from './components/Spotlight.vue'
import ExpertToggle from './components/ExpertToggle.vue'
import GameOver from './components/GameOver.vue'
import { startTransition } from './transition.js'
import Guide from './components/Guide.vue'
import { freeScroll } from './scrolllock.js'
import { finished, ended, GATED } from './progress.js'
import { expert } from './nav.js'
import { txt } from './text/index.js'
import Txt from './components/Txt.js'

// For now the walk ends here: this page has no button to the next one.
const END = 'fors'

// One page per entry. The route is the plain URL hash (#lamport), so every page has its own link.
const PAGES = [
  { id: 'numbers', n: '', is: Numbers },
  { id: 'hash', n: '', is: Hash },
  { id: 'message', n: '0', is: Message, msg: true },
  { id: 'lamport', n: '1', is: Lamport, msg: true, parts: true },
  { id: 'winternitz', n: '2', is: Winternitz, msg: true, parts: true },
  { id: 'wotsc', n: '3', is: WotsC, msg: true },
  { id: 'merkle', n: '4', is: Xmss, msg: true, parts: true },
  { id: 'fors', n: '5', is: Fors, msg: true },
  { id: 'hypertree', n: '6', is: Slh, msg: true, parts: true },
  { id: 'shrincs', n: '7', is: Shrincs, msg: true },
  { id: 'bitcoin', n: '8', is: Taproot },
  { id: 'sizes', n: '', is: Sizes },
]
// A page can have parts (its intro, then the full scheme...). Each part has its own link, #lamport/key-pair,
// so it can be bookmarked or skipped to. The pager always goes to a page's first part.
const fromHash = () => { const [h, part = ''] = location.hash.slice(1).split('/'); return PAGES.some(p => p.id === h) ? [h, part] : ['home', ''] }
const route = ref(fromHash()[0]), part = ref(fromHash()[1])
const link = id => '#' + id
const label = id => txt(`site.pages.${id}`)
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

// where the links of the footer's sentences go
const away = (href, rel = 'noopener') => ({ is: 'a', href, target: '_blank', rel })
const LINKS = {
  reference: away('https://github.com/SHRINCS/shrincs-bip/blob/main/SHRINCS.md'),
  licence: away('https://creativecommons.org/licenses/by/4.0/', 'noopener license'),
  author: away('https://jaonoctus.dev'),
  source: away('https://github.com/jaonoctus/shrincs-tutorial'),
}

// The message is shared by every page while you move between them. It starts empty on every load.
const msg = ref('')
provide('msg', msg)
</script>

<template>
  <main v-if="route === 'home'" class="hero" :class="{ searching: intro }" @click="onPress">
    <h1>{{ txt('site.name') }}<span class="h1sub">{{ txt('site.tagline') }}</span></h1>
    <p class="by">
      <Txt k="site.sponsors" :tags="{ lead: {}, and: { class: 'amp' } }">
        <template #blockstream><a href="https://blockstream.com" target="_blank" rel="noopener"><img class="bs" :src="logo" :alt="txt('site.blockstream')" width="133" height="28"></a></template>
        <template #vinteum><a href="https://www.vinteum.org" target="_blank" rel="noopener"><img :src="vinteum" :alt="txt('site.vinteum')" width="120" height="22"></a></template>
      </Txt>
    </p>
    <p class="press">{{ txt('site.start') }}</p>
    <ThemeToggle />
    <Spotlight v-if="intro" @done="intro = false" />
  </main>

  <template v-else>
  <main class="wrap">
    <header class="top">
      <a class="ttl" href="#"><b>{{ txt('site.name') }}</b><span>{{ txt('site.tagline') }}</span></a>
      <ThemeToggle />
    </header>

    <Transition name="page" mode="out-in">
      <KeepAlive>
        <component :is="page.is" :key="page.id" v-bind="{ ...(page.msg ? { msg } : {}), ...(page.parts ? { part } : {}) }" />
      </KeepAlive>
    </Transition>

    <div class="pager" :class="{ waiting: guide.stage }">
      <a v-if="at > 0" class="btn px" :href="link(PAGES[at - 1].id)">{{ txt('site.previous', { page: label(PAGES[at - 1].id) }) }}</a>
      <a v-else class="btn px" href="#">{{ txt('site.previous', { page: label('home') }) }}</a>
      <template v-if="at < PAGES.length - 1 && page.id !== END">
        <a v-if="!GATED || finished[page.id]" class="btn px" :class="{ 'on go': ended[page.id] }" :href="link(PAGES[at + 1].id)">{{ txt('site.next', { page: label(PAGES[at + 1].id) }) }}</a>
        <button v-else type="button" class="btn px" disabled>{{ txt('site.next', { page: label(PAGES[at + 1].id) }) }}</button>
      </template>
    </div>

    <ExpertToggle v-if="expert.shown" />
    <footer>
      <p class="pby">
        <Txt k="site.sponsors" :tags="{ lead: {}, and: { class: 'amp' } }">
          <template #blockstream><a href="https://blockstream.com" target="_blank" rel="noopener"><img :src="logo" :alt="txt('site.blockstream')" width="95" height="20"></a></template>
          <template #vinteum><a href="https://www.vinteum.org" target="_blank" rel="noopener"><img :src="vinteum" :alt="txt('site.vinteum')" width="87" height="16"></a></template>
        </Txt>
      </p>
      <p><Txt k="site.reference" :tags="{ link: LINKS.reference }" /></p>
      <p><Txt k="site.licence" :tags="{ ...LINKS, love: { is: 'b', class: 'love' } }" /></p>
    </footer>
  </main>
  <Guide />
  </template>
  <GameOver />
</template>
