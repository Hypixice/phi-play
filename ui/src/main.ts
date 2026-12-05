/**
 * biligros UI 框架入口。
 * 负责：启动序列、章节/曲库/选曲/结算/设置界面、本地存档、rks、谱面导入、把播放交给核心。
 * 不负责：谱面解析、判定、渲染 —— 那些在 engine/（核心）里。
 */
import './design-ui.js';
import './app.css';
import './extras.css';
import { assetUrl, cacheSupported, precache, STATIC_ASSETS, audioUrl } from './assets';
import {
  chapterBgm,
  enterView,
  resultBgm,
  setMasterMusicVolume,
  silenceUi,
  sfx,
  songPreview,
  titleBgm,
  attractionBgm
} from './audio';
import { chapters, coverFor, placeholderCover, type Chapter } from './chapters';
import { importChartFile, regenerateCover } from './chart-import';
import { SettingsHitTest } from './hit-test';
import { openChapterMenu, openManager, phiAlert, promptText } from './menu';
import { openChartMarket } from './market';
import {
  clearCustomPack,
  currentPackLabel,
  importCustomPack,
  resolvePack
} from './pack';
import { mountPlayer, type PlayHandle, type PlayResult } from './play-host';
import { challengeValue, gradeOf, totalRks } from './rks';
import { storage, type StoredChart, type StoredScore } from './storage';

