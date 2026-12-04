// Far Reach — game state, the loop, flying and surveying.
// Fly with WASD or the arrow keys, boost with Shift, hold E next to a
// planet to survey it. Survey all nine worlds before the tank runs dry.

import {
  VIEW_W, VIEW_H, WORLD_W, WORLD_H,
  FUEL_START, FUEL_DRAIN, BOOST_DRAIN, FUEL_CAP,
  SHIP_ACCEL, SHIP_TOP, BOOST_MULT, SURVEY_TIME, SURVEY_RANGE,
} from './config.js';
import { buildWorld } from './world.js';
import { axis, down } from './input.js';
import { draw, resetLayers } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function newGame(seed) {
  const world = buildWorld(seed);
  resetLayers(world, seed);
  const gas = world.planets.find((p) => p.type === 'gas') ?? world.planets[0];
  return {
    mode: 'title',
    seed,
    world,
    ship: {
      x: gas.x - 250, y: gas.y + 130,
      vx: 0, vy: 0,
      angle: Math.atan2(gas.y - (gas.y + 130), gas.x - (gas.x - 250)),
      thrusting: false, boosting: false,
    },
    fuel: FUEL_START,
    samples: 0,
    log: [],
    surveyTarget: null,
    surveyT: 0,
    time: 0,
    cam: { x: 0, y: 0 },
  };
}

function updateCam(g) {
  g.cam.x = Math.max(0, Math.min(WORLD_W - VIEW_W, g.ship.x - VIEW_W / 2));
  g.cam.y = Math.max(0, Math.min(WORLD_H - VIEW_H, g.ship.y - VIEW_H / 2));
}

function nearestSurveyable(g) {
  let best = null;
  let bestDist = Infinity;
  for (const p of g.world.planets) {
    if (p.surveyed) continue;
    const d = Math.hypot(p.x - g.ship.x, p.y - g.ship.y);
    if (d < SURVEY_RANGE && d < bestDist) {
      best = p;
      bestDist = d;
    }
  }
  return best;
}

function completeSurvey(g, p) {
  p.surveyed = true;
  g.samples += p.find.samples;
  if (p.find.fuel) g.fuel = Math.min(FUEL_CAP, g.fuel + p.find.fuel);
  g.log.push({ name: p.name, text: p.find.text });
  g.surveyT = 0;
  if (g.world.planets.every((q) => q.surveyed)) g.mode = 'won';
}

function update(g, dt) {
  g.time += dt;
  if (g.mode !== 'play') {
    updateCam(g);
    return;
  }
  const a = axis();
  const boosting = down('ShiftLeft', 'ShiftRight');
  g.ship.boosting = boosting && (a.x !== 0 || a.y !== 0);
  g.ship.thrusting = a.x !== 0 || a.y !== 0;
  if (g.ship.thrusting) {
    const len = Math.hypot(a.x, a.y);
    const accel = SHIP_ACCEL * (g.ship.boosting ? BOOST_MULT : 1);
    g.ship.vx += (a.x / len) * accel * dt;
    g.ship.vy += (a.y / len) * accel * dt;
    g.fuel -= (g.ship.boosting ? BOOST_DRAIN : FUEL_DRAIN) * dt;
  }
  const drag = Math.pow(0.4, dt);
  g.ship.vx *= drag;
  g.ship.vy *= drag;
  const top = SHIP_TOP * (g.ship.boosting ? BOOST_MULT : 1);
  const speed = Math.hypot(g.ship.vx, g.ship.vy);
  if (speed > top) {
    g.ship.vx = (g.ship.vx / speed) * top;
    g.ship.vy = (g.ship.vy / speed) * top;
  }
  g.ship.x += g.ship.vx * dt;
  g.ship.y += g.ship.vy * dt;
  g.ship.x = Math.max(20, Math.min(WORLD_W - 20, g.ship.x));
  g.ship.y = Math.max(20, Math.min(WORLD_H - 20, g.ship.y));
  if (speed > 14) g.ship.angle = Math.atan2(g.ship.vy, g.ship.vx);

  if (g.fuel <= 0) {
    g.fuel = 0;
    g.mode = 'lost';
    updateCam(g);
    return;
  }

  g.surveyTarget = nearestSurveyable(g);
  if (g.surveyTarget && down('KeyE', 'Space')) {
    g.surveyT += dt / SURVEY_TIME;
    if (g.surveyT >= 1) completeSurvey(g, g.surveyTarget);
  } else if (g.surveyT > 0) {
    g.surveyT = Math.max(0, g.surveyT - (dt * 1.6) / SURVEY_TIME);
  }
  updateCam(g);
}

// ---- screenshot modes: ?shot=start|play|end&seed=1 renders one fixed frame

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const shotSeed = params.has('seed') ? Number(params.get('seed')) : 1;

function applyShot(g, mode) {
  const planets = g.world.planets;
  if (mode === 'start') {
    g.mode = 'title';
    g.time = 1.4;
  } else if (mode === 'play') {
    g.mode = 'play';
    for (const p of planets.slice(0, 3)) {
      p.surveyed = true;
      g.samples += p.find.samples;
      g.log.push({ name: p.name, text: p.find.text });
    }
    g.fuel = 63;
    g.time = 214;
    const target = planets[3];
    g.ship.x = target.x - SURVEY_RANGE + 26;
    g.ship.y = target.y + 34;
    g.ship.angle = Math.atan2(target.y - g.ship.y, target.x - g.ship.x);
    g.ship.thrusting = true;
    g.surveyTarget = target;
    g.surveyT = 0.55;
  } else if (mode === 'end') {
    g.mode = 'won';
    for (const p of planets) {
      p.surveyed = true;
      g.samples += p.find.samples;
      g.log.push({ name: p.name, text: p.find.text });
    }
    g.fuel = 21;
    g.time = 537;
    const last = planets[planets.length - 1];
    g.ship.x = last.x - 150;
    g.ship.y = last.y + 90;
    g.ship.angle = -0.6;
  }
  updateCam(g);
}

// ---- boot

let game = newGame(shot ? shotSeed : 1);

addEventListener('keydown', (ev) => {
  if (shot) return;
  if (ev.code === 'Enter' && game.mode === 'title') {
    game.mode = 'play';
    game.time = 0;
  }
  if (ev.code === 'KeyR' && game.mode !== 'title') {
    game = newGame((Date.now() % 90000) + 2);
    game.mode = 'play';
  }
});

if (shot) {
  applyShot(game, shot);
  draw(ctx, game);
} else {
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(game, dt);
    draw(ctx, game);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
