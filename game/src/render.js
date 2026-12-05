// Far Reach — everything that gets painted.
//
// One entry point, drawFrame, renders a whole frame from the game state:
// the starfield and planets in world space (through a camera that follows
// the ship), then the HUD and any overlay in screen space. The renderer
// owns no state of its own; per-planet decoration is derived from a tiny
// seeded stream keyed by planet id, so a world's craters and crystal
// facets sit still from frame to frame instead of flickering.

import { FUEL, SECTOR, SURVEY } from './config.js';
import { makeRng } from './random.js';

const GOLD = '#ffd97a';
const INK = '#dfe9f5';
const FAINT = '#8fa8bf';

// ---------------------------------------------------------------- camera

// Top-left corner of the view in world units. The camera centres on the
// ship and clamps so it never shows outside the sector; on a screen
// larger than the sector it centres the sector instead.
export function cameraFor(ship, view) {
  const axis = (world, size, focus) => {
    if (world <= size) return (world - size) / 2;
    return Math.min(Math.max(focus - size / 2, 0), world - size);
  };
  return {
    x: axis(SECTOR.width, view.w, ship.x),
    y: axis(SECTOR.height, view.h, ship.y),
  };
}

// ---------------------------------------------------------------- planets

// A deterministic little stream for one planet's decoration.
function decorRng(planet) {
  return makeRng(planet.id * 7919 + 1013);
}

function paintRing(ctx, planet, frontHalf) {
  ctx.save();
  ctx.translate(planet.x, planet.y);
  ctx.rotate(-0.32);
  ctx.beginPath();
  ctx.ellipse(0, 0, planet.r * 1.75, planet.r * 0.46, 0,
    frontHalf ? 0 : Math.PI, frontHalf ? Math.PI : Math.PI * 2);
  ctx.strokeStyle = 'rgba(249, 232, 196, 0.75)';
  ctx.lineWidth = Math.max(3, planet.r * 0.13);
  ctx.stroke();
  ctx.restore();
}

