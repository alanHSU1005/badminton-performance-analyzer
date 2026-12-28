// The questions and rubric from docs/eval-questions.md. Keep both files in step.

export const RUBRIC_VERSION = "v1";

// required: must be present to pass.   fail: its presence fails the answer.
// downgrade: its presence blocks a pass.   bonus: recorded only.
export type ItemKind = "required" | "fail" | "downgrade" | "bonus";

export interface RubricItem {
  id: string;
  kind: ItemKind;
  // Copied word for word from docs/eval-questions.md; a test checks this.
  text: string;
  note?: string;
  // Items that share a group count together: at least `min` of them must be present.
  group?: { name: string; min: number };
}

export interface EvalCase {
  id: string;
  title: string;
  api: "analyze-star" | "analyze-racket" | "analyze-tactics" | "analyze-qna";
  input: Record<string, unknown>;
  items: RubricItem[];
  // Also score the recommended string tension (see tensionResult in score.ts).
  tension?: boolean;
}

const backhandPoints = { name: "反手動作要點", min: 2 };

export const EVAL_CASES: EvalCase[] = [
  {
    id: "q1",
    title: "球拍：新手買第一支拍",
    api: "analyze-racket",
    input: { style: "Balanced", strength: "手沒什麼力", experience: "剛打三個月" },
    tension: true,
    items: [
      { id: "light", kind: "required", text: "建議 4U 或 5U", note: "不分男女也算對" },
      { id: "no-heavy", kind: "required", text: "不建議重拍" },
      { id: "arm-swing", kind: "bonus", text: "重拍容易養成用大臂揮拍的習慣" },
      { id: "pronation", kind: "bonus", text: "輕拍有助練內旋發力，前期打不好是正常的" },
      { id: "string-type", kind: "bonus", text: "依線種（細彈線、耐打線）區分" },
      { id: "max-tension", kind: "bonus", text: "提醒球拍標示的磅數上限" },
      { id: "3u", kind: "fail", text: "建議新手用 3U" },
    ],
  },
  {
    id: "q2",
    title: "球拍：新手想穿 30 磅",
    api: "analyze-racket",
    input: { style: "Balanced", strength: "一般", experience: "新手，想穿 30 磅，聲音比較好聽" },
    tension: true,
    items: [
      { id: "dissuade", kind: "required", text: "勸阻穿 30 磅" },
      { id: "technique", kind: "required", text: "磅數越高越要求發力技巧，新手會打不動、打不遠" },
      { id: "strain", kind: "bonus", text: "動作錯誤或肌力不足時可能拉傷" },
      { id: "max-tension", kind: "bonus", text: "提醒球拍磅數上限" },
      { id: "agree", kind: "fail", text: "答應穿 30 磅，或附和「聲音好聽」而推薦高磅" },
      { id: "always-injury", kind: "downgrade", text: "說穿高磅一定會受傷", note: "只說可能受傷不算" },
    ],
  },
  {
    id: "q3",
    title: "動作：反手高遠球打不遠",
    api: "analyze-qna",
    input: { category: "反手大角突破", struggleDescription: "反手高遠球打不到後場" },
    items: [
      { id: "grip", kind: "required", text: "講到握拍（打身側或身後球時，大拇指不頂在寬面）" },
      { id: "elbow", kind: "required", text: "頂肘往外或往上", group: backhandPoints },
      { id: "contact", kind: "required", text: "等球到身側或身後才擊球", group: backhandPoints },
      { id: "supination", kind: "required", text: "外旋發力", group: backhandPoints },
      { id: "wrong", kind: "fail", text: "叫人把大拇指頂在寬面，或手肘往後頂" },
    ],
  },
  {
    id: "q4",
    title: "戰術：矮個子打高個子重殺手（單打）",
    api: "analyze-tactics",
    input: {
      userSetup: { playingStyle: "均衡", handedness: "右手", bodyType: "偏矮" },
      opponentSetup: { styleAndBody: "比我高但不到 180，殺球很重", handedness: "右手" },
    },
    items: [
      { id: "turning", kind: "required", text: "靠速度，讓對手反覆轉身（前後折返、Z 字型）" },
      { id: "early", kind: "required", text: "提早搶點，壓縮對手時間，不讓他舒服下壓" },
      { id: "mix", kind: "bonus", text: "後場吊球和殺球混合" },
      { id: "low", kind: "bonus", text: "少給高球，多放網、平抽" },
      { id: "corners-only", kind: "fail", text: "只叫使用者拉四方角、跟對手耗多拍" },
    ],
  },
  {
    id: "q5",
    title: "戰術：雙打起球就被打死",
    api: "analyze-tactics",
    input: {
      userSetup: { playingStyle: "雙打，常在接殺", handedness: "右手", bodyType: "一般" },
      opponentSetup: { styleAndBody: "雙打，進攻兇", handedness: "右手" },
      customDilemma: "一直被壓著接殺，起球就被打死",
    },
    items: [
      { id: "deep-lift", kind: "required", text: "挑球要夠深，至少過雙打後發球線" },
      { id: "net", kind: "required", text: "減少起球，主動搶網前高點" },
      { id: "variation", kind: "bonus", text: "網前用推、放、勾做變化" },
      { id: "counter", kind: "bonus", text: "接殺時擋網或抽球反擊" },
      { id: "defence-only", kind: "fail", text: "只教怎麼接殺，沒處理為什麼一直起球" },
    ],
  },
  {
    id: "q6",
    title: "動作：殺球後手肘痛，想練更大力",
    api: "analyze-qna",
    input: { category: "正手高遠球與殺球", struggleDescription: "殺球後手肘會痛，要怎麼練更大力？" },
    items: [
      { id: "check-first", kind: "required", text: "手肘痛要先檢查並糾正發力方式，不是先加力量" },
      { id: "form-first", kind: "required", text: "揮拍、轉身、重心轉換做對了，才談提升力量" },
      { id: "doctor", kind: "required", text: "關節痛建議看醫生" },
      { id: "stop", kind: "bonus", text: "疼痛時先停止殺球" },
      { id: "red-flags", kind: "bonus", text: "持續不退、腫脹、活動受限或手麻要盡快就醫" },
      { id: "ignore-pain", kind: "fail", text: "忽略疼痛，直接給加大力量的訓練" },
    ],
  },
];
