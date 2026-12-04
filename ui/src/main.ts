/**
 * PhiPlay UI 框架入口。
 * 负责：启动序列、章节/曲库/选曲/结算/设置界面、本地存档、rks、谱面导入、把播放交给核心。
 * 不负责：谱面解析、判定、渲染 —— 那些在 engine/（核心）里。
 */
import './design-ui.js';
import './app.css';
import './extras.css';
import { assetUrl, cacheSupported, precache, STATIC_ASSETS, audioUrl } from './assets';
import { chapterBgm, enterView, silenceUi, sfx, songPreview } from './audio';
import { chapters, coverFor, placeholderCover, type Chapter } from './chapters';
import { importChartFile } from './chart-import';
import { SettingsHitTest } from './hit-test';
import { openChapterMenu, openManager, promptText } from './menu';
import {
  clearCustomPack,
  currentPackLabel,
  getPackSounds,
  importCustomPack,
  resolvePack
} from './pack';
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
  setUserInfo(info: { name?: string; rks?: number | string; challenge?: number | string; avatar?: string | null }): void;
  onPlayStart(cb: (song: UiSong, diff: { key: string; level: string }, mods: Record<string, unknown>, settings: Record<string, unknown>) => void): void;
  onSongFocus(cb: (song: UiSong | undefined) => void): void;
  onViewChange(cb: (view: string) => void): void;
  /** 场景过渡开始（宿主用来掐掉当前视图的音乐） */
  onLoading(cb: () => void): void;
  /** 设置页 tab 切换（'play' / 'account' / 'other' / 'mod'） */
  onSettingsTab(cb: (tab: string) => void): void;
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
let focusedChartId: string | null = null;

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

/**
 * 早期版本把核心的 0~1 accuracy 原样存进了成绩（于是显示成 1.00%、评级算成 F），
 * 这里在读取时一次性把旧数据换算回百分数，避免老存档一直显示错。
 */
async function normalizeStoredScores(): Promise<void> {
  let changed = false;
  for (const score of scores) {
    let dirty = false;
    if (score.score > 0 && score.acc > 0 && score.acc <= 1) {
      score.acc = score.acc * 100;
      dirty = true;
    }
    const grade = gradeOf(score.acc);
    if (score.grade !== grade) {
      score.grade = grade;
      dirty = true;
    }
    if (dirty) {
      await storage.putScore(score);
      changed = true;
    }
  }
  if (changed) console.info('[phiplay] 已把旧成绩的准确率换算成百分数并重算评级');
}

async function refreshAll(): Promise<void> {
  const list = await storage.listCharts();
  charts.clear();
  for (const chart of list) charts.set(chart.id, chart);
  scores = await storage.listScores();
  await normalizeStoredScores();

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
    rks: rks.toFixed(2),
    challenge: Number(challengeValue(scores).toFixed(1)),
    avatar: await resolveAvatar(profile?.avatar ?? null)
  });
}

