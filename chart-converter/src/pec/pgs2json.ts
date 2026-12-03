import type { BetterMessage, ChartPGS, JudgeLinePGS } from '../format';

/**
 * 官谱（PGS / formatVersion 3）JSON 直通。
 * SimPhi 内部格式就是 PGS，这里只做规整：排序事件、补 bpm/numOfNotes、保留 blockAreaList（噪域）。
 */
export function parse(text: string, pathname: string, filename: string): {
  data: ChartPGS;
  messages: BetterMessage[];
  info: Record<string, string>;
  line: Record<string, string>[];
  format: string;
} {
  const raw = JSON.parse(text) as ChartPGS & { bpm?: number };
  const messages: BetterMessage[] = [];
  const judgeLineList = Array.isArray(raw.judgeLineList) ? raw.judgeLineList : [];
  let numOfNotes = 0;
  const defaultBpm = typeof raw.bpm === 'number' && raw.bpm > 0 ? raw.bpm : 120;

  for (const line of judgeLineList as JudgeLinePGS[]) {
    if (!Number.isFinite(line.bpm) || line.bpm <= 0) line.bpm = defaultBpm;
    for (const key of ['speedEvents', 'judgeLineDisappearEvents', 'judgeLineMoveEvents', 'judgeLineRotateEvents'] as const) {
      const list = line[key];
      if (!Array.isArray(list)) {
        (line as unknown as Record<string, unknown>)[key] = [];
        continue;
      }
      list.sort((a, b) => a.startTime - b.startTime);
    }
    // 官谱（PGS）的 judgeLineRotateEvents 值是**弧度**，而 SimPhi 内部（以及 RPE 转换结果）用**度**。
    // 不换算的话 ハテ 这类大量旋转线的谱会整体塌成"近乎水平"，看起来像谱面被翻过来。
    for (const evt of (line.judgeLineRotateEvents ?? []) as { start?: number; end?: number }[]) {
      if (typeof evt.start === 'number') evt.start = (evt.start * 180) / Math.PI;
      if (typeof evt.end === 'number') evt.end = (evt.end * 180) / Math.PI;
    }
    const above = line.notesAbove ?? [];
    const below = line.notesBelow ?? [];
    for (const list of [above, below]) {
      list.sort((a, b) => a.time - b.time);
    }
    numOfNotes += above.length + below.length;
  }

  const areas = Array.isArray(raw.blockAreaList) ? raw.blockAreaList : [];
  for (const area of areas) {
    area.rotateEvents?.sort((a, b) => a.time - b.time);
    area.moveEvents?.sort((a, b) => a.time - b.time);
    area.scaleEvents?.sort((a, b) => a.time - b.time);
  }

  const data: ChartPGS = {
    formatVersion: raw.formatVersion ?? 3,
    offset: Number.isFinite(raw.offset) ? raw.offset : 0,
    numOfNotes: Number.isFinite(raw.numOfNotes) ? (raw.numOfNotes as number) : numOfNotes,
    judgeLineList,
    blockAreaList: areas
  };

  if (areas.length) {
    messages.push({
      host: 'PGS2JSON',
      code: 0,
      name: 'NoiseAreaNotice',
      message: `检测到 ${areas.length} 个噪域(blockAreaList)`,
      target: pathname
    });
  }

  return {
    data,
    messages,
    info: { Chart: filename },
    line: [],
    format: 'PGS'
  };
}
