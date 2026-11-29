// Topple Yard — the physics core: Verlet particles, distance
// constraints (beams, box edges, ropes), and collisions against the
// static ground, cliffs and each other. No library, no network.
import { CONSTRAINT_ITERATIONS, GRAVITY_EARTH } from './config.js';

export function createParticle(x, y, radius, invMass, grip) {
  // grip is how much sideways velocity survives one step of ground
  // contact: 0.98 is a normal slide, 0.7 grips hard, 0.995 rolls.
  return { x, y, px: x, py: y, radius, invMass, pinned: false, id: 0, grip: grip ?? 0.98 };
}

export function createConstraint(a, b, kind) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return {
    a, b, kind,
    rest: Math.hypot(dx, dy),
    strain: 0,
    alive: true,
    broken: false,
  };
}

/** A body is a named group of particles + constraints, drawn as one part. */
export function createBody(kind, particles, constraints, color) {
  return { kind, particles, constraints, color, id: 0 };
}

export function createPhysics() {
  const particles = [];
  const constraints = [];
  const bodies = [];
  let nextId = 1;
  let gravity = GRAVITY_EARTH;
  // Static solid rectangles the particles collide with: {x, y, w, h}
  const solids = [];
  const events = { broken: [], thuds: [] };

  function addParticle(p) {
    p.id = nextId++;
    particles.push(p);
    return p;
  }

  function addConstraint(c) {
    constraints.push(c);
    return c;
  }

  function addBody(body) {
    body.id = nextId++;
    bodies.push(body);
    return body;
  }

  function removeBody(body) {
    for (const p of body.particles) {
      const i = particles.indexOf(p);
      if (i >= 0) particles.splice(i, 1);
    }
    for (const c of body.constraints) {
      const i = constraints.indexOf(c);
      if (i >= 0) constraints.splice(i, 1);
    }
    const i = bodies.indexOf(body);
    if (i >= 0) bodies.splice(i, 1);
  }

  function bodyAt(x, y) {
    for (let i = bodies.length - 1; i >= 0; i--) {
      const body = bodies[i];
      for (const p of body.particles) {
        if (Math.hypot(p.x - x, p.y - y) < Math.max(26, p.radius + 10)) return body;
      }
    }
    return null;
  }

  function particleNear(x, y, maxDist) {
    let best = null;
    let bestD = maxDist;
    for (const p of particles) {
      if (p.pinned) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  function integrate(dt) {
    const g = gravity * dt * dt;
    for (const p of particles) {
      if (p.pinned || p.invMass === 0) continue;
      let vx = (p.x - p.px) * 0.995;
      let vy = (p.y - p.py) * 0.995;
      // Settle: a nearly-still particle is at rest, not creeping.
      // Zero a tiny velocity instead of letting the solver's
      // per-step bias accumulate it into a slow lean. Fast objects
      // (boulder, cart, a falling ball) are far above this
      // threshold, and a dragged particle is moved by position,
      // not velocity, so neither is affected.
      if (vx * vx + vy * vy < 0.0225) { vx = 0; vy = 0; }
      p.px = p.x;
      p.py = p.y;
      p.x += vx;
      p.y += vy + g;
    }
  }

  function satisfyConstraints(breakStrain) {
    for (let iter = 0; iter < CONSTRAINT_ITERATIONS; iter++) {
      for (const c of constraints) {
        if (!c.alive) continue;
        const dx = c.b.x - c.a.x;
        const dy = c.b.y - c.a.y;
        const dist = Math.hypot(dx, dy) || 0.0001;
        const diff = (dist - c.rest) / dist;
        c.strain = Math.abs(diff);
        // Ropes only pull, never push: slack rope does nothing.
        if (c.kind === 'rope' && dist < c.rest * 1.02) continue;
        const w = c.a.invMass + c.b.invMass;
        if (w === 0) continue;
        const wa = c.a.invMass / w;
        const wb = c.b.invMass / w;
        c.a.x += dx * diff * wa;
        c.a.y += dy * diff * wa;
        c.b.x -= dx * diff * wb;
        c.b.y -= dy * diff * wb;
      }
    }
    // Break overloaded beams after the solve, once per step.
    for (const c of constraints) {
      if (!c.alive || c.kind === 'rope') continue;
      const limit = c.kind === 'beam' ? breakStrain.beam : breakStrain.box;
      if (c.strain > limit) {
        c.alive = false;
        c.broken = true;
        events.broken.push(c);
      }
    }
  }

  function collideSolids() {
    for (const p of particles) {
      if (p.invMass === 0) continue;
      for (const s of solids) {
        const nx = Math.max(s.x, Math.min(p.x, s.x + s.w));
        const ny = Math.max(s.y, Math.min(p.y, s.y + s.h));
        const dx = p.x - nx;
        const dy = p.y - ny;
        const d = Math.hypot(dx, dy);
        const r = p.radius || 2;
        if (d < r) {
          if (d > 0.001) {
            p.x = nx + (dx / d) * r;
            p.y = ny + (dy / d) * r;
          } else {
            p.y = s.y - r;
          }
          // Friction: a sideways loss on contact, sized by the
          // particle's grip. Too much and wheels never roll; too
          // little and crates slide. Dominoes grip hard (0.7) so
          // a push tips them instead of sliding them along.
          const f = p.grip ?? 0.98;
          p.px = p.x - (p.x - p.px) * f;
        }
      }
    }
  }

  function collideParticles() {
    for (let i = 0; i < particles.length; i++) {
      const a = particles[i];
      for (let j = i + 1; j < particles.length; j++) {
        const b = particles[j];
        if (a.radius <= 2 || b.radius <= 2) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const min = a.radius + b.radius;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min || d2 === 0) continue;
        const d = Math.sqrt(d2);
        const push = (min - d) / d * 0.5;
        const wa = a.invMass / (a.invMass + b.invMass || 1);
        const wb = 1 - wa;
        a.x -= dx * push * wa * 2;
        a.y -= dy * push * wa * 2;
        b.x += dx * push * wb * 2;
        b.y += dy * push * wb * 2;
        // Friction: take a small bite out of the sideways slide
        // between the two particles, or stacked crates slip off
        // each other. Keep it small: at 0.25 a rolling ball lost
        // its whole throw in two steps against the first crate.
        const nx = dx / d;
        const ny = dy / d;
        const rvx = (a.x - a.px) - (b.x - b.px);
        const rvy = (a.y - a.py) - (b.y - b.py);
        const tx = -ny;
        const ty = nx;
        const tv = (rvx * tx + rvy * ty) * 0.06;
        a.px += tx * tv;
        a.py += ty * tv;
        b.px -= tx * tv;
        b.py -= ty * tv;
      }
    }
  }

  // Box edges as segments. A crate is a hollow frame of particles,
  // so another part can slip between two corner particles and sink
  // into it. These segment checks make each box edge solid: any
  // free particle that comes within its own radius + 2 of an edge
  // is pushed back out. That is what lets crates stack at all.
  // (Only the free particle moves; the box feels the load through
  // the ordinary particle contacts at its corners and midpoints.)
  const BOX_EDGE_ORDER = [0, 4, 1, 5, 2, 6, 3, 7];
  function collideSegments() {
    const wheelParticles = new Set();
    for (const b of bodies) if (b.kind === 'wheel') for (const p of b.particles) wheelParticles.add(p);
    for (const body of bodies) {
      if (body.kind !== 'box' && body.kind !== 'target' && body.kind !== 'domino' && body.kind !== 'cart') continue;
      const pts = body.particles;
      if (pts.length < 8) continue;
      for (let e = 0; e < 8; e++) {
        const a = pts[BOX_EDGE_ORDER[e]];
        const b = pts[BOX_EDGE_ORDER[(e + 1) % 8]];
        const ex = b.x - a.x;
        const ey = b.y - a.y;
        const len2 = ex * ex + ey * ey || 0.0001;
        for (const p of particles) {
          if (p.radius <= 2) continue;
          if (pts.includes(p)) continue;
          if (body.kind === 'cart' && wheelParticles.has(p)) continue;
          let t = ((p.x - a.x) * ex + (p.y - a.y) * ey) / len2;
          t = t < 0 ? 0 : t > 1 ? 1 : t;
          const qx = a.x + ex * t;
          const qy = a.y + ey * t;
          const dx = p.x - qx;
          const dy = p.y - qy;
          const min = p.radius + 2;
          const d2 = dx * dx + dy * dy;
          if (d2 >= min * min || d2 === 0) continue;
          const d = Math.sqrt(d2);
          const push = (min - d) / d;
          // The edge pushes back too, or the wall absorbs every bit
          // of velocity and a rolling ball can never shove a crate:
          // the free particle moves out half the overlap and each
          // end of the edge moves the other way a quarter.
          // (Killing the particle's velocity into the edge instead
          // made the edge a perfect absorber — the ball stopped dead
          // against the first domino crate.)
          if (a.invMass === 0 && b.invMass === 0) {
            p.x += dx * push;
            p.y += dy * push;
          } else {
            p.x += dx * push * 0.5;
            p.y += dy * push * 0.5;
            a.x -= dx * push * 0.25;
            a.y -= dy * push * 0.25;
            b.x -= dx * push * 0.25;
            b.y -= dy * push * 0.25;
          }
        }
      }
    }
  }

  function explode(x, y, radius, power) {
    for (const p of particles) {
      if (p.invMass === 0) continue;
      const dx = p.x - x;
      const dy = p.y - y;
      const d = Math.hypot(dx, dy);
      if (d < radius && d > 1) {
        const f = (1 - d / radius) * power;
        p.px -= (dx / d) * f;
        p.py -= (dy / d) * f;
      }
    }
  }

  function step(dt, breakStrain) {
    events.broken.length = 0;
    events.thuds.length = 0;
    integrate(dt);
    satisfyConstraints(breakStrain);
    collideSolids();
    collideParticles();
    collideSegments();
    return events;
  }

  function clear() {
    particles.length = 0;
    constraints.length = 0;
    bodies.length = 0;
  }

  return {
    particles, constraints, bodies, solids, events,
    get gravity() { return gravity; },
    setGravity(v) { gravity = v; },
    addParticle, addConstraint, addBody, removeBody,
    bodyAt, particleNear, explode, step, clear,
  };
}
