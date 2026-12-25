// 成就與解鎖（4.4）。進度記在這台裝置；std = 只在預設房規下計算（快速模式不影響）
export const ACHIEVEMENTS = [
  { id: "first_win", name: "首勝", desc: "贏下第一局" },
  { id: "uno_first", name: "一聲 UNO", desc: "第一次喊出 UNO" },
  { id: "all_diff", name: "三道門", desc: "三個難度都玩過" },
  { id: "all_win", name: "三冠", desc: "三個難度都贏過" },
  { id: "r10", name: "熟客", desc: "打滿 10 局" },
  { id: "r100", name: "老茶客", desc: "打滿 100 局" },
  { id: "streak3", name: "手感來了", desc: "三連勝" },
  { id: "streak5", name: "勢不可擋", desc: "五連勝" },
  { id: "stack8", name: "加倍奉還", desc: "把加牌疊到 +8 以上" },
  { id: "jump1", name: "先下手", desc: "第一次搶出（需開搶出房規）" },
  { id: "jump10", name: "搶牌王", desc: "累計搶出 10 次" },
  { id: "seven", name: "偷天換日", desc: "用 7 換牌後贏下那一局" },
  { id: "hard1", name: "破關", desc: "困難模式首勝（預設房規）" },
  { id: "hard3", name: "困難征服者", desc: "困難模式三連勝（預設房規）" },
  { id: "hit4", name: "打不倒", desc: "吃了三次 +4 還贏（預設房規）" },
  { id: "comeback", name: "逆轉王", desc: "手牌曾達 15 張還贏" },
  { id: "clean", name: "一張不抽", desc: "整局沒抽牌就贏（預設房規）" },
  { id: "wildend", name: "華麗收尾", desc: "最後一張打出變色牌" },
  { id: "plus4end", name: "最後一擊", desc: "最後一張打出 +4" },
  { id: "score150", name: "大豐收", desc: "單局拿到 150 分以上" },
  { id: "match1", name: "累計冠軍", desc: "贏得累計賽或連續對戰" },
  { id: "match500", name: "長征", desc: "拿下 500 分累計賽（預設房規）" },
  { id: "online1", name: "以牌會友", desc: "多人模式首勝" },
  { id: "revenge", name: "反殺", desc: "被嘲「菜就多練」之後贏下那一局", hidden: true },
  { id: "dragon", name: "奶龍之王", desc: "奶龍模式贏 10 局", hidden: true }
];

// 解鎖獎勵。need：成就 id；count：解鎖的成就數量
export const BACKS = [
  { id: "classic", name: "經典" },
  { id: "sakura", name: "櫻花", need: "first_win" },
  { id: "wave", name: "青海波", need: "r10" },
  { id: "enso", name: "墨圓", need: "streak3" },
  { id: "asanoha", name: "麻葉", need: "jump1" },
  { id: "gold", name: "金箔", need: "hard1" }
];
export const BONUS_THEMES = [
  { id: "藍染", need: "all_win" },
  { id: "金屏", count: 12 }
];
export const TITLES = [
  { id: "UNO 喊手", need: "uno_first" },
  { id: "搶牌王", need: "jump10" },
  { id: "加牌大師", need: "stack8" },
  { id: "勢不可擋", need: "streak5" },
  { id: "困難征服者", need: "hard3" },
  { id: "逆轉王", need: "comeback" },
  { id: "反殺達人", need: "revenge" },
  { id: "茶室之主", count: 15 }
];
export const BONUS_EMOTES = [
  { id: "soeasy", stamp: "哼", text: "就這？", bg: "#3c234d", fg: "#f4d35e", need: "hard1" },
  { id: "bow", stamp: "禮", text: "承讓承讓", bg: "#1d5240", fg: "#f3ead8", need: "match1" },
  { id: "again", stamp: "戰", text: "再來啊", bg: "#9e2520", fg: "#f3ead8", need: "r10" }
];