interface UiSong {
  id: string;
  chapterId: string;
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
  getActiveChapter(): UiChapter | null;
  setAccountStats(stats: Array<{ key: string; clear: string; fc: string; phi: string }>): void;
  setUserInfo(info: { name?: string; rks?: number | string; challenge?: number | string; avatar?: string | null }): void;
  onPlayStart(cb: (song: UiSong, diff: { key: string; level: string }, mods: Record<string, unknown>, settings: Record<string, unknown>) => void): void;
  onChallengeStart?(cb: (picks: Array<{ song: UiSong; diffKey: string; level: string }>, settings: Record<string, unknown>) => void): void;
  startChallengeStage?(song: UiSong, diffKey: string, label: string): void;
  returnToSongSelect?(): void;
  onSongFocus(cb: (song: UiSong | undefined) => void): void;
  /** settled = false 表示界面已切换但 #scene-loading 黑幕还没揭开 */
  onViewChange(cb: (view: string, settled: boolean) => void): void;
  onLoading(cb: () => void): void;
  onSettingsTab(cb: (tab: string) => void): void;
  onSettingsChange(cb: (settings: UiSettings) => void): void;
  onProfileChange(cb: (profile: { name?: string }) => void): void;
  /** 选曲页「操作」弹窗：delete / clear-score / move */
  onSongOps(cb: (chartId: string, action: string) => void): void;
  onPause(cb: (paused: boolean) => void): void;
  /** 开屏音乐：start（工作室开始渐强）/ jump（提前跳过补到 8s）/ stop */
  onBootMusic(cb: (action: string) => void): void;
  syncPaused(paused: boolean): void;
  onQuit(cb: () => void): void;
  onUiSfx(cb: (name: string) => void): void;
  getSettings(): UiSettings;
  setSettings(settings: Partial<UiSettings>): void;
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
    __phiOpenMarket?: () => void;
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
let focusedChartId: string | null = null;
let hitTest: SettingsHitTest | null = null;
let currentView = 'studio';
let currentSettingsTab = 'play';
let viewSettled = true;

interface ChallengePick {
  song: UiSong;
  diffKey: string;
  level: string;
}
interface ActiveChallenge {
  picks: ChallengePick[];
  index: number;
  settings: Record<string, unknown>;
  results: Array<{ title: string; diffKey: string; level: string; score: number; acc: number; grade: string }>;
}
let activeChallenge: ActiveChallenge | null = null;

function toSong(chart: StoredChart, validChapIds: Set<string>, fallbackChapId: string): UiSong {
  const diffs: UiSong['diffs'] = {};
  for (const diff of chart.diffs) {
    const best = scores
      .filter(score => score.chartId === chart.id && score.diff === diff.name)
      .sort((a, b) => b.score - a.score)[0];
    diffs[diff.name] = {
      level: diff.level,
      // 早期版本把核心的浮点分直接存进了 IndexedDB（如 198766.44736842104），
      // 选曲页会原样显示，这里统一取整
      score: Math.round(best?.score ?? 0),
      acc: best?.acc ?? 0,
      grade: best != null ? best.grade : 'New'
    };
  }
  const chapterId = chart.chapterId != null && validChapIds.has(chart.chapterId)
    ? chart.chapterId
    : fallbackChapId;
  return {
    id: chart.id,
    chapterId,
    title: chart.title,
    artist: chart.artist,
    charter: chart.charter,
    illus: chart.illus,
    cover: coverFor(chart),
    diffs
  };
}

function statsOf(list: StoredChart[]): UiChapter['stats'] {
  let clear = 0;
  let fc = 0;
  let phi = 0;
  for (const chart of list) {
    for (const diff of chart.diffs) {
      const best = scores
        .filter(score => score.chartId === chart.id && score.diff === diff.name)
        .sort((a, b) => b.score - a.score)[0];
      if (best == null) continue;
      if (best.grade !== 'F') clear += 1;
      if (best.acc >= 100 || best.score >= 1000000 || best.grade === 'φ') {
        phi += 1;
        fc += 1;
      } else if (best.grade === 'V') {
        fc += 1;
      }
    }
  }
  return { all: list.length, clear, fc, phi };
}

function buildAccountDiffStats(list: StoredChart[]): Array<{ key: string; clear: string; fc: string; phi: string }> {
  return ['EZ', 'HD', 'IN', 'AT'].map(key => {
    let total = 0;
    let clear = 0;
    let fc = 0;
    let phi = 0;
    for (const chart of list) {
      const hasDiff = chart.diffs.some(d => d.name.toUpperCase() === key);
      if (!hasDiff) continue;
      total += 1;
      const best = scores
        .filter(s => s.chartId === chart.id && s.diff.toUpperCase() === key)
        .sort((a, b) => b.score - a.score)[0];
      if (best == null) continue;
      if (best.grade !== 'F') clear += 1;
      if (best.acc >= 100 || best.score >= 1000000 || best.grade === 'φ') {
        phi += 1;
        fc += 1;
      } else if (best.grade === 'V') {
        fc += 1;
      }
    }
    return {
      key,
      clear: `${clear}/${total}`,
      fc: `${fc}/${total}`,
      phi: `${phi}/${total}`
    };
  });
}

async function normalizeStoredScores(): Promise<void> {
  let changed = false;
  for (const score of scores) {
    let dirty = false;
    if (score.score > 0 && score.acc > 0 && score.acc <= 1) {
      score.acc = score.acc * 100;
      dirty = true;
    }
    // 核心的分数是 acc * 1000000 的浮点，旧数据没取整，选曲页会显示成 198766.44736842104
    const rounded = Math.round(score.score);
    if (rounded !== score.score) {
      score.score = rounded;
      dirty = true;
    }
    const wasFc = score.grade === 'V';
    const grade = gradeOf(score.score, score.acc, wasFc);
    if (score.grade !== grade) {
      score.grade = grade;
      dirty = true;
    }
    if (dirty) {
      await storage.putScore(score);
      changed = true;
    }
  }
  if (changed) console.info('[biligros] 已同步历史成绩的准确率与评级口径');
}

/**
 * 老版本导入的谱面曲绘只有 512px，放大到选曲页（容器 685px、2x 屏 1370px）会发糊。
 * 这里从原始压缩包重抽一次 1024px 曲绘写回；失败也写 coverW=0，避免每次启动都重试。
 */
let coverUpgradeStarted = false;

async function upgradeLegacyCovers(): Promise<boolean> {
  let changed = false;
  for (const chart of [...charts.values()]) {
    if (chart.cover == null || chart.coverW != null) continue;
    const cover = await regenerateCover(chart.file);
    try {
      await storage.putChart({ ...chart, cover: cover ?? chart.cover, coverW: cover == null ? 0 : 1024 });
      if (cover != null) changed = true;
    } catch { /* 存储失败就下次再说 */ }
  }
  return changed;
}

async function refreshAll(): Promise<void> {
  const list = await storage.listCharts();
  charts.clear();
  for (const chart of list) charts.set(chart.id, chart);
  scores = await storage.listScores();
  await normalizeStoredScores();

  // 曲绘升级放在建 UI 之前一次性做完，避免中途再 refreshAll 导致选中行/背景错乱
  if (!coverUpgradeStarted) {
    coverUpgradeStarted = true;
    const upgraded = await upgradeLegacyCovers();
    if (upgraded) {
      list.length = 0;
      list.push(...(await storage.listCharts()));
      charts.clear();
      for (const chart of list) charts.set(chart.id, chart);
    }
  }

  const stored = await storage.getProfileValue<UiSettings>('settings');
  if (stored != null) settings = { ...settings, ...stored };
  ui.setSettings(settings);
  setMasterMusicVolume(settings.bgmvol / 100);
  hitTest?.syncVolume();

  chapterList = await chapters.list();
  const validChapIds = new Set(chapterList.map(c => c.id));
  const fallbackChapId = chapterList[0]?.id ?? 'local';

  const uiChapters: UiChapter[] = chapterList.map(chapter => {
    const owned = list.filter(chart => {
      const cid = chart.chapterId != null && validChapIds.has(chart.chapterId) ? chart.chapterId : fallbackChapId;
      return cid === chapter.id;
    });
    return {
      id: chapter.id,
      title: chapter.title,
      cover: owned.length > 0 ? coverFor(owned[0]) : placeholderCover(chapter.title),
      stats: statsOf(owned)
    };
  });

  const hubChapter: UiChapter = {
    id: '__hub',
    title: 'biligros',
    cover: list.length > 0 ? coverFor(list[0]) : placeholderCover('biligros'),
    stats: statsOf(list)
  };
  ui.setChapters([hubChapter, ...uiChapters]);
  ui.setSongs(list.map(c => toSong(c, validChapIds, fallbackChapId)));
  ui.setAccountStats(buildAccountDiffStats(list));

  const profile = await storage.getProfile();
  const rks = totalRks(scores);
  ui.setUserInfo({
    name: profile?.name ?? 'biligros',
    rks: rks.toFixed(2),
    challenge: profile?.challenge ?? 0,
    avatar: await resolveAvatar(profile?.avatar ?? null)
  });
}

async function resolveAvatar(custom: string | null): Promise<string | null> {
  if (custom != null && custom.length > 0) return custom;
  try {
    return await assetUrl('./avatar/default.png');
  } catch {
    return './avatar/default.png';
  }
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
    if (files.length === 0) return;
    importing = true;
    const activeChapId = ui.getActiveChapter()?.id;
    const targetChapId = (activeChapId && activeChapId !== '__hub') ? activeChapId : (chapterList[0]?.id ?? 'local');
    void (async () => {
      let ok = 0;
      const errors: string[] = [];
      try {
        for (const file of files) {
          try {
            const chart = await importChartFile(file);
            const existing = Array.from(charts.values()).find(item => item.fileName === chart.fileName);
            if (existing != null) {
              chart.id = existing.id;
              chart.chapterId = existing.chapterId ?? targetChapId;
            } else {
              chart.chapterId = targetChapId;
            }
            await storage.putChart(chart);
            ok += 1;
          } catch (error) {
            console.error('[biligros] 导入失败', file.name, error);
            errors.push(`${file.name}\n${error instanceof Error ? error.message : String(error)}`);
          }
        }
      } finally {
        input.value = '';
        importing = false;
      }
      await refreshAll();
      if (ok > 0) {
        sfx.play('ui-expand', 0.45);
        toast(`成功导入 ${ok} 张谱面`);
      }
      if (errors.length > 0) {
        await phiAlert('导入失败', errors.join('\n\n'));
      }
    })();
  });

  window.__phiOpenMarket = () => {
    openChartMarket({
      getImportedNames: () => new Set(Array.from(charts.values()).map(c => c.fileName)),
      onImportFile: async file => {
        const targetChapId = chapterList[0]?.id ?? 'local';
        const chart = await importChartFile(file);
        const existing = Array.from(charts.values()).find(item => item.fileName === chart.fileName);
        if (existing != null) {
          chart.id = existing.id;
          chart.chapterId = existing.chapterId ?? targetChapId;
        } else {
          chart.chapterId = targetChapId;
        }
        await storage.putChart(chart);
        await refreshAll();
      },
      onToast: toast
    });
  };

  window.__phiChapterMenu = () => {
    const anchor = document.getElementById('btn-import');
    if (anchor == null) return;
    const activeChap = ui.getActiveChapter();
    openChapterMenu({
      anchor,
      activeChapterTitle: activeChap?.title,
      onImport: pickFiles,
      onNewChapter: () => {
        void promptText('新章节名称', '').then(name => {
          if (name == null) return;
          void chapters.create(name).then(async created => {
            localStorage.setItem('phi_last_chap_id', created.id);
            await refreshAll();
            sfx.play('ui-expand', 0.45);
            toast(`已创建章节：${created.title}`);
          });
        });
      },
      onManage: () => {
        openManager({
          getCharts: () => Array.from(charts.values()),
          getChapters: () => chapterList,
          onClose: () => undefined,
          onCreateChapter: async name => {
            const created = await chapters.create(name);
            localStorage.setItem('phi_last_chap_id', created.id);
            await refreshAll();
          },
          onRenameChapter: async (chapterId, name) => {
            await chapters.rename(chapterId, name);
            await refreshAll();
          },
          onDeleteChapter: async chapterId => {
            const fallback = chapterList.find(c => c.id !== chapterId)?.id ?? 'local';
            for (const chart of charts.values()) {
              if (chart.chapterId === chapterId) {
                await chapters.assign(chart, fallback);
              }
            }
            await chapters.remove(chapterId);
            await refreshAll();
          },
          onDeleteChart: async chartId => {
            await storage.deleteChart(chartId);
            await refreshAll();
          },
          onMoveChart: async (chartId, chapterId) => {
            const chart = charts.get(chartId);
            if (chart == null) return;
            await chapters.assign(chart, chapterId);
            await refreshAll();
          }
        });
      }
    });
  };
}

