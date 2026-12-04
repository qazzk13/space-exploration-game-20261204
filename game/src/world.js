// Sector generation: stars, nebulae and nine planets with names, looks
// and one survey find each. Everything comes from the seed.

import { WORLD_W, WORLD_H, PLANET_COUNT } from './config.js';
import { mulberry32, range, pick, shuffled } from './random.js';

const NAMES = [
  'Vela Prime', 'Korro', 'Thale', 'Miren', 'Osk',
  'Brevik', 'Anatha', 'Solace', 'Yune',
];

// Each type: how it looks, and the finds a survey can turn up there.
// A find is { text, fuel, samples } — fuel can be scooped at some worlds,
// samples are the science score everywhere.
const TYPES = {
  ice: {
    label: 'ice world', base: '#cfe6f2', shade: '#7fb0cc',
    finds: [
      { text: 'Water ice in the polar cap. Melted a slab and topped up the tanks.', fuel: 22, samples: 2 },
      { text: 'Frozen methane lakes under a pink sky. Pretty, useless, logged.', fuel: 0, samples: 3 },
    ],
  },
  ocean: {
    label: 'ocean world', base: '#4b8ec9', shade: '#2a5a8f',
    finds: [
      { text: 'Plankton blooms the size of continents. Bottled three samples.', fuel: 0, samples: 6 },
      { text: 'A warm current carries helium ash to the surface. Scooped it.', fuel: 14, samples: 1 },
    ],
  },
  desert: {
    label: 'desert world', base: '#d9a45b', shade: '#a8792f',
    finds: [
      { text: 'Glass dunes and a riverbed older than the charts. Logged in detail.', fuel: 0, samples: 4 },
      { text: 'Ice buried under the north dunes. Dug it out, melted it, drank none.', fuel: 16, samples: 1 },
    ],
  },
  gas: {
    label: 'gas giant', base: '#cfa9dd', shade: '#9673b3', ring: true,
    finds: [
      { text: 'Skimmed the cloud tops for helium-3. The ship smells of almonds now.', fuel: 26, samples: 1 },
      { text: 'A storm cell the size of a continent. Watched it from a respectful distance.', fuel: 0, samples: 3 },
    ],
  },
  rock: {
    label: 'rocky world', base: '#a2988c', shade: '#6f655b',
    finds: [
      { text: 'Cracked plains, iron dust and one very patient volcano.', fuel: 0, samples: 3 },
      { text: 'A wreck older than the charts. Took its spare fuel cells and left a marker.', fuel: 12, samples: 2 },
    ],
  },
  jungle: {
    label: 'jungle world', base: '#63b06a', shade: '#3c7a40',
    finds: [
      { text: 'Canopy taller than the ship is long. Three new species in the samples.', fuel: 0, samples: 7 },
      { text: 'Fruit the size of escape pods. Logged, photographed, not eaten.', fuel: 0, samples: 4 },
    ],
  },
};

// Spread the types so a sector always has a mix, gas giant included.
const TYPE_SPREAD = ['ice', 'ocean', 'desert', 'gas', 'rock', 'jungle', 'ice', 'ocean', 'rock'];

const NEBULA_COLOURS = ['#3b2a63', '#173f4d', '#4d2440', '#26355e', '#3a2c1c'];

export function buildWorld(seed) {
  const rng = mulberry32(seed);

  const stars = [];
  for (let i = 0; i < 340; i++) {
    stars.push({
      x: range(rng, 0, WORLD_W),
      y: range(rng, 0, WORLD_H),
      r: range(rng, 0.6, 1.9),
      p: pick(rng, [0.3, 0.55, 0.8]),
      tw: range(rng, 0, Math.PI * 2),
    });
  }

  const nebulae = [];
  for (let i = 0; i < 8; i++) {
    nebulae.push({
      x: range(rng, 200, WORLD_W - 200),
      y: range(rng, 200, WORLD_H - 200),
      r: range(rng, 260, 520),
      colour: pick(rng, NEBULA_COLOURS),
    });
  }

  const types = shuffled(rng, TYPE_SPREAD);
  const names = shuffled(rng, NAMES);
  const planets = [];
  for (let i = 0; i < PLANET_COUNT; i++) {
    let x = 0;
    let y = 0;
    let clear = false;
    while (!clear) {
      x = range(rng, 300, WORLD_W - 300);
      y = range(rng, 300, WORLD_H - 300);
      clear = planets.every((p) => Math.hypot(p.x - x, p.y - y) > 560)
        && Math.hypot(x - WORLD_W / 2, y - WORLD_H / 2) > 420;
    }
    const type = TYPES[types[i]];
    const spots = [];
    const spotCount = 3 + Math.floor(rng() * 3);
    for (let s = 0; s < spotCount; s++) {
      spots.push({ dx: range(rng, -0.5, 0.5), dy: range(rng, -0.5, 0.5), r: range(rng, 0.14, 0.3) });
    }
    planets.push({
      id: i,
      name: names[i],
      type: types[i],
      label: type.label,
      base: type.base,
      shade: type.shade,
      ring: Boolean(type.ring),
      x, y,
      r: types[i] === 'gas' ? range(rng, 74, 88) : range(rng, 44, 62),
      spots,
      find: pick(rng, type.finds),
      surveyed: false,
    });
  }

  return { stars, nebulae, planets };
}
