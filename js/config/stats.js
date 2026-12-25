// 戰績：記在這台裝置的瀏覽器裡（單機的奶龍 / 普通 / 困難，以及多人對戰；教學不計）
const STATS_DIFFS = ["easy", "normal", "hard", "online"];
const STATS_KEY = "uno_stats_v1";
const STATS_TARGET_KEY = "uno_match_target";

function statsBlank() {
  const per = () => ({ easy: { g: 0, w: 0 }, normal: { g: 0, w: 0 }, hard: { g: 0, w: 0 }, online: { g: 0, w: 0 } });
  return { rounds: per(), matches: per(), streak: 0, best: 0, points: 0, bestRound: 0 };
}
function statsLoad() {
  const s = statsBlank();
  try {
    const raw = JSON.parse(localStorage.getItem(STATS_KEY));
    if (raw && typeof raw === "object") {
      for (const grp of ["rounds", "matches"]) for (const d of STATS_DIFFS) if (raw[grp] && raw[grp][d]) { s[grp][d].g = raw[grp][d].g | 0; s[grp][d].w = raw[grp][d].w | 0; }
      for (const k of ["streak", "best", "points", "bestRound"]) s[k] = raw[k] | 0;
    }
  } catch { /* 沒有紀錄或無儲存空間 */ }
  return s;
}
function statsSave() { try { localStorage.setItem(STATS_KEY, JSON.stringify(STATS)); } catch { /* 無儲存空間 */ } }

export const STATS = statsLoad();

// 一局結束：won = 真人是否贏、pts = 真人本局得分（輸了為 0）
export function recordRound(diff, won, pts = 0) {
  if (!STATS.rounds[diff]) return;
  STATS.rounds[diff].g++;
  if (won) { STATS.rounds[diff].w++; STATS.streak++; STATS.points += pts; STATS.bestRound = Math.max(STATS.bestRound, pts); }
  else STATS.streak = 0;
  STATS.best = Math.max(STATS.best, STATS.streak);
  statsSave();
}
// 一場累計賽結束
export function recordMatch(diff, won) {
  if (!STATS.matches[diff]) return;
  STATS.matches[diff].g++;
  if (won) STATS.matches[diff].w++;
  statsSave();
}
export function resetStats() { Object.assign(STATS, statsBlank()); statsSave(); }
export function statsRate(r) { return r.g ? Math.round((100 * r.w) / r.g) : 0; }
export function statsTotal(grp) { return STATS_DIFFS.reduce((a, d) => ({ g: a.g + STATS[grp][d].g, w: a.w + STATS[grp][d].w }), { g: 0, w: 0 }); }

export function loadMatchTarget() {
  try { const v = parseInt(localStorage.getItem(STATS_TARGET_KEY), 10); if ([0, 100, 200, 500].includes(v)) return v; } catch { /* 無儲存空間 */ }
  return 0;
}
export function saveMatchTarget(v) { try { localStorage.setItem(STATS_TARGET_KEY, String(v)); } catch { /* 無儲存空間 */ } }

// 匯入備份：每一項取較大值（不會讓現有紀錄變少）
export function importStats(raw) {
  if (!raw || typeof raw !== "object") return;
  for (const grp of ["rounds", "matches"]) for (const d of STATS_DIFFS) if (raw[grp] && raw[grp][d]) {
    STATS[grp][d].g = Math.max(STATS[grp][d].g, raw[grp][d].g | 0);
    STATS[grp][d].w = Math.max(STATS[grp][d].w, Math.min(raw[grp][d].w | 0, raw[grp][d].g | 0));
  }
  for (const k of ["streak", "best", "points", "bestRound"]) STATS[k] = Math.max(STATS[k], raw[k] | 0);
  statsSave();
}
