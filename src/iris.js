// A round hole in a dark canvas, drawn in square pixels: the searchlight on the home screen, and the circle that closes at "Game over".
const BLOCK = 8 // the size of its pixels
// How far the farthest corner of the window is from x, y: a hole that wide shows everything.
export const reach = (W, H, x, y) => Math.hypot(Math.max(x, W - x), Math.max(y, H - y)) + BLOCK
// The rows of the hole and their ends sit on a grid of square pixels around its centre.
export function hole(ctx, x, y, r) {
  const n = Math.ceil(r / BLOCK)
  for (let d = -n; d < n; d++) {
    const off = (d + .5) * BLOCK, half = Math.abs(off) < r ? Math.round(Math.sqrt(r * r - off * off) / BLOCK) * BLOCK : 0
    if (half) ctx.clearRect(Math.round(x - half), Math.round(y + d * BLOCK), 2 * half, BLOCK)
  }
}
