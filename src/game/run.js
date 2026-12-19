const RANK_ORDER = ['C', 'B', 'A', 'S'];

export function rankFor({ time = 0, caught = 0, restarts = 0, practice = false, par = 600 }) {
  if (practice) return null;
  const p = Number(par) > 0 ? Number(par) : 600;
  const penalty = Math.max(0, time) + caught * 90 + restarts * 20;
  if (caught === 0 && penalty <= p * 0.7) return 'S';
  if (penalty <= p) return 'A';
  if (penalty <= p * 1.3) return 'B';
  return 'C';
}

export function isBetterRank(candidate, current) {
  if (!candidate) return false;
  if (!current) return true;
  return RANK_ORDER.indexOf(candidate) > RANK_ORDER.indexOf(current);
}

export function medalsFor({
  maxSuspicion = 1,
  rewards = {},
  gameTime = Infinity,
  usedHallPass = false,
  caught = 0,
  practice = false,
  par = 600,
} = {}) {
  const medals = [];
  if (maxSuspicion <= 0.5) medals.push('Ghost');
  const rewardCount = Object.values(rewards).reduce((a, b) => a + b, 0);
  if (!practice && rewardCount === 0) medals.push('Purist');
  if (Number.isFinite(gameTime) && gameTime <= (Number(par) || 600)) {
    medals.push('Speedrunner');
  }
  if (!usedHallPass && caught === 0) medals.push('Untouchable');
  return medals;
}

export function formatTime(seconds) {
  const s = Math.max(0, Math.round(seconds));
  const m = Math.floor(s / 60);
  return m > 0 ? `${m}:${String(s % 60).padStart(2, '0')}` : `${s}s`;
}

export function normalizeProgress(data) {
  const unlocked = Math.max(1, Math.min(6, Number(data?.unlocked) || 1));
  const bestRank = RANK_ORDER.includes(data?.bestRank) ? data.bestRank : null;
  const rawTime = Number(data?.bestTime);
  const bestTime = Number.isFinite(rawTime) && rawTime > 0 ? rawTime : null;
  return { unlocked, bestRank, bestTime };
}

export function normalizeSchoolProgress(data) {
  const schools = {};
  const raw = data?.schools;
  if (raw && typeof raw === 'object') {
    for (const [id, rec] of Object.entries(raw)) {
      if (!rec || typeof rec !== 'object') continue;
      const bestRank = RANK_ORDER.includes(rec.bestRank) ? rec.bestRank : null;
      const rawTime = Number(rec.bestTime);
      const bestTime = Number.isFinite(rawTime) && rawTime > 0 ? rawTime : null;
      const cleared = !!rec.cleared || !!bestRank || bestTime != null;
      schools[id] = { cleared, bestRank, bestTime };
    }
  }
  return { schools };
}

export function recordSchoolClear(progress, schoolId, { rank = null, time = null } = {}) {
  const base = progress?.schools && typeof progress.schools === 'object' ? progress.schools : {};
  const schools = { ...base };
  if (!schoolId) return { schools };
  const prev = schools[schoolId] || { cleared: false, bestRank: null, bestTime: null };
  const next = { ...prev, cleared: true };
  if (rank && isBetterRank(rank, prev.bestRank)) next.bestRank = rank;
  if (Number.isFinite(time) && time > 0 && (prev.bestTime == null || time < prev.bestTime)) {
    next.bestTime = time;
  }
  schools[schoolId] = next;
  return { schools };
}
