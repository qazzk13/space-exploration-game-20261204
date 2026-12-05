// Far Reach — keyboard state.
//
// The game loop polls this once per frame rather than reacting to events,
// which keeps the physics step simple and makes a held key and a tapped
// key equally easy to read. Two sets are kept: `down`, the keys held right
// now, and `pressed`, edge-triggered taps since the last frame — the loop
// drains `pressed` each frame so a quick tap between frames is never lost.

const GAME_CODES = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'KeyE', 'KeyR', 'ShiftLeft', 'ShiftRight', 'Space',
]);

export class Input {
  constructor(target = window) {
    this.target = target;
    this.down = new Set();
    this.pressed = new Set();
    this.onKeyDown = (event) => {
      if (GAME_CODES.has(event.code)) event.preventDefault();
      if (!event.repeat) this.pressed.add(event.code);
      this.down.add(event.code);
    };
    this.onKeyUp = (event) => {
      this.down.delete(event.code);
    };
    this.onBlur = () => {
      // A key released while the window is unfocused never fires keyup;
      // forget everything rather than leave the ship burning forever.
      this.down.clear();
      this.pressed.clear();
    };
    target.addEventListener('keydown', this.onKeyDown);
    target.addEventListener('keyup', this.onKeyUp);
    target.addEventListener('blur', this.onBlur);
  }

  dispose() {
    this.target.removeEventListener('keydown', this.onKeyDown);
    this.target.removeEventListener('keyup', this.onKeyUp);
    this.target.removeEventListener('blur', this.onBlur);
  }

  held(...codes) {
    return codes.some((code) => this.down.has(code));
  }

  // The thrust direction the player is asking for: x and y each in
  // {-1, 0, 1}. WASD and the arrow keys both count.
  axis() {
    const x = (this.held('KeyD', 'ArrowRight') ? 1 : 0)
      - (this.held('KeyA', 'ArrowLeft') ? 1 : 0);
    const y = (this.held('KeyS', 'ArrowDown') ? 1 : 0)
      - (this.held('KeyW', 'ArrowUp') ? 1 : 0);
    return { x, y };
  }

  get boost() {
    return this.held('ShiftLeft', 'ShiftRight');
  }

  get survey() {
    return this.held('KeyE');
  }

  // True once per physical press of the given code. Call at most once per
  // frame per code; the tap is consumed either way at endOfFrame.
  tapped(code) {
    return this.pressed.has(code);
  }

  anyTap() {
    return this.pressed.size > 0;
  }

  endOfFrame() {
    this.pressed.clear();
  }
}
