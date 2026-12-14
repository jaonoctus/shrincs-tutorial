import { ref, watchEffect } from 'vue'

// Dark unless the reader has chosen light before. index.html applies a saved choice before the first paint.
const saved = (() => { try { return localStorage.getItem('theme') } catch { return null } })()
export const theme = ref(saved === 'light' ? 'light' : 'dark')
watchEffect(() => {
  document.documentElement.dataset.theme = theme.value
  try { localStorage.setItem('theme', theme.value) } catch { /* private mode: the choice lasts for this visit only */ }
})
export const flipTheme = () => { theme.value = theme.value === 'dark' ? 'light' : 'dark' }
