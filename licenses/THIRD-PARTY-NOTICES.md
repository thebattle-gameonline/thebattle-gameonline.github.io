# 第三方元件總表

THE BATTLE 連線測試 0.1.0，更新日期 2026-12-26。

本軟體使用的第三方元件均依各自的授權條款使用及標示，授權全文在同一個資料夾，也可以在測試頁的「說明」檢視。

| 名稱 | 版本 | 用途 | 授權 | 版權人 | 官方來源 | 是否修改 | 使用方式 | 授權全文 |
|---|---|---|---|---|---|---|---|---|
| Trystero（trystero、@trystero-p2p/nostr、@trystero-p2p/core） | 0.27.0 | 玩家互連 | MIT | Dan Motzenbecker | https://github.com/dmotz/trystero | 只把 `vendor/nostr` 的 3 行匯入路徑改成相對路徑 | 隨網頁載入 | Trystero-MIT.txt |
| noble-secp256k1 | 3.2.0 | 公共配對網路的簽章 | MIT | Paul Miller | https://github.com/paulmillr/noble-secp256k1 | 內容沒有修改，檔名改為 secp256k1.mjs | 隨網頁載入 | noble-secp256k1-MIT.txt |

## 系統元件與外部服務，未隨附

- 網頁瀏覽器與系統字型：使用電腦或手機上原有的版本。
- Nostr 公共中繼站：配對用，由各站的營運者提供。
- Google 與 Cloudflare 的 STUN 服務：偵測連線位址。
