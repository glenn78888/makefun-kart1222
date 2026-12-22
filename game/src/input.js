// Unified keyboard & mouse input controller (WASD/Arrows drive, Shift/Space drift, E/Click use item, optional mouse steer & UI clicks).

export function createInputController(canvas, onButtonClick) {
  const keys = new Set();
  let driftPressedPrev = false;
  let useItemQueued = false;
  let restartQueued = false;
  let mouseDownLeft = false;
  let mouseDownRight = false;
  let mouseSteerX = 0;
  let mouseActive = false;
  let uiButtons = [];

  function toCanvasCoords(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / Math.max(1, rect.width)) * canvas.width,
      y: ((event.clientY - rect.top) / Math.max(1, rect.height)) * canvas.height,
    };
  }

  window.addEventListener('keydown', (e) => {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      e.preventDefault();
    }
    keys.add(code);
    if (code === 'KeyE' || code === 'KeyF' || code === 'Enter') {
      useItemQueued = true;
    }
    if (code === 'KeyR') {
      restartQueued = true;
    }
  });

  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
  });

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  canvas.addEventListener('pointerdown', (e) => {
    const pos = toCanvasCoords(e);
    for (const btn of uiButtons) {
      if (pos.x >= btn.x && pos.x <= btn.x + btn.w && pos.y >= btn.y && pos.y <= btn.y + btn.h) {
        if (onButtonClick) onButtonClick(btn.id);
        return;
      }
    }
    if (e.button === 2) {
      mouseDownRight = true;
    } else {
      mouseDownLeft = true;
      mouseActive = true;
      useItemQueued = true;
    }
  });

  window.addEventListener('pointerup', (e) => {
    if (e.button === 2) mouseDownRight = false;
    else mouseDownLeft = false;
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!mouseDownLeft) return;
    const pos = toCanvasCoords(e);
    mouseSteerX = Math.max(-1, Math.min(1, ((pos.x / canvas.width) - 0.5) * 2.4));
  });

  return {
    setButtons(list) {
      uiButtons = list || [];
    },
    consumeRestart() {
      const val = restartQueued;
      restartQueued = false;
      return val;
    },
    sample() {
      const left = keys.has('KeyA') || keys.has('ArrowLeft');
      const right = keys.has('KeyD') || keys.has('ArrowRight');
      const up = keys.has('KeyW') || keys.has('ArrowUp');
      const down = keys.has('KeyS') || keys.has('ArrowDown');
      const drift = keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('Space') || mouseDownRight;

      let steer = (right ? 1 : 0) - (left ? 1 : 0);
      if (steer === 0 && mouseDownLeft && mouseActive) {
        steer = mouseSteerX;
      }

      const driftJustPressed = drift && !driftPressedPrev;
      driftPressedPrev = drift;

      const useItem = useItemQueued;
      useItemQueued = false;

      return {
        throttle: up || mouseDownLeft ? 1 : 0,
        brake: down ? 1 : 0,
        steer,
        drift,
        driftJustPressed,
        useItem,
      };
    },
  };
}
