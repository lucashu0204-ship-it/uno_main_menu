// 成就與解鎖（4.4）。進度記在這台裝置；std = 只在預設房規下計算（快速模式不影響）
export const ACHIEVEMENTS = [
  { id: "first_win", cat: 0, name: "首勝", desc: "贏下第一局" },
  { id: "uno_first", cat: 0, name: "一聲 UNO", desc: "第一次喊出 UNO" },
  { id: "all_diff", cat: 0, name: "三道門", desc: "三個難度都玩過" },
  { id: "all_win", cat: 1, name: "三冠", desc: "三個難度都贏過" },
  { id: "r10", stat: "games", goal: 10, cat: 0, name: "熟客", desc: "打滿 10 局" },
  { id: "r100", stat: "games", goal: 100, cat: 1, name: "老茶客", desc: "打滿 100 局" },
  { id: "streak3", stat: "best", goal: 3, cat: 0, name: "手感來了", desc: "三連勝" },
  { id: "streak5", stat: "best", goal: 5, cat: 1, name: "勢不可擋", desc: "五連勝" },
  { id: "stack8", cat: 2, name: "加倍奉還", desc: "把加牌疊到 +8 以上" },
  { id: "jump1", cat: 0, name: "先下手", desc: "第一次搶出（需開搶出房規）" },
  { id: "jump10", stat: "jumps", goal: 10, cat: 2, name: "搶牌王", desc: "累計搶出 10 次" },
  { id: "seven", cat: 2, name: "偷天換日", desc: "用 7 換牌後贏下那一局" },
  { id: "hard1", cat: 1, name: "破關", desc: "困難模式首勝（預設房規）" },
  { id: "hard3", cat: 1, name: "困難征服者", desc: "困難模式三連勝（預設房規）" },
  { id: "hit4", cat: 2, name: "打不倒", desc: "吃了三次 +4 還贏（預設房規）" },
  { id: "comeback", cat: 2, name: "逆轉王", desc: "手牌曾達 15 張還贏" },
  { id: "clean", cat: 2, name: "一張不抽", desc: "整局沒抽牌就贏（預設房規）" },
  { id: "wildend", cat: 2, name: "華麗收尾", desc: "最後一張打出變色牌" },
  { id: "plus4end", cat: 2, name: "最後一擊", desc: "最後一張打出 +4" },
  { id: "score150", stat: "bestRound", goal: 150, cat: 1, name: "大豐收", desc: "單局拿到 150 分以上" },
  { id: "match1", cat: 1, name: "累計冠軍", desc: "贏得累計賽或連續對戰" },
  { id: "match500", cat: 1, name: "長征", desc: "拿下 500 分累計賽（預設房規）" },
  { id: "online1", cat: 0, name: "以牌會友", desc: "多人模式首勝" },
  { id: "revenge", cat: 3, name: "反殺", desc: "被嘲「菜就多練」之後贏下那一局", hidden: true },
  { id: "dragon", stat: "dragonWins", goal: 10, cat: 3, name: "奶龍之王", desc: "奶龍模式贏 10 局", hidden: true },
  { id: "w10", cat: 0, stat: "wins", goal: 10, name: "十勝", desc: "累計贏 10 局" },
  { id: "uno25", cat: 0, stat: "uno", goal: 25, name: "喊聲震天", desc: "累計喊 UNO 25 次" },
  { id: "online5", cat: 0, stat: "onlineWins", goal: 5, name: "牌友成群", desc: "多人模式贏 5 局" },
  { id: "normal10", cat: 0, stat: "normalWins", goal: 10, name: "茶室常客", desc: "普通模式贏 10 局" },
  { id: "pts1000", cat: 0, stat: "points", goal: 1000, name: "千分起步", desc: "累計得分 1000" },
  { id: "w50", cat: 1, stat: "wins", goal: 50, name: "五十勝", desc: "累計贏 50 局" },
  { id: "streak10", cat: 1, stat: "best", goal: 10, name: "十連勝", desc: "連贏 10 局" },
  { id: "pts5000", cat: 1, stat: "points", goal: 5000, name: "五千大關", desc: "累計得分 5000" },
  { id: "match5", cat: 1, stat: "matchWins", goal: 5, name: "常勝將軍", desc: "贏得 5 場累計賽或連續對戰" },
  { id: "wild10", cat: 2, stat: "wildWins", goal: 10, name: "變色大師", desc: "用變色牌收尾 10 次" },
  { id: "plus4w5", cat: 2, stat: "plus4Wins", goal: 5, name: "四張奉上", desc: "用 +4 收尾 5 次" },
  { id: "clean5", cat: 2, stat: "cleanWins", goal: 5, name: "不動如山", desc: "一張不抽贏 5 局（預設房規）" },
  { id: "comeback5", cat: 2, stat: "comebacks", goal: 5, name: "絕地大師", desc: "手牌曾達 15 張還贏 5 次" },
  { id: "w200", cat: 3, stat: "wins", goal: 200, name: "兩百勝", desc: "累計贏 200 局" },
  { id: "r500", cat: 3, stat: "games", goal: 500, name: "以茶為家", desc: "打滿 500 局" },
  { id: "hard10", cat: 3, stat: "hardWins", goal: 10, name: "困難十勝", desc: "困難模式贏 10 局（預設房規）" },
  { id: "hard30", cat: 3, stat: "hardWins", goal: 30, name: "牌聖", desc: "困難模式贏 30 局（預設房規）" },
  { id: "best300", cat: 3, stat: "bestRound", goal: 300, name: "一擊千金", desc: "單局拿到 300 分" },
  { id: "jump50", cat: 3, stat: "jumps", goal: 50, name: "電光石火", desc: "累計搶出 50 次" },
  { id: "done30", cat: 3, stat: "done", goal: 30, name: "收藏家", desc: "解鎖 30 個成就" }
];

