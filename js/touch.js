// iOS Safari can still double-tap zoom on a canvas with touch-action: none, so
// cancel the browser's own touch handling there. Pointer events still fire.
for (const screen of document.querySelectorAll('.screen')) {
  screen.addEventListener('touchstart', (event) => event.preventDefault(), { passive: false });
}