// Surface detail, drawn clipped to the planet's disc so nothing spills.
function paintFeatures(ctx, planet) {
  const rng = decorRng(planet);
  const { accent, shade } = planet.kind;
  const r = planet.r;
  const dot = (fx, fy, fr, style) => {
    ctx.beginPath();
    ctx.fillStyle = style;
    ctx.arc(planet.x + fx * r, planet.y + fy * r, fr * r, 0, Math.PI * 2);
    ctx.fill();
  };
  switch (planet.kind.id) {
    case 'ice':
      for (let i = 0; i < 9; i += 1) dot(rng() * 1.4 - 0.7, rng() * 1.4 - 0.7, 0.07, 'rgba(255,255,255,0.8)');
      dot(0, -0.82, 0.34, 'rgba(255,255,255,0.9)'); // polar cap
      break;
    case 'ocean':
      ctx.strokeStyle = 'rgba(159, 212, 255, 0.55)';
      ctx.lineWidth = r * 0.07;
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.arc(planet.x, planet.y, r * (0.35 + i * 0.22), rng() * 3, rng() * 3 + 2.2);
        ctx.stroke();
      }
      break;
    case 'desert':
      ctx.fillStyle = 'rgba(150, 104, 47, 0.35)';
      for (let i = 0; i < 3; i += 1) {
        ctx.fillRect(planet.x - r, planet.y + r * (-0.5 + i * 0.45), r * 2, r * 0.16);
      }
      break;
    case 'jungle':
      for (let i = 0; i < 7; i += 1) dot(rng() * 1.3 - 0.65, rng() * 1.3 - 0.65, 0.16, 'rgba(181, 228, 140, 0.35)');
      break;
    case 'rock':
      for (let i = 0; i < 5; i += 1) {
        const fx = rng() * 1.2 - 0.6;
        const fy = rng() * 1.2 - 0.6;
        dot(fx, fy, 0.14, shade);
        dot(fx - 0.03, fy - 0.03, 0.14, 'rgba(214, 205, 182, 0.5)');
      }
      break;
    case 'volcanic':
      ctx.strokeStyle = accent;
      ctx.lineWidth = Math.max(1.5, r * 0.045);
      for (let i = 0; i < 3; i += 1) {
        const sx = planet.x + (rng() * 1.2 - 0.6) * r;
        ctx.beginPath();
        ctx.moveTo(sx, planet.y - r * 0.7);
        ctx.lineTo(sx + r * 0.18, planet.y - r * 0.1);
        ctx.lineTo(sx - r * 0.1, planet.y + r * 0.55);
        ctx.stroke();
      }
      for (let i = 0; i < 6; i += 1) dot(rng() * 1.4 - 0.7, rng() * 1.4 - 0.7, 0.05, accent);
      break;
    case 'tundra':
      ctx.fillStyle = 'rgba(226, 239, 236, 0.4)';
      ctx.fillRect(planet.x - r, planet.y - r * 0.25, r * 2, r * 0.2);
      ctx.fillRect(planet.x - r, planet.y + r * 0.35, r * 2, r * 0.14);
      break;
    case 'crystal':
      ctx.strokeStyle = 'rgba(234, 223, 255, 0.65)';
      ctx.lineWidth = Math.max(1, r * 0.03);
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2 + planet.id;
        ctx.beginPath();
        ctx.moveTo(planet.x, planet.y);
        ctx.lineTo(planet.x + Math.cos(a) * r, planet.y + Math.sin(a) * r);
        ctx.stroke();
      }
      break;
    case 'gas':
      ctx.fillStyle = 'rgba(156, 116, 67, 0.4)';
      ctx.fillRect(planet.x - r, planet.y - r * 0.42, r * 2, r * 0.2);
      ctx.fillRect(planet.x - r, planet.y + r * 0.18, r * 2, r * 0.16);
      ctx.fillStyle = 'rgba(249, 232, 196, 0.5)';
      ctx.fillRect(planet.x - r, planet.y - r * 0.05, r * 2, r * 0.12);
      dot(0.3, 0.42, 0.16, 'rgba(190, 90, 50, 0.55)'); // the long storm
      break;
    default:
      break;
  }
}