function buildHitTest(): void {
  if (hitTest != null) return;
  const widget = new SettingsHitTest({
    getOffset: () => settings.offset,
    getNoteSize: () => settings.notesize,
    getHitSoundEnabled: () => settings.hitsound !== false,
    getMusicVolume: () => (Number(settings.bgmvol) || 0) / 100
  });
  widget.mount();
  hitTest = widget;
}

function syncHitTest(): void {
  if (hitTest == null) return;
  if (viewSettled && currentView === 'settings' && currentSettingsTab === 'play') {
    hitTest.start();
  } else {
    hitTest.stop();
  }
}

function readNoiseModConfig(): { enabled: boolean; mechanic: boolean; precise: boolean; noDistortion: boolean; lowPerf: boolean } {
  const defaults = { enabled: true, mechanic: true, precise: false, noDistortion: false, lowPerf: false };
  try {
    const raw = localStorage.getItem('biligros-noise-mod');
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return {
      enabled: parsed.enabled !== false,
      mechanic: parsed.mechanic !== false,
      precise: parsed.precise === true,
      noDistortion: parsed.noDistortion === true,
      lowPerf: parsed.lowPerf === true,
    };
  } catch {
    return defaults;
  }
}

async function startPlay(song: UiSong, diffKey: string, incoming: Record<string, unknown> = {}, mods: Record<string, unknown> = {}): Promise<void> {
  const chart = charts.get(song.id);
  if (chart == null) {
    ui.finishChartLoading();
    return;
  }
  void silenceUi();
  let packBytes: ArrayBuffer | undefined;
  try {
    packBytes = (await resolvePack()).bytes;
  } catch (error) {
    console.warn('[biligros] 材质包读取失败，用核心内置素材开局', error);
  }
  const num = (key: string, fallback: number): number => {
    const value = Number(incoming[key] ?? settings[key as keyof UiSettings]);
    return Number.isFinite(value) ? value : fallback;
  };
  player?.destroy();
  player = mountPlayer({
    chart,
    diff: diffKey,
    autoplay: mods.autoplay === true,
    mirror: mods.mirror === true,
    practice: mods.practice === true,
    resourcePack: packBytes,
    cover: coverFor(chart),
    chartOffset: num('offset', 0),
    // 核心 0.1 精确对应 Phigros 原版 1.00x 按键宽度（舞台宽的 13.175%）
    noteScale: num('notesize', 1) * 0.1,
    backgroundDim: Math.max(0, Math.min(1, num('bgdim', 54) / 100)),
    musicVolume: num('bgmvol', 100) / 100,
    soundVolume: settings.hitsound === false ? 0 : 1,
    devMode: devEnabled,
    noiseConfig: readNoiseModConfig(),
    onPauseState: paused => ui.syncPaused(paused),
    devParams: { particleSize: devParams.particleSize, particleSpread: devParams.particleSpread },
    onPlayable: () => ui.finishChartLoading(),
    onResult: (result: PlayResult) => void finishPlay(song, diffKey, result, mods),
    onRestart: () => {
      player = null;
      void startPlay(song, diffKey, incoming, mods);
    },
    onQuit: () => {
      player = null;
      const quit = document.getElementById('btn-pause-quit');
      if (quit instanceof HTMLElement) quit.click();
    },
    onError: (message: string) => {
      console.error('[biligros] 播放失败', message);
      player?.destroy();
      player = null;
      ui.finishChartLoading();
      toast(`谱面加载失败：${message}`);
    }
  });
}

