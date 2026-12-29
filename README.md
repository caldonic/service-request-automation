# 日禾修繕 接單派工系統

水電、油漆、木作、冷氣這類修繕店用的接單流程：客人在線上填需求單並看到估價範圍，送出的案件進到派工看板，老闆排師傅和日期，每天晚上用 LINE 收到一則當天的總結。

網址：https://caldonic.github.io/service-request-automation/

## 處理的問題

- 客人常先問「大概多少錢」，同樣的問題每天要回很多次。
- 需求散在 LINE、電話、臉書訊息，忙起來會漏回。
- 師傅要打電話問明天去哪裡，老闆要翻好幾個地方才排得出行程。

## 功能

**線上估價**
- 五種服務：水電維修、室內油漆、木作櫃、浴室翻新、冷氣安裝
- 水電可複選項目；其他依坪數、台尺、間數或台數計價，有最低施工金額
- 屋齡 30 年以上、無電梯搬運、急件另外加計，明細逐項列出
- 漏水、木作、浴室翻新標示需到場勘查
- 必填稱呼和聯絡電話；手機版底部固定顯示估價

**派工看板**
- 新需求、已聯絡、已排程、施工中、完工五欄，卡片上的按鈕前進或退回
- 排程前必須選師傅和日期；已排程的案件不能清掉師傅或日期
- 新需求超過 24 小時未聯絡標紅
- 依師傅篩選；搜尋客人、電話、地區、服務

**每日總結**
- 新需求、超過 24 小時未聯絡、今天每位師傅的工作、各狀態件數、進行中案件估價合計
- 發送時間與對象設定、複製文字

可用鍵盤操作（分頁和服務選擇支援方向鍵），不使用彈出視窗。

## 截圖

（之後補上：`screenshots/form.png`、`screenshots/board.png`、`screenshots/line.png`、`screenshots/mobile.png`）

## 技術

- 前端：HTML、CSS、原生 JavaScript，不需編譯；資料存在瀏覽器 localStorage
- 估價與總結的計算在 `js/calc.js`（純函式，畫面和測試共用），價目在同一個檔案的 `SERVICES`
- 每日總結排程：`backend/daily_summary.py`，只用 Python 標準函式庫，讀案件 CSV、產生總結，用 LINE 官方帳號的 Messaging API 推播（LINE Notify 已在 2025 年 3 月停止服務）
- Python 版和網頁版的總結用同一份資料比對，文字必須一致

## 執行

網頁：直接用瀏覽器打開 `index.html`。

每日總結：

```
python backend/daily_summary.py                  # 印出總結，不發送
python backend/daily_summary.py --send           # 發送，需要下面兩個環境變數
```

- `LINE_CHANNEL_TOKEN`：LINE 官方帳號的 channel access token
- `LINE_TO`：接收者的 LINE userId

排程用 Windows 工作排程器或 Linux cron，每天在設定時間執行一次。

## 測試

```
node --test tests/*.test.js                      # 估價與總結 10 項
python -m unittest backend/test_daily_summary.py # Python 版總結與網頁版比對
node tests/make_sample.js                        # 改了資料或總結格式後，重新產生比對用的 CSV 和 expected_summary.txt
```

## 之後可以加

- 需求單存到 Google 試算表或資料庫，可上傳照片
- 價目表放在試算表，由老闆自己維護
- 看板登入，師傅只看得到自己的工作
- 新需求即時通知，客人收到確認訊息
