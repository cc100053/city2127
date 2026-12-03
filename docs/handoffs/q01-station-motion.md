# q01-station-motion — Q01 三站乘物運行及 B 運河水位（R2）

- Owner：cc100053
- 狀態：IN_PROGRESS（R2 實作及驗證完成，待 owner 審閱；owner 指示審閱通過後才合併 main）
- 分支：`claude/project-thread-vgywzx`（worktree `../city2127-q01-motion`）
- 基準：`dc7c88cd`（R1 合併後的 `origin/main`，2026-12-03）
- 最後驗證：見「驗證結果」
- 遠端：`origin/claude/project-thread-vgywzx`

## Session Git state

- 開始時：主 checkout 位於 `codex/q01-shore-interchange`（`25501638`，乾淨，未改動）；R1 worktree `../city2127-newmodels` 位於 `claude/project-thread-y8e4zw`（`9f42d8c4`，乾淨）。
- 本 session 先把 R1 合併 main：補記 owner 接受（`67de4cbd`），`--no-ff` 合併為 `dc7c88cd` 並推送；合併前 root 及 `survey` `npm test`、`git diff --check` 通過，合併後 root `npm test` 再通過，main CI 成功。其後移除 R1 worktree，從 `origin/main` 開本 worktree。
- 最後 fetch 的 origin/main：`dc7c88cd`（2026-12-03）。
- 開始時本地改動：NONE。
- 上游整合：NOT INTEGRATED（待 owner 審閱）。
- 衝突或同步阻礙：NONE。

## 目標及完成準則

R1 的三站交通工具全部靜止，B 運河水比灣面高 1 m。本輪：(1) A 空中艙、B 水上船、C 列車（協調者轉述為「car」，即 C 站的海底列車 `train-2127`，R1 未有列車，本輪新加）在城市時鐘上運行，近鏡內看得見；(2) B 運河水降至海平面。東北海岸淺黃「陸地」渲染殘留不屬本輪範圍（見下）。

## 涉及檔案

- `src/rotationMotion.ts`：三個 Q01 mover（`q12a-sky-port-tower-2127`、`q12b-water-station-2127`、`q12c-sea-ramp-station-2127`）
- `src/q01Station.ts`：`q01Train`（載入 `train-2127` 及 `q12c_train_path.json`）；B 移除 `q12b_water`，刪去 `CANAL_LIFT`
- `src/rotationLotModels.ts`：C 在 bake 前載入列車
- `src/odaibaScene.ts`：`cutUnderQ01Quay` 切走碼頭範圍內的岸地三角形
- `src/headlineCamera.ts`：`q01:ramp` 改為西北鏡位
- `tests/q01Motion.test.ts`（新增，已列入 `npm test`）
- 文件：`docs/PROJECT.md`、`docs/QUESTION_ROTATION_PLAN.md`、交接索引、[R1 交接](q01-station-siting.md)、變化總覽

## 已完成

