// Topple Yard — the world: what the player builds, the three
// challenges, and the presets that stage them. Builders make bodies
// out of the physics core's particles and constraints.
import { GAP_LEFT, GAP_RIGHT, GROUND_Y, MAX_PARTS, TOWER_LINE_Y } from './config.js';
import { createBody, createConstraint, createParticle } from './physics.js';

export function createWorld(physics, random) {
  const state = {
    parts: 0,
    brokenBeams: 0,
    maxLoad: 0,
    challenge: 'bridge',
    cartSent: false,
    cartResult: '',
    towerCount: 0,
    dominoDown: 0,
    dominoTotal: 5,
    message: '',
    // Juice: score and celebration pop, plus visual-only debris.
    // Debris is not physics (no bodies, no network): wood chips
    // that fly out when a beam snaps, then fall and fade.
    score: 0,
    pop: '',
    popStep: -9999,
    step: 0,
    won: false,
    debris: [],
  };
  const targets = [];

  // Wood chips from a snapped beam. Fixed velocity offsets, no
  // Math.random, so a staged shot renders byte-identical.
  const DEBRIS_V = [
    [-3.2, -5.5], [3.4, -5.0], [-2.0, -3.2], [2.2, -3.6],
    [-4.4, -1.6], [4.6, -1.8], [-1.2, -6.4], [1.4, -6.0],
  ];
  function spawnDebris(x, y) {
    for (const [vx, vy] of DEBRIS_V) {
      state.debris.push({ x, y, vx, vy, life: 45, size: 5, rot: 0, vr: 0.2 });
    }
    if (state.debris.length > 120) state.debris.splice(0, state.debris.length - 120);
  }

  function countParts() {
    state.parts = physics.bodies.length;
    return state.parts;
  }

  // A joint reuses a small particle already sitting at (x, y) —
  // a beam end, a box corner or an anchor — so beams that meet at
  // a point are actually joined there, instead of two free
  // particles crossing at the same spot. Balls and wheels (big
  // round particles) are never joints.
  function joint(x, y) {
    for (const p of physics.particles) {
      if (p.radius > 4) continue;
      if (Math.hypot(p.x - x, p.y - y) < 10) return p;
    }
    return physics.addParticle(createParticle(x, y, 3, 1));
  }

  function addBeam(x1, y1, x2, y2) {
    if (countParts() >= MAX_PARTS) return null;
    const a = joint(x1, y1);
    const b = joint(x2, y2);
    if (a === b) return null;
    const c = physics.addConstraint(createConstraint(a, b, 'beam'));
    const body = physics.addBody(createBody('beam', [a, b], [c], '#b07a3e'));
    body.x1 = x1; body.y1 = y1; body.x2 = x2; body.y2 = y2;
    countParts();
    return body;
  }

  function addBox(cx, cy, size, invMass) {
    if (countParts() >= MAX_PARTS) return null;
    const h = size / 2;
    const m = invMass ?? 1;
    // Corners first (render draws the quad from these), then one
    // midpoint per edge. A stacked crate then rests on three
    // points per edge instead of two corners that slip sideways
    // off each other — without them, no crate stack stays up.
    const pts = [
      createParticle(cx - h, cy - h, 4, m),
      createParticle(cx + h, cy - h, 4, m),
      createParticle(cx + h, cy + h, 4, m),
      createParticle(cx - h, cy + h, 4, m),
      createParticle(cx, cy - h, 4, m),
      createParticle(cx + h, cy, 4, m),
      createParticle(cx, cy + h, 4, m),
      createParticle(cx - h, cy, 4, m),
    ];
    pts.forEach((p) => physics.addParticle(p));
    const cons = [];
    const link = (i, j, kind) => {
      const c = physics.addConstraint(createConstraint(pts[i], pts[j], kind));
      cons.push(c);
    };
    link(0, 4, 'box'); link(4, 1, 'box'); link(1, 5, 'box'); link(5, 2, 'box');
    link(2, 6, 'box'); link(6, 3, 'box'); link(3, 7, 'box'); link(7, 0, 'box');
    link(0, 2, 'box'); link(1, 3, 'box');
    const body = physics.addBody(createBody('box', pts, cons, '#c98f4e'));
    body.size = size; body.cx = cx; body.cy = cy;
    countParts();
    return body;
  }

  // A domino: a tall thin gold slab (20 wide, 60 tall) that tips
  // over when shoved at the top, and knocks the next one down.
  // A square crate just slides; a domino falls, which is the
  // whole point of the challenge.
  function addDomino(x, y) {
    if (countParts() >= MAX_PARTS) return null;
    const hw = 10, hh = 30;
    const pts = [
      createParticle(x - hw, y - hh, 4, 0.5, 0.7),
      createParticle(x + hw, y - hh, 4, 0.5, 0.7),
      createParticle(x + hw, y + hh, 4, 0.5, 0.7),
      createParticle(x - hw, y + hh, 4, 0.5, 0.7),
      createParticle(x, y - hh, 4, 0.5, 0.7),
      createParticle(x + hw, y, 4, 0.5, 0.7),
      createParticle(x, y + hh, 4, 0.5, 0.7),
      createParticle(x - hw, y, 4, 0.5, 0.7),
    ];
    pts.forEach((p) => physics.addParticle(p));
    const cons = [];
    const link = (i, j, kind) => {
      const c = physics.addConstraint(createConstraint(pts[i], pts[j], kind));
      cons.push(c);
    };
    link(0, 4, 'box'); link(4, 1, 'box'); link(1, 5, 'box'); link(5, 2, 'box');
    link(2, 6, 'box'); link(6, 3, 'box'); link(3, 7, 'box'); link(7, 0, 'box');
    link(0, 2, 'box'); link(1, 3, 'box');
    const body = physics.addBody(createBody('domino', pts, cons, '#e8b93e'));
    body.cx = x; body.cy = y;
    targets.push(body);
    countParts();
    return body;
  }

  function addBall(x, y, radius, invMass) {
    if (countParts() >= MAX_PARTS) return null;
    const p = physics.addParticle(createParticle(x, y, radius, invMass ?? 0.4));
    const body = physics.addBody(createBody('ball', [p], [], '#5b6b7a'));
    body.radius = radius;
    countParts();
    return body;
  }

  function addWheel(x, y, radius) {
    if (countParts() >= MAX_PARTS) return null;
    const p = physics.addParticle(createParticle(x, y, radius, 0.7));
    const body = physics.addBody(createBody('wheel', [p], [], '#2e3440'));
    body.radius = radius;
    countParts();
    return body;
  }

  function addRope(x1, y1, x2, y2) {
    if (countParts() >= MAX_PARTS) return null;
    const segs = Math.max(3, Math.round(Math.hypot(x2 - x1, y2 - y1) / 22));
    const pts = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      pts.push(physics.addParticle(createParticle(
        x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, 2, 1,
      )));
    }
    const cons = [];
    for (let i = 0; i < segs; i++) {
      cons.push(physics.addConstraint(createConstraint(pts[i], pts[i + 1], 'rope')));
    }
    const body = physics.addBody(createBody('rope', pts, cons, '#8a6d3b'));
    countParts();
    return body;
  }

  function addCart(x, y) {
    // A little cart: chassis box + two wheels, axles as constraints.
    const chassis = addBox(x, y - 18, 64);
    if (!chassis) return null;
    const w1 = addWheel(x - 22, y + 8, 14);
    const w2 = addWheel(x + 22, y + 8, 14);
    const c1 = physics.addConstraint(createConstraint(chassis.particles[2], w1.particles[0], 'box'));
    const c2 = physics.addConstraint(createConstraint(chassis.particles[3], w2.particles[0], 'box'));
    chassis.constraints.push(c1, c2);
    chassis.kind = 'cart';
    chassis.color = '#d64545';
    state.cartSent = false;
    state.cartResult = '';
    return chassis;
  }

  function reset() {
    physics.clear();
    targets.length = 0;
    state.brokenBeams = 0;
    state.maxLoad = 0;
    state.cartSent = false;
    state.cartResult = '';
    state.towerCount = 0;
    state.dominoDown = 0;
    state.message = '';
    state.pop = '';
    state.won = false;
    state.debris.length = 0;
    // Score keeps accumulating across challenges in a session.
    // Static ground: left cliff, right cliff, river bed (low, so a
    // dropped cart sinks and the failure is visible).
    physics.solids.length = 0;
    physics.solids.push({ x: -40, y: GROUND_Y, w: GAP_LEFT + 40, h: 120 });
    physics.solids.push({ x: GAP_RIGHT, y: GROUND_Y, w: 1280 - GAP_RIGHT + 40, h: 120 });
    physics.solids.push({ x: GAP_LEFT, y: GROUND_Y + 46, w: GAP_RIGHT - GAP_LEFT, h: 80 });
  }

  function presetBridge(cartX) {
    reset();
    // Two anchor posts at the cliff edges, for beams to snap to.
    const a = physics.addParticle(createParticle(GAP_LEFT - 6, GROUND_Y - 4, 3, 0));
    const b = physics.addParticle(createParticle(GAP_RIGHT + 6, GROUND_Y - 4, 3, 0));
    a.pinned = true; b.pinned = true;
    physics.addBody(createBody('anchor', [a], [], '#888888'));
    physics.addBody(createBody('anchor', [b], [], '#888888'));
    addCart(cartX ?? 330, GROUND_Y - 22);
    state.challenge = 'bridge';
    state.message = 'Build a bridge across the river, then press SEND CART.';
  }

  function presetTower() {
    reset();
    // A starter crate on the left cliff, so the tower stands on grass.
    addBox(500, GROUND_Y - 24, 48);
    state.challenge = 'tower';
    state.message = 'Stack 8 crates — get 4 above the yellow line.';
  }

  function presetDomino() {
    reset();
    // The row stands on the left cliff, the boulder starts on the
    // same cliff — the river is between the cliffs, so a row on the
    // far side could never be reached by rolling.
    for (let i = 0; i < 5; i++) {
      addDomino(220 + i * 45, GROUND_Y - 30);
    }
    // The boulder keeps rolling once it starts (a heavy boulder on
    // a slight downhill): each step it gains a little rightward
    // speed, so it plows through the row instead of stopping dead
    // against the first slab — a rolling ball in this engine loses
    // its whole throw to contact friction in a few steps.
    const boulder = addBall(120, GROUND_Y - 60, 44, 2.5);
    if (boulder) boulder.isBoulder = true;
    state.challenge = 'domino';
    state.message = 'Roll the boulder into the row. Knock all 5 gold dominoes down.';
  }

  function update() {
    state.step++;
    // Debris: visual only — fall, fade, and drop out.
    for (let i = state.debris.length - 1; i >= 0; i--) {
      const d = state.debris[i];
      d.vy += 0.27;
      d.x += d.vx;
      d.y += d.vy;
      d.rot += d.vr;
      d.life--;
      if (d.life <= 0 || d.y > 840) state.debris.splice(i, 1);
    }
    // Challenge progress, recomputed every frame from the world.
    if (state.challenge === 'tower') {
      let n = 0;
      for (const body of physics.bodies) {
        if (body.kind !== 'box') continue;
        const cy = body.particles.reduce((s, p) => s + p.y, 0) / body.particles.length;
        if (cy < TOWER_LINE_Y) n++;
      }
      state.towerCount = n;
      if (n >= 4) state.message = 'TOWER BUILT! 4 crates above the line.';
    }
    if (state.challenge === 'domino') {
      // The preset boulder keeps rolling: a little rightward speed
      // each step, up to what ground friction takes away.
      for (const body of physics.bodies) {
        if (body.kind === 'ball' && body.isBoulder) {
          for (const p of body.particles) p.px -= 0.2;
        }
      }
      let down = 0;
      for (const body of targets) {
        const cx = body.particles.reduce((s, p) => s + p.x, 0) / body.particles.length;
        const cy = body.particles.reduce((s, p) => s + p.y, 0) / body.particles.length;
        // Tilt of the top edge: standing is ~0, fallen is ~90°.
        const tilt = Math.abs(Math.atan2(
          body.particles[1].y - body.particles[0].y,
          body.particles[1].x - body.particles[0].x,
        ));
        if (tilt > 0.5 || Math.abs(cx - (220 + targets.indexOf(body) * 45)) > 45 || cy > GROUND_Y - 20) down++;
      }
      state.dominoDown = down;
      if (down >= 5) state.message = 'ALL 5 DOMINOES DOWN!';
    }
    if (state.challenge === 'bridge' && state.cartSent) {
      const cart = physics.bodies.find((b) => b.kind === 'cart');
      if (cart) {
        const cx = cart.particles.reduce((s, p) => s + p.x, 0) / cart.particles.length;
        const cy = cart.particles.reduce((s, p) => s + p.y, 0) / cart.particles.length;
        if (cx > GAP_RIGHT + 60 && cy < GROUND_Y + 10) {
          state.cartResult = 'CART CROSSED! The bridge held.';
          state.message = state.cartResult;
        } else if (cy > GROUND_Y + 40) {
          state.cartResult = 'The cart fell in the river. Build stronger.';
          state.message = state.cartResult;
        }
      }
    }
    // First win of this challenge: +100 score and a big pop.
    // The win messages are the ones the challenges set above.
    if (!state.won && /TOWER BUILT|ALL 5 DOMINOES|CART CROSSED/.test(state.message)) {
      state.won = true;
      state.score += 100;
      state.pop = state.message;
      state.popStep = state.step;
    }
    // Heaviest beam load seen, for the score line.
    let load = 0;
    for (const c of physics.constraints) {
      if (c.kind === 'beam' && c.alive) load = Math.max(load, c.strain);
    }
    state.maxLoad = Math.max(state.maxLoad, load);
  }

  return {
    state, targets,
    addBeam, addBox, addBall, addWheel, addRope, addCart,
    reset, presetBridge, presetTower, presetDomino, update, countParts,
    spawnDebris,
  };
}
