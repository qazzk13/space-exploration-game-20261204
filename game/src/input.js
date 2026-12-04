// Keyboard state. The game reads this each frame instead of handling
// events, which keeps the controls feeling smooth.

const held = new Set();

const WATCHED = new Set([
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE', 'Space', 'ShiftLeft', 'ShiftRight',
]);

addEventListener('keydown', (ev) => {
  if (WATCHED.has(ev.code)) ev.preventDefault();
  held.add(ev.code);
});
addEventListener('keyup', (ev) => {
  held.delete(ev.code);
});
addEventListener('blur', () => held.clear());

export function down(...codes) {
  return codes.some((c) => held.has(c));
}

export function axis() {
  const x = (down('ArrowRight', 'KeyD') ? 1 : 0) - (down('ArrowLeft', 'KeyA') ? 1 : 0);
  const y = (down('ArrowDown', 'KeyS') ? 1 : 0) - (down('ArrowUp', 'KeyW') ? 1 : 0);
  return { x, y };
}
