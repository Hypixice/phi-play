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
  titleBgm
} from './audio';
import { chapters, coverFor, placeholderCover, type Chapter } from './chapters';
import { importChartFile } from './chart-import';
import { SettingsHitTest } from './hit-test';
import { openChapterMenu, openManager, promptText } from './menu';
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
  onSongFocus(cb: (song: UiSong | undefined) => void): void;
  onViewChange(cb: (view: string) => void): void;
  onLoading(cb: () => void): void;
  onSettingsTab(cb: (tab: string) => void): void;
  onSettingsChange(cb: (settings: UiSettings) => void): void;
  onProfileChange(cb: (profile: { name?: string }) => void): void;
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

function toSong(chart: StoredChart, validChapIds: Set<string>, fallbackChapId: string): UiSong {
  const diffs: UiSong['diffs'] = {};
  for (const diff of chart.diffs) {
    const best = scores
      .filter(score => score.chartId === chart.id && score.diff === diff.name)
      .sort((a, b) => b.score - a.score)[0];
    diffs[diff.name] = {
      level: diff.level,
      score: best?.score ?? 0,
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

async function refreshAll(): Promise<void> {
  const list = await storage.listCharts();
  charts.clear();
  for (const chart of list) charts.set(chart.id, chart);
  scores = await storage.listScores();
  await normalizeStoredScores();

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

  ui.setChapters(uiChapters);
  ui.setSongs(list.map(c => toSong(c, validChapIds, fallbackChapId)));
  ui.setAccountStats(buildAccountDiffStats(list));

  const profile = await storage.getProfile();
  const rks = totalRks(scores);
  ui.setUserInfo({
    name: profile?.name ?? 'biligros',
    rks: rks.toFixed(2),
    challenge: Number(challengeValue(scores).toFixed(1)),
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
    input.value = '';
    if (files.length === 0) return;
    importing = true;
    const targetChapId = ui.getActiveChapter()?.id ?? chapterList[0]?.id ?? 'local';
    void (async () => {
      let ok = 0;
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
          window.alert(`导入失败：${file.name}\n${error instanceof Error ? error.message : String(error)}`);
        }
      }
      importing = false;
      await refreshAll();
      if (ok > 0) {
        sfx.play('ui-expand', 0.45);
        toast(`成功导入 ${ok} 张谱面`);
      }
    })();
  });

  window.__phiChapterMenu = () => {
    const anchor = document.getElementById('btn-import');
    if (anchor == null) return;
    const activeChap = ui.getActiveChapter();
    openChapterMenu({
      anchor,
      activeChapterTitle: activeChap?.title,
      onImport: pickFiles,
      onNewChapter: () => {
        const name = promptText('新章节名称', '');
        if (name == null) return;
        void chapters.create(name).then(async created => {
          localStorage.setItem('phi_last_chap_id', created.id);
          await refreshAll();
          sfx.play('ui-expand', 0.45);
          toast(`已创建章节：${created.title}`);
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
  if (currentView === 'settings' && currentSettingsTab === 'play') {
    hitTest.start();
  } else {
    hitTest.stop();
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
  if (!unranked && result.finished && result.maxCombo > 0) {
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
    best: previousBest
  });
}

/** 全局界面按钮音效（补充所有按钮、开关、卡片、折叠栏的点击声，避免与专项音效重复触发） */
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
    const target = event.target as HTMLElement | null;
    const agreeOpen = document.getElementById('agreement-overlay')?.classList.contains('open') === true;
    const clickingTitleToEnter = document.getElementById('view-title')?.classList.contains('active') === true
      && (!agreeOpen || target?.closest('#btn-agree-accept') != null);
    if (clickingTitleToEnter) return;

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
    void startPlay(song, diff.key, incoming ?? {}, mods ?? {});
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
    void silenceUi();
  });

  ui.onSettingsTab(tab => {
    currentSettingsTab = tab;
    syncHitTest();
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

  ui.onViewChange(view => {
    currentView = view;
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
  bindParallax();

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
