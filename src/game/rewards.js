import { mulberry32 } from './rng.js';

export const REWARDS = {
  swift: {
    name: 'Swift Soles',
    short: 'SWIFT',
    desc: '+12% movement speed. Stacks.',
  },
  ghost: {
    name: 'Ghost Steps',
    short: 'GHOST',
    desc: 'Teachers fill detection 18% slower. Stacks.',
  },
  headstart: {
    name: 'Head Start',
    short: 'HEAD START',
    desc: 'Start each level unseen for 3s. Extra picks add 1.5s.',
  },
  scout: {
    name: 'Short Sight',
    short: 'SCOUT',
    desc: 'Teacher vision range shrinks 10%. Stacks.',
  },
  hallpass: {
    name: 'Hall Pass',
    short: 'HALL PASS',
    desc: 'One free save per level: respawn at the entrance instead of getting caught.',
  },
  paper: {
    name: 'Paper Trail',
    short: 'PAPER',
    desc: 'Press Q to throw a paper ball (2 charges per level). Teachers investigate the landing spot.',
    kind: 'verb',
  },
  lockerhide: {
    name: 'Locker Hide',
    short: 'LOCKER',
    desc: 'Press E at a locker to hide inside. You are invisible, but a teacher investigating that spot will open it.',
    kind: 'verb',
  },
  decoy: {
    name: 'Decoy Phone',
    short: 'PHONE',
    desc: 'Press G to throw a ringing phone. Teachers within 7m walk over to investigate. One per level.',
    kind: 'verb',
  },
  firedrill: {
    name: 'Fire Drill',
    short: 'FIRE DRILL',
    desc: 'Press F once per run: every teacher freezes and faces the nearest exit for 6s.',
    kind: 'verb',
  },
  teacherspet: {
    name: "Teacher's Pet",
    short: "TEACHER'S PET",
    desc: 'Carry a stack of books: walking through a cone fills suspicion at ×0.35. Running or sneaking breaks the disguise.',
    kind: 'verb',
  },
  sticky: {
    name: 'Sticky Note',
    short: 'NOTE',
    desc: 'Press T to leave a "BACK IN 5" note. The next patrolling teacher pauses there for 4s. One per level.',
    kind: 'verb',
  },
  squeaky: {
    name: 'Cursed: Squeaky Sneakers',
    short: 'SQUEAK',
    desc: '+25% movement speed, but walking noise radius becomes 2.5m.',
    kind: 'cursed',
  },
  overdue: {
    name: 'Cursed: Overdue Books',
    short: 'OVERDUE',
    desc: 'Paper balls have ×2 charges, but every teacher sees 30% farther.',
    kind: 'cursed',
  },
};

export function createRun({ practice = false, seed = null, daily = false } = {}) {
  const runSeed =
    seed == null ? (Math.floor(Math.random() * 0xffffffff) >>> 0) : Number(seed) >>> 0;
  return {
    seed: runSeed,
    daily: !!daily,
    rng: mulberry32(runSeed),
    rewards: {},
    levelTimes: [],
    caught: 0,
    restarts: 0,
    grace: 0,
    hallPassLeft: 0,
    levelStart: 0,
    levelTime: 0,
    gameTime: 0,
    maxSuspicion: 0,
    usedHallPass: false,
    phoneCharges: 0,
    fireDrillLeft: 0,
    stickyCharges: 0,
    practice,
  };
}

const KIND_WEIGHT = { stat: 3, verb: 1, cursed: 1.5 };

export function chooseRewards(owned, count = 3, rng = Math.random) {
  const pool = Object.keys(REWARDS);
  const unowned = pool.filter((id) => !owned[id]);
  const ownedIds = pool.filter((id) => owned[id]);
  const candidates = [...unowned, ...ownedIds];
  const picks = [];
  while (picks.length < Math.min(count, pool.length) && candidates.length) {
    let total = 0;
    for (const id of candidates) total += KIND_WEIGHT[REWARDS[id].kind || 'stat'];
    let roll = rng() * total;
    let index = candidates.length - 1;
    for (let i = 0; i < candidates.length; i++) {
      roll -= KIND_WEIGHT[REWARDS[candidates[i]].kind || 'stat'];
      if (roll <= 0) {
        index = i;
        break;
      }
    }
    picks.push(candidates[index]);
    candidates.splice(index, 1);
  }
  return picks;
}

export function addReward(run, id) {
  if (!REWARDS[id]) return false;
  run.rewards[id] = (run.rewards[id] || 0) + 1;
  return true;
}

export function rewardSpeedMult(run) {
  return 1 + 0.12 * (run.rewards.swift || 0) + 0.25 * (run.rewards.squeaky || 0);
}

export function rewardDetectMult(run) {
  return Math.max(0.45, 1 - 0.18 * (run.rewards.ghost || 0));
}

export function rewardRangeMult(run) {
  return (
    Math.max(0.6, 1 - 0.1 * (run.rewards.scout || 0)) *
    (1 + 0.3 * (run.rewards.overdue || 0))
  );
}

export function rewardGrace(run) {
  const stacks = run.rewards.headstart || 0;
  return stacks ? 3 + (stacks - 1) * 1.5 : 0;
}

export function hasPaper(run) {
  return (run.rewards.paper || 0) > 0;
}

export function paperCooldown(run) {
  const stacks = run.rewards.paper || 0;
  return stacks ? Math.max(2.8, 5.5 - (stacks - 1) * 0.8) : 0;
}

export function paperCharges(run) {
  return (run.rewards.paper || 0) * 2 * 2 ** (run.rewards.overdue || 0);
}

export function hasSqueaky(run) {
  return (run.rewards.squeaky || 0) > 0;
}

export function hasSticky(run) {
  return (run.rewards.sticky || 0) > 0;
}

export function hasTeacherPet(run) {
  return (run.rewards.teacherspet || 0) > 0;
}

export function hasLockerHide(run) {
  return (run.rewards.lockerhide || 0) > 0;
}

export function activeRewards(run) {
  return Object.keys(run.rewards)
    .filter((id) => run.rewards[id] > 0)
    .map((id) => ({ id, count: run.rewards[id], ...REWARDS[id] }));
}
