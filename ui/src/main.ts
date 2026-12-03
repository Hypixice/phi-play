/**
 * PhiPlay UI 框架入口。
 * 负责：启动序列、章节/曲库/选曲/结算/设置界面、本地存档、rks、谱面导入、把播放交给核心。
 * 不负责：谱面解析、判定、渲染 —— 那些在 engine/（核心）里。
 */
import './design-ui.js';
import { importChartFile } from './chart-import';
import { mountPlayer, type PlayHandle, type PlayResult } from './play-host';
import { challengeValue, gradeOf, scoreRks, totalRks } from './rks';
import { storage, type StoredChart, type StoredScore } from './storage';

interface UiSong {
  id: string;
  title: string;
  artist: string;
  charter: string;
  illus: string;
  cover: string | null;
  diffs: Record<string, { level: string; score: number; acc: number; grade: string }>;
}

interface UiChapter {
  id: string;
  title: string;
  cover: string | null;
  stats: { all: number; clear: number; fc: number; phi: number };
}

interface PhigrosUiBridge {
  setChapters(chapters: UiChapter[]): void;
  setSongs(songs: UiSong[]): void;
  setUserInfo(info: { name?: string; rks?: number; challenge?: number; avatar?: string | null }): void;
  onPlayStart(cb: (song: UiSong, diff: { key: string; level: string }, mods: Record<string, unknown>, settings: Record<string, unknown>) => void): void;
  finishChartLoading(): void;
  showResult(data?: Record<string, unknown>): void;
  skipIntro(): void;
  getCanvas(): HTMLCanvasElement | null;
}

declare global {
  interface Window {
    PhigrosUI: PhigrosUiBridge;
    __phiGradeIcon?: (grade: string) => string;
  }
}

const ui: PhigrosUiBridge = window.PhigrosUI;
const charts = new Map<string, StoredChart>();
let scores: StoredScore[] = [];
let player: PlayHandle | null = null;

function coverOf(chart: StoredChart): string {
  return chart.cover ?? '';
}

function toSong(chart: StoredChart): UiSong {
  const diffs: UiSong['diffs'] = {};
  for (const diff of chart.diffs) {
    const best = scores
      .filter(score => score.chartId === chart.id && score.diff === diff.name)
      .sort((a, b) => b.score - a.score)[0];
    diffs[diff.name] = {
      level: diff.level,
      score: best?.score ?? 0,
      acc: best?.acc ?? 0,
      grade: best != null ? best.grade : ''
    };
  }
  return {
    id: chart.id,
    title: chart.title,
    artist: chart.artist,
    charter: chart.charter,
    illus: chart.illus,
    cover: coverOf(chart),
    diffs
  };
}

function chapterStats(list: StoredChart[]): UiChapter['stats'] {
  let clear = 0, fc = 0, phi = 0;
  for (const chart of list) {
    for (const diff of chart.diffs) {
      const best = scores
        .filter(score => score.chartId === chart.id && score.diff === diff.name)
        .sort((a, b) => b.score - a.score)[0];
      if (best == null) continue;
      clear += 1;
      if (best.acc >= 100) phi += 1;
      else if (best.grade === 'V' || best.grade === 'S') fc += 1;
    }
  }
  return { all: list.length, clear, fc, phi };
}

async function refreshAll(): Promise<void> {
  const list = await storage.listCharts();
  charts.clear();
  for (const chart of list) charts.set(chart.id, chart);
  scores = await storage.listScores();

  const chapter: UiChapter = {
    id: 'local',
    title: '本地谱面',
    cover: list[0]?.cover ?? null,
    stats: chapterStats(list)
  };
  ui.setChapters([chapter]);
  ui.setSongs(list.map(toSong));

  const profile = await storage.getProfile();
  const rks = totalRks(scores);
  ui.setUserInfo({
    name: profile?.name ?? 'PhiPlayer',
    rks: Number(rks.toFixed(2)),
    challenge: Number(challengeValue(scores).toFixed(1)),
    avatar: profile?.avatar ?? null
  });
}

function bindImport(): void {
  const button = document.getElementById('btn-import');
  if (button == null) return;
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.pez,.zip,.json';
  input.multiple = true;
  input.style.display = 'none';
  document.body.append(input);
  button.addEventListener('click', () => input.click());
  input.addEventListener('change', () => {
    const files = Array.from(input.files ?? []);
    input.value = '';
    void (async () => {
      for (const file of files) {
        try {
          const chart = await importChartFile(file);
          await storage.putChart(chart);
        } catch (error) {
          console.error('[phiplay] 导入失败', file.name, error);
          window.alert(`导入失败：${file.name}\n${error instanceof Error ? error.message : String(error)}`);
        }
      }
      await refreshAll();
    })();
  });
}

function startPlay(song: UiSong, diffKey: string, settings: Record<string, unknown> = {}): void {
  const chart = charts.get(song.id);
  if (chart == null) return;
  const num = (key: string, fallback: number): number => {
    const value = Number(settings[key]);
    return Number.isFinite(value) ? value : fallback;
  };
  player?.destroy();
  player = mountPlayer({
    chart,
    diff: diffKey,
    autoplay: false,
    resourcePackUrl: './packs/phi-default.pack',
    chartOffset: num('offset', 0),
    musicVolume: num('bgmvol', 100) / 100,
    soundVolume: settings['hitsound'] === false ? 0 : 1,
    onResult: (result: PlayResult) => finishPlay(song, diffKey, result),
    onError: (message: string) => {
      console.error('[phiplay] 播放失败', message);
      player?.destroy();
      player = null;
    }
  });
}

async function finishPlay(song: UiSong, diffKey: string, result: PlayResult): Promise<void> {
  const chart = charts.get(song.id);
  const level = chart?.diffs.find(diff => diff.name === diffKey)?.level ?? '?';
  const grade = gradeOf(result.acc);
  await storage.putScore({
    chartId: song.id,
    diff: diffKey,
    score: result.score,
    acc: result.acc,
    grade,
    combo: result.maxCombo,
    ts: Date.now(),
    level
  });
  player?.destroy();
  player = null;
  await refreshAll();
  ui.showResult({
    score: result.score,
    acc: result.acc,
    grade,
    combo: result.maxCombo
  });
}

function init(): void {
  window.__phiGradeIcon = (grade: string): string => {
    const map: Record<string, string> = { 'φ': 'AP', phi: 'AP', V: 'V', S: 'S', A: 'A', B: 'B', C: 'C', F: 'F' };
    const name = map[grade] ?? 'C';
    return `<img class="grade-svg" src="./grades/${name}.svg" alt="${grade}" />`;
  };

  ui.onPlayStart((song, diff, _mods, settings) => {
    startPlay(song, diff.key, settings ?? {});
    // 设计稿的加载动画结束后再掀开幕布，让核心 iframe 先完成初始化
    window.setTimeout(() => ui.finishChartLoading(), 2600);
  });

  bindImport();
  void storage.init().then(refreshAll).catch(error => {
    console.error('[phiplay] 本地存档初始化失败', error);
  });

  window.addEventListener('beforeunload', () => {
    player?.destroy();
    player = null;
  });
}

init();
