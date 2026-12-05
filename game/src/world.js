// Far Reach — sector generation.
//
// One call to generateSector(seed) builds everything a run needs: the
// starfield, and nine planets — one of each kind in the bestiary, placed
// so no two crowd each other. Each planet rolls whether it hides a fuel
// cache (charting it hands fuel back) and which find its survey will
// write into the log. All of it comes from the seeded stream, so a seed
// always grows the same sector.

import { FUEL, SECTOR, WORLD_KINDS } from './config.js';
import { chance, makeRng, pick, range, rangeInt, shuffled } from './random.js';

// Syllable pools for planet names. A name is one from each pool joined
// together, which gives the generator far more names than it needs and
// keeps any single sector's nine from repeating.
const NAME_HEAD = [
  'Kes', 'Mor', 'Tess', 'Umbra', 'Vel', 'Ost', 'Rann', 'Ilya',
  'Corv', 'Hal', 'Ner', 'Solv', 'Astra', 'Fen', 'Orin', 'Luma',
];
const NAME_TAIL = [
  'trel', 'aine', 'ell', 'minor', 'reach', 'gard', 'essa', 'ik',
  'ova', 'mere', 'und', 'aris', 'eth', 'holm', 'ira', 'oss',
];

function planetName(rng, used) {
  // Roll until the name is fresh for this sector; the pools are big
  // enough that this settles in a try or two.
  let name = pick(rng, NAME_HEAD) + pick(rng, NAME_TAIL);
  while (used.has(name)) {
    name = pick(rng, NAME_HEAD) + pick(rng, NAME_TAIL);
  }
  used.add(name);
  return name;
}

function scatterStars(rng) {
  const stars = [];
  for (let i = 0; i < SECTOR.starCount; i += 1) {
    stars.push({
      x: range(rng, 0, SECTOR.width),
      y: range(rng, 0, SECTOR.height),
      // Three brightness tiers: a few bright stars, mostly faint ones.
      r: range(rng, 0.6, 1.9),
      bright: chance(rng, 0.16),
    });
  }
  return stars;
}

function placePlanets(rng) {
  // One planet of each kind, in a shuffled order so the ringed giant is
  // not always in the same corner of the Drift.
  const kinds = shuffled(rng, WORLD_KINDS);
  const usedNames = new Set();
  const planets = [];
  for (const kind of kinds) {
    const radius = rangeInt(rng, kind.radius[0], kind.radius[1]);
    // Rejection-sample a spot that keeps the gap and the margin. The
    // sector is roomy for nine worlds, so 400 tries is generous.
    let x = SECTOR.width / 2;
    let y = SECTOR.height / 2;
    for (let attempt = 0; attempt < 400; attempt += 1) {
      const cx = range(rng, SECTOR.edgeMargin, SECTOR.width - SECTOR.edgeMargin);
      const cy = range(rng, SECTOR.edgeMargin, SECTOR.height - SECTOR.edgeMargin);
      const clear = planets.every(
        (p) => Math.hypot(p.x - cx, p.y - cy) >= SECTOR.minPlanetGap + p.r,
      );
      x = cx;
      y = cy;
      if (clear) break;
    }
    const cache = chance(rng, FUEL.cacheChance)
      ? rangeInt(rng, FUEL.cacheMin, FUEL.cacheMax)
      : 0;
    planets.push({
      id: planets.length,
      name: planetName(rng, usedNames),
      kind,
      x,
      y,
      r: radius,
      cache, // fuel handed back on survey; 0 means no cache
      find: pick(rng, kind.finds),
      surveyed: false,
    });
  }
  return planets;
}

// The whole sector for one run.
export function generateSector(seed) {
  const rng = makeRng(seed);
  return {
    seed,
    stars: scatterStars(rng),
    planets: placePlanets(rng),
  };
}

// The planet the ship could survey right now, or null: the nearest
// unsurveyed world whose survey ring the ship is inside.
export function planetInRange(sector, ship, rangePadding) {
  let best = null;
  let bestDist = Infinity;
  for (const planet of sector.planets) {
    if (planet.surveyed) continue;
    const dist = Math.hypot(planet.x - ship.x, planet.y - ship.y);
    if (dist <= planet.r + rangePadding && dist < bestDist) {
      best = planet;
      bestDist = dist;
    }
  }
  return best;
}
