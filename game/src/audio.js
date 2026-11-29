// Topple Yard — tiny synthesised sounds. Web Audio only, no files,
// nothing plays until the player does something.
export function createAudio() {
  let ctx = null;
  let enabled = true;
  let lastThud = 0;

  function ensure() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function blip(freq, dur, type, gain) {
    if (!enabled) return;
    const ac = ensure();
    if (!ac) return;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + dur);
  }

  function thud(strength) {
    const now = performance.now();
    if (now - lastThud < 90) return;
    lastThud = now;
    blip(70 + strength * 40, 0.12, 'sine', 0.12 + strength * 0.1);
  }

  function crack() {
    blip(320, 0.08, 'square', 0.08);
    blip(180, 0.14, 'square', 0.06);
  }

  function pop() {
    blip(520, 0.07, 'triangle', 0.08);
  }

  function win() {
    [523, 659, 784].forEach((f, i) => {
      setTimeout(() => blip(f, 0.18, 'triangle', 0.1), i * 110);
    });
  }

  return {
    thud, crack, pop, win,
    get enabled() { return enabled; },
    toggle() { enabled = !enabled; return enabled; },
  };
}
