// Kopi Kart — Grand Prix Warung: keyboard and mouse input.
// One job: turn keys and clicks into a drive ({throttle, steer, useItem})
// and one-shot actions (confirm, pause, restart). Nothing here moves a kart.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;

/** Keys that drive the kart; both arrows and WASD work. */
const KEYS = {
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  item: ['Space'],
  confirm: ['Enter', 'Space'],
  pause: ['KeyP', 'Escape'],
  restart: ['KeyR'],
  mute: ['KeyM'],
};

export function createInput(canvas) {
  const held = new Set();
  let actions = 0;
  let itemPressed = false;
  let clicked = false;

  function onKeyDown(event) {
    if (KEYS.up.includes(event.code) || KEYS.down.includes(event.code)
      || KEYS.left.includes(event.code) || KEYS.right.includes(event.code)
      || KEYS.item.includes(event.code)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    held.add(event.code);
    if (KEYS.item.includes(event.code)) itemPressed = true;
    if (KEYS.confirm.includes(event.code)) actions |= ACTION_CONFIRM;
    if (KEYS.pause.includes(event.code)) actions |= ACTION_PAUSE;
    if (KEYS.restart.includes(event.code)) actions |= ACTION_RESTART;
  }
  function onKeyUp(event) {
    held.delete(event.code);
  }
  function onClick() {
    clicked = true;
    actions |= ACTION_CONFIRM;
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onClick);

  const has = (names) => names.some((code) => held.has(code));

  return {
    /** Current drive state; `useItem` is true only on the frame Space was pressed. */
    drive() {
      const drive = {
        throttle: has(KEYS.up) ? 1 : has(KEYS.down) ? -1 : 0,
        steer: has(KEYS.left) ? -1 : has(KEYS.right) ? 1 : 0,
        useItem: itemPressed,
      };
      itemPressed = false;
      return drive;
    },
    /** One-shot actions since the last call (confirm / pause / restart). */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** True once when the canvas was clicked since the last call. */
    takeClick() {
      const taken = clicked;
      clicked = false;
      return taken;
    },
    /** Mute key held? The main loop polls this once a frame. */
    mutePressed() {
      return has(KEYS.mute);
    },
  };
}