async function finishPlay(song: UiSong, diffKey: string, result: PlayResult, mods: Record<string, unknown>): Promise<void> {
  const chart = charts.get(song.id);
  const level = chart?.diffs.find(diff => diff.name === diffKey)?.level ?? '?';
  const isFullCombo = result.bad === 0 && result.miss === 0 && result.maxCombo > 0;
  const grade = gradeOf(result.score, result.acc, isFullCombo);
  const previousBest = Math.round(
    scores
      .filter(score => score.chartId === song.id && score.diff === diffKey)
      .reduce((max, score) => Math.max(max, score.score), 0)
  );
  const unranked = mods.autoplay === true || mods.practice === true;
  // 只记录最佳分数：打得比历史最好成绩差就完全不落库（连 acc/grade 也不刷新）
  if (!unranked && result.finished && result.maxCombo > 0 && result.score > previousBest) {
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
  }
  player?.destroy();
  player = null;

  // 课题模式 3 首连打流程
  if (activeChallenge != null) {
    const ch = activeChallenge;
    ch.results.push({
      title: song.title,
      diffKey,
      level,
      score: result.score,
      acc: result.acc,
      grade
    });
    if (ch.index + 1 < ch.picks.length) {
      ch.index += 1;
      const next = ch.picks[ch.index];
      ui.startChallengeStage?.(next.song, next.diffKey, `课题模式 ${ch.index + 1} / ${ch.picks.length}`);
      void startPlay(next.song, next.diffKey, ch.settings, { autoplay: false, mirror: false, practice: false });
      return;
    }
    // 全部 3 首打完：按 Phigros 课题模式规则汇总总分（最高 3,000,000）并评定段位头衔
    activeChallenge = null;
    const totalScore = ch.results.reduce((sum, item) => sum + item.score, 0);
    const totalLevel = ch.results.reduce((sum, item) => sum + Math.max(0, Math.floor(parseFloat(item.level) || 0)), 0);
    const tier = totalScore >= 2940000 ? 5
      : totalScore >= 2850000 ? 4
      : totalScore >= 2700000 ? 3
      : totalScore >= 2550000 ? 2
      : totalScore >= 2400000 ? 1
      : 0;
    const tierNames = ['挑战失败', '绿段位', '蓝段位', '红段位', '金段位', '彩段位'];
    const code = tier > 0 ? tier * 100 + Math.min(99, totalLevel) : 0;
    if (code > 0) {
      const existing = await storage.getProfile();
      if (code > (existing?.challenge ?? 0)) {
        await storage.putProfile({
          key: 'main',
          name: existing?.name ?? 'biligros',
          avatar: existing?.avatar ?? null,
          challenge: code
        });
      }
    }
    await refreshAll();
    const lines = ch.results.map((r, i) => `${i + 1}. ${r.title} [${r.diffKey} Lv.${r.level}]  ${String(r.score).padStart(7, '0')} (${r.acc.toFixed(2)}%)`);
    const badgeLine = tier > 0 ? `获得课题头衔：${tierNames[tier]} ${totalLevel}` : '未达到 2,400,000 分，课题挑战失败';
    ui.returnToSongSelect?.();
    await phiAlert('课题模式结算', `${lines.join('\n')}\n\n总分：${totalScore} / 3000000\n${badgeLine}`);
    return;
  }

  await refreshAll();
  ui.showResult({
    score: result.score,
    acc: result.acc,
    grade,
    maxCombo: result.maxCombo,
    perfect: result.perfect,
    good: result.good,
    bad: result.bad,
    miss: result.miss,
    early: result.early,
    late: result.late,
    best: previousBest,
    // Auto Play / 练习模式不写库，结算页要明确标出来，否则玩家会以为成绩记上了
    unranked
  });
}