- **A 空中艙（30 秒循環）：** 由 build_q12a_citypod.py 的泊位幾何推算（arrive 艙在 F2 L06 已滑入 70 %；轉向點 H 再向外 6.615 m；泊位再向內 2.835 m、低 0.3 m；L12 比 L06 高 28.8 m）。0–2 秒在遠處（H 外 60 m、高 20 m）原地轉向，2–9 秒機頭向塔飛近，9–11 秒在 H 轉身，11–13.5 秒倒後滑入泊位，靠泊至 17 秒，19.5 秒滑出，20–27 秒機頭向前爬升飛走。L12 艙（原 `q12a_pod_depart`）遲半個循環，所以近鏡內總有一艘在動。兩艘等候艙（F1 外）輕微上下浮動。航線以射線檢查，不碰塔身及空之環柱。
- **B 水上船（40 秒循環）：** 沿 build_q12b_boat.py 的 x 2 航道：0–3 秒在灣上遠處（站口外 100 m，避開約 140 m 外的建築）轉向，3–17 秒以水翼駛入、過站口後降落船身並橫移入 B2 泊位，停至 22 秒，22–28 秒倒退出站口，28–31 秒轉身，31–40 秒升上水翼駛出。航跡只在水翼高速段顯示，跟隨船身方向。B1 泊位的船靜止停泊。
- **C 列車（36 秒循環）：** `q01Train` 把城市的 `train-2127`（三卡）及站方 `q12c_train_path.json` 放在站體 GLB 座標內；運行時序取自 review_q12c.py（10 m/s，減速 2 m/s²），由隧道內 s 120 出發：0–14.5 秒出水上坡並停站，15.5–16.5 秒月台門開，19.5–20.5 秒關，21.5–36 秒沿原路退回海中。各卡中心 s + 10k，機頭向 s 減少方向並隨坡度仰起；過了隧道口（s 95.7）的車卡隱藏；車卡經過閘口（s 27 ± 6 m）時閘燈亮；車卡在水線附近（s 54–70）時顯示泡沫。減速動作（reduced motion）時列車停在月台，門開。
- **初始姿勢：** 三個 mover 在 prepare 時各套用一次靠泊時刻（A 15 秒、B 19 秒、C 18 秒），首幀及減速動作都不會出現 Blender 審閱姿勢或列車排在碼頭原點。
- **B 運河水位：** 運河範圍內唯一遮擋海面的是背景地面 `TERRAIN_LOW_DENSITY`（20 m 網格，約 0 m 高）。`cutUnderQ01Quay` 只刪去三頂點都在車站碼頭矩形內（x 10–104、z −506 至 −446）的三角形，即 x 10–90、z −463 至 −503 的八格；這些地面在 A／C 之下被 1.8 m 碼頭面蓋住，在 B 之下被 B 自帶鋪面蓋住，只有運河露出。運河水 `q12b_water` 原與灣面同為 −0.8 m（共面會 z-fight），改為移除，運河直接顯示城市海面，與站口外的灣水連成一片。`landscape` 材質及其 `needsUpdate` 未改動（東北海岸渲染殘留維持現狀）。
- **C 近鏡 `q01:ramp`：** 列車軌道在楔形北側（GLB x −11），R1 的西南鏡位只見屋頂公園，看不到列車。改為西北 (−82, 30, −398) 望向 (−5, 3, −470)，可見列車在閘口出水上坡；結果卡在畫面右側，不遮擋閘口。此為對 R1 已接受鏡位的改動，待 owner 確認。

## 驗證結果

- 驗證狀態：PARTIAL（自動測試及開發機瀏覽器檢查完成；owner 視覺驗收、展場硬件未做）
- 2026-12-03，開發 Mac，`b212e6a2`（實作）：
  - root `npm test`：PASS（含新 `tests/q01Motion.test.ts`：C 停站位置、隧道內隱藏、25° 仰角、退回對稱、門開關；B 泊位、水翼段、航跡跟隨、遠端轉向；A L06／L12 靠泊位置）。`npx tsc --noEmit`：PASS。`git diff --check`：PASS。`npm run build`：NOT RUN（owner 指示本輪不跑 build）。`survey`：本輪未改，未重跑。
  - 瀏覽器：Vite 開發伺服器 + Chrome headless 1600 × 900，`?rotation&nopanel&jump=Q01:<款>`，固定 `reviewTime` 逐格截圖。B 運河：站口平視日夜、俯視、斜視，運河內為城市海面，與灣水同高，無地面殘留；C 閘口：出水、上坡、停站各時刻；A：近鏡及泊位特寫。Page error 0。
  - 影片：`motionClip`（覆寫 `performance.now` 逐幀步進，30 fps，1280 × 720），見下方證據。
- 證據（Git 外）：`~/city2127-evidence/q01-station-siting/r2/`（`video/Q01-*.mp4` 及 poster；`stills/`）。
- 未量度 FPS；未在展場硬件測試。

## 已知問題

- A 空中艙寬 5.3 m，在 `q01:pods` 近鏡（約 150 m 外）只是小點；泊位特寫看得清楚。如要在近鏡更易讀，可調鏡位或加導引燈閃動，待 owner 意見。
- 列車使用 `train-2127` GLB 原材質（白色），未套用城市列車 `mobility.ts` 的角色材質。
- 灣上另有城市水上的士航線經過，畫面內有時同時見到其他船。
- 東北海岸淺黃「陸地」渲染殘留（`TERRAIN_LOW_DENSITY` program 未重新編譯，見 R1 交接）仍在；修正會改變整個東北海岸外觀，須 owner 另行決定。
- 站前廣場仍未接城市道路。

## 重要決定

- owner 2026-12-03「Q01 ok」接受 R1，並於較早指示「做完再 merge main」：R1 已合併；R2 同樣待 owner 審閱後才合併。
- 「car」理解為 C 站列車（三站的交通工具為空中艙、船、列車）。
- 運河水採用城市海面而非站體自帶水面，避免共面閃爍並與灣水連續。

## 下一步

owner 審閱 R2 影片及相片（尤其 `q01:ramp` 新鏡位、空中艙在近鏡的大小）。接受後合併 main（先跑 root `npm test`、`git diff --check`），移除 `../city2127-q01-motion` worktree。之後可考慮：C 閘口泡沫及水滴、A 導引燈、站前廣場接路。
