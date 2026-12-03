/**
 * PhiPlay UI 框架入口。
 * 负责：启动序列、章节/曲库/选曲/结算/设置界面、本地存档、rks、谱面导入、把播放交给核心。
 * 不负责：谱面解析、判定、渲染 —— 那些在 engine/（核心）里。
 */
import './design-ui.js';
import './app.css';
import './extras.css';
import { chapterBgm, sfx, songPreview } from './audio';
import { openCalibration } from './calibration';
import { chapters, coverFor, placeholderCover, type Chapter } from './chapters';
import { importChartFile } from './chart-import';
import { openChapterMenu, openManager, promptText } from './menu';
import { mountPlayer, type PlayHandle, type PlayResult } from './play-host';
import { challengeValue, gradeOf, totalRks } from './rks';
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

interface UiSettings {
  offset: number;
  notesize: number;
  bgdim: number;
  hitsound: boolean;
  bgmvol: number;
}

interface PhigrosUiBridge {
  setChapters(chapters: UiChapter[]): void;
  setSongs(songs: UiSong[]): void;
  setUserInfo(info: { name?: string; rks?: number; challenge?: number; avatar?: string | null }): void;
  onPlayStart(cb: (song: UiSong, diff: { key: string; level: string }, mods: Record<string, unknown>, settings: Record<string, unknown>) => void): void;
  onSongFocus(cb: (song: UiSong | undefined) => void): void;
  getSettings(): UiSettings;
  setOffset(ms: number): void;
  finishChartLoading(): void;
  showResult(data?: Record<string, unknown>): void;
  skipIntro(): void;
  getCanvas(): HTMLCanvasElement | null;
}

declare global {
  interface Window {
    PhigrosUI: PhigrosUiBridge;
    __phiGradeIcon?: (grade: string) => string;
    __phiChapterMenu?: () => void;
    /** 置真后设计稿不再画自己的占位舞台（由核心 iframe 接管） */
    __phiUseEngine?: boolean;
  }
}

const ui: PhigrosUiBridge = window.PhigrosUI;
const charts = new Map<string, StoredChart>();
let scores: StoredScore[] = [];
let chapterList: Chapter[] = [];
let settings: UiSettings = { offset: 0, notesize: 1, bgdim: 54, hitsound: true, bgmvol: 100 };
let player: PlayHandle | null = null;
let importing = false;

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
    cover: coverFor(chart),
    diffs
  };
}

