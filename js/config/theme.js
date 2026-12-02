// 主題配色；T 為 live binding，切換請用 setTheme()

export const THEMES = {
  "朱漆茶室": { INK: "#141210", TATAMI: "#1b2821", TATAMI_D: "#101814", LACQUER: "#5c1916", LACQUER_IN: "#2a1210", GOLD: "#d4af37", GOLD_DARK: "#8c6d1f", SHU: "#c83e37", PAPER: "#f3ead8", WOOD: "#2b2118", MUTED: "#a39887" },
  "月見夜櫻": { INK: "#0e0d15", TATAMI: "#19182b", TATAMI_D: "#0f0e1a", LACQUER: "#3c234d", LACQUER_IN: "#1f1229", GOLD: "#e6c36e", GOLD_DARK: "#8f7538", SHU: "#d95b72", PAPER: "#f5eef2", WOOD: "#241d33", MUTED: "#9c94ad" },
  "枯山水竹": { INK: "#121714", TATAMI: "#233329", TATAMI_D: "#15211a", LACQUER: "#3b4f42", LACQUER_IN: "#1d2922", GOLD: "#c9b37e", GOLD_DARK: "#7d6e49", SHU: "#b84a39", PAPER: "#f2efe9", WOOD: "#28332c", MUTED: "#9aa69e" }
};
export let T = { ...THEMES["朱漆茶室"] };

export function setTheme(name) { T = { ...THEMES[name] }; }
