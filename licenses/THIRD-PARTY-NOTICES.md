# 第三方元件總表

THE BATTLE 網頁互連版 1.11.0，更新日期 2026-12-30。

本軟體使用的第三方元件均依各自的授權條款使用及標示，授權全文在同一個資料夾，也可以在遊戲的「說明」→「版權與授權」檢視。

| 名稱 | 版本 | 用途 | 授權 | 版權人 | 官方來源 | 是否修改 | 使用方式 | 授權全文 |
|---|---|---|---|---|---|---|---|---|
| Go 標準函式庫與執行環境 | 1.27.5 | 遊戲規則與連線判斷 | BSD-3-Clause | The Go Authors | https://go.dev | 否 | 編譯進 rules.wasm；wasm_exec.js 為原檔 | Go-BSD-3-Clause.txt |
| Trystero（trystero、@trystero-p2p/nostr、@trystero-p2p/core） | 0.27.0 | 玩家互連 | MIT | Dan Motzenbecker | https://github.com/dmotz/trystero | 只把 `vendor/nostr` 的 3 行匯入路徑改成相對路徑 | 隨網頁載入 | Trystero-MIT.txt |
| noble-secp256k1 | 3.2.0 | 公共配對網路的簽章 | MIT | Paul Miller | https://github.com/paulmillr/noble-secp256k1 | 內容沒有修改，檔名改為 secp256k1.mjs | 隨網頁載入 | noble-secp256k1-MIT.txt |
| Space Grotesk | 2026-12-26 取得 | 標題字型 | OFL-1.1 | The Space Grotesk Project Authors | https://github.com/floriankarsten/space-grotesk | 只保留用到的字，由 Google Fonts 產生 | 隨附字型檔 | SpaceGrotesk-OFL-1.1.txt |
| JetBrains Mono | 2026-12-26 取得 | 數字字型 | OFL-1.1 | The JetBrains Mono Project Authors | https://github.com/JetBrains/JetBrainsMono | 只保留用到的字，由 Google Fonts 產生 | 隨附字型檔 | JetBrainsMono-OFL-1.1.txt |
| Noto Sans TC | 2026-12-30 取得 | 中文與題目字型、導覽文件 | OFL-1.1 | Adobe | https://github.com/notofonts/noto-cjk | 只保留用到的字，由 Google Fonts 產生 | 隨附字型檔 | NotoSansTC-OFL-1.1.txt |

## 系統元件與外部服務，未隨附

- 網頁瀏覽器與系統字型：使用電腦或手機上原有的版本。
- Nostr 公共中繼站：配對用，由各站的營運者提供。
- Google 與 Cloudflare 的 STUN 服務：偵測連線位址。

## 資料來源

- 單字級別依使用者提供的「高中英文參考詞彙表」整理，只收錄單字、級別與詞性。
- 120 題題目為本專案撰寫。
