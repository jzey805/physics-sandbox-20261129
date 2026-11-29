// Topple Yard — boot and the one loop. Input is read every frame,
// the world advances in fixed 1/60 s steps, and the renderer paints
// what is there. ?shot=name (&seed=N) stages that scene instead of
// running the loop, paints it twice and sets window.__shotReady.
// ?challenge=bridge|tower|domino picks the starting challenge.
import { BEAM_BREAK_STRAIN, BOX_BREAK_STRAIN, GAP_LEFT, GAP_RIGHT, GRAVITY_EARTH, GRAVITY_MOON, GROUND_Y, STEP } from './config.js';
import { createRandom } from './random.js';
import { createPhysics } from './physics.js';
import { createWorld } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, TOOLS, createInput } from './input.js';
import { createRenderer } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 7;
const challengeParam = params.get('challenge');

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const physics = createPhysics();
const world = createWorld(physics, createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();
let paused = false;
let ghost = { active: false, x1: 0, y1: 0, x2: 0, y2: 0 };

function view() {
  return {
    bodies: physics.bodies,
    parts: world.state.parts,
    brokenBeams: world.state.brokenBeams,
    maxLoad: world.state.maxLoad,
    message: world.state.message,
    score: world.state.score,
    pop: world.state.pop,
    popStep: world.state.popStep,
    step: world.state.step,
    debris: world.state.debris,
  };
}

function announce(message) {
  status.textContent = message;
}

function snapToParticle(x, y) {
  const p = physics.particleNear(x, y, 26);
  return p ? { x: p.x, y: p.y, particle: p } : { x, y, particle: null };
}

function handleTool(event, tool, x, y, startX, startY) {
  if (event === 'tool') return;
  if (event === 'down') {
    if (tool === 'grab') {
      const p = physics.particleNear(x, y, 34);
      input.grabbed = p;
      return;
    }
    if (tool === 'erase') {
      const body = physics.bodyAt(x, y);
      if (body && body.kind !== 'anchor') {
        physics.removeBody(body);
        world.countParts();
        audio.pop();
      }
      return;
    }
    if (tool === 'boom') {
      physics.explode(x, y, 170, 26);
      audio.crack();
      return;
    }
    if (tool === 'ball') { world.addBall(x, y, 26); audio.pop(); return; }
    if (tool === 'box') { world.addBox(x, y, 46); audio.pop(); return; }
    if (tool === 'wheel') { world.addWheel(x, y, 20); audio.pop(); return; }
    // beam / plank / rope: start a drag.
    ghost.active = true;
    ghost.x1 = x; ghost.y1 = y; ghost.x2 = x; ghost.y2 = y;
    return;
  }
  if (event === 'move') {
    if (tool === 'grab' && input.grabbed) {
      const p = input.grabbed;
      p.x = x; p.y = y; p.px = x; p.py = y;
      return;
    }
    if (ghost.active) { ghost.x2 = x; ghost.y2 = y; }
    return;
  }
  if (event === 'up') {
    if (tool === 'grab') { input.grabbed = null; return; }
    if (!ghost.active) return;
    ghost.active = false;
    const a = snapToParticle(startX, startY);
    const b = snapToParticle(x, y);
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len < 24) return;
    if (tool === 'beam') {
      // Beams are fresh parts: two beams crossing simply overlap
      // and collide as separate parts, the sandbox's honest behaviour.
      world.addBeam(a.x, a.y, b.x, b.y);
      audio.pop();
    } else if (tool === 'plank') {
      // A plank is a box stretched along the drag: build it as a
      // short beam plus a box at its midpoint for weight.
      world.addBeam(a.x, a.y, b.x, b.y);
      world.addBox((a.x + b.x) / 2, (a.y + b.y) / 2, Math.min(64, len * 0.6));
      audio.pop();
    } else if (tool === 'rope') {
      world.addRope(a.x, a.y, b.x, b.y);
      audio.pop();
    }
  }
}

const input = createInput(canvas, handleTool);