// 解鎖獎勵。need：成就 id；count：解鎖的成就數量
export const ACH_CATS = [{ name: "入門", mark: "茶", color: "#2b6e58" }, { name: "實力", mark: "勝", color: "#2b5b7e" }, { name: "技巧", mark: "技", color: "#9e3a30" }, { name: "傳說", mark: "極", color: "#6a4a9e" }];
export const achValue = (a, values) => (a.stat ? values[a.stat] || 0 : 0);
export const FRAMES = [
  { id: "bronze", name: "青銅", need: "first_win" }, { id: "silver", name: "白銀", need: "w10" }, { id: "gold", name: "黃金", need: "w50" },
  { id: "sakura", name: "落櫻", need: "uno25" }, { id: "wave", name: "流水", need: "online5" }, { id: "flame", name: "烈焰", need: "streak10" }, { id: "royal", name: "紫雲", count: 30 }
];
export const frameId = (id) => (FRAMES.some((f) => f.id === id) ? id : "");
export const BACKS = [
  { id: "classic", name: "經典" },
  { id: "sakura", name: "櫻花", need: "first_win" },
  { id: "wave", name: "青海波", need: "r10" },
  { id: "enso", name: "墨圓", need: "streak3" },
  { id: "asanoha", name: "麻葉", need: "jump1" },
  { id: "gold", name: "金箔", need: "hard1" },
  { id: "moon", name: "月夜", need: "all_diff" }, { id: "koi", name: "紅鯉", need: "normal10" }, { id: "bamboo", name: "翠竹", need: "pts1000" },
  { id: "ember", name: "赤焰", need: "wild10" }, { id: "violet", name: "紫藤", need: "match5" }, { id: "legend", name: "玄金", count: 35 }
];
export const BONUS_THEMES = [
  { id: "藍染", need: "all_win" },
  { id: "金屏", count: 12 },
  { id: "墨夜", need: "w50" },
  { id: "櫻吹雪", count: 25, legend: true },
  { id: "金龍御殿", count: 30, legend: true }
];
export const TITLES = [
  { id: "UNO 喊手", need: "uno_first" },
  { id: "搶牌王", need: "jump10" },
  { id: "加牌大師", need: "stack8" },
  { id: "勢不可擋", need: "streak5" },
  { id: "困難征服者", need: "hard3" },
  { id: "逆轉王", need: "comeback" },
  { id: "反殺達人", need: "revenge" },
  { id: "茶室之主", count: 15 },
  { id: "百戰茶人", need: "r100" },
  { id: "牌聖", need: "hard30" },
  { id: "傳說雀士", count: 40 }
];
export const BONUS_EMOTES = [
  { id: "soeasy", stamp: "哼", text: "就這？", bg: "#3c234d", fg: "#f4d35e", need: "hard1" },
  { id: "bow", stamp: "禮", text: "承讓承讓", bg: "#1d5240", fg: "#f3ead8", need: "match1" },
  { id: "again", stamp: "戰", text: "再來啊", bg: "#9e2520", fg: "#f3ead8", need: "r10" },
  { id: "tea", stamp: "茶", text: "喝口茶吧", bg: "#2f4a2a", fg: "#f3ead8", need: "w10" },
  { id: "wow", stamp: "驚", text: "這也行？", bg: "#1f4a78", fg: "#f3ead8", need: "comeback" },
  { id: "luck", stamp: "運", text: "運氣真好", bg: "#7a5a14", fg: "#fff0b8", need: "clean" },
  { id: "wait", stamp: "慢", text: "等等我啊", bg: "#4a3a5e", fg: "#f3ead8", need: "jump10" },
  { id: "gg", stamp: "服", text: "心服口服", bg: "#5a2a2a", fg: "#f4d35e", need: "streak5" }
];
