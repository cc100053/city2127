# 時空跳躍排練矩陣（DEV）

本目錄的程式以一個大屏頁面、一部 iPad 頁面（手勢模式，使用 DEV 合成手）及職員 console 的狀態，連續跑完整旅程，並把每一格的時間線、截圖及判定寫到 Git 以外。用途是在展前反覆驗證「無須職員救場」，不屬於 `npm test`。只可在 scratch 資料庫上執行。

## 執行

```sh
cd survey && npm run build
export REHEARSAL_DIR=~/city2127-evidence/rehearsal CITY2127_PLAYWRIGHT_PATH=/path/to/playwright/index.mjs
mkdir -p $REHEARSAL_DIR/db
# survey 伺服器：時空跳躍、scratch 資料庫、PIN 2127（cells.mjs 重啟伺服器時沿用同一組設定）
SURVEY_TIMEJUMP=1 SURVEY_QUESTIONS=src/survey/questions.rotation.v1.json SURVEY_DB_PATH=$REHEARSAL_DIR/db/survey.sqlite \
  SURVEY_CONSOLE_PIN=2127 SURVEY_DEV_HAND=1 node --experimental-strip-types src/server/server.ts & echo $! > $REHEARSAL_DIR/survey.pid
cd .. && npm run dev -- --port 5173 --strictPort &
node scripts/rehearsal/run.mjs happyA cov1 walkQ2 socketBlip   # 格名見 cells.mjs
```

- 大屏使用 `/opening/?screen&timejump&quality=low`，1280×720 headless Chrome；iPad 使用 `/guest?hand&dev-hand`，1180×820。
- 每格輸出：`$REHEARSAL_DIR/cells/<格>/timeline.jsonl`（每秒一行：伺服器舞台、當前觀眾、旅程階段、iPad 頁面、大屏 FPS）、編號截圖（大屏及 iPad）、`verdict.json`。
- 判定：旅程四站皆到、最後回到 2027 主鏡（stage `city`、無當前觀眾、iPad 回到開始頁），而且大屏及 iPad 均無頁面錯誤。
- `coverage.json` 記錄已行過的選項；`rotate` 令每題依次選 A、B、C，九題輪抽約七位觀眾即覆蓋 27 個選項。
- 手勢的握拳、拖動及閘門均以合成手執行；真手、真 iPad 及場地網絡仍須按 [交接](../../docs/handoffs/integration-hardening.md) 的實機清單排練。
- 完成後停止上述兩個伺服器。重啟伺服器的格（`serverRestart*`、`socketBlip`、`serverDownLong`）會以 detached 方式另開一個伺服器，並改寫 `survey.pid`：停止時要讀檔案中**現在的** pid，並用 `lsof -iTCP:8787` 確認端口已經釋放。
