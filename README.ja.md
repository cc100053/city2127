# Mind craft― 選択の積み重ねでつくる都市 ―

**言語：** [繁體中文](README.md) · [English](README.en.md) · [日本語](README.ja.md)

お台場を舞台にした展示作品です。大画面はふだん **2027 年**のお台場を映しています。来場者が iPad で手のひらをかざすと、カメラがフジテレビの会場（HAL223）へ飛び込み、来場者は 9 問のうち 4 問に答えます。送信するとカメラが窓から飛び出し、「時の波」が街を **2127 年**に変え、来場者が選んだ四つの建物を順にめぐります。最後に波が戻り、街は 2027 年に帰って次の来場者を待ちます。本書は展示の起動手順です（`pivot/2027-2127` ブランチ、2026-12-06 時点）。作品内容と仕様は[文書索引](docs/README.md)を参照してください。

## 来場者一人の流れ（約 110〜130 秒）

| 段階 | 大画面 | iPad（`/guest?hand`） |
| --- | --- | --- |
| 待機 | 2027 年のメインカメラで 8 秒静止し、その後フジテレビを軸に左右 ±60° をゆっくり往復（180 秒で一往復）。下部に「手のひらを、かざしてください。」 | 住民登録（手のひらスキャンまたは「タッチで始める」） |
| 飛び込み | メインカメラからフジテレビの窓へ入り、HAL223 会場に着地 | 4 問（回答数の少ない 4 問） |
| 飛び出し（4D） | 窓を抜け、列車を追い、大リングをくぐり、空の環をかすめる。時の波がフジテレビから広がり、2027 年が画素ごとに 2127 年へ変わる | 「上の画面をご覧ください」 |
| 巡り | 四本の光柱のあと、画面の左から右へ一棟ずつ近景。各 4〜8 秒 | 一か所ごとに一画面：選択肢、効果の一文、視点の回転。4 秒後に「次へ」 |
| 結び「時の波、還る」 | メインカメラに戻り、波がフジテレビへ収束し、年が 2027 まで戻る。四本の光柱は光の筋となって消える（9 秒） | 結び：四枚の声のカード。手を止めたカードに同じ選択の割合を表示 |
| 次の来場者 | 旅が終わるまで次の人は始められない。終わると待機へ | 開始画面に鍵と旅の進行を表示し、終わると自動で開く |

残り 5 問は、この run の多数票の選択肢を表示します（同票・無票は初期選択肢）。

## 準備

