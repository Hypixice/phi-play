/**
 * RKS（Ranking Score）计算。
 * 与 Phigros 的口径一致：
 *   单个成绩的 rks_i = (acc^2) × 定数
 *   总 rks = (Σ 最高的 19 个 rks_i + 最高的 1 个) / 20
 * 定数未知（'?'）的成绩不参与计算。
 */
import type { StoredScore } from './storage';

export function scoreRks(score: Pick<StoredScore, 'acc' | 'level'>): number {
  const level = Number.parseFloat(score.level);
  if (!Number.isFinite(level) || level <= 0) return 0;
  const acc = Math.max(0, Math.min(1, score.acc / 100));
  return level * acc * acc;
}

export function totalRks(scores: readonly StoredScore[]): number {
  const list = scores
    .map(scoreRks)
    .filter(v => v > 0)
    .sort((a, b) => b - a);
  if (list.length === 0) return 0;
  const best = list[0];
  const top19 = list.slice(0, 19);
  const sum = top19.reduce((a, b) => a + b, 0) + best;
  return sum / 20;
}

/** 挑战值（Phigros 的 Challenge Mode 简化为「已游玩谱面数 × 难度加权」） */
export function challengeValue(scores: readonly StoredScore[]): number {
  return scores.reduce((acc, s) => acc + (Number.parseFloat(s.level) || 0) * 0.1, 0);
}

export function gradeOf(acc: number): string {
  // 评级字符串直接用设计稿里的字符：φ / V / S / A / B / C / F
  if (acc >= 100) return 'φ';
  if (acc >= 96) return 'V';
  if (acc >= 92) return 'S';
  if (acc >= 88) return 'A';
  if (acc >= 82) return 'B';
  if (acc >= 70) return 'C';
  return 'F';
}
