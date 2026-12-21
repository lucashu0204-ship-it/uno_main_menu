// 靜態常數：畫布尺寸、牌色、語錄、難度標籤、字型

export const H = 720;
export const CW = 104, CH = 148;
export const TABLE_CW = 96, TABLE_CH = 136;
export const FW = 88, FH = 124;
export const DEEP = { red: "#9e2520", yellow: "#b57b14", green: "#1d5240", blue: "#1c4361" };
export const COLOR_HEX = { red: "#c83e37", yellow: "#d99b26", green: "#2b6e58", blue: "#2b5b7e", black: "#1c1917" };
export const ZH_COLOR = { red: "紅", yellow: "黃", green: "綠", blue: "藍" };
export const CONF_COLORS = ["#f4acb7", "#ffcad4", "#ffe5ec", "#d4af37", "#c83e37", "#f3ead8"];
export const DRAGON_GOLD = "#f4d35e";
export const EMOTES = [
  { id: "tea", stamp: "茶", text: "請用茶", bg: "#1d5240", fg: "#f3ead8" },
  { id: "thanks", stamp: "謝", text: "謝謝", bg: "#b57b14", fg: "#f3ead8" },
  { id: "gg", stamp: "讓", text: "承讓了！", bg: "#c83e37", fg: "#f3ead8" },
  { id: "nice", stamp: "妙", text: "好牌！", bg: "#2b5b7e", fg: "#f3ead8" },
  { id: "hurry", stamp: "催", text: "快點出牌", bg: "#d99b26", fg: "#141210" },
  { id: "mercy", stamp: "汗", text: "手下留情…", bg: "#1c4361", fg: "#f3ead8" },
  { id: "bring", stamp: "燃", text: "放馬過來！", bg: "#9e2520", fg: "#f4d35e" },
  { id: "oops", stamp: "哀", text: "失算了…", bg: "#3c234d", fg: "#f3ead8" },
  { id: "liuqi", stamp: "柳", text: "柳琪", bg: "#141210", fg: "#ff6b6b" },
  { id: "train", stamp: "練", text: "菜就多練", bg: "#5c1916", fg: "#f4d35e" },
  { id: "nailong", stamp: "龍", text: "我是奶龍", bg: "#f4d35e", fg: "#9e2520" }
];
export const NAILONG_OBJ = EMOTES.find(e => e.id === "nailong");
export const TRAIN_OBJ = EMOTES.find(e => e.id === "train");
export const DIFF_LABEL = { easy: "奶龍", normal: "普通", hard: "困難", online: "多人", tutorial: "教學" };
export const DIFF_FULL  = { easy: "奶龍模式", normal: "普通模式", hard: "困難模式", online: "多人對戰", tutorial: "新手教學" };
export const TOTAL_PER_COLOR = 25; // 每色 0×1 + 1-9×2 + Skip/Reverse/+2×2

export const PANEL_W = 236, PANEL_H = 128;
export const UI_FONT = '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif CJK TC", "Microsoft JhengHei", serif';
export const TITLE_FONT = '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif CJK TC", Georgia, serif';