function statsOf(list: StoredChart[]): UiChapter['stats'] {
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

  const stored = await storage.getProfileValue<UiSettings>('settings');
  if (stored != null) settings = { ...settings, ...stored };
  ui.setOffset(settings.offset);

  chapterList = await chapters.list();
  const uiChapters: UiChapter[] = chapterList.map(chapter => {
    const owned = list.filter(chart => (chart.chapterId ?? 'local') === chapter.id);
    return {
      id: chapter.id,
      title: chapter.title,
      cover: owned.length > 0 ? coverFor(owned[0]) : placeholderCover(chapter.title),
      stats: statsOf(owned)
    };
  });
  // 未分组的谱面挂在第一个章节后面
  const loose = list.filter(chart => chart.chapterId != null && !chapterList.some(chapter => chapter.id === chart.chapterId));
  if (loose.length > 0) {
    uiChapters.push({ id: 'loose', title: '其他', cover: coverFor(loose[0]), stats: statsOf(loose) });
  }
  ui.setChapters(uiChapters);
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

async function saveSettings(): Promise<void> {
  await storage.putProfileValue('settings', settings);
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

  const pickFiles = (): void => {
    if (!importing) input.click();
  };
  input.addEventListener('change', () => {
    const files = Array.from(input.files ?? []);
    input.value = '';
    if (files.length === 0) return;
    importing = true;
    void (async () => {
      let ok = 0;
      for (const file of files) {
        try {
          const chart = await importChartFile(file);
          // 同一个文件名重复导入时覆盖旧记录，避免出现两份
          const existing = Array.from(charts.values()).find(item => item.fileName === chart.fileName);
          if (existing != null) chart.id = existing.id;
          await storage.putChart(chart);
          ok += 1;
        } catch (error) {
          console.error('[phiplay] 导入失败', file.name, error);
          window.alert(`导入失败：${file.name}\n${error instanceof Error ? error.message : String(error)}`);
        }
      }
      importing = false;
      await refreshAll();
      if (ok > 0) sfx.play('ui-expand', 0.4);
    })();
  });

  window.__phiChapterMenu = () => {
    const anchor = document.getElementById('btn-import');
    if (anchor == null) return;
    openChapterMenu({
      anchor,
      onImport: pickFiles,
      onNewChapter: () => {
        const name = promptText('新章节名称', '');
        if (name == null) return;
        void chapters.create(name).then(refreshAll);
      },
      onManage: () => {
        openManager({
          charts: Array.from(charts.values()),
          chapters: chapterList,
          onClose: () => undefined,
          onDelete: chartId => {
            void storage.deleteChart(chartId).then(refreshAll);
          },
          onMove: (chartId, chapterId) => {
            const chart = charts.get(chartId);
            if (chart == null) return;
            void chapters.assign(chart, chapterId).then(refreshAll);
          }
        });
      }
    });
  };
}

/** 设置页里插一个「延迟校准」入口（设计稿只有滑块） */
function bindCalibration(): void {
  const hint = document.querySelector('#set-panel-play .set-item-hint');
  if (hint == null || document.getElementById('btn-calibrate') != null) return;
  const button = document.createElement('button');
  button.type = 'button';
  button.id = 'btn-calibrate';
  button.className = 'phi-btn';
  button.textContent = '延迟校准';
  button.style.marginTop = '10px';
  button.addEventListener('click', () => {
    openCalibration({
      initialOffset: settings.offset,
      onApply: offset => {
        settings.offset = offset;
        ui.setOffset(offset);
        void saveSettings();
        sfx.play('ui-click', 0.35);
      }
    });
  });
  hint.after(button);
}

function startPlay(song: UiSong, diffKey: string, incoming: Record<string, unknown> = {}): void {
  const chart = charts.get(song.id);
  if (chart == null) return;
  songPreview.stop();
  chapterBgm.stop();
  const num = (key: string, fallback: number): number => {
    const value = Number(incoming[key] ?? settings[key as keyof UiSettings]);
    return Number.isFinite(value) ? value : fallback;
  };
  sfx.play('ui-start', 0.5);
  player?.destroy();
  player = mountPlayer({
    chart,
    diff: diffKey,
    autoplay: false,
    resourcePackUrl: './packs/phi-default.pack',
    chartOffset: num('offset', 0),
    noteScale: num('notesize', 1),
    backgroundDim: Math.max(0, Math.min(1, num('bgdim', 54) / 100)),
    musicVolume: num('bgmvol', 100) / 100,
    soundVolume: settings.hitsound === false ? 0 : 1,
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
  sfx.play('ui-result', 0.4);
  ui.showResult({
    score: result.score,
    acc: result.acc,
    grade,
    combo: result.maxCombo
  });
}

function boot(): void {
  window.__phiUseEngine = true;
  window.__phiGradeIcon = (grade: string): string => {
    const map: Record<string, string> = { 'φ': 'AP', phi: 'AP', V: 'V', S: 'S', A: 'A', B: 'B', C: 'C', F: 'F' };
    const name = map[grade] ?? 'C';
    return `<img class="grade-svg" src="./grades/${name}.svg" alt="${grade}" />`;
  };

  // 首次交互解锁音频（浏览器自动播放策略）
  const unlock = (): void => {
    sfx.unlock();
    if (!songPreviewActive) chapterBgm.play();
    window.removeEventListener('pointerdown', unlock);
  };
  window.addEventListener('pointerdown', unlock);

  ui.onPlayStart((song, diff, _mods, incoming) => {
    startPlay(song, diff.key, incoming ?? {});
    window.setTimeout(() => ui.finishChartLoading(), 2600);
  });

  ui.onSongFocus(song => {
    if (song == null || song.id.startsWith('__')) {
      songPreview.stop();
      return;
    }
    const chart = charts.get(song.id);
    songPreviewActive = true;
    chapterBgm.stop();
    void songPreview.play(chart);
  });

  bindImport();
  bindCalibration();
  void storage.init()
    .then(refreshAll)
    .then(() => {
      bindCalibration();
      // 停在章节页时铺 BGM（等第一次手势后再真正播放）
      window.setTimeout(() => {
        if (!songPreviewActive) chapterBgm.play();
      }, 600);
    })
    .catch(error => console.error('[phiplay] 本地存档初始化失败', error));

  window.addEventListener('beforeunload', () => {
    player?.destroy();
    player = null;
    songPreview.stop();
    chapterBgm.stop();
  });
}

let songPreviewActive = false;

boot();
