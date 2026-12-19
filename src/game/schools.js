import { LEVELS, ROOM_BLUEPRINTS } from './levels.js';
import { variantFor } from './variants.js';
import { mirrorLevelX } from './transforms.js';
import { floorRefToIndex } from './vertical.js';

export const BASE_ROOM_IDS = LEVELS.map((room) => room.id);

export const SCHOOLS = [
  {
    id: 'maple-grove',
    name: 'Maple Grove Elementary',
    short: 'Maple Grove',
    kind: 'Elementary · K–5',
    blurb: 'A warm neighbourhood school, a busy main hallway and a bright art room.',
    accent: '#ff9f45',
    mood: {
      sky: '#b9d8ef',
      ground: '#8fa56c',
      floorA: '#e3c99b',
      floorB: '#d7bc8c',
      wall: '#f7ead2',
      trim: '#d8a85e',
      hemiSky: '#fff8e6',
      hemiGround: '#988867',
    },
    lockerColors: ['#e07a3f', '#4f9d9a'],
    mirror: [],
    rooms: [
      { id: 'classroom', name: 'Classroom 3B', short: 'CLASSROOM' },
      { id: 'hallway', name: 'Main Hallway', short: 'HALLWAY' },
      { id: 'office', name: 'Front Office', short: 'OFFICE' },
      { id: 'library', name: 'Library & PTA', short: 'LIBRARY' },
      { id: 'art', name: 'Art Room', short: 'ART ROOM' },
      { id: 'gym', name: 'Gymnasium', short: 'GYM' },
      { id: 'principal', name: "Principal's Office", short: 'PRINCIPAL' },
    ],
  },
  {
    id: 'cedar-ridge',
    name: 'Cedar Ridge Middle School',
    short: 'Cedar Ridge',
    kind: 'Middle School · Grades 6–8',
    blurb: 'Long lockered halls, a science lab and a quiet library wing.',
    accent: '#5fb8ff',
    mood: {
      sky: '#9fbcd9',
      ground: '#7b8b86',
      floorA: '#c3ccd6',
      floorB: '#b7c1cc',
      wall: '#e7edf5',
      trim: '#7f97b5',
      hemiSky: '#f4f9ff',
      hemiGround: '#7d8899',
    },
    lockerColors: ['#3d6fa8', '#2f5c8f'],
    mirror: ['hallway', 'library', 'science'],
    rooms: [
      { id: 'classroom', name: 'Room 204', short: 'CLASSROOM' },
      { id: 'hallway', name: 'Main Hallway', short: 'HALLWAY' },
      { id: 'office', name: 'Front Office', short: 'OFFICE' },
      { id: 'library', name: 'Library & PTA', short: 'LIBRARY' },
      { id: 'science', name: 'Science Lab', short: 'SCIENCE LAB' },
      { id: 'gym', name: 'Gymnasium', short: 'GYM' },
      { id: 'principal', name: "Principal's Office", short: 'PRINCIPAL' },
    ],
  },
  {
    id: 'northgate',
    name: 'Northgate High School',
    short: 'Northgate High',
    kind: 'High School · Grades 9–12',
    blurb: 'A sprawling high school: long halls, labs, a lunch hall and a full gym.',
    accent: '#e5484d',
    mood: {
      sky: '#b5c9de',
      ground: '#817f78',
      floorA: '#d2c3ad',
      floorB: '#c6b69f',
      wall: '#efe4d3',
      trim: '#9a2f3a',
      hemiSky: '#fff5ea',
      hemiGround: '#806a63',
    },
    lockerColors: ['#9c2f3c', '#d9a441'],
    mirror: ['classroom', 'library', 'cafeteria', 'gym'],
    rooms: [
      { id: 'classroom', name: 'Homeroom 12', short: 'CLASSROOM' },
      { id: 'hallway', name: 'Main Hallway', short: 'HALLWAY' },
      { id: 'office', name: 'Front Office', short: 'OFFICE' },
      { id: 'library', name: 'Library & PTA', short: 'LIBRARY' },
      { id: 'atrium', name: 'Three-Floor Atrium', short: 'ATRIUM' },
      { id: 'science', name: 'Science Lab', short: 'SCIENCE LAB' },
      { id: 'cafeteria', name: 'Cafeteria', short: 'CAFETERIA' },
      { id: 'gym', name: 'Gymnasium', short: 'GYM' },
      { id: 'principal', name: "Principal's Office", short: 'PRINCIPAL' },
    ],
  },
];

export function getSchool(id) {
  return SCHOOLS.find((s) => s.id === id) || null;
}

