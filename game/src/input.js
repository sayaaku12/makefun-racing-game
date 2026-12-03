// Input: keyboard (arrows/WASD, Space boost, P/Esc pause, R restart, Enter start)
// and mouse clicks on the canvas (title buttons, car select, restart).
// One job: read the hardware, hand the game a clean state object.
export function createInput(canvas) {
  const keys = new Set();
  const pressedQueue = [];
  const clicks = [];
  const down = (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    // Queue the press: a quick tap must survive until the next frame reads it,
    // even if the key is already up again by then.
    if (!keys.has(e.code)) pressedQueue.push(e.code);
    keys.add(e.code);
  };
  const up = (e) => keys.delete(e.code);
  const click = (e) => {
    const rect = canvas.getBoundingClientRect();
    clicks.push({ x: (e.clientX - rect.left) * (canvas.width / rect.width), y: (e.clientY - rect.top) * (canvas.height / rect.height) });
  };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  canvas.addEventListener('click', click);

  const held = (...codes) => codes.some((c) => keys.has(c));

  return {
    /** The player's drive input this frame: throttle -1..1, steer -1..1, boost. */
    drive() {
      const throttle = held('ArrowUp', 'KeyW') ? 1 : held('ArrowDown', 'KeyS') ? -1 : 0;
      const steer = held('ArrowLeft', 'KeyA') ? -1 : held('ArrowRight', 'KeyD') ? 1 : 0;
      return { throttle, steer, boost: keys.has('Space') };
    },
    /** True once when `code` was pressed since the last call; consumes the press. */
    pressed(code) {
      const i = pressedQueue.indexOf(code);
      if (i === -1) return false;
      pressedQueue.splice(i, 1);
      return true;
    },
    isDown(code) {
      return keys.has(code);
    },
    /** Clicks since the last call, in canvas coordinates; consumes them. */
    takeClicks() {
      return clicks.splice(0, clicks.length);
    },
  };
}
