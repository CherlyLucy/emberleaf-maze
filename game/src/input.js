// Keyboard and mouse. Held keys become a movement vector each frame;
// one-shot keys (dash, pause, restart, mute, confirm) are queued as
// actions the main loop drains. Mouse clicks are reported in stage
// coordinates so click-to-walk and buttons share one path.

const KEY_DIRS = {
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
};

const KEY_ACTIONS = {
  Space: 'dash', ShiftLeft: 'dash', ShiftRight: 'dash',
  KeyP: 'pause', Escape: 'pause',
  KeyR: 'restart', KeyM: 'mute', Enter: 'confirm',
  Digit1: 'garden1', Digit2: 'garden2', Digit3: 'garden3',
};

export class Input {
  constructor(canvas, stage) {
    this.held = new Set();
    this.actions = [];
    this.clicks = [];
    this.mouse = { x: -999, y: -999, down: false };
    this.onFirstInput = null;

    window.addEventListener('keydown', (event) => {
      if (KEY_DIRS[event.code] || event.code === 'Space') event.preventDefault();
      if (!event.repeat) {
        const action = KEY_ACTIONS[event.code];
        if (action) this.actions.push(action);
      }
      this.held.add(event.code);
      this.poke();
    });
    window.addEventListener('keyup', (event) => this.held.delete(event.code));
    window.addEventListener('blur', () => this.held.clear());

    const toStage = (event) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((event.clientX - rect.left) / rect.width) * stage.width,
        y: ((event.clientY - rect.top) / rect.height) * stage.height,
      };
    };
    canvas.addEventListener('pointermove', (event) => {
      this.mouse = { ...toStage(event), down: this.mouse.down };
    });
    canvas.addEventListener('pointerdown', (event) => {
      const pos = toStage(event);
      this.mouse = { ...pos, down: true };
      this.clicks.push(pos);
      this.poke();
    });
    window.addEventListener('pointerup', () => {
      this.mouse.down = false;
    });
  }

  poke() {
    if (this.onFirstInput) {
      const fn = this.onFirstInput;
      this.onFirstInput = null;
      fn();
    }
  }

  vector() {
    let x = 0;
    let y = 0;
    for (const code of this.held) {
      const dir = KEY_DIRS[code];
      if (dir) {
        x += dir[0];
        y += dir[1];
      }
    }
    return { x, y };
  }

  drainActions() {
    const out = this.actions;
    this.actions = [];
    return out;
  }

  drainClicks() {
    const out = this.clicks;
    this.clicks = [];
    return out;
  }
}