export function schoolRoomCount(school) {
  const s = typeof school === 'string' ? getSchool(school) : school;
  return s?.rooms?.length || 0;
}

export function schoolRoomIds(school) {
  const s = typeof school === 'string' ? getSchool(school) : school;
  return (s?.rooms || []).map((r) => r.id);
}

export function schoolParTotal(school) {
  const s = typeof school === 'string' ? getSchool(school) : school;
  if (!s) return 600;
  const total = s.rooms.reduce((sum, entry) => sum + (ROOM_BLUEPRINTS[entry.id]?.parTime || 0), 0);
  return total > 0 ? total : 600;
}

function nearestSignIndex(signs, exit) {
  let best = -1;
  let bestDist = Infinity;
  for (let i = 0; i < signs.length; i++) {
    const s = signs[i];
    const d = Math.hypot(s.x - exit.x, s.z - exit.z);
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  }
  return bestDist <= 5 ? best : -1;
}

export function resolveSchoolRoom(schoolOrId, index, { seed = null } = {}) {
  const school = typeof schoolOrId === 'string' ? getSchool(schoolOrId) : schoolOrId;
  if (!school || !school.rooms || index < 0 || index >= school.rooms.length) return null;
  const entry = school.rooms[index];
  const blueprint = ROOM_BLUEPRINTS[entry.id];
  if (!blueprint) return null;

  const base =
    seed !== null && seed !== undefined ? variantFor(blueprint, seed) : { ...blueprint };

  const prev = index > 0 ? school.rooms[index - 1] : null;
  const next = index < school.rooms.length - 1 ? school.rooms[index + 1] : null;
  const nextShort = next ? next.short || next.name.toUpperCase() : null;
  const nextText = next ? `TO ${nextShort}` : 'ESCAPE';

  const lockerColors = school.lockerColors || [];
  let lockerIdx = 0;
  const themeProp = (prop) => {
    if (prop.type !== 'lockers' || !lockerColors.length) return prop;
    const color = lockerColors[lockerIdx % lockerColors.length];
    lockerIdx += 1;
    return { ...prop, color };
  };
  const props = (base.props || []).map(themeProp);

  const themeSigns = (signList, exit, hasExit) => {
    const out = (signList || []).map((sign) => ({ ...sign }));
    if (!out.length) return out;
    let idx = out.findIndex((s) => s.text === 'EXIT');
    if (idx < 0 && hasExit) idx = nearestSignIndex(out, exit);
    if (idx >= 0) {
      const width = Math.max(out[idx].width ?? 1.9, nextText.length * 0.16 + 0.35);
      out[idx] = { ...out[idx], text: nextText, width };
    }
    return out;
  };

  const isMulti = Array.isArray(base.floors) && base.floors.length > 0;
  const exitFloor = base.exit ? floorRefToIndex(base, base.exit.floor ?? 0) : -1;
  const floors = isMulti
    ? base.floors.map((floor, fi) => ({
        ...floor,
        props: (floor.props || []).map(themeProp),
        signs: themeSigns(floor.signs, base.exit, !!base.exit && exitFloor === fi),
      }))
    : null;

  const signs = isMulti ? [] : themeSigns(base.signs, base.exit, !!base.exit);

  const roomName = entry.name || blueprint.name;
  const mood = { ...blueprint.mood, ...(school.mood || {}) };
  const label = `${school.name.toUpperCase()} · ROOM ${index + 1}/${school.rooms.length} · ${roomName.toUpperCase()}`;

  let def = {
    ...base,
    id: entry.id,
    roomId: entry.id,
    name: roomName,
    label,
    music: blueprint.music || blueprint.id,
    mood,
    props: isMulti ? [] : props,
    signs,
    ...(floors ? { floors } : {}),
    schoolId: school.id,
    schoolName: school.name,
    schoolShort: school.short,
    roomIndex: index,
    roomCount: school.rooms.length,
    connect: {
      from: prev ? { id: prev.id, name: prev.name || ROOM_BLUEPRINTS[prev.id]?.name } : null,
      to: next ? { id: next.id, name: next.name || ROOM_BLUEPRINTS[next.id]?.name, short: nextShort } : null,
    },
  };

  if ((school.mirror || []).includes(entry.id) && !isMulti) {
    def = mirrorLevelX(def);
  }

  return def;
}

export function resolveSchoolRooms(schoolOrId, opts = {}) {
  const school = typeof schoolOrId === 'string' ? getSchool(schoolOrId) : schoolOrId;
  if (!school) return [];
  return school.rooms.map((_, i) => resolveSchoolRoom(school, i, opts));
}
