// 成就進度：判定、儲存、匯出 / 匯入
import { ACHIEVEMENTS, BACKS, BONUS_THEMES, FRAMES, SKINS, TITLES, achValue } from './achievements.js';
import { STATS, importStats } from './stats.js';

const PROGRESS_KEY = "uno_ach_v1";
const progressBlank = () => ({ done: {}, c: { jumps: 0, dragonWins: 0, hardStreak: 0, uno: 0, hardWins: 0, wildWins: 0, plus4Wins: 0, cleanWins: 0, comebacks: 0 }, equip: { back: "classic", theme: "", title: "", frame: "", skin: "" }, all: false, hidden: false });

function progressClean(raw) {
  const p = progressBlank();
  if (!raw || typeof raw !== "object") return p;
  for (const a of ACHIEVEMENTS) if (raw.done && raw.done[a.id]) p.done[a.id] = 1;
  for (const k of Object.keys(p.c)) p.c[k] = Math.max(0, (raw.c && raw.c[k]) | 0);
  for (const k of Object.keys(p.equip)) if (raw.equip && typeof raw.equip[k] === "string") p.equip[k] = raw.equip[k].slice(0, 12);
  p.all = raw.all === true;
  p.hidden = raw.hidden === true;
  return p;
}
function progressLoad() { try { return progressClean(JSON.parse(localStorage.getItem(PROGRESS_KEY))); } catch { return progressBlank(); } }

export const PROGRESS = progressLoad();
let freshIds = [];                                              // 剛解鎖、還沒顯示過的
export function saveProgress() { try { localStorage.setItem(PROGRESS_KEY, JSON.stringify(PROGRESS)); } catch { /* 無儲存空間 */ } }
export function takeFresh() { const out = freshIds; freshIds = []; return out; }
export function unlock(id) {
  if (PROGRESS.done[id]) return false;
  PROGRESS.done[id] = 1; freshIds.push(id); saveProgress();
  return true;
}
export const doneCount = () => Object.keys(PROGRESS.done).length;
export const rewardOpen = (r) => PROGRESS.all || (!r.need && !r.count) || (r.need ? !!PROGRESS.done[r.need] : doneCount() >= r.count);

// 進度條用的累計數字
export function progressValues() {
  const r = STATS.rounds, all = Object.values(r);
  return { ...PROGRESS.c, wins: all.reduce((a, x) => a + x.w, 0), games: all.reduce((a, x) => a + x.g, 0), best: STATS.best, points: STATS.points, bestRound: STATS.bestRound,
    onlineWins: r.online.w, normalWins: r.normal.w, dragonWins: Math.max(r.easy.w, PROGRESS.c.dragonWins), matchWins: Object.values(STATS.matches).reduce((a, m) => a + m.w, 0), done: doneCount() };
}

// 由戰績就能判斷的成就（舊紀錄也會補發）
export function checkStats() {
  const S = STATS, rounds = Object.values(S.rounds), wins = rounds.reduce((a, r) => a + r.w, 0), games = rounds.reduce((a, r) => a + r.g, 0);
  if (wins > 0) unlock("first_win");
  if (["easy", "normal", "hard"].every((d) => S.rounds[d].g > 0)) unlock("all_diff");
  if (["easy", "normal", "hard"].every((d) => S.rounds[d].w > 0)) unlock("all_win");
  if (games >= 10) unlock("r10");
  if (games >= 100) unlock("r100");
  if (S.best >= 3) unlock("streak3");
  if (S.best >= 5) unlock("streak5");
  if (S.rounds.online.w > 0) unlock("online1");
  if (Object.values(S.matches).some((m) => m.w > 0)) unlock("match1");
  const values = progressValues();
  for (const a of ACHIEVEMENTS) if (a.stat && a.stat !== "done" && achValue(a, values) >= a.goal) unlock(a.id);
  if (doneCount() >= 30) unlock("done30");
}

export function noteUno() { PROGRESS.c.uno++; saveProgress(); unlock("uno_first"); checkStats(); }
export function noteStack(total) { if (total >= 8) unlock("stack8"); }
export function noteJump() {
  PROGRESS.c.jumps++; saveProgress();
  unlock("jump1");
  if (PROGRESS.c.jumps >= 10) unlock("jump10");
}

