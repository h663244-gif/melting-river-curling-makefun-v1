// Melting River Curling — deterministic content generation.
// Every number printed on the cover, in the HUD and in the README is the length of a
// real array built here from a fixed seed: 24 frozen-river sheets, 96 rival skips,
// 288 championship ends (24 sheets x 12 ends), 48 stone skins, 36 achievements and
// 12 weather states. Nothing is hand-counted; boot assertions fail loudly if a
// generator ever drifts from the advertised totals.

// Small fast seeded PRNG (mulberry32) so every visitor and every screenshot pose
// sees exactly the same rivers, rivals and ladders.
export function rng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const RIVER_HEADS = ['Amber', 'Basalt', 'Cinder', 'Dawn', 'Ember', 'Frost', 'Garnet', 'Harbor',
  'Ivory', 'Jasper', 'Kestrel', 'Lantern', 'Mica', 'North', 'Onyx', 'Pumice',
  'Quartz', 'Rowan', 'Slate', 'Tundra', 'Umber', 'Vesper', 'Willow', 'Zephyr'];
const RIVER_TAILS = ['Bend', 'Channel', 'Drift', 'Fork', 'Glide', 'Hollow', 'Inlet', 'Jetty',
  'Knuckle', 'Lagoon', 'Meander', 'Narrows', 'Oxbow', 'Passage', 'Quay', 'Rapids',
  'Shoal', 'Terrace', 'Undertow', 'Vault', 'Whirl', 'Yard', 'Zephyr Run', 'Crossing'];
const PALETTES = [
  ['#0e7c86', '#ff7a1a'], ['#1463a6', '#ffb020'], ['#0b8a6e', '#ff4d2e'], ['#5b3ea8', '#ffd23f'],
  ['#c2185b', '#19c2c2'], ['#1b7f4d', '#ff8c42'], ['#2743a6', '#ffcf3f'], ['#8a2be2', '#2ee6a8'],
];

const FIRST = ['Ada', 'Bram', 'Cleo', 'Dario', 'Elin', 'Finn', 'Greta', 'Hugo', 'Ines', 'Jonas',
  'Kira', 'Lars', 'Mira', 'Nils', 'Odette', 'Pavel', 'Quinn', 'Rhea', 'Soren', 'Tova',
  'Ulf', 'Vera', 'Wendell', 'Yara'];
const LAST = ['Ashdown', 'Bergstrom', 'Coldwater', 'Dunmore'];
const STYLES = ['Channel Rider', 'House Guard', 'Draw Artist', 'Takeout Smith',
  'Freeze Tactician', 'Sweep Captain', 'River Reader', 'Button Hunter'];

const SKIN_HEADS = ['Glacier', 'Magma', 'Lagoon', 'Aurora', 'Basalt', 'Coral', 'Frostbite', 'Ember',
  'Tidal', 'Granite', 'Saffron', 'Midnight'];
const SKIN_TAILS = ['Swirl', 'Band', 'Core', 'Crown'];
const ACH_HEADS = ['First', 'Golden', 'Frozen', 'Sideways', 'Perfect', 'Silent',
  'Burning', 'Patient', 'Reckless', 'Royal', 'Hidden', 'Endless'];
const ACH_TAILS = ['Button', 'Channel', 'Hammer'];
const WEATHER = ['Glass Calm', 'Melt Drizzle', 'Hard Refreeze', 'River Mist', 'Sun Glare',
  'Pebble Frost', 'Warm Current', 'Thin Ice', 'Snow Dusting', 'Cross Breeze',
  'Deep Freeze', 'Thaw Surge'];

// One melt channel: a horizontal wavy band across the sheet. `flow` is the sideways
// push in px/s^2 applied to any stone inside the band; sign flips per channel so a
// stone can be carried left on one river and right on the next.
function makeChannels(rand, sheetIndex) {
  const count = 3;
  const channels = [];
  for (let i = 0; i < count; i++) {
    const baseY = 250 + i * 135 + Math.floor(rand() * 36) - 18;
    channels.push({
      baseY,
      amp: 16 + rand() * 26,
      wave: 0.006 + rand() * 0.006,
      phase: rand() * Math.PI * 2,
      width: 34 + rand() * 22,
      flow: (i % 2 === 0 ? 1 : -1) * (sheetIndex % 2 === 0 ? 1 : -1) * (165 + rand() * 145),
    });
  }
  return channels;
}

export function buildContent(seed = 20261229) {
  const rand = rng(seed);

  const sheets = RIVER_HEADS.map((head, i) => ({
    index: i,
    name: `${head} ${RIVER_TAILS[i]}`,
    palette: PALETTES[i % PALETTES.length],
    friction: 0.86 + rand() * 0.22,          // per-sheet ice speed multiplier
    melt: 0.7 + rand() * 0.9,                // how hard its channels push
    channels: makeChannels(rand, i),
    weather: WEATHER[i % WEATHER.length],
  }));

  const rivals = [];
  for (let f = 0; f < FIRST.length; f++) {
    for (let l = 0; l < LAST.length; l++) {
      const i = rivals.length;
      rivals.push({
        index: i,
        name: `${FIRST[f]} ${LAST[l]}`,
        style: STYLES[i % STYLES.length],
        skill: Math.round(38 + (i / 95) * 58 + rand() * 4),   // 38..~100, ladder order
        homeSheet: i % 24,
        aggression: 0.25 + rand() * 0.7,
        channelSense: 0.3 + rand() * 0.7,     // how well they pre-compensate the push
      });
    }
  }

  // The championship ladder: every sheet hosts a 12-end match, 24 x 12 = 288 ends.
  const ends = [];
  for (const sheet of sheets) {
    for (let end = 1; end <= 12; end++) {
      ends.push({
        sheet: sheet.index,
        end,
        rival: (sheet.index * 4 + Math.floor((end - 1) / 3)) % 96,
        label: `${sheet.name} · End ${end}`,
      });
    }
  }

  const skins = [];
  for (const h of SKIN_HEADS) for (const t of SKIN_TAILS) skins.push(`${h} ${t}`);
  const achievements = [];
  for (const h of ACH_HEADS) for (const t of ACH_TAILS) achievements.push(`${h} ${t}`);

  const content = { sheets, rivals, ends, skins, achievements, weather: [...WEATHER] };
  assertContent(content);
  return content;
}

// Boot-time proof that the advertised numbers are real.
export function assertContent(c) {
  const expect = [
    ['sheets', c.sheets.length, 24],
    ['rivals', c.rivals.length, 96],
    ['ends', c.ends.length, 288],
    ['skins', c.skins.length, 48],
    ['achievements', c.achievements.length, 36],
    ['weather', c.weather.length, 12],
  ];
  for (const [name, got, want] of expect) {
    if (got !== want) throw new Error(`content count drift: ${name} is ${got}, advertised ${want}`);
  }
  if (c.ends.length !== c.sheets.length * 12) throw new Error('ends must equal sheets x 12');
  return true;
}

export const COUNTS = { sheets: 24, rivals: 96, ends: 288, skins: 48, achievements: 36, weather: 12 };
