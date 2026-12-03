import { parse as parse$ } from './pec2json';
import { parse as parseRPE$ } from './rpe2json';
import { readInfo as readInfo$ } from './readInfo';
import { normalizeLineEvents, normalizeSpeedEvents } from '../format';
namespace PEC {
  export function parse(pec: string, filename: string): ReturnType<typeof parse$> {
    const result = parse$(pec, filename);
    for (const line of result.data.judgeLineList) {
      normalizeSpeedEvents(line.speedEvents);
      normalizeLineEvents(line.judgeLineDisappearEvents, 1, 1);
      normalizeLineEvents(line.judgeLineMoveEvents, 0.5, 0.5);
      normalizeLineEvents(line.judgeLineRotateEvents, 0, 0);
    }
    return result;
  }
  export function parseRPE(pec: string, pathname: string, filename: string): ReturnType<typeof parseRPE$> {
    const result = parseRPE$(pec, pathname, filename);
    for (const line of result.data.judgeLineList) {
      normalizeSpeedEvents(line.speedEvents);
      normalizeLineEvents(line.judgeLineDisappearEvents, 1, 1);
      normalizeLineEvents(line.judgeLineMoveEvents, 0.5, 0.5);
      normalizeLineEvents(line.judgeLineRotateEvents, 0, 0);
    }
    return result;
  }
  export const readInfo = readInfo$;
}
export default PEC;
