// Tour card titles (rex 2026-12-11): the line under each tour stop's place, on the iPad tour page and the big screen's tour card. It says
// what the guest's 2127 building is and does (its visible feature, its function, the guest's gain), while the iPad survey keeps short
// option text (questions.rotation.v1.json): the card title is no longer the exact option text. Every TOUR_ORDER key needs one
// (tests/timeJump.test.ts).
export const TOUR_TITLES: Readonly<Record<string, string>> = {
  Q01A: '塔から飛び立つ無人の空のポッドで、友だちの家の近くまでひとっ飛び。',
  Q01B: '運転手のいない船が、駅の中の運河まで迎えに来る。海を眺めて湾を渡る。',
  Q01C: '湾の底をくぐる列車で行く。雨でも風でも、毎日同じ時刻に。',
  Q02A: '海の水で電気をためる「水の電池」。四段の池を落ちる滝のそばに座る。',
  Q02B: '宇宙で集めた太陽の光を、花びらで受ける発電所。光の柱を眺めて岸辺を歩く。',
  Q02C: '管の中で「小さな太陽」をともす核融合の発電所。夜、数秒ごとの閃光を岸から眺める。',
  Q03A: '自分専用の自動運転カーを持つ。部屋の窓辺まで、車が引き出しのように上がってくる。',
  Q03B: '同じ建物の住民と車を共有する。縁側に寄せれば、車が小さな座敷になる。',
  Q03C: '街の共有サービスを呼ぶ。軒が光った場所に、無人の車が迎えに来る。',
  Q04A: '空中に吊るされた一人用の部屋で、一人で静かに過ごす。',
  Q04B: '空に浮かぶ庭付きの一軒家で、家族と居間でくつろぐ。',
  Q04C: '同じ円い床に住む数十人の仲間と、大きな食卓を囲む。',
  Q05A: '公園ごと冷やす「空向きの室外機」の塔。足もとの芝生は、真夏でも涼しい。',
  Q05B: '汗をかく巨大な葉の下。葉の縁から落ちる冷たい霧に、手が届く。',
  Q05C: '海の水から雪雲をつくる噴水の下。真夏の真昼に、雪にさわれる。',
  Q06A: '嵐が来ると殻を回して閉じる避難所へ。早めに入って、安全に過ごす。',
  Q06B: '高潮が来ると、柱をつたって建物ごと浮き上がる公民館。水が上がっても、中ではいつもの一日が続く。',
  Q06C: '嵐の風で電気をつくる白い渦の発電所。展望の回廊から、風と波を見に行く。',
  Q07A: '本棚を買い替えるように、ビルを建て替える。新しい床は、糸で宙に浮く。',
  Q07B: '枠だけ残して中身を替える。古いビルの柱に、卵形の部屋を差し込む。',
  Q07C: '古い棚に新しい棚を重ねるように、昔のビルの上へ新しい階を積む。',
  Q08A: 'ガラスの光の炉で溶けて、今夜の街の明かりと、みんなのお風呂のお湯になる。',
  Q08B: '素材の銀行で部品に分けられ、誰かの新しい家具や道具に組み直される。',
  Q08C: '菌糸に包まれて土に還り、螺旋の丘から街の木や畑を育てる。',
  Q09A: '年に一度の祭りの日、会堂の壁が倒れて客席になる。その日に向けて、1年かけて準備する。',
  Q09B: '日にちと人数を予約すると、床がせり上がり壁が動いて、その日だけの部屋になる。',
  Q09C: '飾った部屋のモジュールを、飛行船が棚に差し込む。自分たちだけの会場になる。',
};

/** The tour card title of `questionId` + `optionId`, else the option text. */
export const tourTitle = (questionId: string, optionId: string, fallback: string) => TOUR_TITLES[questionId + optionId] ?? fallback;
