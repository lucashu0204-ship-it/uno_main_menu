// 個人檔案：名字與頭像（只能選內建頭像；沒選就沒有頭像）。記在這台裝置
export const AVATARS = [
  { id: "sakura", name: "櫻", bg: "#8c2f52" }, { id: "moon", name: "月", bg: "#1f3a5f" }, { id: "fuji", name: "富士", bg: "#2b5b7e" }, { id: "wave", name: "波", bg: "#12506b" },
  { id: "bamboo", name: "竹", bg: "#24503a" }, { id: "tea", name: "茶", bg: "#6b4a2b" }, { id: "lantern", name: "燈籠", bg: "#2b1d33" }, { id: "fan", name: "扇", bg: "#7a3b1d" },
  { id: "cat", name: "貓", bg: "#3d3d4a" }, { id: "fox", name: "狐", bg: "#4a2a5a" }, { id: "fish", name: "鯉", bg: "#1d4a55" }, { id: "daruma", name: "達摩", bg: "#5a4a14" },
  { id: "rabbit", name: "兔", bg: "#6a3550" }, { id: "panda", name: "熊貓", bg: "#3f6b4f" }, { id: "owl", name: "梟", bg: "#25304f" }, { id: "frog", name: "蛙", bg: "#1f4638" },
  { id: "dango", name: "糰子", bg: "#7a3a46" }, { id: "maple", name: "楓", bg: "#3a2418" }, { id: "crane", name: "鶴", bg: "#8a2a24" }, { id: "onigiri", name: "飯糰", bg: "#2f5a6a" }, { id: "nailong", name: "奶龍", bg: "#f0b416" }
];
const PROFILE_KEY = "uno_profile_v1";
export const avatarId = (id) => (AVATARS.some((a) => a.id === id) ? id : "");
const cleanName = (v) => String(v || "").trim().slice(0, 12);

function profileLoad() {
  let p = {}, old = "";
  try { p = JSON.parse(localStorage.getItem(PROFILE_KEY)) || {}; } catch { /* 沒有紀錄 */ }
  try { old = localStorage.getItem("uno_name") || ""; } catch { /* 無儲存空間 */ }   // 以前多人模式輸入過的暱稱
  return { name: cleanName(p.name || old), avatar: avatarId(p.avatar) };
}
export const PROFILE = profileLoad();
function profileSave() {
  try { localStorage.setItem(PROFILE_KEY, JSON.stringify(PROFILE)); localStorage.setItem("uno_name", PROFILE.name); } catch { /* 無儲存空間 */ }
}
export function setProfileName(v) { PROFILE.name = cleanName(v); profileSave(); }
export function setProfileAvatar(id) { PROFILE.avatar = avatarId(id); profileSave(); }
