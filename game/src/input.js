// Rimba Corsair: keyboard and mouse. Keeps the raw device state in one place
// so the world only ever reads a plain input object: turn, sail, fire, side.
export function createInput() {
  return {
    keys: new Set(),
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    clicked: false,
    anyKey: false,
  };
}

export function attachInput(input, canvas) {
  const down = (event) => {
    input.keys.add(event.code);
    input.anyKey = true;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
  };
  const up = (event) => input.keys.delete(event.code);
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', () => input.keys.clear());
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = event.clientX - rect.left;
    input.mouseY = event.clientY - rect.top;
  });
  canvas.addEventListener('mousedown', (event) => {
    input.mouseDown = true;
    input.clicked = true;
    const rect = canvas.getBoundingClientRect();
    input.mouseX = event.clientX - rect.left;
    input.mouseY = event.clientY - rect.top;
  });
  window.addEventListener('mouseup', () => { input.mouseDown = false; });
  return () => {
    window.removeEventListener('keydown', down);
    window.removeEventListener('keyup', up);
  };
}

/**
 * Read the current control state. `aimSide` is +1 when the mouse sits to the
 * starboard side of the ship's heading and -1 to port, so a click fires the
 * broadside the player is looking at.
 */
export function readControls(input, playerAngle, mouseWorldX, mouseWorldY, playerX, playerY) {
  const keys = input.keys;
  const turn = (keys.has('ArrowLeft') || keys.has('KeyA') ? -1 : 0)
    + (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0);
  const sail = (keys.has('ArrowUp') || keys.has('KeyW') ? 1 : 0)
    + (keys.has('ArrowDown') || keys.has('KeyS') ? -1 : 0);
  const aimDx = mouseWorldX - playerX;
  const aimDy = mouseWorldY - playerY;
  const aimAngle = Math.atan2(aimDy, aimDx);
  const side = Math.sin(aimAngle - playerAngle) >= 0 ? 1 : -1;
  const fire = keys.has('Space') || input.clicked;
  return { turn, sail, fire, fireSide: side, aimAngle };
}
