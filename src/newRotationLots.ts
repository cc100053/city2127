import type { ShotId } from './headlineCamera.ts';
import type { ExhibitionProposal } from './surveyView.ts';

export const NEW_LOT_QUESTIONS = ['Q01', 'Q04', 'Q06', 'Q08'] as const;
export const NEW_LOT_OPTIONS = ['A', 'B', 'C'] as const;
const NEW_LOT_IDS = { Q01: 'east-bay-station', Q04: 'west-homes', Q08: 'south-cycle' } as const;
export const Q06_LOTS = { A: 'q06-land-refuge', B: 'q06-floating-civic', C: 'storm-island' } as const;
export const STORM_PIER = 'storm-island-access';
export type NewLotQuestion = typeof NEW_LOT_QUESTIONS[number];
export type NewLotOption = typeof NEW_LOT_OPTIONS[number];

export function newLotId(question: NewLotQuestion, option: NewLotOption) {
  return question === 'Q06' ? Q06_LOTS[option] : NEW_LOT_IDS[question];
}

type Model = {
  id: string;
  url: string;
  shot: ShotId;
  place: string;
  preference: string;
  effect: string;
  y: number;
};

/** The result copy is provisional (rotation plan 5.2). Elevations use each export's own ground or water datum. */
export const NEW_LOT_MODELS: Record<NewLotQuestion, Record<NewLotOption, Model>> = {
  // Q01 stations share one quay (layout Q01_QUAY): each export's origin is its quay-line centre at paving level, its water 2.6 m below,
  // so `y` lifts that water onto the bay (−0.8 m) and the paving onto the station quay.
  Q01: {
    A: {
      id: 'q12a-sky-port-tower-2127',
      url: new URL('../asset/models/q12a-sky-port-tower-2127/q12a-sky-port-tower-2127.glb', import.meta.url).href,
      shot: 'q01:pods', place: 'お台場の東岸の空の港の塔', y: 1.8,
      preference: 'あなたは、空のポッドでとにかく早く着く移動を選びました。',
      effect: 'お台場の東岸に、空飛ぶポッドが発着する塔が建ち、海の向こうまで10分で飛べるようになりました。',
    },
    B: {
      id: 'q12b-water-station-2127',
      url: new URL('../asset/models/q12b-water-station-2127/q12b-water-station-2127.glb', import.meta.url).href,
      shot: 'q01:canal', place: 'お台場の東岸の水の駅', y: 1.8,
      preference: 'あなたは、船で景色をのんびり楽しむ移動を選びました。',
      effect: 'お台場の東岸に、運河が建物の中まで入る水の駅ができ、市場の横から船で海を渡れるようになりました。',
    },
    C: {
      id: 'q12c-sea-ramp-station-2127',
      url: new URL('../asset/models/q12c-sea-ramp-station-2127/q12c-sea-ramp-station-2127.glb', import.meta.url).href,
      shot: 'q01:ramp', place: 'お台場の東岸の海へ下る駅', y: 1.8,
      preference: 'あなたは、海の下の列車で時間どおりに着く移動を選びました。',
      effect: 'お台場の東岸に、線路が坂を下って海の中へ入る駅ができ、列車で海の下をくぐれるようになりました。',
    },
  },
  Q04: {
    A: {
      id: 'q04a-suspended-pod-tower',
      url: new URL('../asset/models/q04a-suspended-pod-tower/q04a-suspended-pod-tower-v2.glb', import.meta.url).href,
      shot: 'q04:pods', place: '西岸の一人部屋の塔', y: -.18,
      preference: 'あなたは、一人で静かに過ごせる部屋を選びました。',
      effect: '西岸に、一部屋ずつ空中に吊るした塔が建ち、隣の足音や揺れが届かない静かな夜を過ごせるようになりました。',
    },
    B: {
      id: 'q04b-sky-village',
      url: new URL('../asset/models/q04b-sky-village/q04b-sky-village.glb', import.meta.url).href,
      shot: 'q04:village', place: '西岸の空中の村', y: -.18,
      preference: 'あなたは、家族と居間でくつろぐ時間を選びました。',
      effect: '西岸に、橋でつながる庭付きの家が空中に並び、家族でくつろげる村ができました。',
    },
    C: {
      id: 'q04c-shared-floor-residence',
      url: new URL('../asset/models/q04c-shared-floor-residence/q04c-shared-floor-residence.glb', import.meta.url).href,
      shot: 'q04:tables', place: '西岸の円い床の住まい', y: -.18,
      preference: 'あなたは、同じ家の仲間と大きな食卓を囲む暮らしを選びました。',
      effect: '西岸に、五枚の円い床を重ねた住まいが建ち、同じ階の仲間が大きな食卓を囲めるようになりました。',
    },
  },
  Q06: {
    A: {
      id: 'q11a-rotating-shell-shelter',
      url: new URL('../asset/models/q11a-rotating-shell-shelter/q11a-rotating-shell-shelter.glb', import.meta.url).href,
      shot: 'q06:shelter', place: 'お台場南西の回転する避難拠点', y: .112,
      preference: 'あなたは、嵐が来る前に安全な場所へ帰る過ごし方を選びました。',
      effect: '南西の住宅地から歩いて行ける場所に、殻を回して風を受け流す避難拠点ができました。',
    },
    B: {
      id: 'q11b-floating-civic',
      url: new URL('../asset/models/q11b-floating-civic/q11b-floating-civic.glb', import.meta.url).href,
      shot: 'q06:float', place: '西岸の浮かぶ公共施設', y: -3.6,
      preference: 'あなたは、嵐の日も家の近くでいつもどおり過ごすことを選びました。',
      effect: '西岸に、海辺から昇降機と橋で渡れる浮かぶ公共施設ができ、潮が満ちても中でいつもどおり過ごせます。',
    },
    C: {
      id: 'q11c-vortex-power-station',
      url: new URL('../asset/models/q11c-vortex-power-station/q11c-vortex-power-station.glb', import.meta.url).href,
      shot: 'q06:vortex', place: '南西沖の白い渦の発電所', y: .1,
      preference: 'あなたは、展望の回廊から嵐の風や波を見る過ごし方を選びました。',
      effect: '南西沖に、嵐の風を渦に集める発電所が建ち、守られた屋上の回廊から、その力を眺められるようになりました。',
    },
  },
  Q08: {
    A: {
      id: 'q10a-solar-furnace-nocrown',
      url: new URL('../asset/models/q10a-solar-furnace/q10a-solar-furnace-nocrown.glb', import.meta.url).href,
      shot: 'q08:furnace', place: '南の資源循環広場の光の炉', y: 1.3,
      preference: 'あなたは、長く使った物を、今夜の街の明かりと温水プールのぬくもりに変えることを選びました。',
      effect: '南の広場に、使い終えた物を運び込んで街の明かりと温水プールの熱に変える光の炉ができました。',
    },
    B: {
      id: 'q10b-material-bank',
      url: new URL('../asset/models/q10b-material-bank/q10b-material-bank.glb', import.meta.url).href,
      shot: 'q08:bank', place: '南の資源循環広場の素材の銀行', y: .95,
      preference: 'あなたは、長く使った物を素材に戻し、だれかの新しい道具に生まれ変わらせることを選びました。',
      effect: '南の広場に、古い物を素材ごとに引き出しへ収め、新しい道具に作り替える銀行ができました。',
    },
    C: {
      id: 'q10c-spiral-soil-hill',
      url: new URL('../asset/models/q10c-spiral-soil-hill/q10c-spiral-soil-hill.glb', import.meta.url).href,
      shot: 'q08:soil', place: '南の資源循環広場の螺旋の丘', y: .95,
      preference: 'あなたは、長く使った物を土に還して、花や木を育てることを選びました。',
      effect: '南の広場に、古い物が螺旋を巡る間に土へと変わり、その土で木や畑を育てる丘ができました。',
    },
  },
};

export function newLotModel(questionId: string, optionId: string) {
  const question = NEW_LOT_QUESTIONS.find(id => id === questionId);
  const option = NEW_LOT_OPTIONS.find(id => id === optionId);
  return question && option ? NEW_LOT_MODELS[question][option] : undefined;
}

export function newLotSwap(proposal: ExhibitionProposal) {
  const outcome = proposal.rotation?.outcome;
  return outcome?.kind === 'swap' ? newLotModel(outcome.questionId, outcome.to) : undefined;
}