/** 全局界面按钮音效（补充所有按钮、开关、卡片、折叠栏的点击声，避免与专项音效重复触发） */
function isChallengeModeOn(): boolean {
  try { return localStorage.getItem('biligros-challenge') === '1'; } catch { return false; }
}

/** 开屏音乐：仅在课题模式下从工作室就开始渐强播放 Phigros 3.0 标题曲，提前跳过时补到 8s */
function bindBootMusic(): void {
  ui.onBootMusic?.(action => {
    if (action === 'start') {
      if (isChallengeModeOn() && sfx.isUnlocked) attractionBgm.start(8, 5200);
      return;
    }
    if (action === 'jump') {
      if (isChallengeModeOn()) attractionBgm.jumpToTitlePoint(8);
      return;
    }
    if (action === 'stop') void attractionBgm.stop(420);
  });
}

function bindButtonSounds(): void {
  const skipSelector = [
    '#btn-start-play',
    '#btn-res-restart',
    '.ch-play-btn',
    '#btn-cycle-diff',
    '#sw-hitsound',
    '#sw-fullscreen',
    '#btn-agree-accept',
    '#view-studio',
    '#view-warning',
    '#view-title',
    '.phiplay-pause__btn'
  ].join(', ');

  const clickSelector = [
    'button',
    '.mod-tab',
    '.set-tab',
    '.set-mod-card[data-set-mod]',
    '.set-mod-card[data-noise-mod]',
    '.set-link-row',
    '.set-step-btn',
    '.set-track',
    '#user-profile-card',
    '#btn-read-agreement',
    '.phi-btn'
  ].join(', ');

  document.addEventListener('pointerdown', event => {
    const target = event.target as HTMLElement | null;
    if (target == null) return;
    if (target.closest(skipSelector) != null) return;
    if (target.closest('#btn-pause-quit, #btn-pause-restart') != null) {
      sfx.play('ui-pause-back', 0.42);
      return;
    }
    if (target.closest('#btn-pause, #btn-pause-resume') != null) {
      sfx.play('ui-pause', 0.42);
      return;
    }
    if (target.closest(clickSelector) != null) {
      sfx.play('ui-click', 0.36);
    }
  }, true);
}

