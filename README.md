# UNO 和風茶室版 v4.4

橫向手機 / 電腦都能玩的網頁 UNO。單機（奶龍、普通、困難、新手教學）與多人連線。

## 怎麼玩

- **單檔版**：直接打開 `dist/uno.html`（語音已內嵌，可傳到手機）。
- **本機伺服器**：`npm install` 後 `npm start`，瀏覽器開顯示的網址。
- **部署到 Render**：用 `render.yaml` 建立 Web Service（建置 `npm install`、啟動 `npm start`）。

## 開發

| 指令 | 作用 |
| --- | --- |
| `npm test` | 跑全部測試 |
| `python3 build.py` | 重新打包 `dist/uno.html` |

改了版本號要一起改：`package.json`、`index.html`、`sw.js` 的 `CACHE`、`js/app/render.js` 的版本字樣。

## 目錄

- `js/app/` 畫面與流程　`js/game/` 規則與電腦 AI　`js/net/` 連線
- `js/config/` 可調參數（困難模式在 `hard.js`、房規在 `rules.js`、成就在 `achievements.js`）
- `js/audio/` 音效與合成配樂　`server/` 房間伺服器　`audio/` 語音檔　`tests/` 測試

## 資料

戰績、成就、設定都存在瀏覽器裡。換裝置前到主畫面左上角「個人檔案 → 收藏」匯出進度代碼。
