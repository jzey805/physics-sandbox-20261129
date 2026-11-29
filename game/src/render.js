// Topple Yard — the renderer: sky, cliffs and river, then every
// body, with beams coloured by how much strain they carry.
import { GAP_LEFT, GAP_RIGHT, GROUND_Y, TOWER_LINE_Y, WORLD_H, WORLD_W } from './config.js';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function drawBackground() {
    const sky = ctx.createLinearGradient(0, 0, 0, WORLD_H);
    sky.addColorStop(0, '#7ec8e3');
    sky.addColorStop(0.7, '#cfeef7');
    sky.addColorStop(1, '#f7e8c8');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    // Sun and clouds.
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath(); ctx.arc(1120, 90, 42, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (const [cx, cy, s] of [[220, 110, 1], [520, 70, 0.7], [880, 150, 0.85]]) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, 70 * s, 20 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 40 * s, cy + 8, 50 * s, 16 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Hills, cliffs and the river in the gap.
    ctx.fillStyle = '#8fce6e';
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    ctx.lineTo(GAP_LEFT, GROUND_Y);
    ctx.lineTo(GAP_LEFT, WORLD_H);
    ctx.lineTo(0, WORLD_H);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(GAP_RIGHT, GROUND_Y);
    ctx.lineTo(WORLD_W, GROUND_Y);
    ctx.lineTo(WORLD_W, WORLD_H);
    ctx.lineTo(GAP_RIGHT, WORLD_H);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5b8c4a';
    ctx.fillRect(0, GROUND_Y - 6, GAP_LEFT, 10);
    ctx.fillRect(GAP_RIGHT, GROUND_Y - 6, WORLD_W - GAP_RIGHT, 10);
    ctx.fillStyle = '#4a90d9';
    ctx.fillRect(GAP_LEFT, GROUND_Y, GAP_RIGHT - GAP_LEFT, WORLD_H - GROUND_Y);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fillRect(GAP_LEFT + 20, GROUND_Y + 18, 60, 4);
    ctx.fillRect(GAP_LEFT + 120, GROUND_Y + 34, 80, 4);
    // Tower target line.
    ctx.strokeStyle = '#e8b93e';
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 8]);
    ctx.beginPath(); ctx.moveTo(60, TOWER_LINE_Y); ctx.lineTo(1220, TOWER_LINE_Y); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#8a6d1a';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText('TOWER LINE — stack crates above here', 70, TOWER_LINE_Y - 10);
  }

  function strainColor(strain) {
    // Wood brown -> amber -> red as a beam nears breaking.
    if (strain < 0.05) return '#b07a3e';
    if (strain < 0.10) return '#c98a2e';
    return '#d6452e';
  }

  function drawBody(body) {
    if (body.kind === 'anchor') {
      const p = body.particles[0];
      ctx.fillStyle = '#6b6b6b';
      ctx.beginPath(); ctx.arc(p.x, p.y, 8, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#4a4a4a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(p.x, p.y, 12, 0, Math.PI * 2); ctx.stroke();
      return;
    }
    if (body.kind === 'beam') {
      const [a, b] = body.particles;
      const c = body.constraints[0];
      const strain = c && c.alive ? c.strain : 0;
      ctx.strokeStyle = strainColor(strain);
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      return;
    }
    if (body.kind === 'rope') {
      ctx.strokeStyle = '#8a6d3b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      body.particles.forEach((p, i) => {
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.stroke();
      return;
    }
    if (body.kind === 'ball') {
      const p = body.particles[0];
      const g = ctx.createRadialGradient(p.x - 8, p.y - 10, 4, p.x, p.y, body.radius);
      g.addColorStop(0, '#8b9aa8');
      g.addColorStop(1, '#3d4a57');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(p.x, p.y, body.radius, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.arc(p.x - 8, p.y - 10, body.radius * 0.35, 0, Math.PI * 2); ctx.fill();
      return;
    }
    if (body.kind === 'wheel') {
      const p = body.particles[0];
      ctx.fillStyle = '#2e3440';
      ctx.beginPath(); ctx.arc(p.x, p.y, body.radius, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#d8dee9'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(p.x, p.y, body.radius * 0.55, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#d8dee9';
      ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
      return;
    }
    // Box / target / cart chassis: polygon through its particles.
    const pts = body.particles.slice(0, 4);
    ctx.fillStyle = body.color;
    ctx.beginPath();
    pts.forEach((p, i) => {
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y); ctx.lineTo(pts[2].x, pts[2].y);
    ctx.moveTo(pts[1].x, pts[1].y); ctx.lineTo(pts[3].x, pts[3].y);
    ctx.stroke();
    if (body.kind === 'target') {
      const cx = pts.reduce((s, p) => s + p.x, 0) / 4;
      const cy = pts.reduce((s, p) => s + p.y, 0) / 4;
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 22px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('★', cx, cy + 8);
      ctx.textAlign = 'left';
    }
    if (body.kind === 'cart') {
      const cx = pts.reduce((s, p) => s + p.x, 0) / 4;
      const cy = pts.reduce((s, p) => s + p.y, 0) / 4;
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('CART', cx, cy + 5);
      ctx.textAlign = 'left';
    }
  }

  function draw(state, ghost, challenge) {
    drawBackground();
    for (const body of state.bodies) drawBody(body);
    // Debris: wood chips from snapped beams, fading as they fall.
    if (state.debris) {
      for (const d of state.debris) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, d.life / 45);
        ctx.translate(d.x, d.y);
        ctx.rotate(d.rot);
        ctx.fillStyle = '#8a5a2a';
        ctx.fillRect(-d.size / 2, -d.size / 4, d.size, d.size / 2);
        ctx.restore();
      }
    }
    // Win pop: big centred text for 3 seconds after a win.
    if (state.pop && state.step - state.popStep < 180) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - (state.step - state.popStep - 120) / 60);
      ctx.fillStyle = '#ffe27a';
      ctx.strokeStyle = 'rgba(20,30,40,0.8)';
      ctx.lineWidth = 6;
      ctx.font = 'bold 40px sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeText(state.pop, 640, 280);
      ctx.fillText(state.pop, 640, 280);
      ctx.restore();
      ctx.textAlign = 'left';
    }
    // Drag ghost: what the beam / plank / rope will become.
    if (ghost && ghost.active) {
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 6]);
      ctx.beginPath(); ctx.moveTo(ghost.x1, ghost.y1); ctx.lineTo(ghost.x2, ghost.y2); ctx.stroke();
      ctx.setLineDash([]);
    }
    // Score strip, bottom left.
    ctx.fillStyle = 'rgba(20,30,40,0.72)';
    ctx.fillRect(12, WORLD_H - 52, 560, 40);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(
      `Score: ${state.score ?? 0}   Parts: ${state.parts}   Broken beams: ${state.brokenBeams}   Max beam load: ${Math.round(state.maxLoad * 100)}%   Challenge: ${challenge}`,
      24, WORLD_H - 26,
    );
    if (state.message) {
      // Bottom, above the score strip: the toolbar covers the top.
      ctx.fillStyle = 'rgba(20,30,40,0.72)';
      const w = Math.min(900, 24 + state.message.length * 9);
      ctx.fillRect(12, WORLD_H - 96, w, 34);
      ctx.fillStyle = '#ffe27a';
      ctx.font = 'bold 17px sans-serif';
      ctx.fillText(state.message, 24, WORLD_H - 73);
    }
  }

  return { draw };
}