/** MOD 页：导入 / 还原自定义材质包 */
function bindPackUpload(): void {
  const input = document.getElementById('pack-file');
  const importBtn = document.getElementById('btn-pack-import');
  const resetBtn = document.getElementById('btn-pack-reset');
  if (!(input instanceof HTMLInputElement) || importBtn == null || resetBtn == null) return;

  importBtn.addEventListener('click', () => input.click());
  input.addEventListener('change', () => {
    const file = input.files?.[0];
    input.value = '';
    if (file == null) return;
    void importCustomPack(file)
      .then(async name => {
        await refreshPackLabel();
        await hitTest?.reloadPack();
        sfx.play('ui-expand', 0.45);
        toast(`已启用材质包：${name}`);
      })
      .catch((error: Error) => {
        console.warn('[biligros] 材质包导入失败', error);
        toast(`导入失败：${error.message}`);
      });
  });
  resetBtn.addEventListener('click', () => {
    void clearCustomPack().then(async () => {
      await refreshPackLabel();
      await hitTest?.reloadPack();
      toast('已还原默认材质包');
    });
  });
}

function toast(text: string): void {
  const el = document.getElementById('toast');
  if (el == null) return;
  el.textContent = text;
  el.classList.add('show');
  window.setTimeout(() => el.classList.remove('show'), 2200);
}

async function refreshPackLabel(): Promise<void> {
  const el = document.getElementById('pack-status');
  if (el == null) return;
  try {
    el.textContent = `当前：${await currentPackLabel()}`;
  } catch {
    el.textContent = '当前：默认材质包';
  }
}

/* ---------------------------------------------------------------------------
   开发者模式
   启动方式：URL 带 ?dev=1，或 1.2 秒内连点五次右上角头像。
   面板里能调 UI 缩放、粒子大小/扩散（会实时传给核心的渲染参数），
   开局后核心左上角自动显示谱面调试信息。
   --------------------------------------------------------------------------- */
const DEV_KEY = 'biligros-dev';
const DEV_PARAM_KEY = 'biligros-dev-params';

interface DevParams {
  uiScale: number;
  particleSize: number;
  particleSpread: number;
}

const DEFAULT_DEV_PARAMS: DevParams = { uiScale: 1, particleSize: 1, particleSpread: 1 };

let devEnabled = false;
let devParams: DevParams = { ...DEFAULT_DEV_PARAMS };

function loadDevSettings(): void {
  try {
    devEnabled = localStorage.getItem(DEV_KEY) === '1';
    const raw = localStorage.getItem(DEV_PARAM_KEY);
    if (raw != null) {
      const parsed = JSON.parse(raw) as Partial<DevParams>;
      devParams = { ...DEFAULT_DEV_PARAMS, ...parsed };
    }
  } catch {
    devParams = { ...DEFAULT_DEV_PARAMS };
  }
}

function saveDevSettings(): void {
  try {
    localStorage.setItem(DEV_KEY, devEnabled ? '1' : '0');
    localStorage.setItem(DEV_PARAM_KEY, JSON.stringify(devParams));
  } catch {
    /* 隐私模式下写不进去就算了 */
  }
}

function applyDevParams(): void {
  // 设计稿全部按 vh 排版，zoom 是最省事的整体缩放方式
  document.body.style.zoom = devParams.uiScale === 1 ? '' : String(devParams.uiScale);
}