- 展示用 PC（会場は Mac mini、3840×2160。Windows も可）：Git、**Node.js 24 以上**、WebGL 2 対応のデスクトップ版 Chrome。
- iPad 1 台：展示用 PC と同じ信頼できる LAN に接続し、HTTPS 証明書（mkcert の `rootCA.pem`、iPadOS の「証明書信頼設定」で完全な信頼を有効化）を導入済みであること。
- 初回と lockfile 更新後は、リポジトリ直下で `npm ci`、`survey/` で `npm ci` と `npm run fetch:hand-model` を実行します（手の模型がない場合 iPad はタッチのみ）。証明書と秘密鍵は `survey/data/tls/` に置きます。詳しくは [survey ガイド](survey/README.md#ipad住民の窓與手勢操作)。

## 1. 二つのサーバーを起動する

展示中は二つのターミナルを開いたままにします。街は Vite（`npm run dev`）で配信してください。大画面のページは街の開発用フックを使うため、本番ビルドでの展示経路はありません。

**ターミナル 1 — アンケートサーバー**（API、WebSocket、Guest／Admin 画面、SQLite データ）

Mac：

```sh
cd survey
npm run build
SURVEY_HOST=0.0.0.0 \
  SURVEY_TIMEJUMP=1 \
  SURVEY_TLS_CERT=data/tls/ipad.pem \
  SURVEY_TLS_KEY=data/tls/ipad-key.pem \
  npm run server
```

Windows PowerShell：

```powershell
Set-Location survey
npm run build
$env:SURVEY_HOST='0.0.0.0'
$env:SURVEY_TIMEJUMP='1'
$env:SURVEY_TLS_CERT='data/tls/ipad.pem'
$env:SURVEY_TLS_KEY='data/tls/ipad-key.pem'
npm run server
```

`SURVEY_TIMEJUMP=1` で時空跳躍の展示になります。iPad は 1 台（`?station=A／B` は拒否）、9 問のローテーション問題セットが既定（`SURVEY_QUESTIONS` は省略可）、会場への飛び込み・飛び出しが有効です。起動するとターミナルに iPad 用 URL が `LAN Guest:` として表示されます。

**ターミナル 2 — 3D の街**（リポジトリ直下で実行）

```sh
npm run dev -- --port 5173
```

**Windows ワンクリック起動：** リポジトリ直下の `start-windows.cmd` をダブルクリックします。Node 24 を使い（PATH 上に古い Node があれば nvm 版に切り替え）、依存関係が無い・古い場合は `npm ci` を実行し、上記二つのサーバーを時空跳躍モードで別ウィンドウに起動します。続いて専用の Chrome プロファイルと `--force_high_performance_gpu` で大画面 `/opening/?screen&timejump&quality=low` を開き（GPU 二基のノート PC で外部 GPU を使うため）、Admin を既定のブラウザで開きます。`survey/data/tls/` に証明書があれば LAN／HTTPS モードで起動して iPad 用 URL を表示し、無ければローカルのみです。オプション：`-Full`（フル画質）、`-Medium`（`&quality=medium`）、`-Kiosk`（全画面）、`-NoBrowser`（サーバーのみ）、`-NoAdmin`（Admin を開かない）、`-Local`（証明書があってもローカルのみ）。例：`.\start-windows.cmd -Full -Kiosk`。Windows での iPad 準備：`winget install FiloSottile.mkcert`、`mkcert -install` の後、`survey/` で `mkcert -cert-file data/tls/ipad.pem -key-file data/tls/ipad-key.pem <LAN IP> localhost 127.0.0.1` を実行します（LAN IP が変わったら再発行。iPhone のテザリングでは PC に `172.20.10.2`〜`172.20.10.14` のいずれかが割り当てられるため、13 個をまとめて一枚の証明書に入れられます）。`%LOCALAPPDATA%\mkcert\rootCA.pem`（`rootCA-key.pem` は決して渡さない）を iPad に入れて信頼を有効にし、Windows ファイアウォールで TCP 8443、8787 の受信を許可します（管理者で `New-NetFirewallRule -Direction Inbound -Action Allow -Protocol TCP -LocalPort 8443,8787 -RemoteAddress LocalSubnet`）。データベースの現在の run が旧 4 問版の場合、来場者が始める前に Admin で街をリセットしてください。

## 2. 各端末で開く URL

| 端末 | URL | 用途 |
| --- | --- | --- |
| 大画面（展示用 PC） | `http://127.0.0.1:5173/opening/?screen&timejump` | 2027 年の待機、会場への飛び込み、4D 飛び出し、2127 年の巡り、結び |
| iPad | `https://<展示用 PC の LAN IP>:8443/guest?hand` | 来場者の回答（手とタッチ。`hand` を外すとタッチのみ） |
| スタッフ（展示用 PC） | `http://127.0.0.1:8787/admin` | 状態、リセット、取り消し、昼夜設定。展示用 PC からのみ |
| スタッフ（スマホ） | `/admin` の QR コードを読み取り、同じページの PIN を入力 | 現在の状態、待機に戻す、建物を飛ばす、旅を最初から、機能の切り替えと調整、昼夜、提案の取り消し、都市と全データのリセット。同じ Wi-Fi が必要。切断しても展示は続く |
| モニター（任意） | `http://127.0.0.1:8787/monitor` | 状態とイベントの文字表示 |

画質：会場の Mac mini は 4K・既定（フル）画質で動かします（rex 2026-12-05）。GPU が弱い場合は大画面 URL に `&quality=medium`（小さな物体の影なし、AO 軽め）または `&quality=low`（MSAA・AO・影なし）を付けます。`&scale=0.5`〜`1` で内部解像度を下げられます。同じ iPad で複数のページを開かないでください。

## 3. 会場での運用

- **交代：** 前の来場者の旅（約 1 分半）が終わって 2027 年のメインカメラに戻るまで、iPad の開始画面は鍵と旅の進行を表示し、終わると自動で開きます。スタッフの操作は不要です。来場者が途中で離れた場合、次の人はそのまま iPad で始められます（未送信のアンケートは破棄。そのままなら 5 分で失効）。Admin の「未完了の体験を終了」でも即時終了できます。
- **Admin：** 「直前の提案を取り消す」は次の来場者が始める前に限り最後の提案を取り消し、大画面はすぐ 2027 年に戻ります。「昼／夜／自動」で大画面の時刻を固定、または昼夜サイクルに戻します。City reset は累計人数を保持し、full reset は 0 に戻しますが履歴は残ります。
- **データ：** SQLite は `survey/data/survey.sqlite` にあり、再起動しても蓄積した票（多数票と割合）は引き継がれます。旧問題セットからローテーションに切り替えるときは、先に Admin で街をリセットします。
- **プログラム更新後：** ターミナル 1 の build と起動をやり直し、大画面、iPad、Admin を再読み込みします。
- **サーバーのポートを変える場合（例：8790）：** 大画面 URL に `&survey=ws://127.0.0.1:8790/ws` を付けます。

## ローカルで試す（iPad なし）

`survey/` で `npm run build` の後 `SURVEY_TIMEJUMP=1 npm run server`、ターミナル 2 は上と同じです。`http://127.0.0.1:5173/opening/?screen&timejump` で観覧し、別ウィンドウの `http://127.0.0.1:8787/guest`（タッチ）または `/guest?hand` で回答します。

**サーバー不要のプレビュー（DEV）：**

- `http://127.0.0.1:5173/opening/?timejump&answers=Q01A,Q05B,Q07C,Q09A`：来場者一人分の旅（`dwell=` 各停留の秒数、最大 8。`answer=` 会場での回答秒数。`nofilter` で 2027 年のグレーを外す）。
- `http://127.0.0.1:5173/?rotation`：左上の「モデルシーン · DEV」パネルで 9 問の各選択肢を再生（旧ローテーションの結果演出。モデル確認用）。カメラはキーボードで飛べます：W／S 前後、A／D 左右、E または Space 上昇、Q または C 下降、Shift で 4 倍速。
- その他の URL パラメーターとテストコマンド：[VALIDATION](docs/VALIDATION.md#啟動模式及-url-參數盤點)。

## 関連文書

- [展示仕様](docs/EXHIBITION_SPEC.md) · [検証ガイド](docs/VALIDATION.md) · [時空跳躍の引き継ぎ](docs/handoffs/pivot-2027-2127.md)
- 開発者と AI エージェント：[AGENTS.md](AGENTS.md) · [ソース構成](docs/PROJECT.md) · [文書索引](docs/README.md) · DEV 自動回答は [survey ガイド](survey/README.md)
- 旧フロー（一人一棟の入れ替え、A／B 二台、`timejump` なしの `/opening/?screen`）は起動できますが、展示版ではありません。`module-swap/` は保存された v1 デモです。
