// Keeps the screen on while the site is open and in front, so a phone does not go dark in the middle of a long
// animation. The browser lets go of the lock whenever the page is hidden, so it is asked for again each time the page
// comes back, and once more on the first tap or key in case the browser wanted one first. Where it is not supported
// (or not allowed: it needs https or localhost, and some phones refuse it on low battery) nothing happens.
let lock = null
async function keepOn() {
  if (!('wakeLock' in navigator) || document.visibilityState !== 'visible' || (lock && !lock.released)) return
  try { lock = await navigator.wakeLock.request('screen') } catch { lock = null }
}
keepOn()
document.addEventListener('visibilitychange', keepOn)
for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, keepOn, { once: true })
