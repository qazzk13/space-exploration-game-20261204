// Everything drawn on the canvas: the sector, the ship, the HUD, the
// survey log, the minimap and the title / end screens.

import { VIEW_W, VIEW_H, WORLD_W, WORLD_H, SURVEY_RANGE, FUEL_CAP } from './config.js';
import { mulberry32, range } from './random.js';

const UI = "'Segoe UI', system-ui, sans-serif";
const DISPLAY = "Georgia, 'Times New Roman', serif";

// ---- cached layers -------------------------------------------------

let nebulaLayer = null;
let starTiles = null;

function buildLayers(world, seed) {
  nebulaLayer = document.createElement('canvas');
  nebulaLayer.width = WORLD_W;
  nebulaLayer.height = WORLD_H;
  const c = nebulaLayer.getContext('2d');
  c.fillStyle = '#05070d';
  c.fillRect(0, 0, WORLD_W, WORLD_H);
  for (const n of world.nebulae) {
    const grad = c.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
    grad.addColorStop(0, n.colour + 'aa');
    grad.addColorStop(1, n.colour + '00');
    c.fillStyle = grad;
    c.fillRect(n.x - n.r, n.y - n.r, n.r * 2, n.r * 2);
  }
  starTiles = [0.35, 0.7].map((p, i) => {
    const tile = document.createElement('canvas');
    tile.width = 512;
    tile.height = 512;
    const tc = tile.getContext('2d');
    const rng = mulberry32(seed * 31 + i * 977 + 7);
    const count = i === 0 ? 90 : 60;
    for (let s = 0; s < count; s++) {
      const a = range(rng, 0.35, 1);
      tc.fillStyle = `rgba(220,232,255,${a.toFixed(2)})`;
      tc.beginPath();
      tc.arc(range(rng, 0, 512), range(rng, 0, 512), range(rng, 0.6, i === 0 ? 1.3 : 1.9), 0, Math.PI * 2);
      tc.fill();
    }
    return { tile, p };
  });
}

export function resetLayers(world, seed) {
  buildLayers(world, seed);
}

// ---- small helpers ---------------------------------------------------

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(6, 12, 20, 0.66)';
  ctx.strokeStyle = 'rgba(140, 180, 220, 0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}

function wrap(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const next = line === '' ? w : line + ' ' + w;
    if (ctx.measureText(next).width > maxWidth && line !== '') {
      lines.push(line);
      line = w;
    } else {
      line = next;
    }
  }
  if (line !== '') lines.push(line);
  return lines;
}

function fmtTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

// ---- world pieces ----------------------------------------------------

