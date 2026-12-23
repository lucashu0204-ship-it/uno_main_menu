// 多人房規（大廳「進階選項」，房主可開關）。key 對應 UNOGame 的 DEFAULT_RULES
export const RULE_LIST = [
  { key: "skipStack", label: "連 ban", desc: "「跳過」可疊加往下傳，接不住就停累計回合" },
  { key: "playDrawn", label: "抽完牌可直接出", desc: "抽到能出的牌可當回合打出，也可以不出" },
  { key: "stack", label: "+2 / +4 疊加", desc: "被加牌時可以再疊上去；關閉後只能乖乖抽" },
  { key: "drawUntil", label: "抽到能出為止", desc: "沒牌可出時一直抽，直到抽到能出的牌" },
  { key: "sevenSwap", label: "7 換牌", desc: "出 7 時選一個人交換手牌" },
  { key: "zeroRotate", label: "0 輪轉", desc: "出 0 時所有人的手牌往出牌方向傳" },
  { key: "jumpIn", label: "搶出", desc: "同色同數字的牌可以不等輪到就插隊出" },
  { key: "fast", label: "快速模式", desc: "電腦出牌和動畫加快，少等一點" }
];
// 和預設不同的房規，寫成一行給大家看
export function ruleSummary(rules = {}) {
  const on = [];
  if (rules.skipStack) on.push("連 ban");
  if (rules.playDrawn) on.push("抽完可直接出");
  if (rules.stack === false) on.push("禁止疊加");
  if (rules.drawUntil) on.push("抽到能出為止");
  if (rules.sevenSwap) on.push("7 換牌");
  if (rules.zeroRotate) on.push("0 輪轉");
  if (rules.jumpIn) on.push("搶出");
  if (rules.fast) on.push("快速模式");
  return on.join("、");
}

// 單機的房規：記在這台裝置上
const SOLO_KEY = "uno_solo_rules";
export function loadSoloRules() {
  try {
    const v = JSON.parse(localStorage.getItem(SOLO_KEY));
    if (v && typeof v === "object") return Object.fromEntries(RULE_LIST.filter((r) => typeof v[r.key] === "boolean").map((r) => [r.key, v[r.key]]));
  } catch { /* 沒有紀錄 */ }
  return {};
}
export function saveSoloRules(v) { try { localStorage.setItem(SOLO_KEY, JSON.stringify(v)); } catch { /* 無儲存空間 */ } }
export const ruleOn = (rules, key) => (key === "stack" ? rules[key] !== false : !!rules[key]);
