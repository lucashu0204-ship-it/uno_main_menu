// 主題配色；T 為 live binding，切換請用 setTheme()

export const THEMES = {
  "朱漆茶室": { INK: "#141210", TATAMI: "#1b2821", TATAMI_D: "#101814", LACQUER: "#5c1916", LACQUER_IN: "#2a1210", GOLD: "#d4af37", GOLD_DARK: "#8c6d1f", SHU: "#c83e37", PAPER: "#f3ead8", WOOD: "#2b2118", MUTED: "#a39887" },
  "月見夜櫻": { INK: "#0e0d15", TATAMI: "#19182b", TATAMI_D: "#0f0e1a", LACQUER: "#3c234d", LACQUER_IN: "#1f1229", GOLD: "#e6c36e", GOLD_DARK: "#8f7538", SHU: "#d95b72", PAPER: "#f5eef2", WOOD: "#241d33", MUTED: "#9c94ad" },
  "枯山水竹": { INK: "#121714", TATAMI: "#233329", TATAMI_D: "#15211a", LACQUER: "#3b4f42", LACQUER_IN: "#1d2922", GOLD: "#c9b37e", GOLD_DARK: "#7d6e49", SHU: "#b84a39", PAPER: "#f2efe9", WOOD: "#28332c", MUTED: "#9aa69e" },
  // 以下兩款要用成就解鎖
  "藍染": { INK: "#0c1220", TATAMI: "#14233b", TATAMI_D: "#0b1526", LACQUER: "#1f4a78", LACQUER_IN: "#10253f", GOLD: "#d8c48a", GOLD_DARK: "#8a7a4c", SHU: "#c9574a", PAPER: "#eef2f4", WOOD: "#17233a", MUTED: "#93a3b8" },
  "金屏": { INK: "#17110a", TATAMI: "#3a2c12", TATAMI_D: "#221a0b", LACQUER: "#8a6a1f", LACQUER_IN: "#4a3810", GOLD: "#f0d274", GOLD_DARK: "#a58a3a", SHU: "#a8322a", PAPER: "#fbf3df", WOOD: "#2d2210", MUTED: "#bfae86" },
  "墨夜": { INK: "#08080a", TATAMI: "#18181c", TATAMI_D: "#0e0e11", LACQUER: "#2c2c34", LACQUER_IN: "#151519", GOLD: "#d9d4c4", GOLD_DARK: "#7d786a", SHU: "#a8433b", PAPER: "#f4f1ea", WOOD: "#1d1d22", MUTED: "#9a978f" },
  "櫻吹雪": { INK: "#1a0f14", TATAMI: "#3a2430", TATAMI_D: "#25161f", LACQUER: "#8a3a56", LACQUER_IN: "#4a1f30", GOLD: "#f4c6a0", GOLD_DARK: "#a9785a", SHU: "#d9557a", PAPER: "#fdf0f3", WOOD: "#331f29", MUTED: "#c09aa8", LEGEND: "sakura" },
  "金龍御殿": { INK: "#0b0503", TATAMI: "#2a0d08", TATAMI_D: "#130503", LACQUER: "#8c1408", LACQUER_IN: "#3d0703", GOLD: "#ffd25a", GOLD_DARK: "#b8862a", SHU: "#d9301c", PAPER: "#fff3d6", WOOD: "#2b1406", MUTED: "#d0a96a", LEGEND: "dragon" },
  "玄冰雪境": { INK: "#03101c", TATAMI: "#0e2a42", TATAMI_D: "#061726", LACQUER: "#1d5a82", LACQUER_IN: "#0b2c47", GOLD: "#bfe9ff", GOLD_DARK: "#6aa6c8", SHU: "#2f8fd0", PAPER: "#f1fbff", WOOD: "#0c2236", MUTED: "#8fb4cc", LEGEND: "ice" }
};
export let T = { ...THEMES["朱漆茶室"] };

export const BASE_THEMES = ["朱漆茶室", "月見夜櫻", "枯山水竹"];
export function setTheme(name) { if (THEMES[name]) T = { ...THEMES[name] }; }

// 設定裡選的基本主題記在這台裝置（成就主題另外記在收藏裡）
export function savedBaseTheme() {
  try { const v = localStorage.getItem('uno_theme'); if (BASE_THEMES.includes(v)) return v; } catch { /* 無儲存空間 */ }
  return BASE_THEMES[0];
}
export function saveBaseTheme(name) { try { localStorage.setItem('uno_theme', name); } catch { /* 無儲存空間 */ } }
