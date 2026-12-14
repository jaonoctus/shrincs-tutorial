import { reactive } from 'vue'

// Set to false to let the reader move between pages freely, without finishing each one first.
export const GATED = false

// Which pages the reader has gone through to the end. The pager only offers the next page once this one is in here.
// Kept in the browser, so a reader who comes back later can still move between the pages already finished.
const KEY = 'finished'
const saved = (() => { try { return JSON.parse(localStorage.getItem(KEY)) ?? {} } catch { return {} } })()
export const finished = reactive(saved)
// The pages gone through to the end since the site was loaded (not kept): their button to the next page stands out.
export const ended = reactive({})
export function finish(id, point = true) { // point: false opens the next page without making its button stand out yet
  if (point) ended[id] = true
  if (finished[id]) return
  finished[id] = true
  try { localStorage.setItem(KEY, JSON.stringify(finished)) } catch { /* private mode: it lasts for this visit only */ }
}