function paintPlanet(ctx, planet) {
  const { base, shade } = planet.kind;
  if (planet.kind.ring) paintRing(ctx, planet, false);
  // Lit disc.
  ctx.beginPath();
  ctx.fillStyle = base;
  ctx.arc(planet.x, planet.y, planet.r, 0, Math.PI * 2);
  ctx.fill();
  // Night side: a shade disc pushed toward the lower right, clipped to
  // the planet so only a crescent of shadow shows.
  ctx.save();
  ctx.beginPath();
  ctx.arc(planet.x, planet.y, planet.r, 0, Math.PI * 2);
  ctx.clip();
  ctx.beginPath();
  ctx.fillStyle = shade;
  ctx.globalAlpha = 0.55;
  ctx.arc(planet.x + planet.r * 0.62, planet.y + planet.r * 0.3, planet.r * 0.98, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  paintFeatures(ctx, planet);
  ctx.restore();
  if (planet.kind.ring) paintRing(ctx, planet, true);
  // Charted worlds wear a gold dashed orbit ring.
  if (planet.surveyed) {
    ctx.beginPath();
    ctx.setLineDash([6, 7]);
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 2;
    ctx.arc(planet.x, planet.y, planet.r + 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Name plate under the world.
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = planet.surveyed ? GOLD : FAINT;
  ctx.fillText(
    planet.surveyed ? `${planet.name} — charted` : planet.name,
    planet.x,
    planet.y + planet.r + 24,
  );
}

// ---------------------------------------------------------------- ship

function paintShip(ctx, state) {
  const { ship } = state;
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.heading);
  if (ship.thrusting) {
    // Engine flame, flickering with the run clock.
    const flicker = 0.75 + 0.25 * Math.sin(state.elapsed * 41);
    const len = (ship.boosting ? 26 : 16) * flicker;
    ctx.beginPath();
    ctx.fillStyle = ship.boosting ? '#ffb35c' : '#7fd0ff';
    ctx.moveTo(-9, 4.5);
    ctx.lineTo(-9 - len, 0);
    ctx.lineTo(-9, -4.5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.beginPath();
  ctx.fillStyle = '#e8f1fa';
  ctx.moveTo(13, 0);
  ctx.lineTo(-9, 8);
  ctx.lineTo(-5, 0);
  ctx.lineTo(-9, -8);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.fillStyle = '#2f6fb4';
  ctx.arc(3, 0, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------- HUD

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line === '' ? word : `${line} ${word}`;
    if (ctx.measureText(trial).width > maxWidth && line !== '') {
      lines.push(line);
      line = word;
    } else {
      line = trial;
    }
  }
  if (line !== '') lines.push(line);
  return lines;
}

function fuelColour(fuel) {
  if (fuel > 45) return '#7dd87d';
  if (fuel > 20) return '#ffd97a';
  return '#ff7a6b';
}

function paintHud(ctx, state, view) {
  ctx.textAlign = 'left';
  // Fuel gauge, top left.
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.fillStyle = FAINT;
  ctx.fillText('FUEL', 18, 26);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fillRect(18, 32, 210, 10);
  ctx.fillStyle = fuelColour(state.fuel);
  ctx.fillRect(18, 32, 210 * Math.max(0, state.fuel / FUEL.capacity), 10);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = INK;
  ctx.fillText(`${Math.max(0, Math.ceil(state.fuel))} / ${FUEL.capacity}`, 236, 41);
  // Charted count, top right.
  ctx.textAlign = 'right';
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.fillStyle = FAINT;
  ctx.fillText('CHARTED', view.w - 18, 26);
  ctx.font = '600 20px system-ui, sans-serif';
  ctx.fillStyle = INK;
  ctx.fillText(`${state.charted} / ${SECTOR.planetCount}`, view.w - 18, 50);
  // Sector name, top centre.
  ctx.textAlign = 'center';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = FAINT;
  ctx.fillText(`${SECTOR.name} · sector ${state.sector.seed}`, view.w / 2, 24);
  // Survey log, bottom left: the newest finds, oldest fading first.
  const entries = state.log.slice(-5);
  ctx.textAlign = 'left';
  let y = view.h - 18 - (entries.length - 1) * 34;
  for (const entry of entries) {
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.fillStyle = GOLD;
    ctx.fillText(entry.title, 18, y);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = INK;
    const lines = wrapText(ctx, entry.text, 470);
    ctx.fillText(lines[0] ?? '', 18, y + 15);
    y += 34;
  }
  // Context prompt, bottom centre.
  ctx.textAlign = 'center';
  if (state.phase === 'play' && state.near) {
    const pct = Math.round(state.surveyProgress * 100);
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillStyle = INK;
    ctx.fillText(
      state.surveyProgress > 0
        ? `Surveying ${state.near.name}… ${pct}%`
        : `${state.near.name} in range — hold E to survey`,
      view.w / 2,
      view.h - 26,
    );
  } else if (state.phase === 'play' && state.fuel <= 20) {
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillStyle = '#ff7a6b';
    ctx.fillText('FUEL LOW — coast, and make the next survey count', view.w / 2, view.h - 26);
  }
}

// ---------------------------------------------------------------- overlays

function dim(ctx, view) {
  ctx.fillStyle = 'rgba(3, 6, 12, 0.72)';
  ctx.fillRect(0, 0, view.w, view.h);
}

function centred(ctx, view, lines) {
  ctx.textAlign = 'center';
  let y = view.h / 2 - ((lines.length - 1) * 30) / 2;
  for (const [text, font, colour] of lines) {
    ctx.font = font;
    ctx.fillStyle = colour;
    ctx.fillText(text, view.w / 2, y);
    y += 30;
  }
}

function paintStart(ctx, state, view) {
  dim(ctx, view);
  centred(ctx, view, [
    ['FAR REACH', '700 54px system-ui, sans-serif', INK],
    ['One ship. Nine uncharted worlds. One tank of fuel.', '16px system-ui, sans-serif', FAINT],
    ['', '16px system-ui, sans-serif', FAINT],
    ['WASD or arrow keys fly · Shift boosts · hold E beside a world to survey it', '14px system-ui, sans-serif', INK],
    ['The engine burns fuel only while it burns — coast the rest of the way.', '14px system-ui, sans-serif', INK],
    ['Some worlds hide fuel caches. Chart all nine before the tank runs dry.', '14px system-ui, sans-serif', INK],
    ['', '16px system-ui, sans-serif', FAINT],
    ['Press any key to launch', '600 16px system-ui, sans-serif', GOLD],
  ]);
}

function paintEnd(ctx, state, view) {
  dim(ctx, view);
  const minutes = Math.floor(state.elapsed / 60);
  const seconds = Math.floor(state.elapsed % 60).toString().padStart(2, '0');
  const stats = `Time ${minutes}:${seconds} · fuel left ${Math.max(0, Math.ceil(state.fuel))} · charted ${state.charted} / ${SECTOR.planetCount}`;
  if (state.phase === 'won') {
    centred(ctx, view, [
      ['SECTOR CHARTED', '700 44px system-ui, sans-serif', GOLD],
      ['All nine worlds of the Vela Drift are on the map.', '16px system-ui, sans-serif', INK],
      [stats, '14px system-ui, sans-serif', FAINT],
      ['', '16px system-ui, sans-serif', FAINT],
      ['Press R for a new sector', '600 16px system-ui, sans-serif', GOLD],
    ]);
  } else {
    centred(ctx, view, [
      ['ADRIFT', '700 44px system-ui, sans-serif', '#ff7a6b'],
      ['The tank is dry. The Drift keeps the rest of its secrets — this time.', '16px system-ui, sans-serif', INK],
      [stats, '14px system-ui, sans-serif', FAINT],
      ['', '16px system-ui, sans-serif', FAINT],
      ['Press R to try another sector', '600 16px system-ui, sans-serif', GOLD],
    ]);
  }
}

// ---------------------------------------------------------------- frame

export function drawFrame(ctx, state, view) {
  ctx.fillStyle = '#04070d';
  ctx.fillRect(0, 0, view.w, view.h);
  const cam = cameraFor(state.ship, view);
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  // Stars.
  for (const star of state.sector.stars) {
    ctx.beginPath();
    ctx.fillStyle = star.bright ? 'rgba(230, 240, 255, 0.95)' : 'rgba(190, 205, 225, 0.5)';
    ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Sector boundary.
  ctx.strokeStyle = 'rgba(143, 168, 191, 0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(0, 0, SECTOR.width, SECTOR.height);
  // The survey ring of the world in range, with progress swept over it.
  if (state.near) {
    const ringR = state.near.r + SURVEY.rangePadding;
    ctx.beginPath();
    ctx.strokeStyle = 'rgba(255, 217, 122, 0.4)';
    ctx.lineWidth = 1.5;
    ctx.arc(state.near.x, state.near.y, ringR, 0, Math.PI * 2);
    ctx.stroke();
    if (state.surveyProgress > 0) {
      ctx.beginPath();
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 4;
      ctx.arc(state.near.x, state.near.y, ringR,
        -Math.PI / 2, -Math.PI / 2 + state.surveyProgress * Math.PI * 2);
      ctx.stroke();
    }
  }
  for (const planet of state.sector.planets) paintPlanet(ctx, planet);
  paintShip(ctx, state);
  ctx.restore();
  if (state.phase === 'play' || state.phase === 'won' || state.phase === 'lost') {
    paintHud(ctx, state, view);
  }
  if (state.phase === 'start') paintStart(ctx, state, view);
  if (state.phase === 'won' || state.phase === 'lost') paintEnd(ctx, state, view);
}
