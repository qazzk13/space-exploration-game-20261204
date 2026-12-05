// Far Reach — the game itself: state, physics, surveying, and the loop.
//
// One survey run: launch from the start screen, fly the ship with the
// engine burning fuel only while thrust is applied, hold E beside each
// world to chart it, and finish all nine before the tank runs dry. The
// URL carries two knobs used by the screenshot runs and by anyone sharing
// a sector: ?seed=<n> grows a particular sector, and ?shot=start|play|end
// poses the game in a fixed scene for the camera.

import { FUEL, SECTOR, SHIP, SURVEY } from './config.js';
import { Input } from './input.js';
import { drawFrame } from './render.js';
import { generateSector, planetInRange } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const view = { w: 0, h: 0 };

function fitCanvas() {
  view.w = window.innerWidth;
  view.h = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(view.w * dpr);
  canvas.height = Math.round(view.h * dpr);
  canvas.style.width = `${view.w}px`;
  canvas.style.height = `${view.h}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

// ------------------------------------------------------------------ state

function freshShip() {
  return {
    x: SECTOR.width / 2,
    y: SECTOR.height / 2,
    vx: 0,
    vy: 0,
    heading: -Math.PI / 2, // nose up
    thrusting: false,
    boosting: false,
  };
}

function newRun(seed, phase) {
  return {
    phase, // 'start' | 'play' | 'won' | 'lost'
    sector: generateSector(seed),
    ship: freshShip(),
    fuel: FUEL.capacity,
    log: [], // { title, text }, newest last
    near: null,
    surveyProgress: 0,
    charted: 0,
    elapsed: 0,
  };
}

// Pose a mid-run scene for the play screenshot: three worlds charted and
// logged, the ship holding station inside the fourth world's survey ring.
function posePlay(state) {
  const planets = state.sector.planets;
  for (let i = 0; i < 3; i += 1) {
    planets[i].surveyed = true;
    state.charted += 1;
    state.log.push({ title: planets[i].name, text: planets[i].find });
  }
  const target = planets[3];
  state.ship.x = target.x - target.r - 30;
  state.ship.y = target.y + 12;
  state.ship.heading = 0.4;
  state.fuel = 61;
  state.elapsed = 187;
  state.phase = 'play';
}

// Pose the end screenshot: the whole sector charted, the log full.
function poseEnd(state) {
  for (const planet of state.sector.planets) {
    planet.surveyed = true;
    state.log.push({ title: planet.name, text: planet.find });
  }
  state.charted = SECTOR.planetCount;
  state.fuel = 23;
  state.elapsed = 642;
  state.phase = 'won';
}

// ------------------------------------------------------------------ setup

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const baseSeed = Number.isFinite(seedParam)
  ? seedParam
  : Math.floor(Math.random() * 1_000_000) + 1;

const input = new Input(window);
let state = newRun(baseSeed, shot ? 'play' : 'start');
if (shot === 'start') state.phase = 'start';
if (shot === 'play') posePlay(state);
if (shot === 'end') poseEnd(state);
window.addEventListener('pointerdown', () => {
  if (state.phase === 'start') state.phase = 'play';
});

// ------------------------------------------------------------------ update

function completeSurvey(planet) {
  planet.surveyed = true;
  state.charted += 1;
  state.surveyProgress = 0;
  state.log.push({ title: planet.name, text: planet.find });
  if (planet.cache > 0) {
    state.fuel = Math.min(FUEL.capacity, state.fuel + planet.cache);
    state.log.push({
      title: planet.name,
      text: `Fuel cache recovered: +${planet.cache} back in the tank.`,
    });
  }
  if (state.charted >= SECTOR.planetCount) state.phase = 'won';
}

function update(dt) {
  if (input.tapped('KeyR') && state.phase !== 'start') {
    // A fresh sector, one seed along, so R never replays the same map.
    state = newRun(state.sector.seed + 1, 'play');
    return;
  }
  if (state.phase === 'start') {
    if (input.anyTap()) state.phase = 'play';
    return;
  }
  if (state.phase !== 'play') return;
  state.elapsed += dt;

  const ship = state.ship;
  const axis = input.axis();
  const burning = (axis.x !== 0 || axis.y !== 0) && state.fuel > 0;
  ship.thrusting = burning;
  ship.boosting = burning && input.boost;
  if (burning) {
    const power = SHIP.thrust * (ship.boosting ? SHIP.boostFactor : 1);
    const len = Math.hypot(axis.x, axis.y);
    ship.vx += (axis.x / len) * power * dt;
    ship.vy += (axis.y / len) * power * dt;
    state.fuel -= (ship.boosting ? FUEL.boostBurnPerSecond : FUEL.burnPerSecond) * dt;
  }
  // Drag and the speed cap, then integrate and keep the ship in sector.
  const drag = Math.max(0, 1 - SHIP.dragPerSecond * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  const cap = ship.boosting ? SHIP.boostMaxSpeed : SHIP.maxSpeed;
  if (speed > cap) {
    ship.vx = (ship.vx / speed) * cap;
    ship.vy = (ship.vy / speed) * cap;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  if (ship.x < SHIP.radius) { ship.x = SHIP.radius; ship.vx = 0; }
  if (ship.y < SHIP.radius) { ship.y = SHIP.radius; ship.vy = 0; }
  if (ship.x > SECTOR.width - SHIP.radius) { ship.x = SECTOR.width - SHIP.radius; ship.vx = 0; }
  if (ship.y > SECTOR.height - SHIP.radius) { ship.y = SECTOR.height - SHIP.radius; ship.vy = 0; }
  if (speed > 4) ship.heading = Math.atan2(ship.vy, ship.vx);

  // Surveying: hold E inside a world's ring. Progress drains if the key
  // is released or the ship drifts out, so a survey is one committed burn
  // of attention, not a drive-by.
  state.near = planetInRange(state.sector, ship, SURVEY.rangePadding);
  if (state.near && input.survey) {
    state.surveyProgress += dt / SURVEY.secondsNeeded;
    if (state.surveyProgress >= 1) completeSurvey(state.near);
  } else if (state.surveyProgress > 0) {
    state.surveyProgress = Math.max(0, state.surveyProgress - dt * SURVEY.progressDecay);
  }

  if (state.fuel <= 0) {
    state.fuel = 0;
    if (state.phase === 'play') state.phase = 'lost';
  }
}

// ------------------------------------------------------------------ loop

let last = performance.now();
function frame(now) {
  // Clamp the step so a backgrounded tab doesn't teleport the ship.
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  update(dt);
  drawFrame(ctx, state, view);
  input.endOfFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
