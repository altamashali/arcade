// iOS Safari ignores touch-action on anything that isn't clickable, so a double
// tap on text or a canvas still zooms or scrolls to it. Cancel the tap there,
// but not on controls, which need it to click. Pointer events still fire, and
// scrolling and pinch zoom still work.
document.addEventListener('touchend', (event) => {
  if (event.cancelable && !event.target.closest('a, button, label')) event.preventDefault();
}, { passive: false });
