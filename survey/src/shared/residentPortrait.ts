// The resident portrait on the 結び page after the gate (rex 2026-12-15): one phrase drawn from the guest's most distinctive answer,
// 「あなたは、{phrase}、2127年の住民。」. Each phrase rewords its option (rex: not the option's own label) as a way of living in 2127.
// Keys are the rotation set's question and option ids (questions.rotation.v1.json), as in TOUR_COPY. Drafts: a native Japanese check is pending.
export const PORTRAIT: Readonly<Record<string, string>> = {
  Q01A: '最短ルートを空に描く',
  Q01B: '移動の時間も景色ごと味わう',
  Q01C: '一分の狂いもない移動を好む',
  Q02A: '目の前の海から灯りをもらう',
  Q02B: '空から届く光で暮らす',
  Q02C: '大きな力を味方につける',
  Q03A: '相棒の車をいつもそばに置く',
  Q03B: 'となりの人と鍵を分け合う',
  Q03C: '何も持たずに身軽に出かける',
  Q04A: '夜は静かに自分へ戻る',
  Q04B: '夜は家の灯りの下でくつろぐ',
  Q04C: '大きな食卓を仲間と囲む',
  Q05A: '暑さは技術でさらりとかわす',
  Q05B: '緑の下で風を待つ',
  Q05C: '真夏に雪を降らせて遊ぶ',
  Q06A: '空模様を読んで先に動く',
  Q06B: '嵐の中でも街を信じて過ごす',
  Q06C: '嵐の日に胸が高鳴る',
  Q07A: '古いものを惜しまず一から始める',
  Q07B: '古い骨組みに新しい暮らしを通す',
  Q07C: '100年分の思い出の上に住む',
  Q08A: '手放した物を夜の灯りに変える',
  Q08B: '手放した物をだれかへ手渡す',
  Q08C: '手放した物から花を咲かせる',
  Q09A: '暦の一日を心待ちにする',
  Q09B: 'ひらめいた日にすぐ人を集める',
  Q09C: '集まる場所から手づくりする',
};

/** One of the guest's answers in tour order, with the share of residents who chose the same (`percent` absent below the vote threshold). */
export type PortraitAnswer = { questionId: string; optionId: string; percent?: number };

/** The phrase of the guest's most distinctive answer: the lowest share among the answers that have one, the earlier in tour order on a tie,
 *  and the first in tour order when none has a share yet. Answers with no phrase (another question set) are passed over; none left: undefined. */
export function portraitOf(answers: readonly PortraitAnswer[]): string | undefined {
  let pick: PortraitAnswer | undefined;
  for (const a of answers) {
    if (!PORTRAIT[a.questionId + a.optionId]) continue;
    if (!pick) pick = a;
    else if (a.percent !== undefined && (pick.percent === undefined || a.percent < pick.percent)) pick = a;
  }
  return pick && PORTRAIT[pick.questionId + pick.optionId];
}
