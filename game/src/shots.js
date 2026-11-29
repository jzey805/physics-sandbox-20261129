// Topple Yard — staged screenshot scenes. Each shot builds one
// scene from the game's own builders, steps the physics a fixed
// number of fixed steps with a fixed seed, paints twice and sets
// window.__shotReady. Nothing here uses the clock or Math.random,
// so a shot renders byte-identical every time.
import { GAP_LEFT, GAP_RIGHT, GROUND_Y, STEP } from './config.js';
import { BEAM_BREAK_STRAIN, BOX_BREAK_STRAIN } from './config.js';

function stepN(physics, world, n) {
  for (let i = 0; i < n; i++) {
    physics.step(STEP, { beam: BEAM_BREAK_STRAIN, box: BOX_BREAK_STRAIN });
    world.update();
  }
}

function buildBridge(world, physics, cartX, singleSpan) {
  world.presetBridge(cartX);
  // A bridge of beams across the gap. The truss goes UNDER the
  // deck, so the cart has a clear road over it: deck segments on
  // top, a V and a post underneath. Beams share joints, so the
  // truss holds together instead of sagging apart.
  // singleSpan: one deck beam end to end instead of four short
  // ones. The cart's wheels catch on the joints between short
  // deck beams and pitch the cart forward, so a shot that needs
  // the cart level mid-bridge uses one long deck beam (it looks
  // the same: the beams are collinear).
  const y = GROUND_Y - 4;
  if (singleSpan) {
    world.addBeam(GAP_LEFT, y, GAP_RIGHT, y);
  } else {
    const xs = [GAP_LEFT, 580, 640, 700, GAP_RIGHT];
    for (let i = 0; i < xs.length - 1; i++) {
      world.addBeam(xs[i], y, xs[i + 1], y);
    }
  }
  world.addBeam(580, y, 640, y + 36);
  world.addBeam(700, y, 640, y + 36);
  world.addBeam(640, y, 640, y + 36);
}

// Drive the whole cart (chassis + both wheels) right: shift every
// cart particle's previous position, so the verlet velocity is real
// and nothing is torn apart.
function driveCart(physics, speed) {
  for (const body of physics.bodies) {
    if (body.kind !== 'cart' && body.kind !== 'wheel') continue;
    for (const p of body.particles) p.px -= speed;
  }
}

export function stageShot(name, world, physics) {
  if (name === 'cover') {
    // The cover: a bridge mid-explosion. A blast under the deck
    // buckles it upward and throws the cart into the air above
    // the river, with a boulder falling in from above. The cart
    // starts on the deck (not the cliff) so the blast, not the
    // cliff-to-deck step, is what launches it.
    buildBridge(world, physics, 560);
    driveCart(physics, 2.2);
    world.addBall(640, 420, 34);
    world.addBall(880, 300, 22);
    physics.explode(640, 790, 200, 30);
    stepN(physics, world, 25);
    world.state.message = 'TOPPLE YARD — build it, drop it, break it.';
    return;
  }
  if (name === 'bridge') {
    // The cart crossing a finished bridge, level and mid-span.
    // The cart starts on the deck (not the cliff): driving off
    // the cliff edge pitches it forward, and the joints between
    // short deck beams catch the wheels, so this shot uses one
    // long deck beam and a cart that starts on it.
    buildBridge(world, physics, 560, true);
    driveCart(physics, 2.2);
    stepN(physics, world, 40);
    world.state.message = 'The bridge held — the cart is crossing!';
    return;
  }
  if (name === 'tower') {
    // A crate tower, eight high on the left cliff, with a boulder
    // balanced on top — four crates above the yellow line. The
    // tower stands at x=500, clear of the message strip. Crates
    // are stacked touching, not overlapping: each next crate sits
    // exactly on the one below, and the ball starts just above
    // the top crate instead of inside it.
    world.presetTower();
    for (let i = 0; i < 7; i++) {
      world.addBox(500 + (i % 2 === 0 ? 2 : -2), GROUND_Y - 71 - i * 48, 46);
    }
    world.addBall(500, GROUND_Y - 71 - 6 * 48 - 51, 26);
    stepN(physics, world, 20);
    world.state.message = 'TOWER BUILT! 4 crates above the line.';
    return;
  }
  if (name === 'domino') {
    // The domino row mid-fall, boulder rolling in from the left.
    world.presetDomino();
    const ball = physics.bodies.find((b) => b.kind === 'ball');
    if (ball) {
      for (const p of ball.particles) { p.px -= 30; }
    }
    stepN(physics, world, 180);
    // The short message matters: a long one covers the fallen
    // dominoes, which lie flat on the ground at the bottom left.
    world.state.message = world.state.dominoDown >= 5
      ? 'ALL 5 DOMINOES DOWN!'
      : 'Roll the boulder — knock all 5 gold dominoes down.';
    return;
  }
  // Unknown shot: the bridge preset, settled.
  world.presetBridge();
  stepN(physics, world, 20);
}