// 一局結束。info：{ won, diff, std, used7, hit4, drew, maxHand, finisher, taunted, points }
export function noteRound(info) {
  const { won, diff, std } = info;
  if (diff === "easy" && won) PROGRESS.c.dragonWins++;
  if (diff === "hard" && std) PROGRESS.c.hardStreak = won ? PROGRESS.c.hardStreak + 1 : 0;
  if (won) {
    const c = PROGRESS.c;
    if (diff === "hard" && std) c.hardWins++;
    if (info.finisher === "Wild" || info.finisher === "Wild+4") c.wildWins++;
    if (info.finisher === "Wild+4") c.plus4Wins++;
    if (std && info.drew === 0) c.cleanWins++;
    if (info.maxHand >= 15) c.comebacks++;
  }
  saveProgress();
  if (won) {
    if (info.used7) unlock("seven");
    if (diff === "hard" && std) unlock("hard1");
    if (PROGRESS.c.hardStreak >= 3) unlock("hard3");
    if (std && info.hit4 >= 3) unlock("hit4");
    if (info.maxHand >= 15) unlock("comeback");
    if (std && info.drew === 0) unlock("clean");
    if (info.finisher === "Wild" || info.finisher === "Wild+4") unlock("wildend");
    if (info.finisher === "Wild+4") unlock("plus4end");
    if (info.points >= 150) unlock("score150");
    if (info.taunted) unlock("revenge");
  }
  checkStats();
}
export function noteMatch({ won, target, std }) {
  if (won) { unlock("match1"); if (std && target >= 500) unlock("match500"); }
}

// ---- 備份：把進度和戰績變成一串代碼 ----
export function exportCode() {
  const json = JSON.stringify({ v: 1, p: PROGRESS, s: STATS });
  return "UNO1." + btoa(unescape(encodeURIComponent(json)));
}
// 匯入：和本機取聯集（已解鎖的不會消失）。格式不對回傳 false
export function importCode(code) {
  try {
    const text = String(code || "").trim();
    if (!text.startsWith("UNO1.")) return false;
    const data = JSON.parse(decodeURIComponent(escape(atob(text.slice(5)))));
    if (!data || data.v !== 1) return false;
    const other = progressClean(data.p);
    Object.assign(PROGRESS.done, other.done);
    PROGRESS.all = PROGRESS.all || other.all;
    PROGRESS.hidden = PROGRESS.hidden || other.hidden;
    for (const k of Object.keys(PROGRESS.c)) PROGRESS.c[k] = Math.max(PROGRESS.c[k], other.c[k]);
    importStats(data.s);
    saveProgress(); checkStats(); takeFresh();
    return true;
  } catch { return false; }
}

// 兌換碼：good6767 解鎖全部收藏；andygay67 取得隱藏語錄。回傳給玩家看的訊息，不正確回傳 null
export function redeemCode(code) {
  const c = String(code || "").trim().toLowerCase();
  if (c === "good6767") { PROGRESS.all = true; saveProgress(); return "兌換成功！全部收藏已解鎖"; }
  if (c === "andygay67") { PROGRESS.hidden = true; saveProgress(); return "兌換成功！獲得 3 句隱藏語錄"; }
  return null;
}

// 目前裝備的外觀（沒解鎖的退回預設）
export function equipped() {
  const e = PROGRESS.equip;
  const back = BACKS.find((b) => b.id === e.back), title = TITLES.find((t) => t.id === e.title), theme = BONUS_THEMES.find((t) => t.id === e.theme);
  const frame = FRAMES.find((x) => x.id === e.frame);
  const skin = SKINS.find((x) => x.id === e.skin);
  return { skin: skin && rewardOpen(skin) ? skin.id : "", frame: frame && rewardOpen(frame) ? frame.id : "", back: back && rewardOpen(back) ? back.id : "classic", title: title && rewardOpen(title) ? title.id : "", theme: theme && rewardOpen(theme) ? theme.id : "" };
}
