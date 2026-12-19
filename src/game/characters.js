export const DEFAULT_MODS = {
  speed: 1,
  sneak: 1,
  jump: 1,
  noise: 1,
  detect: 1,
  range: 1,
};

export const PLAYERS = [
  {
    id: 'boy',
    name: 'Milo Brooks',
    type: 'Boy',
    year: 'Year 9',
    goodAt: 'All-Rounder',
    goodAtDesc: 'Steady hands and a handy hop.',
    stats: { speed: 1, sneak: 1, jump: 1.1, noise: 1, detect: 1, range: 1 },
    palette: {
      skin: '#f0c08a',
      hair: '#3a2a20',
      top: '#2f7de1',
      bottom: '#2b3550',
      shoes: '#f0f0f0',
      backpack: '#ff7a3d',
    },
  },
  {
    id: 'girl',
    name: 'Ava Patel',
    type: 'Girl',
    year: 'Year 10',
    goodAt: 'Light-Footed',
    goodAtDesc: 'Moves fast and quiet while sneaking.',
    stats: { speed: 1, sneak: 1.18, jump: 1, noise: 0.75, detect: 1, range: 1 },
    palette: {
      skin: '#f2c196',
      hair: '#4a2c3a',
      top: '#e86a92',
      bottom: '#3b4a7a',
      shoes: '#f4f4f8',
      backpack: '#6fd0c8',
      longHair: true,
    },
  },
  {
    id: 'nerd',
    name: 'Theo Kim',
    type: 'Nerd',
    year: 'Year 12',
    goodAt: "Teacher's Favourite",
    goodAtDesc: 'Teachers take longer to suspect you.',
    stats: { speed: 1, sneak: 1, jump: 1, noise: 0.9, detect: 0.82, range: 1 },
    palette: {
      skin: '#e8b98d',
      hair: '#2e2a24',
      top: '#3d8f7a',
      bottom: '#5a5148',
      shoes: '#d9d4c8',
      backpack: '#8a6f4d',
      glasses: true,
    },
  },
  {
    id: 'sports',
    name: 'Jordan Cruz',
    type: 'Sports',
    year: 'Year 11',
    goodAt: 'Track Star',
    goodAtDesc: 'Fast runner and big jumper, but loud.',
    stats: { speed: 1.12, sneak: 1, jump: 1.18, noise: 1.2, detect: 1, range: 1 },
    palette: {
      skin: '#e2a878',
      hair: '#2a1f17',
      top: '#c93a3a',
      bottom: '#f0eee8',
      shoes: '#e6e2d6',
      backpack: null,
      headband: '#ffd23f',
    },
  },
  {
    id: 'emo',
    name: 'Raven Vale',
    type: 'Emo',
    year: 'Year 10',
    goodAt: 'Lurker',
    goodAtDesc: 'Teachers see a little less far. A little slower.',
    stats: { speed: 0.95, sneak: 1, jump: 1, noise: 1, detect: 1, range: 0.86 },
    palette: {
      skin: '#e9d4c4',
      hair: '#1b1a22',
      top: '#2a2433',
      bottom: '#23222e',
      shoes: '#141318',
      backpack: null,
      longHair: true,
      hood: '#3b3350',
    },
  },
];

export function playerById(id) {
  return PLAYERS.find((p) => p.id === id) || PLAYERS[0];
}

export function playerMods(character) {
  const stats = character?.stats || {};
  const mods = { ...DEFAULT_MODS };
  for (const key of Object.keys(DEFAULT_MODS)) {
    const v = Number(stats[key]);
    if (Number.isFinite(v) && v > 0) mods[key] = v;
  }
  return mods;
}

export function statChips(character) {
  const m = playerMods(character);
  const chips = [];
  const pct = (v) => `${Math.round(Math.abs(1 - v) * 100)}%`;
  if (m.speed !== 1) chips.push(`${m.speed > 1 ? 'SPEED +' : 'SPEED -'}${pct(m.speed)}`);
  if (m.sneak !== 1) chips.push(`SNEAK +${pct(m.sneak)}`);
  if (m.jump !== 1) chips.push(`JUMP +${pct(m.jump)}`);
  if (m.noise !== 1) chips.push(`${m.noise < 1 ? 'QUIET' : 'LOUD'} ${pct(m.noise)}`);
  if (m.detect !== 1) {
    chips.push(`SUSPICION ${m.detect < 1 ? '-' : '+'}${pct(m.detect)}`);
  }
  if (m.range !== 1) chips.push(`TEACHER SIGHT ${m.range < 1 ? '-' : '+'}${pct(m.range)}`);
  return chips;
}
