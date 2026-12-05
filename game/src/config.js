// Far Reach — shared tuning for one survey run in the Vela Drift.
//
// Every module reads its numbers from here, so the feel of a run (how big
// the sector is, how fast the tank drains, how long a survey takes) can be
// adjusted in exactly one place. The world-kind table at the bottom is the
// game's whole bestiary: one entry per kind of world, with the colours the
// renderer paints it in and the log lines a finished survey can write.

export const SECTOR = {
  name: 'Vela Drift',
  width: 3200, // world units across
  height: 2400, // world units down
  planetCount: 9, // worlds to chart in a single run
  starCount: 360, // background stars scattered over the sector
  minPlanetGap: 330, // planets are placed at least this far apart
  edgeMargin: 190, // ... and at least this far from the sector edge
};

export const SHIP = {
  radius: 9,
  thrust: 300, // acceleration in units/s^2 while a burn key is held
  boostFactor: 2.0, // Shift multiplies thrust (and the fuel burn)
  dragPerSecond: 0.4, // share of velocity shed each second of coasting
  maxSpeed: 330, // cruising cap in units/s
  boostMaxSpeed: 560, // cap while boosting
};

export const FUEL = {
  capacity: 100,
  burnPerSecond: 2.4, // tank drain while the engine burns
  boostBurnPerSecond: 5.4, // tank drain while boosting
  cacheChance: 0.34, // rolled per planet when the sector is generated
  cacheMin: 12, // a fuel cache hands back between these two amounts
  cacheMax: 22,
};

export const SURVEY = {
  secondsNeeded: 2.6, // hold E inside range for this long to chart a world
  rangePadding: 64, // survey range is the planet's radius plus this
  progressDecay: 1.8, // unfinished progress drains this fast when E is let go
};

// One entry per kind of world. `base` is the lit colour, `shade` the
// night-side colour, `accent` the colour of surface detail. `radius` is the
// [min, max] the generator rolls. `finds` are the survey-log lines for the
// kind; a planet's find is picked from its kind's list when it is charted.
export const WORLD_KINDS = [
  {
    id: 'ice',
    label: 'ice world',
    base: '#cfe8f5',
    shade: '#6fa8c4',
    accent: '#ffffff',
    radius: [34, 48],
    finds: [
      'Cored the ice: methane bubbles older than the Drift itself.',
      'Radar found a dark sea moving slowly under the crust.',
      'Frost feathers on the ridge — the wind here writes in spirals.',
    ],
  },
  {
    id: 'ocean',
    label: 'ocean world',
    base: '#2f6fb4',
    shade: '#173f6e',
    accent: '#9fd4ff',
    radius: [38, 54],
    finds: [
      'No land anywhere. The storms below spell slow white spirals.',
      'Something long surfaced once, thought better of it, and dove.',
      'The whole planet hums a half-tone flat. Buoys would love it here.',
    ],
  },
  {
    id: 'desert',
    label: 'desert world',
    base: '#d9a45b',
    shade: '#96682f',
    accent: '#f7e0ac',
    radius: [32, 46],
    finds: [
      'Dunes in perfect ranks, all marching the same way. No wind today.',
      'A dry riverbed, and in it, footprints that stop mid-stride.',
      'Glass plain at the equator — something burned here, long ago.',
    ],
  },
  {
    id: 'jungle',
    label: 'jungle world',
    base: '#3f9e4d',
    shade: '#1d5529',
    accent: '#b5e48c',
    radius: [36, 50],
    finds: [
      'The canopy closes behind the survey beam like water.',
      'Choruses at dawn, in rounds, from a thousand green throats.',
      'Vines thick as docking cables. The ship declined to land.',
    ],
  },
  {
    id: 'rock',
    label: 'rock world',
    base: '#8d8577',
    shade: '#4f483a',
    accent: '#d6cdb6',
    radius: [30, 44],
    finds: [
      'Craters inside craters inside craters. A patient archivist.',
      'Ore seams bright enough to read by. Noted for whoever comes next.',
      'One mountain, alone, taller than it has any right to be.',
    ],
  },
  {
    id: 'volcanic',
    label: 'volcanic world',
    base: '#7a4030',
    shade: '#33190f',
    accent: '#ffa03c',
    radius: [34, 48],
    finds: [
      'Lava rivers braid and re-braid. The map will be wrong by Friday.',
      'Ash in the high air, still warm. Something is always erupting.',
      'A caldera the size of a sea, breathing slowly in its sleep.',
    ],
  },
  {
    id: 'tundra',
    label: 'tundra world',
    base: '#7fa3a1',
    shade: '#3e5c57',
    accent: '#e2efec',
    radius: [32, 46],
    finds: [
      'Permafrost polygons, regular as paving. Nature, tidying up.',
      'A herd of something shaggy crossed the plain and was gone.',
      'The lakes are frozen mid-ripple, like a held breath.',
    ],
  },
  {
    id: 'crystal',
    label: 'crystal world',
    base: '#9a7fd4',
    shade: '#4c3483',
    accent: '#eadfff',
    radius: [30, 42],
    finds: [
      'Crystal spires ring when the solar wind rises. A struck bell.',
      'Light goes in one colour and comes out three. Logged twice.',
      'A forest of prisms, growing a millimetre a century, patiently.',
    ],
  },
  {
    id: 'gas',
    label: 'ringed giant',
    base: '#d9b380',
    shade: '#9c7443',
    accent: '#f9e8c4',
    radius: [62, 76],
    ring: true, // the renderer gives this kind a ring system
    finds: [
      'Bands within bands, turning at different speeds. Magnificent.',
      'The rings are young — shattered moon, still settling its affairs.',
      'A storm below has been raging for at least three centuries.',
    ],
  },
];
