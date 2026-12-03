// type Chart = import('@/utils/Chart').Chart;
// type Note = import('@/utils/Chart').Note;
// type JudgeLine = import('@/utils/Chart').JudgeLine;
// type SpeedEvent = import('@/utils/Chart').SpeedEvent;
// type JudgeLineEvent = import('@/utils/Chart').JudgeLineEvent;
export interface ChartPGS {
  formatVersion?: number;
  offset: number;
  numOfNotes?: number;
  judgeLineList: JudgeLinePGS[];
  /** PGS/官谱噪域（block area）：active 时区域内的点击被吞掉，并可被渲染为扭曲区域 */
  blockAreaList?: BlockAreaPGS[];
  /** 来源为 RPE 谱时的 RPEVersion（>0 表示由 RPE 转换而来）；渲染端据此选用 RPE 的长度/厚度语义 */
  rpeVersion?: number;
}
export interface BlockAreaPointPGS {
  x: number;
  y: number;
}
export interface BlockAreaRotateEventPGS {
  anchor: BlockAreaPointPGS;
  time: number;
  rotation: number;
  easeType?: number;
}
export interface BlockAreaMoveEventPGS {
  endPosition: BlockAreaPointPGS;
  time: number;
  easeTypeX?: number;
  easeTypeY?: number;
}
export interface BlockAreaScaleEventPGS {
  anchor: BlockAreaPointPGS;
  time: number;
  scale: BlockAreaPointPGS;
  easeTypeX?: number;
  easeTypeY?: number;
}
export interface BlockAreaPGS {
  topRightPercentage: BlockAreaPointPGS;
  bottomLeftPercentage: BlockAreaPointPGS;
  appearTime: number;
  enableTime: number;
  disableTime: number;
  disappearTime: number;
  isSubtract: boolean;
  rotateEvents?: BlockAreaRotateEventPGS[];
  moveEvents?: BlockAreaMoveEventPGS[];
  scaleEvents?: BlockAreaScaleEventPGS[];
}
export interface NotePGS {
  type: number;
  time: number;
  positionX: number;
  holdTime: number;
  speed: number;
  floorPosition: number;
}
export interface JudgeLinePGS {
  bpm: number;
  numOfNotes?: number;
  numOfNotesAbove?: number;
  numOfNotesBelow?: number;
  notesAbove?: NotePGS[];
  notesBelow?: NotePGS[];
  speedEvents: SpeedEventPGS[];
  judgeLineDisappearEvents: JudgeLineEventPGS[];
  judgeLineMoveEvents: JudgeLineEventPGS[];
  judgeLineRotateEvents: JudgeLineEventPGS[];
  extended?: {
    attachUi?: string | number | null;
    textEvents?: Record<string, unknown>[];
    colorEvents?: Record<string, unknown>[];
    scaleXEvents?: Record<string, unknown>[];
    scaleYEvents?: Record<string, unknown>[];
  };
}
export interface SpeedEventPGS {
  startTime: number;
  endTime: number;
  value: number;
  floorPosition?: number;
  floorPosition2?: number; // float32
  floorPositionMin?: number;
}
export interface JudgeLineEventPGS {
  startTime: number;
  endTime: number;
  start: number;
  end: number;
  start2?: number;
  end2?: number;
}
// from sim-phi-vite
export interface BetterMessage {
  host: string;
  code: number;
  name: string;
  message: string;
  target: string;
}
export function normalizeSpeedEvents(events: SpeedEventPGS[]): void {
  if (events.length) {
    const maxEndTime = events.reduce((max, e) => Math.max(max, e.endTime), 0);
    if (maxEndTime < 1e9) {
      const { value } = events[events.length - 1];
      events.push({ startTime: maxEndTime, endTime: 1e9, value });
    }
  } else {
    events.push({ startTime: 0, endTime: 1e9, value: 1 });
  }
}
/**
 * 判定线事件归一化。
 * defaultStart/defaultEnd 是"谱面没有这个事件时"的默认值：
 *   - move：PGS v3 的 x/y 都是 0..1（0.5 = 屏幕中心）→ 必须默认 0.5，否则线会掉到屏幕底部
 *   - alpha：默认 1（可见）
 *   - rotate：默认 0
 */
export function normalizeLineEvents(events: JudgeLineEventPGS[], defaultStart = 0, defaultEnd = 0): void {
  if (events.length) {
    const maxEndTime = events.reduce((max, e) => Math.max(max, e.endTime), 0);
    if (maxEndTime < 1e9) {
      const { end, end2 } = events[events.length - 1];
      events.push({ startTime: maxEndTime, endTime: 1e9, start: end, end, start2: end2, end2 });
    }
  } else {
    events.push({ startTime: 0, endTime: 1e9, start: defaultStart, end: defaultEnd, start2: defaultStart, end2: defaultEnd });
  }
}
