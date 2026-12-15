# Fuji B3 R15 · 雙翼結構

接續 [R14.5 五組目標對照](fuji-vertical-r14-5.md)。下圖上排 R14、下排 R15，左至右 12、18、22 時。獨立檢視器預設 B，全城開發模式用 `fujiShape=B`，展覽仍用原版 B3。

## 翼頂和樓板

兩道深色金屬收邊沿原有翼頂曲線，突出陶瓷面 8 cm。十塊退台樓板在面海直段加銀邊和分板縫，接縫止於圓角前。二十處石柱分叉各加一個柱箍和兩支斜撐，從柱箍伸至板底。遠鏡以輪廓為主，細縫要放大看。

![blade 翼頂](../../artifacts/fuji-vertical/r15/blade.jpg)
![terraces 分叉](../../artifacts/fuji-vertical/r15/terraces.jpg)

## 幕牆和入口

直播棚的橫框沿兩層控制廊轉角，停在佈景兩旁。海側窗橫框只到內側直框，中央仍能望入兩層高的室內。兩個入口在門楣與雨篷之間各加一組五片式回風百葉。

![studio 直播棚](../../artifacts/fuji-vertical/r15/studio.jpg)
![bay 海側窗](../../artifacts/fuji-vertical/r15/bay.jpg)
![entry 入口人視](../../artifacts/fuji-vertical/r15/entry.jpg)
![match 全貌](../../artifacts/fuji-vertical/r15/match.jpg)

## 驗證

沿用 R14.5 的鏡位、時間和擷取方式。以 `node --experimental-strip-types tests/fujiVertical.test.ts B` 檢查構件數、斜撐兩端落點、右窗九條視線、航線及合批成本。

| B 款 | R14 | R15 |
| --- | ---: | ---: |
| 主鏡銀球可見樣本 | 1,992 / 2,477 | 1,992 / 2,477 |
| 網格（扣除接駁乘客） | 78 | 78 |
| 三角面（同上） | 486,236 | 488,660 |

A-fast 相機、訪客和光球最小淨空依次為 7.69、4.21、3.16 m。的士最近 15.52 m，轉向包絡 11.72 m。未測展場預熱、連續幀率或實體 iPad。視覺待 rex 確認。

## 下一輪 polish

建議 R16 先看銀球反射。globe 的日景銀板仍偏白，夜景只有局部高光。用 globe、match 的 12、18、22 時和 A-fast 30.4 秒驗證天空與兩翼的反射，保留赤道劇場的可見度。