function bindToolbar() {
  const bar = document.getElementById('toolbar');
  if (!bar) return;
  bar.addEventListener('click', (event) => {
    const btn = event.target.closest('button');
    if (!btn) return;
    const action = btn.dataset.action;
    const tool = btn.dataset.tool;
    if (tool) {
      input.setTool(tool);
      document.querySelectorAll('#toolbar [data-tool]').forEach((b) => {
        b.classList.toggle('active', b === btn);
      });
      announce(`Tool: ${tool}.`);
      return;
    }
    if (action === 'play') { paused = false; announce('Playing.'); }
    if (action === 'pause') { paused = true; announce('Paused.'); }
    if (action === 'clear') {
      world.presetBridge();
      announce('Cleared. Bridge challenge ready.');
    }
    if (action === 'cart') {
      const cart = physics.bodies.find((b) => b.kind === 'cart');
      if (cart && !world.state.cartSent) {
        world.state.cartSent = true;
        // Drive the whole cart: chassis and both wheels together,
        // or the axles tear the cart apart.
        for (const body of physics.bodies) {
          if (body.kind !== 'cart' && body.kind !== 'wheel') continue;
          for (const p of body.particles) p.px -= 2.4;
        }
        announce('Cart sent!');
      }
    }
    if (action === 'sound') {
      const on = audio.toggle();
      btn.textContent = on ? '🔊 Sound on' : '🔇 Sound off';
    }
    if (action === 'gravity') {
      const moon = physics.gravity === GRAVITY_EARTH;
      physics.setGravity(moon ? GRAVITY_MOON : GRAVITY_EARTH);
      btn.textContent = moon ? '🌙 Moon gravity' : '🌍 Earth gravity';
      announce(moon ? 'Moon gravity.' : 'Earth gravity.');
    }
    if (action && action.startsWith('challenge-')) {
      const name = action.slice('challenge-'.length);
      if (name === 'bridge') world.presetBridge();
      if (name === 'tower') world.presetTower();
      if (name === 'domino') world.presetDomino();
      announce(world.state.message);
    }
  });
}

function runShot(name) {
  // Staged shots hide the help box: it would cover the river.
  const help = document.getElementById('help');
  if (help) help.style.display = 'none';
  stageShot(name, world, physics);
  let painted = 0;
  function paint() {
    renderer.draw(view(), ghost, world.state.challenge);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else {
      window.__shotReady = true;
      // Debug handle for scripted checks (tower count, domino down).
      window.__debug = { world, physics };
    }
  }
  requestAnimationFrame(paint);
}

function runGame() {
  bindToolbar();
  if (challengeParam === 'tower') world.presetTower();
  else if (challengeParam === 'domino') world.presetDomino();
  else world.presetBridge();
  announce('Topple Yard. Pick a tool, build, then press Space to pause.');
  // Debug handle for scripted checks.
  window.__debug = { world, physics };

  let accumulator = 0;
  let last = performance.now();
  let lastBroken = 0;
  let lastWin = '';

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    if (actions & ACTION_PAUSE) { paused = !paused; announce(paused ? 'Paused.' : 'Playing.'); }
    if (actions & ACTION_CONFIRM && paused) { paused = false; announce('Playing.'); }
    if (!paused) {
      while (accumulator >= STEP) {
        const events = physics.step(STEP, { beam: BEAM_BREAK_STRAIN, box: BOX_BREAK_STRAIN });
        if (events.broken.length > 0) {
          world.state.brokenBeams += events.broken.length;
          // Wood chips fly out of every snapped beam.
          for (const c of events.broken) {
            if (c.kind === 'beam') {
              world.spawnDebris((c.a.x + c.b.x) / 2, (c.a.y + c.b.y) / 2);
            }
          }
          audio.crack();
        }
        world.update();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    if (world.state.brokenBeams !== lastBroken) {
      lastBroken = world.state.brokenBeams;
      announce(`A beam snapped! ${lastBroken} broken.`);
    }
    if (world.state.message !== lastWin && /BUILT|CROSSED|ALL 5/.test(world.state.message)) {
      lastWin = world.state.message;
      audio.win();
      announce(world.state.message);
    }
    renderer.draw(view(), ghost, world.state.challenge);
  }
  requestAnimationFrame(frame);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) paused = true;
  });
}

if (shot) runShot(shot);
else runGame();