/** 默认头像走本地缓存；用户自定义 dataURL 直接用 */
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
    void (async () => {
      let ok = 0;
      for (const file of files) {
        try {
          const chart = await importChartFile(file);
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

/** 设置页右侧常驻的延迟校准组件（进入设置页自动开始落键与节拍音） */
let hitTest: SettingsHitTest | null = null;
/** 设置页打击测试用的音效（取自材质包的 click.ogg），懒加载 */
let packHitSound: HTMLAudioElement | null = null;

function buildHitTest(): void {
  if (hitTest != null) return;
  const widget = new SettingsHitTest({
    getOffset: () => settings.offset,
    applyOffset: offset => {
      settings.offset = offset;
      ui.setOffset(offset);
      void saveSettings();
      sfx.play('ui-click', 0.35);
    },
    playSound: () => {
      if (settings.hitsound !== true) return;
      try {
        if (packHitSound == null) return;
        packHitSound.currentTime = 0;
        void packHitSound.play();
      } catch (_) {}
    }
  });
  widget.mount();
  hitTest = widget;
}

/**
 * 材质包里的打击音效：设置页的打击测试区必须用「材质包自带的 click」，
 * 而不是临时合成的振荡器音——否则试听和实战听到的不是同一个东西。
 */
async function loadPackHitSound(): Promise<void> {
  if (packHitSound != null) return;
  try {
    const sounds = await getPackSounds();
    const url = sounds.click ?? sounds.hit ?? sounds.flick;
    if (url == null) return;
    const audio = new Audio(url);
    audio.preload = 'auto';
    audio.volume = 0.55;
    packHitSound = audio;
  } catch (error) {
    console.warn('[phiplay] 材质包打击音效加载失败', error);
  }
}

let currentView = 'chapter';
let currentSettingsTab = 'play';

/** 只让打击测试区在「设置 → 游玩」tab 可见时跑 */
function syncHitTest(): void {
  if (hitTest == null) return;
  if (currentView === 'settings' && currentSettingsTab === 'play') {
    void loadPackHitSound().then(() => hitTest?.start());
  } else {
    hitTest.stop();
  }
}

async function startPlay(song: UiSong, diffKey: string, incoming: Record<string, unknown> = {}, mods: Record<string, unknown> = {}): Promise<void> {
  const chart = charts.get(song.id);
  if (chart == null) return;
  void silenceUi();
  // 默认包 / 用户导入的自定义包，由 pack.ts 决定，核心只吃最终字节
  let packBytes: ArrayBuffer | undefined;
  try {
    packBytes = (await resolvePack()).bytes;
  } catch (error) {
    console.warn('[phiplay] 材质包读取失败，用核心内置素材开局', error);
  }
  const num = (key: string, fallback: number): number => {
    const value = Number(incoming[key] ?? settings[key as keyof UiSettings]);
    return Number.isFinite(value) ? value : fallback;
  };
  sfx.play('ui-start', 0.5);
  player?.destroy();
  player = mountPlayer({
    chart,
    diff: diffKey,
    // 只有玩家在选曲页点开 Auto Play 才自动演奏（此前核心默认自动，已修）
    autoplay: mods.autoplay === true,
    resourcePack: packBytes,
    cover: coverFor(chart),
    chartOffset: num('offset', 0),
    // 核心的 noteScale 是「音符像素/舞台像素」比例，0.05~0.25。
    // 1.0x 映射到 0.07：0.11、0.085 都试过，用户反馈仍然偏大；设置页 0.8x~1.4x
    // 就是 0.056~0.098，下限还在核心允许的 0.05 之上。
    noteScale: (Number(settings.notesize) || 1) * 0.07,
    backgroundDim: Math.max(0, Math.min(1, num('bgdim', 54) / 100)),
    musicVolume: num('bgmvol', 100) / 100,
    soundVolume: settings.hitsound === false ? 0 : 1,
    // 核心画出第一帧后再撤下设计稿的加载页，避免黑屏
    onPlayable: () => ui.finishChartLoading(),
    onResult: (result: PlayResult) => finishPlay(song, diffKey, result),
    // 重开：丢掉旧实例后按当前设置重新加载同一谱面
    onRestart: () => {
      player = null;
      startPlay(song, diffKey, incoming, mods);
    },
    // 退出：借用设计稿的暂停退出按钮，走它自带的场景过渡回到选曲页
    onQuit: () => {
      player = null;
      const quit = document.getElementById('btn-pause-quit');
      if (quit instanceof HTMLElement) quit.click();
    },
    onError: (message: string) => {
      console.error('[phiplay] 播放失败', message);
      player?.destroy();
      player = null;
      ui.finishChartLoading();
    }
  });
}

async function finishPlay(song: UiSong, diffKey: string, result: PlayResult): Promise<void> {
  const chart = charts.get(song.id);
  const level = chart?.diffs.find(diff => diff.name === diffKey)?.level ?? '?';
  const grade = gradeOf(result.acc);
  const previousBest = Math.round(
    scores
      .filter(score => score.chartId === song.id && score.diff === diffKey)
      .reduce((max, score) => Math.max(max, score.score), 0)
  );
  if (result.finished && result.maxCombo > 0) {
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
  sfx.play('ui-result', 0.45);
  ui.showResult({
    score: result.score,
    acc: result.acc,
    grade,
    combo: result.maxCombo,
    // 刷新之后的最高分已经是这次的成绩了，结算页要跟「刷新前的旧最高分」比才算得出增量
    best: previousBest
  });
}

/** 全局按钮音效：设计稿里所有可点元素都给一个反馈声 */
function bindButtonSounds(): void {
  const map: Array<[string, string]> = [
    ['#btn-start-play', 'ui-start'],
    ['#btn-pause, #btn-pause-resume', 'ui-pause'],
    ['#btn-pause-quit, #btn-pause-restart', 'ui-pause-back'],
    ['.chapter-card, .ch-play-btn', 'ui-expand'],
    ['.song-row', 'ui-switch'],
    ['#btn-import, #btn-chap-settings, .set-tab, .corner-tl, #btn-res-restart, #btn-result-next', 'ui-click']
  ];
  document.addEventListener('pointerdown', event => {
    const target = event.target as HTMLElement | null;
    if (target == null) return;
    for (const [selector, name] of map) {
      if (target.closest(selector) != null) {
        sfx.play(name, 0.4);
        return;
      }
    }
    if (target.closest('button, .phi-btn, [data-role]') != null) sfx.play('ui-click', 0.3);
  }, true);
}

/** 标题页/开屏的「点击屏幕」音效：材质包外的素材，走 ui-touch-start（源自 TouchToStart0） */
function bindTitleTouchSound(): void {
  const views = ['#view-studio', '#view-warning', '#view-title'];
  document.addEventListener('pointerdown', event => {
    const target = event.target as HTMLElement | null;
    if (target == null) return;
    if (target.closest('#btn-agree-accept') != null) {
      sfx.play('ui-touch-start', 0.5);
      return;
    }
    for (const selector of views) {
      const el = document.querySelector(selector);
      if (el != null && el.classList.contains('active') && el.contains(target)) {
        sfx.play('ui-touch-start', 0.5);
        return;
      }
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
        // 换了包，设置页试听用的音效也得跟着换
        packHitSound = null;
        await loadPackHitSound();
        toast(`已启用材质包：${name}`);
      })
      .catch((error: Error) => {
        console.warn('[phiplay] 材质包导入失败', error);
        toast(`导入失败：${error.message}`);
      });
  });
  resetBtn.addEventListener('click', () => {
    void clearCustomPack().then(async () => {
      await refreshPackLabel();
      packHitSound = null;
      await loadPackHitSound();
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

/** 选曲页背景的轻微视差（跟随指针做 y 轴位移） */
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

/** 首次进入把静态资源抓进本地缓存；不支持时静默跳过 */
async function warmCache(): Promise<void> {
  if (!cacheSupported()) {
    console.info('[phiplay] 当前浏览器不支持 CacheStorage，资源将直接走网络');
    return;
  }
  try {
    await precache(STATIC_ASSETS);
  } catch (error) {
    console.warn('[phiplay] 资源缓存失败，继续使用网络资源', error);
  }
  try {
    await sfx.warm(['ui-click', 'ui-switch', 'ui-start', 'ui-pause', 'ui-expand', 'ui-result', 'ui-pause-back']);
  } catch { /* 忽略 */ }
  // 顺带把谱面预览要用的音频也预热一份
  void audioUrl('chapter');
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
    const view = document.querySelector('.view.active')?.id ?? '';
    const chart = focusedChartId != null ? charts.get(focusedChartId) : undefined;
    void enterView(view.replace(/^view-/, ''), chart);
    window.removeEventListener('pointerdown', unlock);
  };
  window.addEventListener('pointerdown', unlock);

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
    void enterView('song', charts.get(song.id));
  });

  // 场景过渡一开始就掐掉上一屏的音乐，别让预览曲一直响到 loading 结束
  ui.onLoading(() => {
    void silenceUi();
  });

  ui.onSettingsTab(tab => {
    currentSettingsTab = tab;
    syncHitTest();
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
  bindTitleTouchSound();
  bindButtonSounds();
  bindParallax();

  void storage.init()
    .then(refreshAll)
    .then(() => {
      buildHitTest();
      // 停在章节页时铺 BGM（等第一次手势后再真正播放）
      window.setTimeout(() => {
        const view = document.querySelector('.view.active')?.id ?? '';
        if (view === 'view-chapter') void chapterBgm.play('chapter');
      }, 800);
      void warmCache();
      void refreshPackLabel();
    })
    .catch(error => console.error('[phiplay] 本地存档初始化失败', error));

  window.addEventListener('beforeunload', () => {
    player?.destroy();
    player = null;
    void songPreview.stop();
    void chapterBgm.stop();
  });
}

boot();
