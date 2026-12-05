# P3 對位資料（2027 場景製作團隊用）

由 `node --experimental-strip-types scripts/alignmentMap.mjs <輸出資料夾>` 生成（需先開 `npm run dev -- --port 5180`），2026-12-05，分支 `pivot/2027-2127`。

- `basemap.jpg`：2127 城市俯視圖，北在上。橙圈為陸上地塊，藍圈為海上地塊，均為搬遷後的實際位置（`src/layout.ts` 的 `LOTS`）。圖上另標出主鏡位置及視角範圍、富士台控制點 (0, 0)、每 100 m 格線及 200 m 比例尺。已接入的隊友 2027 場地（Teleport 站、台場站、海浜公園、TOYOTA ARENA）同時顯示。
- `lots.json`、`lots.csv`：每個地塊的題目與選項、半徑、three.js 座標 (x, z)、masterplan 座標 (X, Y)、轉角 `yaw_deg`，以及原建造座標。`lots.json` 另附主鏡參數。

座標系：three.js 為 x 東、y 上、z 南；masterplan／Blender 為 X 東、Y 北、Z 上，原點為富士台控制點，換算為 X = x、Y = −z。2027 GLB 如把世界座標直接寫入頂點、所有節點為單位變換，城市便會按原位載入，不需另行對位（與 `asset/models/odaiba2027-*` 的做法相同）。
