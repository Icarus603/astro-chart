<div align="center">

<img src="design/banner.png" alt="星盤 Astro Studio" width="100%">

<br>

**一個住在你電腦裡的星盤。**<br>
深色星空、瘦金體、Swiss Ephemeris 精算，出生資料不離開你的機器。

<br>

[![下載 macOS 版](https://img.shields.io/badge/下載-macOS%20%C2%B7%20Apple%20Silicon-d4b26a?style=for-the-badge&labelColor=0a0f1f&logo=apple&logoColor=f1dca4)](https://github.com/Icarus603/astro-chart/releases/latest/download/Astro-Studio_darwin_aarch64.dmg)

[![CI](https://img.shields.io/github/actions/workflow/status/Icarus603/astro-chart/ci.yml?branch=main&style=flat-square&labelColor=0a0f1f&label=CI)](https://github.com/Icarus603/astro-chart/actions)
[![版本](https://img.shields.io/github/v/release/Icarus603/astro-chart?style=flat-square&color=d4b26a&labelColor=0a0f1f&label=版本)](https://github.com/Icarus603/astro-chart/releases/latest)
[![授權](https://img.shields.io/badge/授權-AGPL--3.0-8a91b4?style=flat-square&labelColor=0a0f1f)](LICENSE)
[![星曆](https://img.shields.io/badge/星曆-Swiss%20Ephemeris-8a91b4?style=flat-square&labelColor=0a0f1f)](https://www.astro.com/swisseph/)

</div>

<br>

## 為什麼又做一個

astro.com 的算法是好的，介面是上個世紀的。我想要一個**排得好看、讀得舒服**的星盤工具，而且不必把生日交給任何人。

所以它是這樣的：

- **全部在本機計算。** 星曆、城市資料、解讀文本都在 App 裡，不需要網路，也沒有帳號。
- **介面先於功能。** 深色星空、全頁大星盤，往下滑時星盤會轉動、縮小、淡出，內容像幕布一樣升上來蓋住它。
- **不接 AI 也讀得懂你的盤。** 解讀引擎是規則加預寫文本，每一句都附依據，懸停就會在盤上標出對應的星體。
- **想要 AI 的話，用你自己的 Claude。** 選配功能，預設關閉，直接呼叫本機的 Claude Code，不要 API key。

<br>

## 它能做什麼

<table>
<tr>
<td width="50%" valign="top">

### ◐ 本命盤
十大行星、凱龍、南北交點、莉莉絲、四大小行星、四軸、福點與宿命點。七種宮位制，回歸或恆星黃道。相位、格局（大三角、T 三角、大十字、風箏、上帝之指、神秘矩形、星群）、Jones 七種盤型、古典尊貴、日夜盤、逆行與出界，一併算好。

### ✦ 解讀報告與問答
把盤面反覆指向的主題挑出來，組成一篇可以讀的報告，可匯出 Markdown 或存成 PDF。也可以直接問「我適合什麼工作」「我的盲點是什麼」，答案附上依據。

### ☽ 今日天空
今天的月相（用 NASA 月面實測資料畫的真月亮）、月亮星座、空亡時段、逆行中的行星，以及今天的行運碰到你本命盤的哪裡。

</td>
<td width="50%" valign="top">

### ⟳ 預測
行運時間軸（甘特圖加強度曲線）、次限推運、太陽弧、太陽與月亮回歸、小限、法達星限。

### ⚭ 關係
比較盤、組合中點盤、時空中點盤，以及吸引、和諧、摩擦、深度、溝通五個面向的分數。

### ❖ 工具
天象日曆（換座、逆行、新月滿月、月亮空亡，可匯出 .ics）、擇時搜尋、出生時間校正輔助。

### ❒ 學習
九步新手導讀，加上收錄行星、星座、宮位、相位、格局與各種技法的百科。

</td>
</tr>
</table>

<br>

## 下載與安裝

1. 到 **[Releases](https://github.com/Icarus603/astro-chart/releases/latest)** 下載：Apple Silicon（M1 以後）選 `Astro-Studio_darwin_aarch64.dmg`，Intel Mac 選 `Astro-Studio_darwin_x64.dmg`。
2. 打開 DMG，把「星盤」拖進「應用程式」。
3. **第一次開啟請按右鍵 → 打開。** 這個版本沒有 Apple 開發者簽名，直接雙擊會被 Gatekeeper 擋下。

> 目前提供 macOS 版（Apple Silicon 與 Intel）。其他系統可以自己從原始碼編譯，見下方。

**自動更新。** 1.1.0 起，App 會在啟動時檢查 GitHub 上的新版，下載後用內建公鑰驗證簽章再安裝，可在「設定 → 更新」關閉。檢查更新只連到 github.com，不送出任何出生資料。

<br>

## 字體

介面用宋體排版，標題與 Logo 用**方正瘦金書**，英文用 **Zapfino**。字體不隨 App 發布；沒有安裝瘦金體時會退回宋體，一樣能用，只是少了那份清瘦的氣質。想要完整效果，請自行安裝方正瘦金書。

<br>

## 接上 Claude（選配）

在「設定 → AI」打開開關，App 會用這台電腦上的 `claude -p` 呼叫你已登入的 Claude Code。不需要 API key。Claude 只有唯讀的檔案工具，而且只能讀 App 為它準備的對話記憶資料夾，不能寫入、不能執行指令、不連你自己的 MCP。找不到指令時，在設定裡填入 `claude` 的路徑即可。

<br>

## 從原始碼編譯

需要 [bun](https://bun.sh)、Rust（stable）與 Tauri 2 的系統依賴。

```sh
git clone https://github.com/Icarus603/astro-chart.git
cd astro-chart
bun install

bun run tauri dev                          # 開發模式
bun run tauri build --bundles app,dmg      # 打包
```

測試：

```sh
cd src-tauri && cargo nextest run          # 計算引擎
bun test                                   # 解讀引擎與報告
```

### 發版

推送版本標籤就會自動打包、簽署並發布，不需要在本機打包：

```sh
bun run release 1.2.0     # 檢查與測試 → 改版本號 → 提交 → 打標籤 → 推送
```

GitHub Actions 會建出 Apple Silicon 與 Intel 兩個 DMG、簽署過的更新包，以及 App 內自動更新讀取的 `latest.json`。每次推送與 PR 也會跑完整的 CI：型別檢查、解讀引擎測試、Rust 計算引擎測試與試打包。

技術棧：Tauri 2、Svelte 5、SvelteKit、TypeScript、Rust；Swiss Ephemeris（C）以 `cc` 直接編譯進執行檔。設計決策見 [DESIGN.md](DESIGN.md)，完整功能清單見 [PLAN.md](PLAN.md)。

<br>

## 資料與致謝

| 內容 | 來源 | 授權 |
|---|---|---|
| 行星曆表 | [Swiss Ephemeris](https://www.astro.com/swisseph/)，Astrodienst AG | AGPL-3.0 |
| 城市與經緯度 | [GeoNames](https://www.geonames.org/) cities15000 | CC BY 4.0 |
| 月面影像 | NASA 科學視覺化工作室（SVS）LRO 月球反照率圖 | 公有領域 |
| 歷史夏令時間 | IANA 時區資料庫（chrono-tz） | 公有領域 |

<br>

## 授權

[AGPL-3.0-or-later](LICENSE)。Swiss Ephemeris 以 AGPL 提供，本專案隨之。

<div align="center">
<br>

<sub>占星是一種自我對話的語言，不是預言。<br>這裡的解讀僅供自我探索參考。</sub>

</div>
