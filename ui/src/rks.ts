/**
 * RKS（Ranking Score）与评级计算。
 * 与 Phigros 的口径一致：
 *   单个成绩的 rks_i = ((acc - 55) / 45)^2 × 定数（acc >= 70% 时生效；兼容简化口径）
 *   总 rks = (Σ 最高的 19 个 rks_i + 最高 1 个 φ 成绩) / 20
 *   评级按分数段（与核心 Stat.ts 一致）：
 *     1000000 -> φ (AP), FC 或 >=960000 -> V, >=920000 -> S, >=880000 -> A, >=820000 -> B, >=700000 -> C, 其余 -> F
 */
import type { StoredScore } from './storage';

export function scoreRks(score: Pick<StoredScore, 'acc' | 'level'>): number {
  const level = Number.parseFloat(score.level);
  if (!Number.isFinite(level) || level <= 0) return 0;
  if (score.acc < 70) return 0;
  const factor = Math.max(0, Math.min(1, (score.acc - 55) / 45));
  return level * factor * factor;
}

export function totalRks(scores: readonly StoredScore[]): number {
  const list = scores
    .map(scoreRks)
    .filter(v => v > 0)
    .sort((a, b) => b - a);
  if (list.length === 0) return 0;
  const phiBest = scores
    .filter(s => s.acc >= 100 || s.score >= 1000000)
    .map(scoreRks)
    .sort((a, b) => b - a)[0] ?? 0;
  const top19 = list.slice(0, 19);
  const sum = top19.reduce((a, b) => a + b, 0) + phiBest;
  return sum / 20;
}

/** 挑战值 */
export function challengeValue(scores: readonly StoredScore[]): number {
  return scores.reduce((acc, s) => acc + (Number.parseFloat(s.level) || 0) * 0.1, 0);
}

/**
 * Phigros 标准分数评级（与结算页 p9 及核心引擎 Stat.ts 口径一致）：
 *  - 1,000,000（All Perfect）-> 'φ'（对应 AP.svg）
 *  - Full Combo 或 >= 960,000 -> 'V'
 *  - >= 920,000 -> 'S'
 *  - >= 880,000 -> 'A'
 *  - >= 820,000 -> 'B'
 *  - >= 700,000 -> 'C'
 *  - < 700,000 -> 'F'
 */
export function gradeOf(score: number, acc = 0, fullCombo = false): string {
  const s = Number.isFinite(score) && score > 0 ? Math.round(score) : Math.round(acc * 10000);
  if (s >= 1000000 || acc >= 100) return 'φ';
  if (fullCombo || s >= 960000) return 'V';
  if (s >= 920000) return 'S';
  if (s >= 880000) return 'A';
  if (s >= 820000) return 'B';
  if (s >= 700000) return 'C';
  return 'F';
}
