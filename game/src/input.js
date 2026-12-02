// Keyboard and mouse, translated into the one input shape the world
// understands: a move vector, an aim point, firing, and a dash pulse.
// WASD or arrows move, the mouse aims, holding the mouse button or Space
// fires, Shift or the right mouse button dashes.
import { FIELD } from './config.js';

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const mouse = { x: FIELD.width / 2, y: FIELD.height / 3, down: false, rightDown: false };
  let dashQueued = false;
  let usedMouse = false;

  function toField(event) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * FIELD.width;
    mouse.y = ((event.clientY - rect.top) / rect.height) * FIELD.height;
  }

  window.addEventListener('keydown', (event) => {
    const code = event.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) event.preventDefault();
    if (!keys.has(code)) pressed.add(code);
    keys.add(code);
    if (code === 'ShiftLeft' || code === 'ShiftRight') dashQueued = true;
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => {
    keys.clear();
    mouse.down = false;
    mouse.rightDown = false;
  });
  canvas.addEventListener('mousemove', (event) => {
    usedMouse = true;
    toField(event);
  });
  canvas.addEventListener('mousedown', (event) => {
    toField(event);
    if (event.button === 0) mouse.down = true;
    if (event.button === 2) {
      mouse.rightDown = true;
      dashQueued = true;
    }
  });
  window.addEventListener('mouseup', (event) => {
    if (event.button === 0) mouse.down = false;
    if (event.button === 2) mouse.rightDown = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  /** True once per physical press of `code`; used for Enter, R, P, M. */
  function consumePressed(code) {
    if (!pressed.has(code)) return false;
    pressed.delete(code);
    return true;
  }

  /** The input for the next simulation step; consumes the dash pulse. */
  function read(player) {
    let moveX = 0;
    let moveY = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) moveX -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) moveX += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) moveY -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) moveY += 1;
    let aimX = mouse.x;
    let aimY = mouse.y;
    if (!usedMouse && player) {
      aimX = player.x + (moveX || 0) * 120;
      aimY = player.y + (moveY || -1) * 120;
    }
    const input = {
      moveX,
      moveY,
      aimX,
      aimY,
      firing: mouse.down || keys.has('Space'),
      dash: dashQueued,
    };
    dashQueued = false;
    return input;
  }

  return { read, consumePressed, mouse, keys };
}