function mountDevTools(): void {
  loadDevSettings();

  const panel = document.createElement('div');
  panel.id = 'dev-panel';
  panel.innerHTML = `
    <div class="dev-head"><span>开发者选项</span><button class="dev-close" type="button">×</button></div>
    <div class="dev-row"><span>UI 大小</span><input class="dev-range" data-dev="uiScale" type="range" min="0.7" max="1.3" step="0.01" /><b data-dev-label="uiScale">1.00×</b></div>
    <div class="dev-row"><span>粒子大小</span><input class="dev-range" data-dev="particleSize" type="range" min="0.2" max="2" step="0.05" /><b data-dev-label="particleSize">1.00×</b></div>
    <div class="dev-row"><span>粒子扩散</span><input class="dev-range" data-dev="particleSpread" type="range" min="0.2" max="2" step="0.05" /><b data-dev-label="particleSpread">1.00×</b></div>
    <div class="dev-hint">开局后核心左上角显示谱面调试信息；连点五次头像可随时开关本面板。</div>
    <button class="dev-reset" type="button">恢复默认</button>
  `;
  document.body.append(panel);

  const syncInputs = (): void => {
    panel.querySelectorAll<HTMLInputElement>('.dev-range').forEach(input => {
      const key = input.dataset.dev as keyof DevParams;
      input.value = String(devParams[key]);
      const label = panel.querySelector<HTMLElement>(`[data-dev-label="${key}"]`);
      if (label != null) label.textContent = `${devParams[key].toFixed(2)}×`;
    });
  };

  panel.querySelectorAll<HTMLInputElement>('.dev-range').forEach(input => {
    input.addEventListener('input', () => {
      const key = input.dataset.dev as keyof DevParams;
      const value = Number(input.value);
      if (!Number.isFinite(value)) return;
      devParams = { ...devParams, [key]: value };
      const label = panel.querySelector<HTMLElement>(`[data-dev-label="${key}"]`);
      if (label != null) label.textContent = `${value.toFixed(2)}×`;
      applyDevParams();
      saveDevSettings();
    });
  });

  panel.querySelector<HTMLElement>('.dev-close')?.addEventListener('click', () => {
    setDevEnabled(false);
  });
  panel.querySelector<HTMLElement>('.dev-reset')?.addEventListener('click', () => {
    devParams = { ...DEFAULT_DEV_PARAMS };
    syncInputs();
    applyDevParams();
    saveDevSettings();
  });

  const setDevEnabled = (on: boolean): void => {
    devEnabled = on;
    panel.classList.toggle('open', on);
    applyDevParams();
    saveDevSettings();
  };
  (window as unknown as { __biligrosDev?: (on: boolean) => void }).__biligrosDev = setDevEnabled;

  // 连点五次头像切换
  const avatar = document.getElementById('up-avatar');
  let hits = 0;
  let windowStart = 0;
  avatar?.addEventListener('pointerdown', () => {
    const now = performance.now();
    if (now - windowStart > 1200) {
      hits = 0;
      windowStart = now;
    }
    hits += 1;
    if (hits >= 5) {
      hits = 0;
      setDevEnabled(!devEnabled);
    }
  });

  syncInputs();
  const fromUrl = new URLSearchParams(window.location.search).has('dev');
  setDevEnabled(devEnabled || fromUrl);
}

function bindParallax(): void {
  const stage = document.getElementById('bg-stage');
  if (stage == null) return;
  let pending = false;
  let px = 0;
  let py = 0;
  document.addEventListener('pointermove', event => {
    px = (event.clientX / window.innerWidth) * 2 - 1;
    py = (event.clientY / window.innerHeight) * 2 - 1;
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => {
      pending = false;
      const view = document.querySelector('.view.active')?.id;
      const strength = view === 'view-song' ? 1 : view === 'view-chapter' ? 0.55 : 0;
      stage.style.setProperty('--phi-px', (px * 10 * strength).toFixed(2));
      stage.style.setProperty('--phi-py', (py * 14 * strength).toFixed(2));
    });
  }, { passive: true });
}

async function warmCache(): Promise<void> {
  if (!cacheSupported()) return;
  try {
    await precache(STATIC_ASSETS);
  } catch (error) {
    console.warn('[biligros] 资源缓存失败，继续使用网络资源', error);
  }
  try {
    await sfx.warm(['ui-click', 'ui-switch', 'ui-start', 'ui-pause', 'ui-expand', 'ui-pause-back']);
  } catch { /* 忽略 */ }
  void audioUrl('chapter');
  void audioUrl('calibration');
}