function drawPlanet(ctx, p, cam, t) {
  const x = p.x - cam.x;
  const y = p.y - cam.y;
  if (x < -160 || y < -160 || x > VIEW_W + 160 || y > VIEW_H + 160) return;

  if (p.ring) {
    ctx.strokeStyle = 'rgba(230, 205, 245, 0.5)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(x, y, p.r * 1.75, p.r * 0.5, -0.35, 0, Math.PI * 2);
    ctx.stroke();
  }
  const grad = ctx.createRadialGradient(x - p.r * 0.35, y - p.r * 0.35, p.r * 0.2, x, y, p.r);
  grad.addColorStop(0, p.base);
  grad.addColorStop(1, p.shade);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, p.r, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, p.r, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
  for (const s of p.spots) {
    ctx.beginPath();
    ctx.arc(x + s.dx * p.r, y + s.dy * p.r, s.r * p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.fillRect(x + p.r * 0.25, y - p.r, p.r * 0.75, p.r * 2);
  ctx.restore();

  if (p.ring) {
    ctx.strokeStyle = 'rgba(240, 220, 250, 0.75)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(x, y, p.r * 1.75, p.r * 0.5, -0.35, -0.15, Math.PI - 0.4);
    ctx.stroke();
  }

  if (p.surveyed) {
    ctx.strokeStyle = '#39d0ba';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(x, y, p.r + 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - 8, y - p.r - 22);
    ctx.lineTo(x - 2.5, y - p.r - 15.5);
    ctx.lineTo(x + 9, y - p.r - 27);
    ctx.stroke();
  }

  ctx.font = `600 14px ${UI}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = p.surveyed ? 'rgba(140, 230, 215, 0.9)' : 'rgba(225, 235, 245, 0.85)';
  ctx.fillText(p.name, x, y + p.r + 24);
  ctx.font = `12px ${UI}`;
  ctx.fillStyle = 'rgba(180, 198, 214, 0.65)';
  ctx.fillText(p.surveyed ? `${p.label} · surveyed` : p.label, x, y + p.r + 42);
}

function drawShip(ctx, g) {
  const { ship } = g;
  const x = ship.x - g.cam.x;
  const y = ship.y - g.cam.y;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const flick = 0.75 + Math.sin(g.time * 41) * 0.25;
    const len = (ship.boosting ? 30 : 19) * flick;
    const grad = ctx.createLinearGradient(-10, 0, -10 - len, 0);
    grad.addColorStop(0, 'rgba(255, 190, 90, 0.95)');
    grad.addColorStop(1, 'rgba(255, 90, 40, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-10, 4.5);
    ctx.lineTo(-10 - len, 0);
    ctx.lineTo(-10, -4.5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#e6edf3';
  ctx.strokeStyle = '#5b7186';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(-11, 10);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-11, -10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#7fd4ff';
  ctx.beginPath();
  ctx.arc(4, 0, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ---- HUD ---------------------------------------------------------------

function drawHud(ctx, g) {
  panel(ctx, 16, 16, 264, 96);
  ctx.textAlign = 'left';
  ctx.font = `700 12px ${UI}`;
  ctx.fillStyle = 'rgba(190, 210, 228, 0.9)';
  ctx.fillText('FUEL', 30, 40);
  const frac = Math.max(0, Math.min(1, g.fuel / FUEL_CAP));
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(78, 30, 150, 11);
  ctx.fillStyle = g.fuel > 45 ? '#57c46a' : g.fuel > 20 ? '#e0a83e' : '#d9534a';
  ctx.fillRect(78, 30, 150 * frac, 11);
  ctx.font = `700 13px ${UI}`;
  ctx.fillStyle = '#eef4f9';
  ctx.fillText(String(Math.round(g.fuel)), 234, 41);

  ctx.font = `600 14px ${UI}`;
  ctx.fillStyle = '#ffd98a';
  ctx.fillText(`Samples  ${g.samples}`, 30, 68);
  ctx.fillStyle = '#9fe8da';
  const done = g.world.planets.filter((p) => p.surveyed).length;
  ctx.fillText(`Sites surveyed  ${done} / ${g.world.planets.length}`, 30, 92);

  ctx.font = `600 13px ${UI}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(200, 218, 235, 0.85)';
  ctx.fillText(`T+ ${fmtTime(g.time)} · the Vela Drift`, VIEW_W / 2, 34);

  // minimap
  const mw = 196;
  const mh = 140;
  const mx = VIEW_W - mw - 16;
  const my = 16;
  panel(ctx, mx, my, mw, mh);
  const sx = mw / WORLD_W;
  const sy = mh / WORLD_H;
  for (const p of g.world.planets) {
    ctx.fillStyle = p.surveyed ? '#39d0ba' : '#ffb454';
    ctx.beginPath();
    ctx.arc(mx + p.x * sx, my + p.y * sy, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(mx + g.ship.x * sx, my + g.ship.y * sy, 4.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.font = `700 10px ${UI}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(190, 210, 228, 0.8)';
  ctx.fillText('SECTOR MAP', mx + 10, my + 16);
}

function drawLog(ctx, g) {
  const w = 572;
  const h = 148;
  const x = 16;
  const y = VIEW_H - h - 16;
  panel(ctx, x, y, w, h);
  ctx.textAlign = 'left';
  ctx.font = `700 12px ${UI}`;
  ctx.fillStyle = 'rgba(190, 210, 228, 0.9)';
  ctx.fillText('SURVEY LOG', x + 14, y + 24);
  ctx.font = `13px ${UI}`;
  if (g.log.length === 0) {
    ctx.fillStyle = 'rgba(200, 218, 235, 0.75)';
    ctx.fillText('Nothing logged yet. Fly to a planet, get close, hold E to survey it.', x + 14, y + 52);
    return;
  }
  let ly = y + 48;
  for (const entry of g.log.slice(-3)) {
    ctx.fillStyle = '#ffb454';
    ctx.font = `700 13px ${UI}`;
    const head = `${entry.name} — `;
    ctx.fillText(head, x + 14, ly);
    const headW = ctx.measureText(head).width;
    ctx.font = `13px ${UI}`;
    ctx.fillStyle = 'rgba(228, 238, 246, 0.92)';
    const lines = wrap(ctx, entry.text, w - 28 - headW).slice(0, 2);
    ctx.fillText(lines[0] ?? '', x + 14 + headW, ly);
    for (let i = 1; i < lines.length; i++) {
      ly += 17;
      ctx.fillText(lines[i], x + 14, ly);
    }
    ly += 25;
  }
  if (g.log.length > 3) {
    ctx.font = `12px ${UI}`;
    ctx.fillStyle = 'rgba(170, 192, 210, 0.7)';
    ctx.fillText(`… and ${g.log.length - 3} earlier finds in the log.`, x + 14, y + h - 10);
  }
}

function drawHints(ctx, g) {
  ctx.textAlign = 'center';
  if (g.surveyTarget && g.surveyT <= 0) {
    ctx.font = `600 15px ${UI}`;
    ctx.fillStyle = 'rgba(255, 217, 138, 0.95)';
    ctx.fillText(`Hold E to survey ${g.surveyTarget.name}`, VIEW_W / 2, VIEW_H - 30);
  } else if (g.surveyTarget && g.surveyT > 0) {
    ctx.font = `600 15px ${UI}`;
    ctx.fillStyle = 'rgba(159, 232, 218, 0.95)';
    ctx.fillText(`Surveying ${g.surveyTarget.name} — hold position…`, VIEW_W / 2, VIEW_H - 30);
  }
}

function drawEdgeArrows(ctx, g) {
  ctx.font = `600 11px ${UI}`;
  for (const p of g.world.planets) {
    if (p.surveyed) continue;
    const x = p.x - g.cam.x;
    const y = p.y - g.cam.y;
    if (x >= 0 && x <= VIEW_W && y >= 0 && y <= VIEW_H) continue;
    let cx = Math.max(26, Math.min(VIEW_W - 26, x));
    let cy = Math.max(60, Math.min(VIEW_H - 60, y));
    // keep arrows out of the HUD panels: fuel (top-left), sector map
    // (top-right) and the survey log (bottom-left)
    if (cx < 300 && cy < 130) cy = 130;
    if (cx > VIEW_W - 230 && cy < 180) cy = 180;
    if (cx < 620 && cy > VIEW_H - 200) cy = VIEW_H - 200;
    const ang = Math.atan2(y - cy, x - cx);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    ctx.fillStyle = 'rgba(255, 180, 84, 0.85)';
    ctx.beginPath();
    ctx.moveTo(9, 0);
    ctx.lineTo(-6, 6);
    ctx.lineTo(-6, -6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    const dist = Math.round(Math.hypot(p.x - g.ship.x, p.y - g.ship.y) / 10) * 10;
    ctx.fillStyle = 'rgba(255, 205, 140, 0.8)';
    ctx.textAlign = 'center';
    ctx.fillText(`${dist}`, cx, cy + 20);
  }
}

// ---- overlays ------------------------------------------------------------

function drawTitle(ctx, g) {
  ctx.fillStyle = 'rgba(3, 5, 10, 0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2f6fa';
  ctx.font = `700 76px ${DISPLAY}`;
  ctx.fillText('FAR REACH', VIEW_W / 2, 218);
  ctx.font = `italic 21px ${DISPLAY}`;
  ctx.fillStyle = 'rgba(205, 222, 238, 0.9)';
  ctx.fillText('a survey run in the Vela Drift', VIEW_W / 2, 258);
  ctx.font = `16px ${UI}`;
  ctx.fillStyle = 'rgba(214, 228, 240, 0.92)';
  ctx.fillText('Nine uncharted worlds. One small ship. A tank that will not last forever.', VIEW_W / 2, 330);
  ctx.fillText('Fly to each planet, hold E to survey it, and mind the fuel — some worlds give it back.', VIEW_W / 2, 358);
  ctx.font = `600 15px ${UI}`;
  ctx.fillStyle = 'rgba(170, 196, 220, 0.85)';
  ctx.fillText('WASD / arrows — fly      SHIFT — boost      E — survey      R — new sector', VIEW_W / 2, 420);
  const pulse = 0.65 + Math.sin(g.time * 2.4) * 0.35;
  ctx.font = `700 20px ${UI}`;
  ctx.fillStyle = `rgba(255, 217, 138, ${pulse.toFixed(2)})`;
  ctx.fillText('Press ENTER to fly', VIEW_W / 2, 486);
}

function drawEnd(ctx, g) {
  ctx.fillStyle = 'rgba(3, 5, 10, 0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const won = g.mode === 'won';
  const w = 660;
  const h = won ? 470 : 300;
  const x = (VIEW_W - w) / 2;
  const y = (VIEW_H - h) / 2;
  panel(ctx, x, y, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#9fe8da' : '#f0b1ab';
  ctx.font = `700 44px ${DISPLAY}`;
  ctx.fillText(won ? 'SECTOR CHARTED' : 'ADRIFT', VIEW_W / 2, y + 66);
  ctx.font = `15px ${UI}`;
  ctx.fillStyle = 'rgba(220, 232, 242, 0.92)';
  const done = g.world.planets.filter((p) => p.surveyed).length;
  ctx.fillText(
    won
      ? `All nine worlds surveyed in ${fmtTime(g.time)}, with ${Math.round(g.fuel)} fuel to spare.`
      : `The tanks are dry. The Drift keeps its remaining secrets for now.`,
    VIEW_W / 2, y + 100);
  ctx.font = `600 16px ${UI}`;
  ctx.fillStyle = '#ffd98a';
  ctx.fillText(`Samples collected: ${g.samples}      Sites surveyed: ${done} / ${g.world.planets.length}`, VIEW_W / 2, y + 132);
  if (won) {
    ctx.textAlign = 'left';
    ctx.font = `13px ${UI}`;
    let ly = y + 172;
    for (const p of g.world.planets) {
      ctx.fillStyle = '#ffb454';
      ctx.font = `700 13px ${UI}`;
      ctx.fillText(p.name, x + 48, ly);
      ctx.font = `13px ${UI}`;
      ctx.fillStyle = 'rgba(220, 232, 242, 0.88)';
      const bits = [];
      if (p.find.samples) bits.push(`+${p.find.samples} samples`);
      if (p.find.fuel) bits.push(`+${p.find.fuel} fuel`);
      ctx.fillText(`${p.label} — ${bits.join(' · ') || 'logged'}`, x + 190, ly);
      ly += 24;
    }
    ctx.textAlign = 'center';
  }
  ctx.font = `600 15px ${UI}`;
  ctx.fillStyle = 'rgba(255, 217, 138, 0.95)';
  ctx.fillText('Press R to fly a new sector', VIEW_W / 2, y + h - 26);
}

// ---- main entry -----------------------------------------------------------

export function draw(ctx, g) {
  ctx.fillStyle = '#05070d';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  if (nebulaLayer) {
    ctx.drawImage(nebulaLayer, g.cam.x, g.cam.y, VIEW_W, VIEW_H, 0, 0, VIEW_W, VIEW_H);
  }
  if (starTiles) {
    for (const { tile, p } of starTiles) {
      const ox = -((g.cam.x * p) % 512);
      const oy = -((g.cam.y * p) % 512);
      for (let tx = ox - 512; tx < VIEW_W; tx += 512) {
        for (let ty = oy - 512; ty < VIEW_H; ty += 512) {
          ctx.drawImage(tile, tx, ty);
        }
      }
    }
  }
  // survey ring under the ship
  if (g.surveyTarget) {
    const p = g.surveyTarget;
    const x = p.x - g.cam.x;
    const y = p.y - g.cam.y;
    ctx.strokeStyle = 'rgba(159, 232, 218, 0.4)';
    ctx.setLineDash([7, 7]);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(x, y, SURVEY_RANGE, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    if (g.surveyT > 0) {
      ctx.strokeStyle = '#39d0ba';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x, y, SURVEY_RANGE, -Math.PI / 2, -Math.PI / 2 + g.surveyT * Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(57, 208, 186, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(g.ship.x - g.cam.x, g.ship.y - g.cam.y);
      ctx.lineTo(x, y);
      ctx.stroke();
    }
  }
  for (const p of g.world.planets) drawPlanet(ctx, p, g.cam, g.time);
  drawShip(ctx, g);
  if (g.mode === 'play') drawEdgeArrows(ctx, g);
  drawHud(ctx, g);
  drawLog(ctx, g);
  if (g.mode === 'play') drawHints(ctx, g);
  if (g.mode === 'title') drawTitle(ctx, g);
  if (g.mode === 'won' || g.mode === 'lost') drawEnd(ctx, g);
}