function boot(): void {
  window.__phiUseEngine = true;
  window.__phiGradeIcon = (grade: string): string => {
    const map: Record<string, string> = { 'φ': 'AP', phi: 'AP', AP: 'AP', V: 'V', S: 'S', A: 'A', B: 'B', C: 'C', F: 'F' };
    const name = map[grade] ?? 'C';
    return `<img class="grade-svg grade-svg--${name.toLowerCase()}" src="./grades/${name}.svg" alt="${grade}" />`;
  };

  // 首次手势解锁音频（注意：若点击的是标题页本身，即将进入黑场进章节，绝不能在这里拉起标题 BGM）
  const unlock = (event: PointerEvent): void => {
    sfx.unlock();
    window.removeEventListener('pointerdown', unlock, true);
    void sfx.warm(['ui-click', 'ui-switch', 'ui-start', 'ui-pause', 'ui-expand', 'ui-pause-back']);
    const agreeOpen = document.getElementById('agreement-overlay')?.classList.contains('open') === true;
    const clickingTitleToEnter = document.getElementById('view-title')?.classList.contains('active') === true
      && !agreeOpen;
    if (clickingTitleToEnter) return;

    // 课题模式下浏览器禁止无声自动播放：首次手势在工作室/警告/标题屏时补起 Phigros 3.0 标题曲
    if (isChallengeModeOn() && (currentView === 'studio' || currentView === 'warning' || currentView === 'title')) {
      if (!attractionBgm.currentTime() || attractionBgm.currentTime() < 8) {
        attractionBgm.start(8, 1800);
      }
      return;
    }

    if (currentView === 'title') {
      void enterView('title');
    } else if (currentView === 'chapter') {
      void enterView('chapter');
    } else if (currentView === 'song') {
      const chart = focusedChartId != null ? charts.get(focusedChartId) : undefined;
      void enterView('song', chart);
    }
  };
  window.addEventListener('pointerdown', unlock, true);

  ui.onUiSfx(name => {
    if (name === 'ui-switch') sfx.play('ui-switch', 0.44, 35);
    else if (name === 'ui-expand') sfx.play('ui-expand', 0.45);
    else if (name === 'ui-start') sfx.play('ui-start', 0.5);
    else sfx.play(name, 0.38);
  });

  ui.onPlayStart((song, diff, mods, incoming) => {
    activeChallenge = null;
    void startPlay(song, diff.key, incoming ?? {}, mods ?? {});
  });

  ui.onChallengeStart?.((picks, incoming) => {
    if (!Array.isArray(picks) || picks.length < 3) return;
    activeChallenge = {
      picks: picks.slice(0, 3),
      index: 0,
      settings: incoming ?? {},
      results: []
    };
    const first = activeChallenge.picks[0];
    void startPlay(first.song, first.diffKey, activeChallenge.settings, { autoplay: false, mirror: false, practice: false });
  });

  ui.onSongFocus(song => {
    if (song == null || song.id.startsWith('__')) {
      focusedChartId = null;
      void songPreview.stop();
      return;
    }
    focusedChartId = song.id;
    if (currentView === 'song') {
      void enterView('song', charts.get(song.id));
    }
  });

  ui.onLoading(() => {
    // 进加载页立刻把校准音停掉，且标记视图未就绪，避免黑幕期间提前起校准音
    viewSettled = false;
    hitTest?.stop();
    void silenceUi();
  });

  ui.onSongOps((chartId, action) => {
    void (async () => {
      if (action === 'delete') {
        const chart = charts.get(chartId);
        if (chart == null) return;
        await storage.deleteChart(chartId);
        for (const score of scores.filter(s => s.chartId === chartId)) {
          await storage.deleteScore(chartId, score.diff);
        }
        toast(`已删除谱面：${chart.title}`);
      } else if (action === 'clear-score') {
        const chart = charts.get(chartId);
        if (chart == null) return;
        for (const score of scores.filter(s => s.chartId === chartId)) {
          await storage.deleteScore(chartId, score.diff);
        }
        toast(`已清除成绩：${chart.title}`);
      } else if (action === 'move') {
        const chart = charts.get(chartId);
        if (chart == null) return;
        const list = await chapters.list();
        if (list.length < 2) {
          toast('至少要有两个章节才能移动');
          return;
        }
        const idx = list.findIndex(c => c.id === chart.chapterId);
        const next = list[(idx + 1) % list.length];
        await storage.putChart({ ...chart, chapterId: next.id });
        toast(`已移动到章节：${next.title}`);
      }
      await refreshAll();
    })();
  });

  ui.onSettingsTab(tab => {
    currentSettingsTab = tab;
    syncHitTest();
  });

  ui.onPause(paused => {
    if (paused) player?.pause();
    else player?.resume();
  });

  ui.onQuit(() => {
    activeChallenge = null;
    player?.destroy();
    player = null;
  });

  ui.onSettingsChange(next => {
    settings = { ...settings, ...next };
    setMasterMusicVolume(settings.bgmvol / 100);
    hitTest?.syncVolume();
    void saveSettings();
  });

  ui.onProfileChange(change => {
    if (change.name != null && change.name.trim() !== '') {
      void (async () => {
        const existing = await storage.getProfile();
        await storage.putProfile({
          key: 'main',
          name: change.name!.trim(),
          avatar: existing?.avatar ?? null,
          challenge: existing?.challenge ?? 0
        });
      })();
    }
  });

  ui.onViewChange((view, settled) => {
    currentView = view;
    viewSettled = settled === true;
    if (!viewSettled) {
      // 黑幕还没揭开：只负责把旧的声音停掉，不启动任何新的音频
      syncHitTest();
      return;
    }
    if (view === 'play') {
      void silenceUi();
      syncHitTest();
      return;
    }
    if (view === 'settings') {
      void silenceUi();
      syncHitTest();
      return;
    }
    syncHitTest();
    void enterView(view, focusedChartId != null ? charts.get(focusedChartId) : undefined);
  });

  bindImport();
  buildHitTest();
  bindPackUpload();
  bindButtonSounds();
  bindBootMusic();
  bindParallax();
  mountDevTools();

  void storage.init()
    .then(refreshAll)
    .then(() => {
      void warmCache();
      void refreshPackLabel();
    })
    .catch(error => console.error('[biligros] 本地存档初始化失败', error));

  window.addEventListener('beforeunload', () => {
    player?.destroy();
    player = null;
    void titleBgm.stop(0);
    void songPreview.stop(0);
    void chapterBgm.stop(0);
    void resultBgm.stop(0);
  });
}

boot();
