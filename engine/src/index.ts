import './ui/mdui';
import './style.css';
import { lastupdate, pubdate, version } from '../scripts/meta.json';
import { full } from '@/js/common.js';
import { FrameAnimater } from '@/components/FrameAnimater';
import { FrameTimer } from '@/components/FrameTimer';
import { Timer } from '@/components/Timer';
import { FileEmitter, ZipReader, reader, splitPath } from '@/utils/reader';
import { Renderer } from '@/core';
import { HitManager, JudgeEvent } from '@/components/HitManager';
import { Stat } from '@/components/Stat';
import { InteractProxy, audio } from '@/external';
import createCtx from '@/utils/createCtx';
import { ImgAny, imgBlur, imgPainter, imgShader, imgSplit } from '@/utils/ImageTools';
import { shaderEffects } from './shaderfx';
import { noiseBlocks } from '@/utils/noisefx';
import { NOISE_DISPLACE_SRC } from '@/utils/noiseTextures';
import { decodeGifAsync } from '@/utils/gif';
import { Checkbox, HitEvents, HitFeedback, HitImage, HitWord, ScaledNote, StatusManager } from '@/components';
import { Stage } from '@/components/Stage';
import { checkSupport } from '@/utils/checkSupport';
import { adjustSize } from '@/utils/adjustSize';
import { rpeEase } from '@/utils/easing';
import { describeVideo, getVideoPoster, prepareVideos } from '@/utils/VideoPreload';
import type { VideoSnapshot } from '@/utils/VideoPreload';
import { fixme } from '@/utils/fixme';
import { BUILD_HASH, BUILD_STAMP } from '@/buildInfo';
import { MessageHandler } from '@/components/MessageHandler';
import { AudioController } from '@/utils/AudioTools';
import { LevelInfoHandler } from '@/components/InfoHandler';
import { installRpcBridge } from '@/rpcBridge';
import { completePracticeInterval, createPracticeState, openPracticeSelector, startPractice, stopPractice, updatePracticeSelection } from '@/practice-state.js';
import { createPracticeTrack, formatPracticeTime } from '@/practice-ui';
import { loadAsync } from 'jszip';
import('./utils/reader-');
window.parent.postMessage({ namespace: 'twphigros', type: 'event', event: 'hostModuleStart' }, '*');
const meta = ['biligros', version.split('.'), pubdate, lastupdate] as typeof self._i;
self._i = meta;
// 版本指纹同样暴露到 window，方便从控制台或自动化脚本确认加载的是哪次构建。
(self as unknown as { __twphigrosBuild?: { stamp: string; hash: string } }).__twphigrosBuild = { stamp: BUILD_STAMP, hash: BUILD_HASH };
const $id = (query: string): HTMLElement => document.getElementById(query) || (() => { throw new Error(`Cannot find element: ${query}`) })();
const $ = (query: string) => document.body.querySelector(query);
const $$ = (query: string) => document.body.querySelectorAll(query);
const viewNav = $id('view-nav') as HTMLDivElement;
const viewCfg = $id('view-cfg') as HTMLDivElement;
const viewMsg = $id('view-msg') as HTMLDivElement;
const viewNav2 = $id('view-nav2') as HTMLDivElement;
const viewRmg = $id('view-rmg') as HTMLDivElement;
const viewExt = $id('view-ext') as HTMLDivElement;
const coverDark = $id('cover-dark') as HTMLDivElement;
const coverRmg = $id('cover-rmg') as HTMLDivElement;
const coverView = $id('cover-view') as HTMLDivElement;
const buttonRmg = $id('btn-rmg') as HTMLInputElement;
const buttonDocs = $id('btn-docs') as HTMLInputElement;
const buttonMore = $id('btn-more') as HTMLInputElement;
const anchorCfg = $id('nav-cfg') as HTMLAnchorElement;
const anchorMsg = $id('nav-msg') as HTMLAnchorElement;
const anchorRmg = $id('nav-rmg') as HTMLAnchorElement;
const strongOut = $id('msg-out');
const blockUploader = $id('uploader') as HTMLDivElement;
const stageEl = $id('stage') as HTMLDivElement;
stageEl.style.pointerEvents = 'auto';
const selectNoteScale = $id('select-note-scale') as HTMLSelectElement;
const selectAspectRatio = $id('select-aspect-ratio') as HTMLSelectElement;
const selectBackgroundDim = $id('select-background-dim') as HTMLSelectElement;
const checkHighLight = $id('highLight') as HTMLInputElement;
const inputOffset = $id('input-offset') as HTMLInputElement;
const lineColor = $id('lineColor') as HTMLInputElement;
let rendererEventsEnabled = false;
const checkAutoPlay = $id('autoplay') as HTMLInputElement;
const showTransition = $id('showTransition') as HTMLInputElement;
const checkFeedback = $id('feedback') as HTMLInputElement;
const checkImageBlur = $id('imageBlur') as HTMLInputElement;
const selectbg = $id('select-bg') as HTMLSelectElement;
const btnPlay = $id('btn-play') as HTMLInputElement;
const btnPause = $id('btn-pause') as HTMLInputElement;
const practiceSelector = $id('practice-selector') as HTMLElement;
const practiceTrackCanvas = $id('practice-track') as HTMLCanvasElement;
const practiceStartLabel = $id('practice-start-label') as HTMLElement;
const practicePreviewLabel = $id('practice-preview-label') as HTMLElement;
const practiceEndLabel = $id('practice-end-label') as HTMLElement;
const practiceSpeedInput = $id('practice-speed') as HTMLInputElement;
const practiceSpeedValue = $id('practice-speed-value') as HTMLOutputElement;
const practiceLoopInput = $id('practice-loop') as HTMLInputElement;
const practiceError = $id('practice-error') as HTMLParagraphElement;
const practicePreviewButton = $id('practice-preview') as HTMLButtonElement;
const practiceStartButton = $id('practice-start-button') as HTMLButtonElement;
const practiceExitButton = $id('practice-exit') as HTMLButtonElement;
const btnPractice = $id('btn-practice') as HTMLInputElement;
const selectbgm = $id('select-bgm') as HTMLSelectElement;
const selectchart = $id('select-chart') as HTMLSelectElement;
const selectflip = $id('select-flip') as HTMLSelectElement;
const selectspeed = $id('select-speed') as HTMLSelectElement;
const inputName = $id('input-name') as HTMLInputElement;
const inputArtist = $id('input-artist') as HTMLInputElement;
const inputCharter = $id('input-charter') as HTMLInputElement;
const inputIllustrator = $id('input-illustrator') as HTMLInputElement;
const selectDifficulty = $id('select-difficulty') as HTMLSelectElement;
const selectLevel = $id('select-level') as HTMLSelectElement;
const levelInfoHandler = new LevelInfoHandler(selectDifficulty, selectLevel);
const selectVolume = $id('select-volume') as HTMLSelectElement;
const blockUploaderSelect = $id('uploader-select') as HTMLDivElement;
const blockUpload = $id('uploader-upload') as HTMLInputElement;
const blockUploadFile = $id('uploader-file') as HTMLLabelElement;
const blockUploadDir = $id('uploader-dir') as HTMLLabelElement;
const blockSelect = $id('select') as HTMLDivElement;
const blockMask = $id('mask') as HTMLDivElement;
const tween = {
  easeInSine: (t: number) => 1 - Math.cos(t * Math.PI / 2),
  easeOutSine: (t: number) => Math.sin(t * Math.PI / 2),
  easeOutCubic: (t: number) => 1 + (t - 1) ** 3
};
interface MainOptions {
  modify: (chart: Chart) => Chart;
  pressTime: number;
  before: Map<string, () => Promise<void> | void>;
  now: Map<string, (time: number) => void>;
  after: Map<string, () => void>;
  afterAll: Map<string, () => void>;
  end: Map<string, () => Promise<void> | void>;
  customDraw: ((ctx: CanvasRenderingContext2D) => void) | null;
  filter: ((ctx: CanvasRenderingContext2D, time: number, now: number) => CanvasImageSource) | null;
  filterOptions: Record<string, unknown>;
  handleFile: (tag: string, total: number, promise: Promise<unknown>, oncomplete?: () => void) => Promise<unknown>;
  uploader: typeof uploader;
  awawa: boolean;
  fireModal: (navHTML: HTMLElement | string, contentHTML: HTMLElement | string) => HTMLDivElement;
  toast: (msg: string) => HTMLDivElement;
  error: (msg?: string) => HTMLDivElement;
  define: (arg0: ModuleConfig) => ModuleConfig;
  use: (module: Promise<ModuleBase>) => Promise<unknown>;
  stat: typeof stat;
  app: typeof app;
  res: typeof res;
  audio: typeof audio;
  sendText: (msg?: string, type?: string) => void;
  sendWarning: (msg?: BetterMessage | string, isHTML?: boolean) => void;
  sendError: (msg?: string, html?: string, fatal?: boolean) => void;
  frameAnimater: typeof frameAnimater;
  bgms: typeof bgms;
  inputName: typeof inputName;
  selectbgm: typeof selectbgm;
  selectchart: typeof selectchart;
  chartsMD5: typeof chartsMD5;
  noteRender: typeof noteRender;
  reader: typeof reader;
  // eslint-disable-next-line @typescript-eslint/naming-convention
  ZipReader: typeof ZipReader;
  status: typeof status;
  tmps: typeof tmps;
}
const main = {} as MainOptions;
main.modify = a => a;
main.pressTime = 0;
main.before = new Map();
main.now = new Map();
main.after = new Map();
main.afterAll = new Map();
main.end = new Map();
main.filter = null;
main.filterOptions = {};
document.oncontextmenu = e => e.preventDefault();
for (const thisElem of viewNav.children) {
  thisElem.addEventListener('click', function(this: HTMLElement) {
    for (const elem of viewNav.children) elem.classList.toggle('active', elem === this);
    // if (!viewDoc.src) { viewDoc.src = 'docs/use.html' } // 避免阻塞页面
    // viewDoc.classList.toggle('hide', this.id !== 'nav-use');
    viewCfg.classList.toggle('hide', this.id !== 'nav-cfg');
    viewMsg.classList.toggle('hide', this.id !== 'nav-msg');
  });
}
for (const thisElem of viewNav2.children) {
  thisElem.addEventListener('click', function(this: HTMLElement) {
    for (const elem of viewNav2.children) elem.classList.toggle('active', elem === this);
    viewRmg.classList.toggle('hide', this.id !== 'nav-rmg');
    viewExt.classList.toggle('hide', this.id !== 'nav-ext');
  });
}
coverDark.addEventListener('click', () => {
  coverDark.classList.add('fade');
  coverRmg.classList.add('fade');
  coverView.classList.add('fade');
});
buttonRmg.addEventListener('click', () => {
  coverDark.classList.remove('fade');
  coverRmg.classList.remove('fade');
  anchorRmg.click();
});
buttonDocs.addEventListener('click', () => {
  main.fireModal('<p>提示</p>', '<p><a href="https://docs.lchz\x68.net/project/sim-phi-core" target="_blank">点击此处</a>查看使用说明</p>');
});
buttonMore.addEventListener('click', () => {
  coverDark.classList.remove('fade');
  coverView.classList.remove('fade');
  anchorCfg.click();
});
strongOut.addEventListener('click', () => {
  coverDark.classList.remove('fade');
  coverView.classList.remove('fade');
  anchorMsg.click();
});
const msgHandler = new class extends MessageHandler {
  public nodeView = viewMsg;
  public nodeText = strongOut;
}();
const sendText = msgHandler.updateText.bind(msgHandler);
const sendWarning = msgHandler.sendWarning.bind(msgHandler);
const sendError = msgHandler.sendError.bind(msgHandler);
const stat = new Stat();
const stage = new Stage(stageEl);
const app = new Renderer(stageEl); // test
const { canvas, ctx, canvasfg, ctxfg } = app;
self.addEventListener('resize', () => stage.resize());
class Emitter extends EventTarget {
  private status: string;
  public constructor(statusInit = '') {
    super();
    this.status = statusInit;
  }
  public emit(status = '') {
    if (this.status === status) return;
    this.status = status;
    this.dispatchEvent(new Event('change'));
  }
  public eq(status = '') {
    return this.status === status;
  }
  public ne(status = '') {
    return this.status !== status;
  }
}
const emitter = new Emitter('stop');
const status2 = {
  text: '',
  list: [] as { toString: (target: EventTarget) => void }[],
  reg(target: EventTarget, type: string, handler: (target: EventTarget) => string) {
    this.list[this.list.length] = { toString: () => handler(target) };
    target.addEventListener(type, this.update.bind(this));
  },
  update() {
    const arr = this.list.map(String).filter(Boolean);
    this.text = arr.length === 0 ? '' : `(${arr.join('+')})`;
  }
};
class ImageStore {
  public base: ImageBitmap;
  public width: number;
  public height: number;
  private _blur: ImageBitmap | null;
  public constructor(image: ImageBitmap) {
    this.base = image;
    this.width = image.width;
    this.height = image.height;
    this._blur = null;
  }
  public get blur() {
    this.setBlur();
    return this._blur || this.base;
  }
  public async setBlur() {
    this.setBlur = async() => {};
    this._blur = await imgBlur(this.base);
  }
}
const bgs = new Map() as Map<string, ImageStore>;
const bgms = new Map() as Map<string, MediaData>;
const charts = new Map() as Map<string, Chart>;
const chartsMD5 = new Map() as Map<string, string>;
const chartsFormat = new Map() as Map<string, string>;
const chartExtraText = { value: '' }; // extra.json
const chartShaderSources = new Map<string, string>(); // *.glsl
/** 谱面自带字体：文件名 -> FontFace family */
const chartFontFamilies = new Map<string, string>();
/** 自定义打击音：文件名 -> AudioBuffer（RPE 音符的 hitsound 字段引用） */
const customSfx = new Map<string, AudioBuffer>();
/** GIF 贴图：文件名 -> 自动播放的 <img>（createImageBitmap 只会取第一帧） */
const gifImages = new Map<string, HTMLImageElement>();
/** ImageDecoder 解出的逐帧数据（key = 无扩展名 basename） */
interface GifFrameSet { frames: HTMLCanvasElement[]; delay: number[]; duration: number; }
const gifFrames = new Map<string, GifFrameSet>();
const gifProgress = new Map<string, number>();
const gifLastMs = new Map<string, number>();
const chartLineDataList: ChartLineData[] = []; // line.csv
const chartInfoDataList: ChartInfoData[] = []; // info.csv
/** RPE info.yml 的 lineLength（line.png 判定线基准长度）；Phigros 默认 6.0，由 adjustInfo 从谱面信息里取 */
let chartLineLength = 6;
/** selectNoteScale / info.csv 的 NoteScale 以 1.0 为默认倍率，而 core.setNoteScale 以 0.1 为基准比例 */
const normalizeNoteScaleInput = (raw: number): number => (Number.isFinite(raw) && raw > 0 ? (raw > 0.35 ? raw * 0.1 : raw) : 0.1);
let rpcNoteScaleExplicit = false;
let rpcDimExplicit = false;
let rpcOffsetExplicit = false;
selectNoteScale.addEventListener('change', evt => app.setNoteScale(normalizeNoteScaleInput(Number((evt.target as HTMLSelectElement).value))));
selectAspectRatio.addEventListener('change', evt => stage.resize(Number((evt.target as HTMLSelectElement).value)));
selectBackgroundDim.addEventListener('change', (evt) => {
  const value = Number((evt.target as HTMLSelectElement).value);
  app.brightness = value;
  background.dim = Math.min(1, value * 0.8); // 独立 H5：这个下拉直接控制背景压暗的黑色覆盖率
});
checkHighLight.addEventListener('change', evt => app.multiHint = (evt.target as HTMLInputElement).checked);
const status = new StatusManager('sim-phi-status').init(data => data.resetCfg);
status.reg('feedback', checkFeedback);
status.reg('imageBlur', checkImageBlur);
status.reg('highLight', checkHighLight);
status.reg('lineColor', lineColor);
status.reg('autoplay', checkAutoPlay);
status.reg('showTransition', showTransition);
const resetCfg = new Checkbox('恢复默认设置(刷新生效)').appendTo(viewCfg).hook(status.reg.bind(status, 'resetCfg'));
const showCE2 = new Checkbox('Early/Late特效').appendBefore(resetCfg.container).hook(status.reg.bind(status, 'showCE2'));
const showPoint = new Checkbox('显示定位点').appendBefore(resetCfg.container).hook(status.reg.bind(status, 'showPoint'));
const showAcc = new Checkbox('显示Acc').appendBefore(resetCfg.container).hook(status.reg.bind(status, 'showAcc'));
const showStat = new Checkbox('显示统计').appendBefore(resetCfg.container).hook(status.reg.bind(status, 'showStat'));
const lowRes = new Checkbox('低分辨率').appendBefore(resetCfg.container).hook(status.reg.bind(status, 'lowRes'));
const lockOri = new Checkbox('横屏锁定', true).appendBefore(resetCfg.container).hook(status.reg.bind(status, 'lockOri'));
const maxFrame = new Checkbox('限制帧率').appendBefore(resetCfg.container).hook(status.reg.bind(status, 'maxFrame'));
const autoDelay = new Checkbox('音画实时同步(若声音卡顿则建议关闭)', true).appendBefore(resetCfg.container).hook(status.reg.bind(status, 'autoDelay'));
let audioPlaybackMode: 'lowLatency' | 'stable' = 'lowLatency';
const enableVP = new Checkbox('隐藏距离较远的音符').appendBefore(resetCfg.container).hook(status.reg.bind(status, 'enableVP'));
enableVP.checkbox.addEventListener('change', evt => app.enableVP = (evt.target as HTMLInputElement).checked);
enableVP.checkbox.dispatchEvent(new Event('change'));
const enableFR = new Checkbox('使用单精度浮点运算').appendBefore(resetCfg.container).hook(status.reg.bind(status, 'enableFR'));
enableFR.checkbox.addEventListener('change', evt => app.enableFR = (evt.target as HTMLInputElement).checked);
enableFR.checkbox.dispatchEvent(new Event('change'));
selectflip.addEventListener('change', evt => {
  console.log('[selectflip] change ->', (evt.target as HTMLInputElement).value);
  app.mirrorView(Number((evt.target as HTMLInputElement).value));
});
/** 宿主是否显式设置过翻转（否则每次开谱重置为"无"，避免残留状态把整张谱翻掉） */
let flipExplicitlyRequested = false;
status.reg('selectFlip', selectflip);
selectspeed.addEventListener('change', evt => {
  const dict = { slowest: -9, slower: -4, faster: 3, fastest: 5 } as Record<string, number | undefined>;
  app.speed = 2 ** ((dict[(evt.target as HTMLInputElement).value.toLowerCase()] ?? 0) / 12);
});
status.reg('selectSpeed', selectspeed);
// 自动填写歌曲信息
function adjustInfo() {
  // RPE info.yml 的 lineLength（判定线基准长度，Phigros 默认 6.0）；每次选谱先回到默认值，避免上一张谱的值残留
  chartLineLength = 6;
  for (const data of chartInfoDataList) {
    if (selectchart.value.trim() === data.chart) {
      if (data.name != null) inputName.value = data.name;
      if (data.artist != null) inputArtist.value = data.artist;
      if (data.level != null) levelInfoHandler.updateLevelText(data.level);
      if (data.illustrator != null) inputIllustrator.value = data.illustrator;
      if (data.charter != null) inputCharter.value = data.charter;
      if (data.music != null && bgms.has(data.music)) selectbgm.value = data.music;
      if (data.image != null && bgs.has(data.image)) {
        selectbg.value = data.image;
        selectbg.dispatchEvent(new Event('change'));
      }
      if (data.aspectRatio != null) {
        selectAspectRatio.value = data.aspectRatio.toString();
        stage.resize(data.aspectRatio);
      }
      if (data.noteScale != null && !rpcNoteScaleExplicit) {
        selectNoteScale.value = data.noteScale.toString();
        app.setNoteScale(normalizeNoteScaleInput(data.noteScale));
      }
      if (data.backgroundDim != null && !rpcDimExplicit) {
        selectBackgroundDim.value = data.backgroundDim.toString();
        app.brightness = data.backgroundDim;
      }
      if (data.offset != null && !rpcOffsetExplicit) inputOffset.value = data.offset.toString();
      if (data.lineLength != null) chartLineLength = data.lineLength;
    }
  }
}
// Uploader
const uploader = new FileEmitter();
let loadRpcFile = async(_name: string, _buffer: ArrayBuffer): Promise<void> => Promise.reject(new Error('RPC loader is not initialized'));
let loadRpcArchive = async(_name: string, _buffer: ArrayBuffer): Promise<void> => Promise.reject(new Error('RPC archive loader is not initialized'));
(function() {
  const dones: Record<string, number> = {};
  const totals: Record<string, number> = {};
  let uploaderDone = 0;
  let uploaderTotal = 0;
  const handleFile = async(tag: string, total: number, promise: unknown, oncomplete?: () => void) => {
    totals[tag] = total;
    uploaderTotal = Object.values(totals).reduce((a, b) => a + b, 0);
    await (promise instanceof Promise ? promise : Promise.resolve(promise));
    dones[tag] = (dones[tag] || 0) + 1;
    uploaderDone = Object.values(dones).reduce((a, b) => a + b, 0);
    sendText(`读取文件：${uploaderDone}/${uploaderTotal}`);
    if (dones[tag] === totals[tag] && oncomplete != null) oncomplete();
    loadComplete();
  };
  main.handleFile = handleFile;
  let fileTotal = 0;
  const options = { async createAudioBuffer(_: ArrayBuffer) { return audio.decode(_) } };
  const zipTasks: Promise<unknown>[] = [];
  const zip = new ZipReader({ handler: async data => reader.read(data, options) });
  zip.addEventListener('loadstart', () => sendText('加载zip组件...'));
  zip.addEventListener('read', evt => {
    zipTasks.push(handleFile('zip', zip.total, pick((evt as CustomEvent<ReaderData>).detail)));
  });
  blockUpload.addEventListener('click', uploader.uploadFile.bind(uploader));
  blockUploadFile.addEventListener('click', uploader.uploadFile.bind(uploader));
  blockUploadDir.addEventListener('click', uploader.uploadDir.bind(uploader));
  uploader.addEventListener('change', loadComplete);
  uploader.addEventListener('progress', evt => { // 显示加载文件进度
    if (!(evt as ProgressEvent).total) return;
    const percent = Math.floor((evt as ProgressEvent).loaded / (evt as ProgressEvent).total * 100);
    sendText(`加载文件：${percent}% (${bytefm((evt as ProgressEvent).loaded)}/${bytefm((evt as ProgressEvent).total)})`);
  });
  uploader.addEventListener('load', evt => {
    // console.log(evt);
    const { file: { name, webkitRelativePath: path }, buffer } = evt as ProgressEvent & { file: File; buffer: ArrayBuffer };
    const isZip = buffer.byteLength > 4 && new DataView(buffer).getUint32(0, false) === 0x504b0304;
    const data: ByteData = { pathname: path || name, buffer };
    const handler = async() => {
      fileTotal++;
      const result = await reader.read(data, options);
      await handleFile('file', fileTotal, pick(result));
    };
    // 检测buffer是否为zip
    if (isZip) zip.read(data);
    else handler();
  });
  function pick(data: ReaderData) {
    console.log(data);
    switch (data.type) {
      case 'line':
        chartLineDataList.push(...data.data);
        break;
      case 'extra':
        chartExtraText.value = data.data;
        break;
      case 'font': {
        const { name, buffer } = data.data;
        const family = 'chart-' + name.replace(/[^\w-]/g, '_');
        try {
          const face = new FontFace(family, buffer);
          void face.load().then(loaded => {
            document.fonts.add(loaded);
            chartFontFamilies.set(name, family);
          }).catch(() => undefined);
        } catch {
          // 忽略：不支持 FontFace 时退回默认字体
        }
        break;
      }
      case 'shader':
        chartShaderSources.set(data.data.name, data.data.source);
        break;
      case 'info':
        chartInfoDataList.push(...data.data);
        break;
      case 'media': {
        // Phira extra.json 的 videos[].path 可以通过文件名引用这里的视频
        if (data.data.video != null) {
          const video = data.data.video as HTMLVideoElement;
          video.muted = true;
          video.playsInline = true;
          video.loop = false;
          video.preload = 'auto';
          video.crossOrigin = 'anonymous';
          video.load();
          chartVideoSources.set(splitPath(data.pathname).name, video);
          chartVideoSources.set(data.pathname, video);
        }
        if (data.data.audio != null) {
          customSfx.set(splitPath(data.pathname).name, data.data.audio as AudioBuffer);
          customSfx.set(data.pathname, data.data.audio as AudioBuffer);
        }
        const basename = getUniqueName(data.pathname, bgms);
        bgms.set(basename, data.data);
        selectbgm.appendChild(createOption(basename, data.pathname));
        selectbgm.dispatchEvent(new Event('change'));
        break;
      }
      case 'image': {
        if (/\.gif$/i.test(data.pathname)) {
          try {
            const blob = (data as unknown as { blob?: Blob }).blob;
            if (blob != null) {
              const img = new Image();
              img.src = URL.createObjectURL(blob);
              const key = splitPath(data.pathname).name;
              gifImages.set(key, img);
              // 同时登记「无扩展名」键，谱面里的 Image 字段两种写法都要能查到
              gifImages.set(key.replace(/\.[^.]+$/, ''), img);
              // 逐帧解码：ImageDecoder 在 TurboWarp 里不存在，所以用自己的 GIF 解码器。
              // 解出每帧的停留时间，才能实现 gifEvents 的加速/减速播放。
              void (async () => {
                try {
                  const buffer = await blob.arrayBuffer();
                  const gif = await decodeGifAsync(buffer);
                  const set = { frames: gif.frames.map(f => f.canvas), delay: gif.frames.map(f => f.delay), duration: gif.duration };
                  gifFrames.set(key, set);
                  gifFrames.set(key.replace(/\.[^.]+$/, ''), set);
                } catch {
                  // 解码失败就退回动画 <img>
                }
              })();
            }
          } catch {
            // 忽略：退回静态首帧
          }
        }
        const basename = getUniqueName(data.pathname, bgs);
        bgs.set(basename, new ImageStore(data.data));
        selectbg.appendChild(createOption(basename, data.pathname));
        selectbg.dispatchEvent(new Event('change'));
        break;
      }
      case 'chart': {
        if (data.msg) {
          data.msg.forEach(v => {
            if (typeof v === 'string') sendWarning(v);
            else sendWarning({ ...v, target: data.pathname });
          });
        }
        if (data.info) chartInfoDataList.push(...data.info);
        if (data.line) chartLineDataList.push(...data.line);
        const basename = getUniqueName(data.pathname, charts);
        charts.set(basename, data.data);
        chartsMD5.set(basename, data.md5);
        chartsFormat.set(basename, data.format);
        selectchart.appendChild(createOption(basename, data.pathname));
        selectchart.dispatchEvent(new Event('change'));
        break;
      }
      case 'unknown': // fallthrough
      default:
        console.warn(`Unsupported file: ${data.pathname}`);
        console.log(data.data);
        sendWarning(`不支持的文件：${data.pathname}\n${data.data as string || 'Error: Unknown File Type'}`);
    }
  }
  loadRpcFile = async(name, buffer) => {
    const result = await reader.read({ pathname: name, buffer }, options);
    if (result == null || result.type === 'unknown') throw new Error(`Unsupported create resource: ${name}`);
    pick(result);
    loadComplete();
  };
  loadRpcArchive = async(name, buffer) => new Promise((resolve, reject) => {
    zip.total = 0;
    dones.zip = 0;
    totals.zip = 0;
    zipTasks.length = 0;
    let readCount = 0;
    let settled = false;
    const timer = self.setTimeout(() => {
      finish(new Error('读取归档超时：超过90秒'));
    }, 90000);
    const onRead = () => {
      if (zip.total > 0 && ++readCount >= zip.total) {
        // 等所有异步 pick/handleFile（如图片解码、loadComplete -> adjustInfo）跑完再返回，避免覆盖后续 RPC 设置
        self.setTimeout(() => {
          void Promise.allSettled(zipTasks.slice()).then(() => {
            loadComplete();
            finish();
          });
        }, 0);
      }
    };
    const onError = (event: Event) => {
      const detail = (event as CustomEvent<unknown>).detail;
      finish(detail instanceof Error ? detail : new Error(`读取归档失败：${String(detail)}`));
    };
    const cleanup = (terminate: boolean) => {
      self.clearTimeout(timer);
      zip.removeEventListener('read', onRead);
      zip.removeEventListener('error', onError);
      if (terminate) zip.terminate();
    };
    const finish = (failure?: Error) => {
      if (settled) return;
      settled = true;
      cleanup(failure != null);
      if (failure == null) resolve();
      else reject(failure);
    };
    zip.addEventListener('read', onRead);
    zip.addEventListener('error', onError);
    try {
      zip.read({ pathname: name, buffer });
    } catch (error) {
      finish(error instanceof Error ? error : new Error(`读取归档失败：${String(error)}`));
    }
  });
  function createOption(value: string, innerhtml: string) {
    const option = document.createElement('option');
    const isHidden = /(^|\/)\./.test(innerhtml);
    option.innerHTML = isHidden ? '' : innerhtml;
    option.value = value;
    if (isHidden) option.classList.add('hide');
    return option;
  }
  function loadComplete() {
    if (uploaderDone === uploaderTotal) {
      blockUploader.classList.remove('disabled');
      adjustInfo();
      // 谱面文件全部读完：趁还没开播先把视频预热好，播放到 videos[]/bg.mp4 那一段就不用现解码
      if (uploaderTotal > 0) void primeChartVideos();
    } else blockUploader.classList.add('disabled');
  }
  function getUniqueName(name: string, set: Map<string, unknown>): string {
    let basename = name;
    while (set.has(basename)) basename += '\n';
    return basename;
  }
}());
main.uploader = uploader;
const isBeta = String(meta[1][3]).startsWith('b');
const resLink = atob('aHR0cHM6Ly9sY2h6aC5uZXQvZGF0YS9wYWNrLmpzb24=');
// const resLink = 'local/ptres.json';
import('@/plugins/demo/index.js').then(a => a.default(isBeta));
// Hit start
// 速度单位统一成「屏幕宽度/秒」：phira 的 flick 阈值就是这么标定的，与分辨率/画布放大无关。
const hitManager = new HitManager(() => canvasfg.width / 1000);
const exitFull = () => {
  if (full.onchange) document.removeEventListener(full.onchange, exitFull);
  hitManager.clear('keyboard'); // Esc退出全屏只有onchange事件能检测到
  stage.setFull(full.check());
  stage.resize();
};
// TODO: better way to handle this
const timeIn = new Timer();
const timeOut = new Timer();
// HUD 出场专用计时器：只在 isOutStart 由 false→true 的那一刻从 0 开始，
// 避免复用 timeOut（它还会被开场/练习跳转/暂停逻辑动到，seek 后可能残留旧值导致淡出瞬间完成）
const hudOutTimer = new Timer();
let hudOutRunning = false;
// phire scene/game.rs：出场 alpha 0.7s（AFTER_TIME）、HUD 位移窗口 1.0s（WAIT_AFTER_TIME），
// t>=1.0 才进结算 —— 所以这里等 1.0s 再收尾，别在动画中途把画面切走。
const END_FADE_DURATION = 1.0;
// phire game.rs WAIT_TIME：音乐放完后再等 0.5s 才进 Ending（HUD 先满显示一会儿再淡出）
const END_START_DELAY = 0.5;
// phire 的入场/出场曲线与位移幅度
const HUD_FADE_TIME = 0.7; // BEFORE_TIME = AFTER_TIME = 0.7
const HUD_SLIDE_OUT_TIME = 1.0; // WAIT_AFTER_TIME
const HUD_SLIDE_RATIO = 0.2; // 0.4 world / 屏幕高 2 world
/** 复刻 phire 的 HUD 统一淡入淡出：入场 ease-out cubic 0.7s，出场 ease-in quadratic 0.7s；
 *  位移进度 slide=1 表示还在起始偏移位（上下各 0.4 world），0 表示已归位。 */
function hudTransition(): { alpha: number; slide: number } {
  if (isOutStart) {
    const t = Math.max(0, hudOutTimer.second);
    const alpha = 1 - Math.min(1, t / HUD_FADE_TIME) ** 2;
    const p = 1 - Math.min(1, t / HUD_SLIDE_OUT_TIME) ** 2;
    return { alpha: Math.max(0, alpha), slide: 1 - p };
  }
  const p = 1 - (1 - Math.min(1, Math.max(0, timeIn.second) / HUD_FADE_TIME)) ** 3;
  return { alpha: p, slide: 1 - p };
}
let hudFadeAlpha = 1;
let hudSlidePx = 0;
/** HUD 元素透明度统一乘上淡入淡出系数（attachUI 的线 alpha 仍然叠乘） */
function hudA(value: number): number {
  return Math.max(0, value * hudFadeAlpha);
}
const specialClick = {
  time: 0,
  activate(offsetX: number, offsetY: number) {
    const { lineScale } = app;
    if (offsetX >= lineScale * 1.5 || offsetY >= lineScale * 1.5) return;
    const now = performance.now();
    if (now - this.time >= 300) {
      this.time = now;
      return;
    }
    this.time = 0;
    if (emitter.eq('play') || emitter.eq('pause')) mainPause().catch(error => console.warn(error));
  }
};
function judgeAreaOf(note: Renderer.Note): number {
  // RPE note.judgeArea：横向判定区域倍率（默认 1）。phira 的判据是 |x - pos.x| / judge_area
  const area = (note as unknown as { judgeArea?: number }).judgeArea;
  return area != null && Number.isFinite(area) && area > 0 ? area : 1;
}
function getJudgeOffset(judgeEvent: JudgeEvent, note: Renderer.Note) {
  const { offsetX: x, offsetY: y, cosr, sinr } = note;
  return (Math.abs((judgeEvent.offsetX - x) * cosr + (judgeEvent.offsetY - y) * sinr) || 0) / judgeAreaOf(note);
}
function getJudgeDistance(judgeEvent: JudgeEvent, note: Renderer.Note) {
  const { offsetX: x, offsetY: y, cosr, sinr } = note;
  return Math.abs((judgeEvent.offsetX - x) * cosr + (judgeEvent.offsetY - y) * sinr) + Math.abs((judgeEvent.offsetX - x) * sinr - (judgeEvent.offsetY - y) * cosr) || 0;
}
const res = {} as ResourceMap; // 存放资源
let nowTimeMS = 0; // 当前绝对时间(ms)
let curTime = 0; // 最近一次暂停的音乐时间(s)
let curTimeMS = 0; // 最近一次播放的绝对时间(ms)
let timeBgm = 0; // 当前音乐时间(s)
let timeChart = 0; // 当前谱面时间(s)
let duration0 = 0; // 音乐时长(s)
let isInEnd = false; // 开头过渡动画
let isOutStart = false; // 结尾过渡动画
let practiceState = createPracticeState(1);
let practiceTransitioning = false;
let practicePreviewTimer = 0;
let speedBeforePractice = 1;
// 必要组件
const musicController = new AudioController();
const soundController = new AudioController();
const frameTimer = new FrameTimer();
const frameAnimater = new FrameAnimater();
frameAnimater.setCallback(mainLoop);
const handlerHide = () => { if (document.visibilityState === 'hidden' && emitter.eq('play')) mainPause(); };
document.addEventListener('visibilitychange', handlerHide);
document.addEventListener('pagehide', handlerHide); // 兼容Safari
let isOutOver = false;
const tmps = {
  bgImage: null as unknown as ImageBitmap,
  bgVideo: null as HTMLVideoElement | null,
  bgMusicHack: (_: AudioBufferSourceNode): void => {},
  progress: 0,
  name: '',
  artist: '',
  illustrator: '',
  charter: '',
  level: '',
  combo: '',
  combo2: '',
  showStat: false,
  customForeDraw: null as ((ctx: CanvasRenderingContext2D) => void) | null,
  customBackDraw: null as ((ctx: CanvasRenderingContext2D) => void) | null
};
function playBgm(data: AudioBuffer | null, offset?: number) {
  curTimeMS = performance.now();
  if (data == null) return;
  tmps.bgMusicHack = musicController.play(data, {
    offset: (offset ?? 0) || 0,
    playbackrate: app.speed,
    interval: autoDelay.checked ? 1 : 0
  }) as (_: AudioBufferSourceNode) => void;
}
async function playVideo(data: HTMLVideoElement, offset?: number) {
  data.currentTime = (offset ?? 0) || 0;
  data.playbackRate = app.speed;
  data.muted = true;
  await data.play();
}
// 文字尺寸基准与 Phira 对齐：Phira 的字号 = 0.04 * size * 视口高，而 lineScale = 视口高 / 18.75，
// 所以 px = lineScale * size * 0.75。下面的默认值就是 Phira 各 HUD 元素的 size 换算结果。
const renderParameters: Record<string, number> = {
  'particle.size': 190,
  'particle.radius': 5,
  // HUD 恢复原先的观感
    'hud.scale': 1.0,
  // HUD 是否跟随绑定判定线的位置：1 = 跟（phire 语义），0 = 只用旋转/缩放/透明度/颜色
  'hud.follow': 1,
  // Hold 长度算法：0 = 恒定速度长度（旧行为），1 = phire 的两端点（end_height - line_height，可为负 → 镜像）
  'hold.mode': 0,
  'hud.score.scale': 0.95,
  'hud.combo.scale': 1.25,
  'hud.combo.labelScale': 0.47,
  'hud.combo.labelY': 1.98,
  'hud.title.scale': 0.60,
  'hud.difficulty.scale': 0.60,
  // 谱面自定义文字：基准取 Phira 的 0.04 × 屏幕宽（见 drawChartText），此参数是用户可调的倍率
  'lyric.size': 1.0,
  'debug.holdWin': 88, // 调试：notesNear 的起始秒
  'lyric.duration': 5,
  // 噪域后处理分辨率；0 = 关闭，越大越清晰越吃性能。
  // phira / PhiraiAd 的默认是「遮罩 = native/8、描边与发光 = native/4」，
  // 但着色器内部是按噪点逐像素算的：1600 宽下 720 只有 native 的 45%，黄色噪点会放大成
  // 肉眼可见的方糖（用户 m08496「噪域默认感觉分辨率过低」）。默认提到 native 的 ~2/3，
  // 由 NoiseBlocks 的自适应控制器在掉帧时自动降档，低配机不会卡死。
  'noise.size': 1024,
  'noise.mechanic': 1, // 1 = 启用噪域机制（区域内按下被吞 + 手指光环），0 = 只显示不拦截
  'debug.hud': 0 // 1 = 左上角显示调试信息（翻转/分辨率/噪域状态）
};
const setRenderParameter = (name: string, value: number): void => {
  const bounds: Record<string, readonly [number, number]> = {
    'particle.size': [1, 1000],
    'particle.radius': [0.1, 10],
    'hud.scale': [0.2, 4],
    'hud.follow': [0, 1],
    'hold.mode': [0, 1],
    'hud.score.scale': [0.1, 3],
    'hud.combo.scale': [0.1, 3],
    'hud.combo.labelScale': [0.1, 2],
    'hud.combo.labelY': [0.1, 5],
    'hud.title.scale': [0.1, 3],
    'hud.difficulty.scale': [0.1, 3],
    'lyric.size': [0.1, 3],
    'lyric.duration': [0.1, 30],
    'noise.size': [0, 1600],
    'noise.mechanic': [0, 1],
    'debug.hud': [0, 1],
  'debug.holdWin': [0, 200]
  };
  const range = bounds[name];
  if (!range) throw new Error(`未知渲染参数：${name}`);
  renderParameters[name] = Math.min(range[1], Math.max(range[0], value));
};
/** 打击特效帧染色缓存：每个 ImageBitmap 帧各自一张画布（按尺寸当 key 会把所有帧混成一个） */
let effectTintCache = new WeakMap<ImageBitmap, Map<string, HTMLCanvasElement>>();
function tintedEffectFrame(sprite: ScaledNote, color: string): HTMLCanvasElement | null {
  const source = (sprite as unknown as { source?: ImageBitmap }).source;
  if (source == null) return null;
  let byColor = effectTintCache.get(source);
  if (byColor == null) {
    byColor = new Map<string, HTMLCanvasElement>();
    effectTintCache.set(source, byColor);
  }
  const cached = byColor.get(color);
  if (cached != null) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = source.width;
  canvas.height = source.height;
  const ctx = canvas.getContext('2d');
  if (ctx == null) return null;
  ctx.drawImage(source, 0, 0);
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(source, 0, 0);
  if (byColor.size > 8) byColor.clear();
  byColor.set(color, canvas);
  return canvas;
}

/** 打击特效相对按键贴图的尺寸倍数。
 * 特效帧会归一化到 8080 单位（和音符贴图同一坐标域），所以屏幕尺寸 = 8080 * noteScaleRatio * 本倍数。
 * 旧实现用 `noteScaleRatio * 6.6` 乘上「帧的实际像素」，导致效果大小完全取决于资源包里 hit_fx 图集的原始尺寸：
 * 占位图 256px 帧只有 ~23px，官方 3000px 单图却糊满屏幕。
 * 现在按 phire（core/resource.rs）的口径定尺寸：主特效 ≈ 0.4 屏高，正好一个音符宽度出头。 */
const HIT_FX_SIZE = 1.4;
/** 打击粒子完全照 phire 的参数（core/resource.rs · ParticleEmitter + particle.rs 积分方式）：
 *  尺寸 = 屏高/44；初速 2.0 屏高/秒（±30% 随机）；每音符 4 颗；寿命 = 特效时长。
 *  注意 phire 的 linear_accel 是【沿速度方向】乘 dt 施加的阻尼（`vel += vel * a(t) * dt`），
 *  不是匀减速：a(t) = -(1.6(1-t⁴))² ⇒ v(t) = 2·exp(-2.56(t - 0.4t⁵ + t⁹/9))。
 *  位移 s(t) 是其数值积分，0.5s 寿命下总共约 0.19 屏高（此前按匀减速积分错算成了 0.86 屏高）。 */
const HIT_PARTICLE_SIZE = 1.6;
const HIT_PARTICLE_SPREAD = 0.55;
const HIT_PARTICLE_CURVE = (() => {
  const N = 65;
  const step = 1 / (N - 1);
  const v = (t: number): number => 2 * Math.exp(-2.56 * (t - 0.4 * t ** 5 + t ** 9 / 9));
  const curve = new Float32Array(N);
  let acc = 0;
  for (let i = 1; i < N; i++) {
    const t0 = (i - 1) * step;
    const t1 = i * step;
    acc += (v(t0) + 4 * v((t0 + t1) / 2) + v(t1)) / 6 * step; // Simpson
    curve[i] = acc;
  }
  return curve;
})();
/** 归一化时间 → 已飞行距离（单位：屏高 × 秒数） */
function hitParticleTravel(tick: number): number {
  const last = HIT_PARTICLE_CURVE.length - 1;
  const x = Math.min(last, Math.max(0, tick) * last);
  const i = Math.floor(x);
  return HIT_PARTICLE_CURVE[i] + (HIT_PARTICLE_CURVE[Math.min(last, i + 1)] - HIT_PARTICLE_CURVE[i]) * (x - i);
}
const hitImageList = new HitEvents({ // 存放点击特效
  updateCallback: (i: HitImage) => nowTimeMS >= i.time + i.duration,
  iterateCallback(i: HitImage) {
    const tick = (nowTimeMS - i.time) / i.duration;
    const { effects } = i;
    ctxfg.globalAlpha = 1;
    ctxfg.setTransform(app.noteScaleRatio * HIT_FX_SIZE, 0, 0, app.noteScaleRatio * HIT_FX_SIZE, i.offsetX, i.offsetY); // 主效果略大于按键宽度
    // ctxfg.rotate(i.rotation);
    {
      const frame = effects[Math.floor(tick * effects.length)] ?? effects[effects.length - 1];
      const raw = i as unknown as { tint?: string | null };
      const tinted = raw.tint != null ? tintedEffectFrame(frame, raw.tint) : null;
      if (tinted != null) {
        ctxfg.drawImage(tinted, -frame.width / 2, -frame.height / 2, frame.width, frame.height);
      } else {
        frame.full(ctxfg); // 停留约0.5秒
      }
    }
    ctxfg.fillStyle = i.color;
    ctxfg.globalAlpha = 1 - tick; // 不透明度
    // 粒子在音符坐标域里画（不乘 HIT_FX_SIZE），尺寸与位移都从屏幕高度折算，跟 phire 一致
    ctxfg.setTransform(app.noteScaleRatio, 0, 0, app.noteScaleRatio, i.offsetX, i.offsetY);
    const screenH = canvasfg.height;
    const pxToUnits = app.noteScaleRatio > 0 ? 1 / app.noteScaleRatio : 0;
    const sizeCurve = tick < 0.5
      ? 1 - 0.2 * tick
      : tick < 0.8 ? 0.9 - 0.1 * (tick - 0.5) / 0.3 : 0.8 - 0.1 * (tick - 0.8) / 0.2;
    const particleSize = screenH / 44 * HIT_PARTICLE_SIZE * renderParameters['particle.size'] / 190 * sizeCurve * pxToUnits;
    const travel = screenH * HIT_PARTICLE_SPREAD * hitParticleTravel(tick) * (i.duration / 1000)
      * renderParameters['particle.radius'] / 5 * pxToUnits;
    for (const j of i.direction) {
      // direction[0] 原本是 185~265 的随机数，这里折成 ±30% 的初速随机（phire initial_velocity_randomness = 0.3）
      const speed = 1 + (j[0] - 225) / 40 * 0.3;
      const dist = travel * speed;
      ctxfg.fillRect(dist * Math.cos(j[1]) - particleSize / 2, dist * Math.sin(j[1]) - particleSize / 2, particleSize, particleSize);
    }
  }
});
const hitWordList = new HitEvents({ // 存放点击特效
  updateCallback: (i: HitWord) => nowTimeMS >= i.time + i.duration,
  iterateCallback(i: HitWord) {
    const tick = (nowTimeMS - i.time) / i.duration;
    ctxfg.setTransform(1, 0, 0, 1, i.offsetX, i.offsetY); // 缩放
    ctxfg.font = `bold ${app.noteScaleRatio * (256 + 128 * (((0.2078 * tick - 1.6524) * tick + 1.6399) * tick + 0.4988))}px ${rpcFontFamily}`;
    ctxfg.textAlign = 'center';
    ctxfg.fillStyle = i.color;
    ctxfg.globalAlpha = 1 - tick; // 不透明度
    ctxfg.fillText(i.text, 0, -app.noteScaleRatio * 128);
  }
});
const judgeBadLog: Record<string, unknown>[] = [];
function logBadJudge(tag: string, note: Renderer.Note, deltaTime2: number, seconds: number) {
  if (tag.startsWith('perfect')) return;
  if (judgeBadLog.length >= 40) return;
  judgeBadLog.push({
    tag,
    name: (note as unknown as { name?: string }).name,
    type: note.type,
    noteT: +note.seconds.toFixed(3),
    nowT: +seconds.toFixed(3),
    delta: +deltaTime2.toFixed(3),
    x: +note.offsetX.toFixed(1),
    y: +note.offsetY.toFixed(1),
    line: (note as unknown as { line?: { id?: number } }).line?.id,
    fc: (note as unknown as { frameCount?: number }).frameCount,
    near: (note as unknown as { nearNotes?: unknown[] }).nearNotes?.length
  });
}
const judgeManager = {
  list: [] as JudgeEvent[],
  addEvent(notes: Renderer.Note[], seconds: number) {
    const { list } = this;
    list.length = 0;
    if (app.playMode === 1) {
      const dispTime = Math.min(frameTimer.disp, 0.04);
      for (const note of notes) {
        if (note.scored) continue;
        const deltaTime = note.seconds - seconds;
        if (note.type === 1) {
          if (deltaTime < dispTime) list[list.length] = new JudgeEvent(note.offsetX, note.offsetY, 1, undefined, note);
        } else if (note.type === 2) {
          if (deltaTime < dispTime) list[list.length] = new JudgeEvent(note.offsetX, note.offsetY, 2, undefined, note);
        } else if (note.type === 3) {
          if (note.holdTapTime) list[list.length] = new JudgeEvent(note.offsetX, note.offsetY, 2, undefined, note);
          else if (deltaTime < dispTime) list[list.length] = new JudgeEvent(note.offsetX, note.offsetY, 1, undefined, note);
        } else if (note.type === 4) if (deltaTime < dispTime) list[list.length] = new JudgeEvent(note.offsetX, note.offsetY, 3, undefined, note);
      }
    } else if (emitter.eq('play')) {
      // 与 Phira 一致：一根手指的"位置"对所有判定都可见。同一触点同时可以产出
      // Tap(1) / 按住(2) / Flick(3) 事件，是否处于 flick 状态不影响黄键与长条的判定。
      for (const evt of hitManager.list) {
        if (!evt.isTapped) list[list.length] = new JudgeEvent(evt.offsetX, evt.offsetY, 1);
        if (evt.isActive) list[list.length] = new JudgeEvent(evt.offsetX, evt.offsetY, 2, evt);
        if (evt.type === 'keyboard') list[list.length] = new JudgeEvent(evt.offsetX, evt.offsetY, 3); // 以后加上Flick判断
        if (evt.pendingFlick && !evt.flicked) list[list.length] = new JudgeEvent(evt.offsetX, evt.offsetY, 3, evt);
      // i.flicked = true; 不能在这里判断，因为可能会判定不到
      }
    }
  },
  execute(notes: Renderer.Note[], seconds: number, width: number) {
    const { list } = this;
    for (const note of notes) {
      if (note.scored) continue; // 跳过已判分的Note
      // 假音符（isFake）不计分、不能被打击、无打击音效（phire: fake 音符不参与判定）
      if ((note as unknown as { isFake?: boolean }).isFake === true) continue;

      const deltaTime = note.seconds - seconds;
      if (deltaTime > 0.22) break; // Phira bad window（judge.rs LIMIT_BAD = 0.22）
      // 早判容差与 Phira 一致（judge.rs:580）：
      //   非 Click 音符的判定窗口是 LIMIT_GOOD = 0.16，红键(Flick)/黄键(Drag) 另外多给 EARLY_OFFSET = 0.07，
      //   也就是"提前 0.23s 内甩/滑过去都算接住"；长条(Hold)与 Tap 只认 0.16。
      const earlyLimit = (note.type === 2 || note.type === 4) ? 0.16 + 0.07 : 0.16;
      if (note.type !== 1 && deltaTime > earlyLimit) continue;
      // 晚判：lateMiss 之外直接判定 Miss（judge.rs:733-737 用 LIMIT_BAD = 0.22）。
      // 红键的实际命中窗口仍是 0.16（judge.rs:587-595 对非 Click 用 LIMIT_GOOD），
      // 所以 0.16~0.22 之间既不吃判定也不立刻 Miss —— 与 Phira 的"等下一帧判 Miss"一致。
      const lateMiss = 0.22;
      if (app.playMode !== 1 && deltaTime < -lateMiss && !note.holdStatus && note.status !== 4) { // 自动模式和已预判的非Tap音符继续结算
        // console.log('Miss', i.name);
        note.status = 2;
        stat.addCombo(2, note.type);
        note.scored = true;
      } else if (note.type === 2) { // Drag音符
        if (deltaTime > 0) {
          for (const judgeEvent of list) {
            if (judgeEvent.type !== 1) continue; // 跳过非Tap判定
            if (getJudgeOffset(judgeEvent, note) > width) continue;
            judgeEvent.preventBad = true;
          }
        }
        if (note.status !== 4) {
          for (const judgeEvent of list) {
            if (judgeEvent.type !== 2) continue; // 粉键走持续按住判定，不走普通Tap判定
            if (getJudgeOffset(judgeEvent, note) > width) continue;
            // console.log('Perfect', i.name);
            note.status = 4;
            break;
          }
        } else if (deltaTime < 0) {
          playHitSound(note, res.HitSong1);
          hitImageList.add(HitImage.perfect(note.projectX, note.projectY, note));
          stat.addCombo(4, 2);
          note.scored = true;
        }
      } else if (note.type === 4) { // Flick音符
        if (deltaTime > 0 || note.status !== 4) {
          for (const judgeEvent of list) {
            if (judgeEvent.type !== 1) continue; // 跳过非Tap判定
            if (getJudgeOffset(judgeEvent, note) > width) continue;
            judgeEvent.preventBad = true;
          }
        }
        if (note.status !== 4) {
          for (const judgeEvent of list) {
            if (judgeEvent.type !== 3) continue; // 跳过非Move判定
            if (getJudgeOffset(judgeEvent, note) > width) continue;
            let distance = getJudgeDistance(judgeEvent, note);
            let noteJudge = note;
            let nearcomp = false;
            for (const nearNote of note.nearNotes) {
              if (nearNote.status) continue;
              if (nearNote.seconds - seconds > 0.16) break;
              if (getJudgeOffset(judgeEvent, nearNote) > width) continue;
              const nearDistance = getJudgeDistance(judgeEvent, nearNote);
              if (nearDistance < distance) {
                distance = nearDistance;
                noteJudge = nearNote;
                nearcomp = true;
              }
            }
            // console.log('Perfect', i.name);
            if (judgeEvent.event == null) {
              noteJudge.status = 4;
              if (!nearcomp) break;
            } else if (!judgeEvent.event.flicked) {
              noteJudge.status = 4;
              judgeEvent.event.flicked = true;
              judgeEvent.event.pendingFlick = false;
              if (!nearcomp) break;
            }
          }
        } else if (deltaTime < 0) {
          playHitSound(note, res.HitSong2);
          hitImageList.add(HitImage.perfect(note.projectX, note.projectY, note));
          stat.addCombo(4, 4);
          note.scored = true;
        }
      } else { // Hold音符
        if (note.type === 3 && note.holdTapTime) { // 是否触发头判
          if ((performance.now() - note.holdTapTime) * note.holdTime >= 1.6e4 * note.holdSeconds) { // 间隔时间与bpm成反比
            if (note.holdStatus % 4 === 0) hitImageList.add(HitImage.perfect(note.projectX, note.projectY, note));
            else if (note.holdStatus % 4 === 1) hitImageList.add(HitImage.perfect(note.projectX, note.projectY, note));
            else if (note.holdStatus % 4 === 3) hitImageList.add(HitImage.good(note.projectX, note.projectY, note));
            note.holdTapTime = performance.now();
          }
          if (deltaTime + note.holdSeconds < 0.2) {
            if (!note.status) stat.addCombo(note.status = note.holdStatus, 3);
            if (deltaTime + note.holdSeconds < 0) note.scored = true;
            continue;
          }
          note.holdBroken = true; // 若1帧内未按住并使其转为false，则判定为Miss
        }
        for (const judgeEvent of list) {
          if (note.holdTapTime) { // 头判
            if (judgeEvent.type !== 2) continue;
            if (getJudgeOffset(judgeEvent, note) <= width) {
              note.holdBroken = false;
              break;
            }
            continue;
          }
          if (judgeEvent.type !== 1) continue; // 跳过非Tap判定
          if (judgeEvent.judged) continue; // 跳过已触发的判定
          // 自动演示的事件只判定它自己的音符：同一位置附近还有别的音符时，
          // 否则会被「顺手」提前吃掉，判出一堆 Good(Early)/Bad。
          if (judgeEvent.owner != null && judgeEvent.owner !== note) continue;
          if (getJudgeOffset(judgeEvent, note) > width) continue;
          let deltaTime2 = deltaTime;
          let distance = getJudgeDistance(judgeEvent, note);
          let noteJudge = note;
          let nearcomp = false;
          for (const nearNote of note.nearNotes) {
            if (nearNote.status) continue;
            if (nearNote.holdTapTime) continue;
            const nearDeltaTime = nearNote.seconds - seconds;
            if (nearDeltaTime > 0.2) break;
            if (nearNote.type === 3 && nearDeltaTime > 0.16) continue;
            if (getJudgeOffset(judgeEvent, nearNote) > width) continue;
            const nearDistance = getJudgeDistance(judgeEvent, nearNote);
            if (nearDistance < distance) {
              deltaTime2 = nearDeltaTime;
              distance = nearDistance;
              noteJudge = nearNote;
              nearcomp = true;
            }
          }
          if (deltaTime2 > 0.16) {
            if (judgeEvent.preventBad && noteJudge.type !== 3) continue;
            if (noteJudge.type === 3) {
              noteJudge.holdTapTime = performance.now();
              noteJudge.holdBroken = false;
              judgeEvent.judged = true;
              noteJudge.statOffset = deltaTime2;
              if (!nearcomp) break;
              continue;
            }
            noteJudge.status = 6; // console.log('Bad', i.name);
            logBadJudge('bad', noteJudge, deltaTime2, seconds);
            noteJudge.badTime = performance.now();
          } else {
            const note1 = noteJudge;
            stat.addDisp(Math.max(deltaTime2, (-1 - note1.frameCount) * 0.04 || 0));
            playHitSound(note, res.HitSong0);
            // 窗口与 Phira 一致：Perfect ±0.08s，Good ±0.16s（更早/更晚才进入 Bad/Miss）
            if (deltaTime2 > 0.08) {
              note1.holdStatus = 7; // console.log('Good(Early)', i.name);
              logBadJudge('good-early', note1, deltaTime2, seconds);
              hitImageList.add(HitImage.good(note1.projectX, note1.projectY, note1));
              hitWordList.add(HitWord.early(note1.projectX, note1.projectY));
            } else if (deltaTime2 > 0.0) {
              note1.holdStatus = 5; // console.log('Perfect(Early)', i.name);
              logBadJudge('perfect-early', note1, deltaTime2, seconds);
              hitImageList.add(HitImage.perfect(note1.projectX, note1.projectY, note1));
              hitWordList.add(HitWord.early(note1.projectX, note1.projectY));
            } else if (deltaTime2 > -0.08 || note1.frameCount < 1) {
              note1.holdStatus = 4; // console.log('Perfect(Max)', i.name);
              hitImageList.add(HitImage.perfect(note1.projectX, note1.projectY, note1));
            } else if (deltaTime2 > -0.16 || note1.frameCount < 2) {
              note1.holdStatus = 1; // console.log('Perfect(Late)', i.name);
              hitImageList.add(HitImage.perfect(note1.projectX, note1.projectY, note1));
              hitWordList.add(HitWord.late(note1.projectX, note1.projectY));
            } else {
              note1.holdStatus = 3; // console.log('Good(Late)', i.name);
              logBadJudge('good-late', note1, deltaTime2, seconds);
              hitImageList.add(HitImage.good(note1.projectX, note1.projectY, note1));
              hitWordList.add(HitWord.late(note1.projectX, note1.projectY));
            }
            if (note1.type === 1) note1.status = note1.holdStatus;
          }
          if (noteJudge.status) {
            stat.addCombo(noteJudge.status, 1);
            noteJudge.scored = true;
          } else {
            noteJudge.holdTapTime = performance.now();
            noteJudge.holdBroken = false;
          }
          judgeEvent.judged = true;
          noteJudge.statOffset = deltaTime2; // TODO: (Replay)也许是统计偏移量？
          if (!nearcomp) break;
        }
        if (emitter.eq('play') && note.holdTapTime && note.holdBroken) {
          // 与 Phira 的 UP_TOLERANCE 一致：手指短暂离开/轻微偏移 50ms 内不立刻判 Miss
          const now = performance.now();
          if (!note.holdUpTime) note.holdUpTime = now;
          if (now - note.holdUpTime > 50) {
            note.status = 2; // console.log('Miss', i.name);
            stat.addCombo(2, 3);
            note.scored = true;
          }
        } else note.holdUpTime = 0;
      }
    }
  }
};
const hitFeedbackList = new HitEvents({ // 存放点击特效
  updateCallback: (i: HitFeedback) => i.time++ > 0,
  iterateCallback(i: HitFeedback) {
    ctxfg.globalAlpha = 0.85;
    ctxfg.setTransform(1, 0, 0, 1, i.offsetX, i.offsetY); // 缩放
    ctxfg.fillStyle = i.color;
    ctxfg.beginPath();
    ctxfg.arc(0, 0, app.lineScale * 0.5, 0, 2 * Math.PI);
    ctxfg.fill();
  }
});
const noiseBlockedPointers = new Set<string>();
/**
 * 当前按住的指针（噪域判定必须逐帧重算，不能只在按下瞬间采样一次）。
 * PhiraiAd noise_area.rs:415-450 每帧拿 touch 快照跑一遍 blocked()：
 * 之前按在区域外、随后划进来的手指同样会被吞掉，我们是靠这里补上的。
 */
interface NoiseContact { x: number; y: number; type: 'mouse' | 'touch'; id: number }
const noiseContacts = new Map<string, NoiseContact>();
/** 本工程的 hitManager id 与浏览器事件 id 的换算（与 mousedownCallback 里的映射保持一致） */
function hitPointerOf(type: 'mouse' | 'touch', id: number): { type: 'mouse' | 'touch'; id: number } {
  if (type !== 'mouse') return { type, id };
  return { type, id: id === 1 ? 4 : id === 2 ? 2 : 1 << id };
}
function trackNoiseContact(key: string, contact: NoiseContact): void {
  noiseContacts.set(key, contact);
}
function refreshNoiseContacts(): void {
  if (noiseContacts.size === 0) return;
  if (emitter.ne('play') && emitter.ne('pause')) return;
  for (const [key, contact] of noiseContacts) {
    if (noiseBlockedPointers.has(key)) continue;
    if (!noiseBlockedAt(contact.x, contact.y)) continue;
    noiseBlockedPointers.add(key);
    noiseHoverPress(key, contact.x, contact.y);
    // 已经开始的按压要中断（否则手指滑进噪域后原本那个音符还会被打出去）
    const pointer = hitPointerOf(contact.type, contact.id);
    hitManager.deactivate(pointer.type, pointer.id);
  }
}
// 手指光环（PhiraiAd noise_area.rs:378-394 / 434-449）：按下 0.1s 线性放大到 1、松开 0.1s 线性收缩到 0，
// 没有缓动、没有 alpha 补间——"淡入"感来自四边形本身从小长到大。
interface NoiseHover { finger: string | null; x: number; y: number; scale: number; target: number; start: number; elapsed: number }
const noiseHovers: NoiseHover[] = Array.from({ length: 10 }, () => ({ finger: null, x: 0, y: 0, scale: 0, target: 0, start: 0, elapsed: 1 }));
const NOISE_HOVER_TIME = 0.1;
// 光环半径：0.22(局部半径) × 11.5(按下 scale) = 2.53 world；噪域世界高 10 world ⇒ 0.253 屏高
const NOISE_HOVER_RADIUS = 0.253;
// 手指光环 = 官方 touch.png 的白斑层，已按要求删除：现在只保留噪域着色器里的 _TouchGlow（红色光晕），
// 不再叠加任何 2D 白光斑 / 撕裂切片，否则看起来像「白光晕 + 一块一块的红斑」。
const NOISE_HOVER_2D = false;
let noiseHoverTime = 0;

/** 手指进入噪域：占用一个光环槽位（Phira: hover.animate(11.5)） */
function noiseHoverPress(finger: string, x: number, y: number): void {
  let slot = noiseHovers.find(hover => hover.finger === finger);
  if (slot == null) slot = noiseHovers.find(hover => hover.finger == null) ?? noiseHovers[0];
  slot.finger = finger;
  slot.x = x;
  slot.y = y;
  slot.start = slot.scale;
  slot.elapsed = 0;
  slot.target = 1;
}

function noiseHoverMove(finger: string, x: number, y: number): void {
  const hover = noiseHovers.find(item => item.finger === finger);
  if (hover == null) return;
  hover.x = x;
  hover.y = y;
}

/** 手指离开：光环收缩（Phira: hover.animate(0)） */
function noiseHoverRelease(finger: string): void {
  for (const hover of noiseHovers) {
    if (hover.finger !== finger) continue;
    hover.finger = null;
    hover.start = hover.scale;
    hover.elapsed = 0;
    hover.target = 0;
  }
}

/** 每帧推进光环动画（0.1s 内从当前值到目标） */
function noiseHoverTick(): void {
  const now = nowTimeMS / 1e3;
  const dt = noiseHoverTime === 0 ? 0.016 : Math.min(0.1, Math.max(0.001, now - noiseHoverTime));
  noiseHoverTime = now;
  for (const hover of noiseHovers) {
    if (hover.elapsed >= NOISE_HOVER_TIME) {
      hover.scale = hover.target;
      continue;
    }
    hover.elapsed = Math.min(NOISE_HOVER_TIME, hover.elapsed + dt);
    hover.scale = hover.start + (hover.target - hover.start) * (hover.elapsed / NOISE_HOVER_TIME);
  }
  // 有手指被噪域捕获按住（哪怕已划出噪域或噪域已消失，直到松手）→ 音乐低通（1500Hz），全部松开 → 恢复。
  // 以前只看「有没有手指按在噪域内」，于是按住后噪域消失音频就立刻恢复，和「操作仍然无效」的机制不一致。
  const anyInNoise = noiseBlockedPointers.size > 0;
  enableNoiseMusicFilter(anyInNoise);
}

/** 噪域音乐低通（PhiraiAd：进入 1500Hz，离开 22000Hz，0.1s 过渡） */
let noiseMusicFilter: BiquadFilterNode | null = null;
let noiseMusicActive: boolean | null = null;
function enableNoiseMusicFilter(on: boolean): void {
  if (noiseMusicActive === on) return;
  const actx = audio.actx;
  const gain = musicController.gainNode;
  if (actx == null || gain == null) return;
  if (noiseMusicFilter == null) {
    const filter = actx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = Math.SQRT1_2;
    filter.frequency.value = 22000;
    gain.disconnect();
    gain.connect(filter);
    filter.connect(actx.destination);
    if (audio.msdest != null) filter.connect(audio.msdest);
    noiseMusicFilter = filter;
  }
  noiseMusicActive = on;
  const now = actx.currentTime;
  const target = on ? 1500 : 22000;
  const param = noiseMusicFilter.frequency;
  param.cancelScheduledValues(now);
  param.setValueAtTime(param.value, now);
  param.linearRampToValueAtTime(target, now + 0.1);
}

/** 画手指光环（红色光晕，和噪域边框同色系） */
function drawNoiseHovers(): void {
  if (renderParameters['noise.mechanic'] < 0.5) return;
  // 手指光环属于噪域：官方把 hover 并进噪域的覆盖遮罩后再合成（PhiraiAd render.rs），
  // 所以「没有激活的噪域」时不应该有任何光晕。以前这里无条件画整屏光斑，
  // 于是在没有噪域的谱面里、噪域外按下也会出现噪域色光晕（用户反馈）。
  if (noiseAreas.length === 0 || !noiseAreas.some((area) => area.active(timeBgm))) {
    hoverGlowIn.getContext('2d')?.clearRect(0, 0, hoverGlowIn.width, hoverGlowIn.height);
    return;
  }
  let any = false;
  for (const hover of noiseHovers) if (hover.scale > 0.02 && noiseBlockedAt(hover.x, hover.y)) any = true;
  if (!any) {
    hoverGlowIn.getContext('2d')?.clearRect(0, 0, hoverGlowIn.width, hoverGlowIn.height);
    return;
  }
  const W = canvasfg.width;
  const H = canvasfg.height;
  if (hoverGlowAll.width !== W || hoverGlowAll.height !== H) {
    hoverGlowSrc.width = W;
    hoverGlowSrc.height = H;
    hoverGlowAll.width = W;
    hoverGlowAll.height = H;
    hoverGlowIn.width = W;
    hoverGlowIn.height = H;
    hoverGlowOut.width = W;
    hoverGlowOut.height = H;
  }
  const all = hoverGlowAll.getContext('2d');
  const inMask = hoverGlowIn.getContext('2d');
  if (all == null || inMask == null) return;

  all.setTransform(1, 0, 0, 1, 0, 0);
  all.clearRect(0, 0, W, H);
  const src = hoverGlowSrc.getContext('2d');
  if (src == null) return;
  src.setTransform(1, 0, 0, 1, 0, 0);
  src.clearRect(0, 0, W, H);
  // 1) 光晕本体：径向渐变 + 撕裂切片（官方 _TouchDisplace* 会在背景上拉出条带）
  for (const hover of noiseHovers) {
    if (hover.scale <= 0.02) continue;
    // 只画在激活的噪域里：手指在噪域外时整颗光斑都不该出现（官方 hover 被覆盖遮罩裁住）。
    if (!noiseBlockedAt(hover.x, hover.y)) continue;
    // 两层：贴图 touch.png 的白色光斑（加性 0.253 屏高半径，见 NOISE_HOVER_RADIUS）
    // + 着色器里 _TouchGlowColor=[1,0,0] 的红色噪点光晕。半径随 0.1s 线性缩放而不是 alpha 渐变。
    const outer = canvasfg.height * NOISE_HOVER_RADIUS * Math.max(0.001, hover.scale);
    const gradient = src.createRadialGradient(hover.x, hover.y, 0, hover.x, hover.y, outer);
    // 官方 touch.png 是纯白径向（中心 251 → r21 归零），加性叠加后中心是白热区；
    // _TouchGlowColor=[1,0,0] 的红只加在噪域覆盖区内（着色器负责），屏幕上主体应是白色光斑 + 淡红边。
    // 手指光环 = 官方 touch.png 的纯白光斑（白色核心、往外快速衰减），不带红色。
    // 红色只由噪域着色器在覆盖区内叠加（_TouchGlowColor），否则在噪域外按下也会看到「噪域光晕」。
    gradient.addColorStop(0, 'rgba(255, 255, 255, ' + (0.40 * hover.scale).toFixed(3) + ')');
    gradient.addColorStop(0.25, 'rgba(248, 250, 255, ' + (0.24 * hover.scale).toFixed(3) + ')');
    gradient.addColorStop(0.5, 'rgba(232, 238, 250, ' + (0.12 * hover.scale).toFixed(3) + ')');
    gradient.addColorStop(0.78, 'rgba(214, 222, 240, ' + (0.05 * hover.scale).toFixed(3) + ')');
    gradient.addColorStop(1, 'rgba(200, 210, 235, 0)');
    src.fillStyle = gradient;
    src.beginPath();
    src.arc(hover.x, hover.y, outer, 0, Math.PI * 2);
    src.fill();
    // 撕裂条带：把光晕沿水平方向切片、随机横向偏移（_TouchDisplaceSpeed 2.9 / strength 0.08 的观感）
    all.drawImage(hoverGlowSrc, 0, 0);
    if (hover.scale > 0.12) {
      const seed = Math.floor(noiseHoverTime * 14);
      const slices = 5;
      const band = (outer * 2) / slices;
      for (let i = 0; i < slices; i++) {
        const r1 = fract(Math.sin((i + 1) * 12.9898 + seed * 78.233) * 43758.5453);
        const r2 = fract(Math.sin((i + 3) * 45.164 + seed * 27.31) * 43758.5453);
        const y = hover.y - outer + i * band;
        const shift = (r1 - 0.5) * outer * 0.5;
        all.globalAlpha = 0.10 + 0.18 * r2;
        all.drawImage(hoverGlowSrc, hover.x - outer, y, outer * 2, band, hover.x - outer + shift, y, outer * 2, band);
        all.globalAlpha = 1;
      }
    }
  }

  // 2) 分成"噪域内"和"噪域外"两份：内提亮、外变红（官方 touch 分支）
  inMask.setTransform(1, 0, 0, 1, 0, 0);
  inMask.globalCompositeOperation = 'source-over';
  inMask.clearRect(0, 0, W, H);
  inMask.drawImage(hoverGlowAll, 0, 0);
  inMask.globalCompositeOperation = 'destination-in';
  inMask.drawImage(noiseRaggedCanvas, 0, 0, W, H);
  inMask.globalCompositeOperation = 'source-over';

  ctxfg.save();
  ctxfg.setTransform(1, 0, 0, 1, 0, 0);
  ctxfg.globalCompositeOperation = 'lighter';
  ctxfg.globalAlpha = 1;
  // 只画「噪域内」那一份：官方 hover 被 mask 裁在覆盖区内，噪域外不留任何痕迹。
  ctxfg.drawImage(hoverGlowIn, 0, 0);
  ctxfg.drawImage(hoverGlowIn, 0, 0);
  ctxfg.restore();
}

function fract(v: number): number {
  return v - Math.floor(v);
}const interact = new InteractProxy(canvas);
// 兼容PC鼠标
interact.setMouseEvent({
  mousedownCallback(evt: MouseEvent) {
    const idx = evt.button;
    const { x, y } = getPos(evt);
    // 画布左上角的暂停键优先吃掉这一下，别让它同时被当成判定输入
    if (hitPauseButton(x, y)) return;
    trackNoiseContact(`mouse${idx}`, { x, y, type: 'mouse', id: idx });
    // 噪域内的按下被吞掉（区域 active 时）；只有被噪域吃掉的手指才点亮光环。
    if (noiseBlockedAt(x, y)) {
      noiseBlockedPointers.add(`mouse${idx}`);
      noiseHoverPress(`mouse${idx}`, x, y);
      return;
    }
    if (idx === 1) hitManager.activate('mouse', 4, x, y);
    else if (idx === 2) hitManager.activate('mouse', 2, x, y);
    else hitManager.activate('mouse', 1 << idx, x, y);
    specialClick.activate(x, y);
  },
  mousemoveCallback(evt: MouseEvent) {
    const idx = evt.buttons;
    const { x, y } = getPos(evt);
    for (let button = 0; button < 3; button++) {
      const key = `mouse${button}`;
      if (!noiseContacts.has(key) || (idx & (1 << button)) === 0) continue;
      trackNoiseContact(key, { x, y, type: 'mouse', id: button });
    }
    // 任何按住并被噪域捕获的指针都拖动自己的光环（离开噪域/噪域消失后仍跟随，直到松手）。
    for (let button = 0; button < 3; button++) {
      if (!noiseContacts.has(`mouse${button}`) || (idx & (1 << button)) === 0) continue;
      if (!noiseBlockedPointers.has(`mouse${button}`)) continue;
      noiseHoverMove(`mouse${button}`, x, y);
    }
    for (let i = 1; i < 32; i <<= 1) {
      if (noiseBlockedPointers.has(`mouse${i >> 1 === 0 ? 0 : Math.log2(i)}`)) continue;
      // 同时按住多个键时，只有最后一个键的move事件会触发
      if (idx & i) hitManager.moving('mouse', i, x, y);
      else hitManager.deactivate('mouse', i);
    }
  },
  mouseupCallback(evt: MouseEvent) {
    const idx = evt.button;
    noiseContacts.delete(`mouse${idx}`);
    noiseBlockedPointers.delete(`mouse${idx}`);
    noiseHoverRelease(`mouse${idx}`);
    if (idx === 1) hitManager.deactivate('mouse', 4);
    else if (idx === 2) hitManager.deactivate('mouse', 2);
    else hitManager.deactivate('mouse', 1 << idx);
  }
});
// 兼容键盘(喵喵喵?)
interact.setKeyboardEvent({
  keydownCallback(evt: KeyboardEvent) {
    if (emitter.eq('stop')) return;
    if (evt.key === 'Shift') btnPause.click();
    else if (hitManager.list.find(i => i.type === 'keyboard' && i.id === evt.code) == null) {
      hitManager.activate('keyboard', evt.code, NaN, NaN); // 按住一个键时，会触发多次keydown事件
    }
  },
  keyupCallback(evt: KeyboardEvent) {
    if (emitter.eq('stop')) return;
    if (evt.key !== 'Shift') hitManager.deactivate('keyboard', evt.code);
  }
});
self.addEventListener('blur', () => {
  hitManager.clear('keyboard');
});
// 兼容移动设备
interact.setTouchEvent({
  touchstartCallback(evt: TouchEvent) {
    for (const touch of evt.changedTouches) {
      const { x, y } = getPos(touch);
      // 画布左上角的暂停键优先吃掉这一下，别让它同时被当成判定输入
      if (hitPauseButton(x, y)) continue;
      trackNoiseContact(`touch${touch.identifier}`, { x, y, type: 'touch', id: touch.identifier });
      if (noiseBlockedAt(x, y)) {
        noiseBlockedPointers.add(`touch${touch.identifier}`);
        noiseHoverPress(`touch${touch.identifier}`, x, y);
        continue;
      }
      hitManager.activate('touch', touch.identifier, x, y);
      specialClick.activate(x, y);
    }
  },
  touchmoveCallback(evt: TouchEvent) {
    for (const touch of evt.changedTouches) {
      const { x, y } = getPos(touch);
      trackNoiseContact(`touch${touch.identifier}`, { x, y, type: 'touch', id: touch.identifier });
      if (noiseBlockedPointers.has(`touch${touch.identifier}`)) {
        // 已被噪域捕获：光环跟随手指（即使手指已经划出噪域或噪域已消失），操作继续无效直到松手
        noiseHoverMove(`touch${touch.identifier}`, x, y);
        continue;
      }
      hitManager.moving('touch', touch.identifier, x, y);
    }
  },
  touchendCallback(evt: TouchEvent) {
    for (const touch of evt.changedTouches) {
      noiseContacts.delete(`touch${touch.identifier}`);
      noiseBlockedPointers.delete(`touch${touch.identifier}`);
      noiseHoverRelease(`touch${touch.identifier}`);
      hitManager.deactivate('touch', touch.identifier);
    }
  },
  touchcancelCallback(evt: TouchEvent) {
    // if (emitter.eq('play')) mainPause(); TODO: 意外暂停提醒
    for (const touch of evt.changedTouches) {
      noiseContacts.delete(`touch${touch.identifier}`);
      noiseBlockedPointers.delete(`touch${touch.identifier}`);
      noiseHoverRelease(`touch${touch.identifier}`);
      hitManager.deactivate('touch', touch.identifier);
    }
  }
});
// 统一坐标系：直接返回 canvasfg(后备画布)像素。与 note.offsetX、lineScale、打击特效、
// 判定宽度同域。旧实现返回逻辑像素，导致判定宽度、触摸反馈点、双击暂停热区都会随
// devicePixelRatio * renderScale 一起缩放（触屏判定异常的主因）。
function getPos(obj: MouseEvent | Touch) {
  const rect = canvas.getBoundingClientRect();
  const backingX = (obj.clientX - rect.left) / rect.width * canvas.width - (canvas.width - canvasfg.width) / 2;
  const backingY = (obj.clientY - rect.top) / rect.height * canvas.height;
  return {
    x: backingX,
    y: backingY
  };
}
// Hit end
let __rawDbg: any = null;
const __noteUpd: unknown[] = [];
const noteRender = {
  note: {} as Record<string, ScaledNote>,
  hitFX: {} as Record<string, ScaledHitFX>,
  /** 各贴图的原始像素宽度（用于让 *HL 变体沿用普通变体的缩放） */
  declaredWidth: {} as Record<string, number>,
  async update(name: string, img: ImageBitmap, scale: number, compacted = false): Promise<void> {
    // 注意：HoldHead / HoldEnd 是"底边对齐"的贴图（圆角在外、平边在音符线），
    // 不能再按 compacted 居中画，否则头尾会各自向条身里探入半个身位 → 看起来"头尾和条身重叠"。
    //
    // 双押高亮（*HL / *_mh）贴图的画布比普通贴图宽（例：click 989、click_mh 1089），
    // 里面多出来的是发光边距。若仍按自身宽度缩放（8080/1089），音符"本体"会比普通音符窄一截。
    // 这里让 HL 变体沿用普通变体的缩放，使本体等宽、发光向外溢出（和原版一致）。
    const baseName = name.endsWith('HL') ? name.slice(0, -2) : null;
    const baseWidth = baseName != null ? this.declaredWidth[baseName] : undefined;
    const scaleToUse = baseWidth != null && baseWidth > 0 ? 8080 / baseWidth : scale;
    this.declaredWidth[name] = img.width;
    __noteUpd.push({ name, w: img.width, h: img.height, scale: +scale.toFixed(3), scaleToUse: +scaleToUse.toFixed(3), finalW: +(img.width * scaleToUse).toFixed(1), stack: new Error().stack?.split(String.fromCharCode(10)).slice(2, 6).join(' | ') });

    this.note[name] = new ScaledNote(img, scaleToUse, compacted);
    if (name === 'Tap') this.note.TapBad = new ScaledNote(await imgPainter(img, '#6c4343'), scale);
  },
  /** 载入打击特效图集。
   * @param sizeScale 资源包 hitFxScale（默认 1），>=0.05 的倍数会被夹住防止糊屏
   * @param limitX / limitY 单帧尺寸；不传则按 min(w, h) 当帧（单图或方形图集都成立）
   * 关键：归一化必须按【单帧】宽度算，而不是整张图集宽度 —— 否则 5×5 图集的特效只有单图特效的 1/5。 */
  async updateFX(img0: ImageBitmap, sizeScale = 1, limitX?: number, limitY?: number, hideParts = false, duration?: number): Promise<void> {
    const frameX = Math.max(1, Math.floor(limitX ?? Math.min(img0.width, img0.height)));
    const frameY = Math.max(1, Math.floor(limitY ?? frameX));
    const scale = 8080 * Math.max(0.05, Math.min(8, sizeScale)) / frameX;
    const hitRaw = await imgSplit(img0, frameX, frameY);
    const hitPerfect = hitRaw.map(async img => new ScaledNote(await imgShader(img, 'rgba(255,236,160,0.8823529)'), scale)); // #fce491,#ffeca0e1
    const hitGood = hitRaw.map(async img => new ScaledNote(await imgShader(img, 'rgba(180,225,255,0.9215686)'), scale)); // #9ed5f3,#b4e1ffeb
    img0.close();
    this.hitFX.Perfect = {
      effects: await Promise.all(hitPerfect),
      numOfParts: hideParts ? 0 : 4,
      duration: Number(duration) | 0 || 500
    };
    this.hitFX.Good = {
      effects: await Promise.all(hitGood),
      numOfParts: hideParts ? 0 : 3,
      duration: Number(duration) | 0 || 500
    };
    hitRaw.forEach(img => img.close());
  }
};
let resolveResourceInitialization: (() => void) | null = null;
let rejectResourceInitialization: ((error: Error) => void) | null = null;
let resourceInitialization = new Promise<void>((resolve, reject) => {
  resolveResourceInitialization = resolve;
  rejectResourceInitialization = reject;
});
// 初始化(踩坑：监听DOMContentLoaded似乎会阻塞页面导致长时间白屏)
window.addEventListener('load', (): void => {
  const handler = async(): Promise<void> => {
    if (new URLSearchParams(location.search).has('embedded') || self.__TWPHIGROS_EMBEDDED_HOST__ === true) document.body.classList.add('embedded');
    if (document.body.classList.contains('embedded')) {
      const mainView = document.querySelector('.main') as HTMLDivElement | null;
      if (mainView) mainView.style.display = 'block';
      stage.setFull(true);
      stage.resize();
      app.resizeCanvas();
    }
    canvas.classList.add('fade');
    // let loadedNum = 0;
    // let errorNum = 0;
    sendText('初始化...');
    if (await checkSupport({
      messageCallback: sendText,
      warnCallback: sendWarning,
      errorCallback: sendError,
      mobileCallback: () => blockUploaderSelect.style.display = 'none',
      orientNotSupportCallback: () => {
        lockOri.checked = false;
        lockOri.container.classList.add('disabled');
        lockOri.label.textContent += '(当前设备或浏览器不支持)';
      }
    })) {
      rejectResourceInitialization?.(new Error('浏览器兼容性初始化失败'));
      return;
    }
    const raw = document.body.classList.contains('embedded') ? {
      image: {} as Record<string, string>,
      audio: {} as Record<string, string>,
      alternative: {} as Record<string, string>,
      format: ''
    } : await loadResource(resLink).catch(() => null) || {
      image: {} as Record<string, string>,
      audio: {} as Record<string, string>,
      alternative: {} as Record<string, string>,
      format: ''
    };
    // if (!raw) return; // 占位符
    // shit start
    await readResource(raw);
    // .then(result => {
    //   loadedNum += result.loadedNum;
    //   errorNum += result.errorNum;
    // })
    // shit end
    // if (errorNum) {
    //   sendError(`错误：${errorNum}个资源加载失败（点击查看详情）`);
    //   return;
    // }
    __rawDbg = raw;
    const entries = ['Tap', 'TapHL', 'Drag', 'DragHL', 'HoldHead', 'HoldHeadHL', 'Hold', 'HoldHL', 'HoldEnd', 'HoldEndHL', 'Flick', 'FlickHL'];
    await fixme(raw, res);
    await Promise.all(entries.map(async i => noteRender.update(i, res[i] as ImageBitmap, 8080 / (((res[i] as ImageBitmap | undefined)?.width) || Number(raw.image[i].split('|')[1])))));
    // for (const entry of entries) await noteRender.update(entry, res[entry], 8080 / raw.image[entry].split('|')[1]);
    await noteRender.updateFX(res.HitFXRaw, 1);
    res.NoImageBlack = await createImageBitmap(new ImageData(new Uint8ClampedArray(4).fill(0), 1, 1));
    res.NoImageWhite = await createImageBitmap(new ImageData(new Uint8ClampedArray(4).fill(255), 1, 1));
    res.JudgeLineMP = await imgShader(res.JudgeLine, '#feffa9');
    res.JudgeLineFC = await imgShader(res.JudgeLine, '#a2eeff');
    res.Ranks = await imgSplit(res.Rank);
    res.Rank.close();
    res.mute = audio.mute(1);
    if ((() => {
      const b = createCtx(1, 1);
      b.drawImage(res.JudgeLine, 0, 0);
      return b.getImageData(0, 0, 1, 1).data[0];
    })() === 0) {
      sendError('检测到图片加载异常，请关闭所有应用程序然后重试');
      return;
    }
    sendText('等待上传文件...');
    blockUploader.classList.remove('disabled');
    blockSelect.classList.remove('disabled');
    emitter.dispatchEvent(new CustomEvent('change'));
    resolveResourceInitialization?.();
  };
  handler().catch(error => rejectResourceInitialization?.(error instanceof Error ? error : new Error(String(error))));
}, { once: true });
async function loadResource(url: string) {
  const res1 = await fetch(url);
  const text = await res1.text();
  try {
    return JSON.parse(text) as {
      image: Record<string, string>;
      audio: Record<string, string>;
      alternative: Record<string, string>;
    };
  } catch (err) {
    sendError('错误：解析资源时出现问题（点击查看详情）', Utils.escapeHTML(`解析资源时出现问题：\n${(err as Error).message}\n原始数据：\n${text}`), true);
    return null;
  }
}
async function readResource(raw: {
  format?: string;
  image: Record<string, string>;
  audio: Record<string, string>;
  alternative: Record<string, string>;
}) {
  let loadedNum = 0;
  let errorNum = 0;
  const res0: Record<string, string> = {};
  Object.assign(res0, raw.image);
  Object.assign(res0, raw.audio);
  // 加载资源
  const res1 = [] as Promise<void>[];
  if (raw.format === 'raw') {
    res1.push(...Object.entries(raw.image).map(async([name, src]) => {
      const [url, ext] = src.split('|');
      console.log(url, ext);
      await fetch(url, { referrerPolicy: 'no-referrer' }).then(async a => a.blob()).then(async blob => {
        const img = await createImageBitmap(blob);
        res[name] = img;
        sendText(`加载资源：${Math.floor(loadedNum++ / res1.length * 100)}%`);
      }).catch(() => {
        errorNum++;
        sendWarning(`资源加载失败，请检查您的网络连接然后重试：\n${new URL(url, location.toString()).toString()}`);
      });
    }));
    res1.push(...Object.entries(raw.audio).map(async([name, src]) => {
      await fetch(src, { referrerPolicy: 'no-referrer' }).then(async a => a.arrayBuffer()).then(async buffer => {
        res[name] = await audio.decode(buffer);
        sendText(`加载资源：${Math.floor(loadedNum++ / res1.length * 100)}%`);
      }).catch(() => {
        errorNum++;
        sendWarning(`资源加载失败，请检查您的网络连接然后重试：\n${new URL(src, location.toString()).toString()}`);
      });
    }));
  } else {
    res1.push(...Object.entries(res0).map(async([name, src]) => {
      const [url, ext] = src.split('|') as [string, string | null];
      await fetch(url, { referrerPolicy: 'no-referrer' }).then(async a => a.blob()).then(async blob => {
        const img = await createImageBitmap(blob);
        if (ext != null && ext.startsWith('m')) {
          const data = ImgAny.decode(img, Number(ext.slice(1)));
          img.close();
          res[name] = await audio.decode(data).catch(async(_e: unknown) => {
            const blob1 = await fetch(raw.alternative[name], {
              referrerPolicy: 'no-referrer'
            }).then(async i => i.blob());
            return createImageBitmap(blob1).then(ImgAny.decodeAlt).then(async ab => audio.decode(ab)).catch((e: unknown) => {
              const err = e instanceof Error ? e : new Error('Unknown error');
              sendWarning(`音频加载存在问题，将导致以下音频无法正常播放：\n${name}(${err.message})\n如果多次刷新问题仍然存在，建议更换设备或浏览器。`);
              return audio.mute(1);
            });
          });
        } else res[name] = img;
        sendText(`加载资源：${Math.floor(loadedNum++ / res1.length * 100)}%`);
      }).catch((err: unknown) => {
        console.error(err);
        sendError(`错误：${errorNum++}个资源加载失败（点击查看详情）`, `资源加载失败，请检查您的网络连接然后重试：\n${new URL(url, location.toString()).toString()}`, true);
      });
    }));
  }
  await Promise.all(res1);
  return { loadedNum, errorNum };
}
const background = {
  isBlur: false,
  isVisible: false,
  image: null as ImageStore | null,
  hostImage: null as ImageStore | null,
  dim: 0.6,
  getImage() {
    if (!this.isVisible) return res.NoImageBlack;
    return (this.hostImage || this.image)?.base || res.NoImageBlack;
  },
  getImageBlur() {
    if (!this.isVisible) return res.NoImageBlack;
    const image = this.hostImage || this.image;
    return image ? (this.isBlur ? image.blur : image.base) : res.NoImageBlack;
  }
};
/** 左栏曲绘预览：用未模糊的原图按 cover 方式铺满预览框。 */
const coverPreview = {
  pending: false,
  invalidate() {
    if (this.pending) return;
    this.pending = true;
    requestAnimationFrame(() => {
      this.pending = false;
      this.paint();
    });
  },
  paint() {
    const element = document.getElementById('cover-preview') as HTMLCanvasElement | null;
    if (element == null) return;
    const g = element.getContext('2d');
    if (g == null) return;
    const image = (background.hostImage || background.image)?.base ?? null;
    element.parentElement?.classList.toggle('is-filled', image != null);
    const { width, height } = element;
    g.clearRect(0, 0, width, height);
    if (image == null) return;
    const scale = Math.max(width / image.width, height / image.height);
    const dw = image.width * scale;
    const dh = image.height * scale;
    g.drawImage(image, (width - dw) / 2, (height - dh) / 2, dw, dh);
  }
};
checkImageBlur.addEventListener('change', () => {
  background.isBlur = checkImageBlur.checked;
});
checkImageBlur.dispatchEvent(new Event('change'));
// 作图
function mainLoop() {
  frameTimer.addTick(); // 计算fps
  nowTimeMS = performance.now();
  app.resizeCanvas();
  // 计算时间
  loopNoCanvas();
  for (const callback of main.now.values()) callback(timeBgm * app.speed);
  loopCanvas();
  drawCompositeFrame();
}
/**
 * 把 canvasfg 合成到 canvas 上（背景、模糊、着色器、dev 信息）。
 * 练习模式的实时预览也复用这段，只是不跑 afterAll 回调（那条链路属于正式播放）。
 */
function drawCompositeFrame(withAfterAll = true): void {
  ctx.resetTransform();
  ctx.globalCompositeOperation = 'copy';
  ctx.globalAlpha = 0;
  ctx.fillStyle = 'rgba(0, 0, 0, 0)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  if (!document.documentElement.classList.contains('rpc-transparent')) {
    // 背景已经在 loopCanvas 里画进 canvasfg（带 background.dim 压暗、可选模糊）。
    // 之前这里再画一层放大 1.1 的模糊背景，导致曲绘出现「双层叠加、亮得像没压暗」——
    // 这里只负责把画布外的黑边填掉，不再重复画曲绘。
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.globalAlpha = 1;
  // canvasfg 可能还没被 resize（0x0）或 stage 处于 0 尺寸状态；drawImage 0 尺寸 canvas 会抛 InvalidStateError
  if (canvasfg.width > 0 && canvasfg.height > 0 && canvas.width > 0 && canvas.height > 0) {
    ctx.drawImage(canvasfg, (canvas.width - canvasfg.width) / 2, 0);
  }
  // 谱面 shader 作用在最终画面（含 HUD），与 Phira 的观感一致
  if (timeIn.second >= 2.5) shaderEffects.render(canvas, timeChart);
  // dev 信息最后画：着色器（chromatic / vignette 等）只作用于谱面画面，调试文字必须保持清晰。
  if (app.chart != null && renderParameters['debug.hud'] >= 0.5) drawDebugOverlay();
  if (withAfterAll) for (const callback of main.afterAll.values()) callback();
}
function loopNoCanvas() {
  if (app.chart == null) throw new Error('Not initialized: Chart');
  if (!isInEnd && timeIn.second >= 3 && emitter.eq('play')) { // fixed: 修复关闭过渡动画时重开1帧内点击暂停产生显示暂停实际音乐播放的问题
    isInEnd = true;
    playBgm(app.bgMusic, timeBgm * app.speed);
    if (app.bgVideo != null) playVideo(app.bgVideo, timeBgm * app.speed);
  }
  if (emitter.eq('play') && isInEnd && !isOutStart) timeBgm = curTime + (nowTimeMS - curTimeMS) / 1e3;
  if (timeBgm < 0) timeBgm = 0; // fixed: 修复重开后时间轴不归零的问题
  if (practiceState.mode === 'playing' && timeBgm * app.speed >= practiceState.end && !practiceTransitioning) {
    practiceTransitioning = true;
    const nextState = completePracticeInterval(practiceState);
    if (nextState.mode === 'playing') restartPracticeInterval().catch((error: unknown) => showPracticeError(error));
    else returnToPracticeSelector().catch((error: unknown) => showPracticeError(error));
    return;
  }
  if (timeBgm >= duration0 + END_START_DELAY) isOutStart = true;
  if (isOutStart && !hudOutRunning) {
    hudOutRunning = true;
    hudOutTimer.reset();
    hudOutTimer.play();
    // 旧版 HUD（分数/combo/曲名等部分元素）仍读 timeOut，这里保持它同步开始
    if (!timeOut.second) timeOut.play();
  } else if (!isOutStart && hudOutRunning) {
    hudOutRunning = false;
    hudOutTimer.reset();
  }
  if (isOutStart && hudOutTimer.second >= END_FADE_DURATION && !rpcEnded) {
    rpcEnded = true;
    isOutOver = true;
    audio.stop();
    interact.deactive();
    frameAnimater.stop();
    emitter.emit('stop');
  }
  timeChart = Math.max(timeBgm - (app.chart.offset + Number(inputOffset.value) / 1e3 || 0) / app.speed, 0);
  // 遍历判定线events和Note
  app.updateByTime(timeChart);
  // 噪域逐帧重算（手指滑入/滑出、区域中途激活都会改变吞按状态）
  refreshNoiseContacts();
  // 更新打击特效和触摸点动画
  hitFeedbackList.update();
  hitImageList.update();
  hitWordList.update();
  for (const evt of hitManager.list) {
    if (evt.type === 'keyboard') continue;
    if (!evt.isTapped) hitFeedbackList.add(HitFeedback.tap(evt.offsetX, evt.offsetY));
    else if (evt.isMoving) hitFeedbackList.add(HitFeedback.move(evt.offsetX, evt.offsetY));
    else if (evt.isActive) hitFeedbackList.add(HitFeedback.hold(evt.offsetX, evt.offsetY)); // TODO: 动态特效
  }
  // 触发判定和播放打击音效
  if (isInEnd && practiceState.mode !== 'selecting') {
    // 判定可用宽度必须与输入坐标同域（后备像素），否则会随 DPR / 渲染清晰度缩放
    const judgeWidth = app.canvasfg.width * 0.118125;
    judgeManager.addEvent(app.notes, timeChart);
    judgeManager.execute(app.drags, timeChart, judgeWidth);
    judgeManager.execute(app.flicks, timeChart, judgeWidth);
    judgeManager.execute(app.tapholds, timeChart, judgeWidth);
  }
  // 更新判定
  hitManager.update();
  // if (awawa && stat.good + stat.bad) {
  //   stat.level = Number(levelText.match(/\d+$/));
  //   stat.reset();
  //   Promise.resolve().then(mainPlay).then(mainPlay);
  // }
  refreshTemps();
}
/**
 * 刷新绘制用的临时数据（背景、进度、曲名、combo 等）。
 * 正式播放由 loopNoCanvas 每帧调用；练习模式的实时预览也复用，否则 tmps.bgImage 还是 null，
 * loopCanvas 会在 adjustSize 里解构 null 而抛错。
 */
function refreshTemps(): void {
  tmps.bgImage = background.getImageBlur();
  tmps.bgVideo = app.bgVideo;
  tmps.progress = (main.awawa ? duration0 - timeBgm : timeBgm) / duration0;
  tmps.name = inputName.value || inputName.placeholder;
  tmps.artist = inputArtist.value;
  tmps.illustrator = `Illustration designed by ${inputIllustrator.value || inputIllustrator.placeholder}`;
  tmps.charter = `Level designed by ${inputCharter.value || inputCharter.placeholder}`;
  tmps.level = levelInfoHandler.text;
  if (stat.combo > 2) {
    tmps.combo = `${stat.combo}`;
    tmps.combo2 = app.playMode === 1 ? 'AUTOPLAY' : 'COMBO';
  } else {
    tmps.combo = '';
    tmps.combo2 = '';
  }
  tmps.showStat = true;
  tmps.customForeDraw = null;
  tmps.customBackDraw = null;
}
/** Phira extra.json -> videos[] 视频背景 */
interface ChartVideoLayer {
  el: HTMLVideoElement;
  startSec: number;
  mode: 'cropCenter' | 'inside' | 'fit';
  alpha: number;
  dim: number;
  played: boolean;
}
const chartVideoSources = new Map<string, HTMLVideoElement>();
let chartVideoLayers: ChartVideoLayer[] = [];
/**
 * 视频预加载任务：谱面文件读完（loadComplete）就开始预热，开播前再等它一会儿。
 * 以前视频要等到 extra.json 里那段时间点才第一次 load()/play()，浏览器现解码，于是黑屏或延后。
 */
let chartVideoPreloadTask: Promise<VideoSnapshot[]> | null = null;

interface ExtraBpmSegment { beats: number; bpm: number; }
/** extra.json 的 bpm 字段：可以是单个数字，也可以是 [{ time: [拍, 分子, 分母], bpm }] 列表 */
function extraBpmSegments(extra: Record<string, unknown> | null): ExtraBpmSegment[] {
  const raw = extra?.bpm;
  const list: ExtraBpmSegment[] = [];
  const push = (beats: unknown, bpm: unknown) => {
    const b = Number(beats);
    const v = Number(bpm);
    if (Number.isFinite(b) && Number.isFinite(v) && v > 0) list.push({ beats: b, bpm: v });
  };
  if (Array.isArray(raw)) {
    for (const item of raw as Record<string, unknown>[]) {
      const time = Array.isArray(item.time) ? item.time.map(Number) : [0, 0, 1];
      push((time[0] ?? 0) + (time[1] ?? 0) / (time[2] || 1), item.bpm);
    }
  } else if (raw != null) {
    push(0, raw);
  }
  list.sort((a, b) => a.beats - b.beats);
  return list;
}
/** 拍数 -> 秒：按 extra.json 自带的 BPM 列表积分（prpr parse/extra.rs:182 用 ext.bpm 建 BpmList 再 time()） */
function extraBeatsToSeconds(segments: ExtraBpmSegment[], beats: number, fallbackBpm: number): number {
  if (!(beats > 0)) return 0;
  if (segments.length === 0) return beats * 60 / Math.max(1, fallbackBpm);
  let sec = 0;
  let cursor = 0;
  for (let i = 0; i < segments.length; i++) {
    const segStart = Math.max(0, segments[i].beats);
    const nextStart = i + 1 < segments.length ? Math.max(segStart, segments[i + 1].beats) : Infinity;
    if (beats <= segStart) return sec;
    if (nextStart <= cursor) continue;
    const from = Math.max(segStart, cursor);
    const to = Math.min(beats, nextStart);
    if (to > from) {
      sec += (to - from) * 60 / segments[i].bpm;
      cursor = to;
    }
    if (cursor >= beats) return sec;
  }
  if (beats > cursor) sec += (beats - cursor) * 60 / segments[segments.length - 1].bpm;
  return sec;
}
/** extra.json 的 alpha/dim 可能是数字，也可能是动画事件数组（取第一个事件的起始值） */
function extraAnimFirst(value: unknown, fallback: number): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (Array.isArray(value) && value.length > 0) {
    const first = value[0] as Record<string, unknown> | number;
    const n = typeof first === 'number' ? first : Number((first as Record<string, unknown>)?.start ?? (first as Record<string, unknown>)?.end);
    if (Number.isFinite(n)) return n;
  }
  return fallback;
}
/** 从 extra.json 解析 videos 字段（拍数 -> 秒 用 extra.json 自己的 BPM 列表） */
function refreshChartVideos(fallbackBpm: number): void {
  chartVideoLayers = [];
  let extra: Record<string, unknown> | null = null;
  try {
    extra = chartExtraText.value.trim() ? JSON.parse(chartExtraText.value) as Record<string, unknown> : null;
  } catch {
    extra = null;
  }
  const list = extra?.videos;
  if (!Array.isArray(list)) return;
  const bpmList = extraBpmSegments(extra);
  for (const item of list as Record<string, unknown>[]) {
    const path = typeof item.path === 'string' ? item.path : '';
    if (!path) continue;
    const name = splitPath(path).name;
    const el = chartVideoSources.get(path) ?? chartVideoSources.get(name);
    if (el == null) {
      sendWarning(`视频背景找不到文件：${path}`);
      continue;
    }
    const scaleMode = typeof item.scale === 'string' ? item.scale : 'cropCenter';
    const mode = scaleMode === 'inside' || scaleMode === 'fit' ? scaleMode : 'cropCenter';
    const time = Array.isArray(item.time) ? item.time.map(Number) : [0, 0, 1];
    const beat = (time[0] ?? 0) + (time[1] ?? 0) / (time[2] || 1);
    chartVideoLayers.push({
      el,
      // Phira videos[].time 用普通拍数：1 拍 = 60 / bpm 秒（不是 Phigros 的 1.875/bpm = 1/32 拍）。
      // BPM 必须用 extra.json 自己的 bpm 字段（prpr parse/extra.rs:182 就是这么建 BpmList 的），
      // 不能用判定线的 bpm —— 首帧 app.lines 还是空的，会退化成 120。
      startSec: extraBeatsToSeconds(bpmList, beat, fallbackBpm),
      mode,
      alpha: extraAnimFirst(item.alpha, 1),
      dim: extraAnimFirst(item.dim, 0),
      played: false
    });
  }
}

const chartVideoPrimed = new WeakSet<HTMLVideoElement>();
/** 谱面文件读完后预热视频（幂等：已预热且可用的元素不会再排队），返回快照列表 */
function primeChartVideos(): Promise<VideoSnapshot[]> {
  const elements = Array.from(new Set(chartVideoSources.values())).filter(el => !chartVideoPrimed.has(el) || el.readyState < 2);
  if (elements.length === 0) return chartVideoPreloadTask ?? Promise.resolve([]);
  for (const el of elements) chartVideoPrimed.add(el);
  const deadline = performance.now() + 30000;
  chartVideoPreloadTask = prepareVideos(elements, { concurrency: 2, timeoutMs: 8000, deadline, capturePoster: true, warmDecoder: true });
  console.log('[chartVideo] preload.start', elements.length);
  void chartVideoPreloadTask.then(snapshots => {
    console.log('[chartVideo] preload.done', snapshots.map(snapshot => ({ ready: snapshot.ready, size: `${snapshot.videoWidth}x${snapshot.videoHeight}`, readyState: snapshot.readyStateText, bufferedAhead: snapshot.bufferedAhead, poster: snapshot.poster, error: snapshot.error })));
  });
  return chartVideoPreloadTask;
}
/**
 * 开播前等视频就绪：已经预热好的几乎立刻返回，没好的最多等 timeoutMs，
 * 超时就照常开播（播放侧还有首帧海报兜底，不会出现纯黑）。
 */
async function waitChartVideosReady(timeoutMs: number): Promise<void> {
  const task = chartVideoPreloadTask;
  if (task == null) return;
  const started = performance.now();
  await Promise.race([task, new Promise<void>(resolve => { window.setTimeout(resolve, Math.max(0, timeoutMs)) })]);
  console.log('[chartVideo] preload.wait', Math.round(performance.now() - started), 'ms');
}
/** console 验证入口：window.__chartVideoState() 看每个视频的预加载/就绪状态 */
function chartVideoState(): Record<string, unknown> {
  const startedAt = performance.now();
  const sources = Array.from(new Set(chartVideoSources.values()));
  return {
    preloadStarted: chartVideoPreloadTask != null,
    timeBgm: +timeBgm.toFixed(3),
    sources: sources.map((el, index) => ({ index, ...describeVideo(el) })),
    layers: chartVideoLayers.map(layer => ({
      startSec: +layer.startSec.toFixed(3),
      mode: layer.mode,
      alpha: layer.alpha,
      dim: layer.dim,
      ...describeVideo(layer.el)
    })),
    costMs: Math.round(performance.now() - startedAt)
  };
}
(window as unknown as Record<string, unknown>).__chartVideoState = chartVideoState;

// 判断某个 video 元素是不是被 extra.json 的 videos[] 接管了（这种元素不能当结尾背景来画，否则
// 结束画面会停在这个视频的最后一帧上，看起来像「视频残留」）。
function isChartVideoPlayback(el: HTMLVideoElement): boolean {
  return chartVideoLayers.some(layer => layer.el === el);
}

/** 视频背景：Phira 语义（等比裁剪/内接/拉伸 + alpha + dim），只播画面不播声音 */
function drawChartVideos(): void {
  if (chartVideoLayers.length === 0) return;
  const W = canvasfg.width;
  const H = canvasfg.height;
  for (const layer of chartVideoLayers) {
    const local = timeBgm - layer.startSec;
    if (local < 0) {
      layer.el.pause();
      continue;
    }
    const duration = Number.isFinite(layer.el.duration) && layer.el.duration > 0 ? layer.el.duration : Infinity;
    // 视频播完 / 谱面进入结尾过渡后立刻隐藏：以前只判断 local >= duration，
    // 元素 ended 之后 currentTime 卡在末尾、谱面结尾又停住了 timeBgm，最后一帧就一直留在画面上。
    if (isOutStart || layer.el.ended || local >= duration) {
      layer.el.pause();
      continue;
    }
    // 只在视频完全没挂资源时才 load()：以前这里每帧都 load()，会把预加载好的缓冲反复清空，
    // 结果视频迟迟出不了画（黑屏/延后显示的直接原因之一）。
    if (layer.el.readyState < 2 && layer.el.networkState === HTMLMediaElement.NETWORK_EMPTY) layer.el.load();
    if (layer.el.paused) {
      void layer.el.play().catch(() => undefined);
    }
    if (Math.abs(layer.el.currentTime - local) > 0.25) layer.el.currentTime = local;
    // 还没解码出当前帧时先画预加载抓的首帧，避免这一层黑屏
    const poster = layer.el.readyState < 2 ? getVideoPoster(layer.el) : null;
    const source: CanvasImageSource = poster ?? layer.el;
    const vw = poster != null ? poster.width : layer.el.videoWidth;
    const vh = poster != null ? poster.height : layer.el.videoHeight;
    if (vw <= 0 || vh <= 0) continue;
    let dw = W;
    let dh = H;
    if (layer.mode === 'cropCenter') {
      const k = Math.max(W / vw, H / vh);
      dw = vw * k;
      dh = vh * k;
    } else if (layer.mode === 'inside') {
      const k = Math.min(W / vw, H / vh);
      dw = vw * k;
      dh = vh * k;
    }
    ctxfg.save();
    ctxfg.globalAlpha = Math.max(0, Math.min(1, layer.alpha));
    ctxfg.drawImage(source, (W - dw) / 2, (H - dh) / 2, dw, dh);
    if (layer.dim > 0) {
      ctxfg.globalAlpha = Math.max(0, Math.min(1, layer.dim)) * Math.max(0, Math.min(1, layer.alpha));
      ctxfg.fillStyle = '#000';
      ctxfg.fillRect((W - dw) / 2, (H - dh) / 2, dw, dh);
    }
    ctxfg.restore();
  }
}

/** 播放打击音：音符带 hitsound 且 pez 里有该音频时优先用它 */
function playHitSound(note: Renderer.Note, fallback: AudioBuffer): void {
  const hitsound = (note as unknown as { hitsound?: string | null }).hitsound;
  if (hitsound != null) {
    const custom = customSfx.get(hitsound) ?? customSfx.get(splitPath(hitsound).name);
    if (custom != null) {
      soundController.play(custom);
      return;
    }
  }
  soundController.play(fallback);
}

/** 调试叠加层（画在所有 HUD 之后，保证最上层）：渲染状态 + 性能曲线 + 控制曲线读数 */
const perfHistory: number[] = [];
function drawDebugOverlay(): void {
  const info = app.debugSnapshot() as Record<string, unknown>;
  perfHistory.push(performance.now());
  if (perfHistory.length > 120) perfHistory.shift();
  let fps = 0;
  if (perfHistory.length > 1) {
    const span = perfHistory[perfHistory.length - 1] - perfHistory[0];
    if (span > 0) fps = (perfHistory.length - 1) * 1000 / span;
  }
  let minA = 9;
  let maxA = -9;
  let minS = 9;
  let maxS = -9;
  for (const note of app.notes) {
    if (!note.visible) continue;
    const ctrl = noteControl(note);
    if (ctrl.alpha < minA) minA = ctrl.alpha;
    if (ctrl.alpha > maxA) maxA = ctrl.alpha;
    if (ctrl.size < minS) minS = ctrl.size;
    if (ctrl.size > maxS) maxS = ctrl.size;
  }
  const lines = [
    // 版本指纹：构建时间 + 源码哈希。用户在游戏里读这一行就能确认跑的是哪一次构建。
    'build ' + BUILD_STAMP + '  #' + BUILD_HASH,
    'fps ' + fps.toFixed(0) + '  mirror=' + String(info.mirror) + '  scale=' + String(info.renderScale),
    'canvasfg=' + String(info.canvasfg) + '  t=' + timeChart.toFixed(2),
    'noise ' + noiseAreas.length + ' vis=' + noiseAreas.filter(a => a.visible(timeBgm)).length,
    'ctrl alpha ' + (minA === 9 ? '-' : minA.toFixed(2) + '~' + maxA.toFixed(2)) + '  size ' + (minS === 9 ? '-' : minS.toFixed(2) + '~' + maxS.toFixed(2))
  ];
  const font = Math.max(10, app.lineScale * 0.42);
  // 直接画在最终画布 ctx 上（而不是离屏的 ctxfg）：调用点在 shaderEffects.render 之后，
  // 这样 chromatic / vignette 等着色器不会把调试文字也一起扭曲掉。
  const target = ctx;
  const xOff = (canvas.width - canvasfg.width) / 2;
  target.save();
  target.setTransform(1, 0, 0, 1, 0, 0);
  target.globalAlpha = 1;
  target.globalCompositeOperation = 'source-over';
  target.font = font.toFixed(1) + 'px ui-monospace, Consolas, monospace';
  target.textAlign = 'left';
  target.textBaseline = 'top';
  const boxW = font * 26;
  const chartH = 26;
  const boxH = font * (lines.length + 0.6) + chartH + 16;
  target.fillStyle = 'rgba(0, 0, 0, 0.66)';
  target.fillRect(xOff, 0, boxW, boxH);
  target.fillStyle = '#8ef7ff';
  lines.forEach((text, index) => target.fillText(text, xOff + font * 0.5, font * (0.3 + index)));
  // 性能曲线：每帧耗时（越低越好）
  const chartY = font * (0.4 + lines.length) + 6;
  target.strokeStyle = '#ffd166';
  target.lineWidth = 1;
  target.beginPath();
  for (let i = 1; i < perfHistory.length; i++) {
    const dt = perfHistory[i] - perfHistory[i - 1];
    const x = xOff + font * 0.5 + (i / 120) * (boxW - font);
    const y = chartY + chartH - Math.min(1, Math.max(0, (dt - 8) / 50)) * chartH;
    if (i === 1) target.moveTo(x, y);
    else target.lineTo(x, y);
  }
  target.stroke();
  target.fillStyle = 'rgba(255,255,255,0.35)';
  target.fillRect(xOff + font * 0.5, chartY + chartH * (1 - Math.min(1, 16.7 / 58)), boxW - font, 1);
  target.restore();
}

function loopCanvas() {
  const { lineScale, wlen, hlen } = app;
  const { bgImage, bgVideo } = tmps;
  ctxfg.resetTransform();
  ctxfg.clearRect(0, 0, canvasfg.width, canvasfg.height); // 重置画面
  ctxfg.globalCompositeOperation = 'source-over';
  ctxfg.globalAlpha = 1;
  // 绘制背景（tmps 只在 refreshTemps 里填；练习模式/切谱瞬间可能是 null，
  // 直接 drawImage + adjustSize 会抛 "Cannot destructure property 'width'"）
  ctxfg.globalAlpha = 1;
  const backImage = bgImage ?? background.getImageBlur();
  if (backImage != null) ctxfg.drawImage(backImage, ...adjustSize(backImage, canvasfg, 1));
  drawChartVideos();
  if (isInEnd && bgVideo != null && !main.awawa && !isChartVideoPlayback(bgVideo)) {
    const { videoWidth: width, videoHeight: height } = bgVideo;
    ctxfg.drawImage(bgVideo, ...adjustSize({ width, height }, canvasfg, 1));
  }
  // if (awawa) ctxfg.filter = `hue-rotate(${stat.combo*360/7}deg)`;
  if (timeIn.second >= 2.5 && !stat.lineStatus) drawLine(0, lineScale); // 绘制判定线(背景后0)
  // if (awawa) ctxfg.filter = 'none';
  ctxfg.resetTransform();
  ctxfg.fillStyle = '#000';
    ctxfg.globalAlpha = background.dim;
  ctxfg.fillRect(0, 0, canvasfg.width, canvasfg.height);
  if (timeIn.second >= 2.5 && tmps.customBackDraw != null) tmps.customBackDraw(ctxfg); // 自定义背景
  // if (awawa) ctxfg.filter = `hue-rotate(${stat.combo*360/7}deg)`;
  if (timeIn.second >= 2.5) drawLine(stat.lineStatus ? 2 : 1, lineScale); // 绘制判定线(背景前1)
  // if (awawa) ctxfg.filter = 'none';
  ctxfg.resetTransform();
  if (timeIn.second >= 3 && timeOut.second === 0) {
    // 绘制note
    drawNotes();
    if (showPoint.checked || rendererEventsEnabled) {
      // 绘制定位点 / 渲染器事件调试叠加层
      ctxfg.font = `${lineScale}px ${rpcFontFamily}`;
      ctxfg.textAlign = 'center';
      for (const line of app.linesReversed) {
        ctxfg.setTransform(line.cosr, line.sinr, -line.sinr, line.cosr, line.offsetX, line.offsetY);
        ctxfg.globalAlpha = 1;
        ctxfg.fillStyle = 'violet';
        ctxfg.fillRect(-lineScale * 0.2, -lineScale * 0.2, lineScale * 0.4, lineScale * 0.4);
        ctxfg.fillStyle = 'yellow';
        ctxfg.globalAlpha = (line.alpha + 0.5) / 1.5;
        ctxfg.fillText(line.lineId.toString(), 0, -lineScale * 0.3);
      }
      for (const note of app.notesReversed) {
        if (!note.visible) continue;
        ctxfg.setTransform(note.cosr, note.sinr, -note.sinr, note.cosr, note.offsetX, note.offsetY);
        ctxfg.globalAlpha = 1;
        ctxfg.fillStyle = 'lime';
        ctxfg.fillRect(-lineScale * 0.2, -lineScale * 0.2, lineScale * 0.4, lineScale * 0.4);
        ctxfg.fillStyle = 'cyan';
        ctxfg.globalAlpha = note.seconds > timeChart ? 1 : 0.5;
        ctxfg.fillText(note.name, 0, -lineScale * 0.3);
      }
    }
  }
  // if (awawa) ctxfg.filter = `hue-rotate(${stat.combo*360/7}deg)`;
  hitImageList.animate(); // 绘制打击特效1
  // if (awawa) ctxfg.filter = 'none';
  if (showCE2.checked) hitWordList.animate(); // 绘制打击特效2
  ctxfg.globalAlpha = 1;
  // 绘制进度条
  // 进度条固定贴顶（y=0）。以前这里带"开场从下方滑入 / 结束向上滑出"的位移，
  // 一旦 timeIn / timeOut 状态不按预期变化，条就会停在下方，看起来像"跑到谱面下面"。
  ctxfg.setTransform(canvasfg.width / 1920, 0, 0, canvasfg.width / 1920, 0, 0);
  // attachUI=bar：谱面带了这个锚点就由谱面决定条的长度（锚点 scaleX），否则用默认。
  // 关键：横向缩放必须以屏幕左端为基准（x 偏移 0），否则整条会被推出屏幕。
  ctxfg.globalAlpha *= hudA(hudAlpha('bar'));
  {
    const barAnchor = hudAnchor('bar');
    const barScale = barAnchor == null ? 1 : Math.max(0.05, Math.min(4, barAnchor.scaleX));
    if (barScale !== 1) {
      const s0 = canvasfg.width / 1920;
      ctxfg.setTransform(s0 * barScale, 0, 0, s0, 0, 0);
    }
  }
  // attachUI=bar 的颜色事件染到进度条精灵上（phire 的 with_element 会给挂载元素套用判定线颜色）；
  // 与判定线共用 tintLineImage 的 LRU 缓存，避免每帧新建画布。
  const barTint = hudColorRgb('bar');
  const barImage = barTint == null ? res.ProgressBar : tintLineImage(res.ProgressBar as unknown as CanvasImageSource & { width: number; height: number }, barTint, 1920);
  ctxfg.drawImage(barImage, tmps.progress * 1920 - 1920, 0);
  // 绘制文字
  ctxfg.resetTransform();
  for (const callback of main.after.values()) callback();
  // 噪域：官方 block shader（Phira-Pro 原文 + 官方材质/贴图），HUD 之前绘制
  {
    const noiseBudget = renderParameters['noise.size'];
    if (noiseBudget >= 64) {
      const masks = buildNoiseMaskCached();
      if (masks == null) noiseTrace += '|call:null@' + timeChart.toFixed(2);
      if (masks != null) {
        // 手指光晕交给着色器做（官方的 hover 覆盖 + 触摸泛红），坐标换算到「x 乘 W/H、y 0..1」空间
        const noiseTouches = noiseHovers
          .filter((h) => h.scale > 0.01)
          // 着色器里 hoverSample 用的是 uv 空间：顶点着色器 uv = ((x+1)/2, (1-y)/2)，
          // 即 uv.y=0 在**屏幕顶部**、1 在底部，且 p = uv * _ScreenParams.xy / _ScreenParams.yy
          // 所以 x 要除以画布高度、y 也用「离顶部的高度」直接除，不能再做 1- 翻转，
          // 否则手指光环会上下颠倒（之前就是这样，屏幕下方按下却在屏幕上方发光）。
          .map((h) => ({ x: h.x / canvasfg.height, y: h.y / canvasfg.height }));
        const previousSmoothing = ctxfg.imageSmoothingEnabled;
        const previousQuality = ctxfg.imageSmoothingQuality;
        // 1) Ready（激活前 0.5s）：官方主着色器的 ready 变体 —— 填充/描边/发光/位移全被替换成 0，
        //    只剩 _ShineColor*0.12*(0.5*sin(t*37.9)+1)*cov² 的加色白光（约 6Hz 呼吸），alpha=0。
        //    以前复用 DisabledBlock 通路（暗红+火花）且遮罩还被 warp，观感完全不对。
        if (masks.ready != null) {
          noiseBlocks.render(canvasfg, masks.ready.canvas, masks.ready.w, masks.ready.h, timeChart, noiseBudget, masks.ready.clip, [], {
            layer: 1,
          });
        }
        // 2) Disabled（出现后到激活前 / 结束后的残影）：官方独立的 DisabledBlock 程序，
        //    暗红填充 + 火花、无边框无发光（着色器 uLayer == 0 分支，读 uMasks.a）。
        //    以前用 2D 半透明矩形 + 随机方点近似，又暗又平，且完全不跟皮肤参数走。
        if (masks.disabled != null) {
          // 官方 disabled 是加色（ONE/ONE，着色器输出 alpha=0）：填充 0.4、火花 3.5，谱面从暗红下面透出来。
          noiseBlocks.render(canvasfg, masks.disabled.canvas, masks.disabled.w, masks.disabled.h, timeChart, noiseBudget, masks.disabled.clip, [], {
            layer: 0,
          });
        }
        // 3) Active：完整效果（位移 compose + 像素化场景 + 粉红描边 + 5 环外发光）
        if (masks.active != null) {
          noiseBlocks.render(canvasfg, masks.active.canvas, masks.active.w, masks.active.h, timeChart, noiseBudget, masks.active.clip, noiseTouches);
          // 描边走 NEAREST（官方 edge RT 是 NEAREST 的 1/4 分辨率，1 格 = 4 屏幕像素，本来就是块状），
          // 外发光走 LINEAR（官方 glow RT 是唯一的 LINEAR，5 环台阶靠它糊成连续梯度）。
          // 之前两者都用 high 质量插值，1/2 分辨率的噪点被抹成短划线 —— 就是用户报的「粒子拉伸感」。
          ctxfg.globalCompositeOperation = 'source-over';
          ctxfg.globalAlpha = 1;
          ctxfg.imageSmoothingEnabled = true;
          ctxfg.imageSmoothingQuality = 'high';
          ctxfg.drawImage(noiseGlowOnlyCanvas, 0, 0, canvasfg.width, canvasfg.height);
          ctxfg.imageSmoothingEnabled = false;
          ctxfg.drawImage(noiseRimCanvas, 0, 0, canvasfg.width, canvasfg.height);
        }
        ctxfg.imageSmoothingEnabled = previousSmoothing;
        ctxfg.imageSmoothingQuality = previousQuality;
      }
    }
  }
  // 手指光环：官方把 hover 当独立合成层，整屏可见、跟随手指；噪域着色器的 _TouchPos 只负责
  // 把覆盖区提亮/泛红。所以这里放在噪域之后、HUD 之前，与噪域是否显示无关。
  noiseHoverTick();
  if (NOISE_HOVER_2D) drawNoiseHovers();
  ctxfg.fillStyle = '#fff';
  // 开头过渡动画
  if (false && timeIn.second < 3) {
    if (timeIn.second < 0.67) ctxfg.globalAlpha = tween.easeOutSine(timeIn.second * 1.5);
    else if (timeIn.second >= 2.5) ctxfg.globalAlpha = tween.easeOutSine(6 - timeIn.second * 2);
    ctxfg.textAlign = 'center';
    // 曲名、曲师、曲绘和谱师
    fillTextNode(tmps.name, wlen, hlen * 0.75, lineScale * 1.1, canvasfg.width - lineScale * 1.5);
    fillTextNode(tmps.artist, wlen, hlen * 0.75 + lineScale * 1.25, lineScale * 0.55, canvasfg.width - lineScale * 1.5);
    fillTextNode(tmps.illustrator, wlen, hlen * 1.25 + lineScale * 0.55, lineScale * 0.55, canvasfg.width - lineScale * 1.5);
    fillTextNode(tmps.charter, wlen, hlen * 1.25 + lineScale * 1.4, lineScale * 0.55, canvasfg.width - lineScale * 1.5);
    // 判定线(装饰用)
    ctxfg.globalAlpha = 1;
    ctxfg.setTransform(1, 0, 0, 1, wlen, hlen);
    const imgW = lineScale * 48 * (timeIn.second < 0.67 ? tween.easeInSine(timeIn.second * 1.5) : 1);
    const imgH = lineScale * 0.15; // 0.1333...
    if (timeIn.second >= 2.5) ctxfg.globalAlpha = tween.easeOutSine(6 - timeIn.second * 2);
    ctxfg.drawImage(lineColor.checked ? res.JudgeLineMP : res.JudgeLine, -imgW / 2, -imgH / 2, imgW, imgH);
  }
  // phire 的 HUD 淡入淡出：入场 ease-out cubic、出场 ease-in quadratic，上下两组各滑动 0.4 world（20% 屏高）
  const hudAnim = hudTransition();
  hudFadeAlpha = hudAnim.alpha;
  hudSlidePx = canvasfg.height * HUD_SLIDE_RATIO * hudAnim.slide;
  const hudS = (() => { const v = Number(renderParameters['hud.scale']); return Number.isFinite(v) && v > 0 ? v : 1; })();
  // 绘制分数和combo（上半屏：从上方滑入、向屏幕上方飞出）
  ctxfg.globalAlpha = 1;
  ctxfg.setTransform(1, 0, 0, 1, 0, -hudSlidePx);
  const scoreAlpha = hudA(hudAlpha('score'));
  if (tmps.showStat && scoreAlpha > 0.001) {
    ctxfg.globalAlpha = scoreAlpha;
    ctxfg.fillStyle = hudColor('score');
    const scoreFont = `${lineScale * hudS * renderParameters['hud.score.scale'] }px ${rpcFontFamily}`;
    // attachUI=score：绑定后位置/角度跟随判定线，锚点为右上角
    const scoreBound = beginHudTransform('score', canvasfg.width - lineScale * hudS * 0.65, lineScale * hudS * 0.527);
    ctxfg.font = scoreFont;
    ctxfg.textAlign = 'right';
    if (scoreBound) {
      ctxfg.textBaseline = 'top';
      ctxfg.fillText(stat.scoreStr, 0, 0);
      if (showAcc.checked) {
        ctxfg.font = `${lineScale * hudS * 0.72 }px ${rpcFontFamily}`;
        ctxfg.fillText(stat.accStr, 0, lineScale * hudS * 0.72);
      }
      ctxfg.textBaseline = 'alphabetic';
      ctxfg.resetTransform();
    } else {
      ctxfg.textBaseline = 'top';
      ctxfg.fillText(stat.scoreStr, canvasfg.width - lineScale * hudS * 0.65, lineScale * hudS * 0.527);
      ctxfg.textBaseline = 'alphabetic';
      if (showAcc.checked) {
        ctxfg.font = `${lineScale * hudS * 0.72 }px ${rpcFontFamily}`;
        ctxfg.fillText(stat.accStr, canvasfg.width - lineScale * hudS * 0.65, lineScale * hudS * 1.54);
      }
    }
  }
  ctxfg.textAlign = 'center';
  ctxfg.globalAlpha = hudA(hudAlpha('combonumber'));
  {
    const bound = beginHudTransform('combonumber', wlen, lineScale * hudS * 1.05);
    ctxfg.fillStyle = hudColor('combonumber');
    ctxfg.font = `${lineScale * hudS * renderParameters['hud.combo.scale'] }px ${rpcFontFamily}`;
    if (bound) {
      ctxfg.textBaseline = 'middle';
      ctxfg.fillText(tmps.combo, 0, 0);
      ctxfg.textBaseline = 'alphabetic';
      ctxfg.resetTransform();
    } else {
      ctxfg.textBaseline = 'middle';
      ctxfg.fillText(tmps.combo, wlen, lineScale * hudS * 1.05);
      ctxfg.textBaseline = 'alphabetic';
    }
  }
  ctxfg.globalAlpha = hudA(hudAlpha('combo'));
  {
    const bound = beginHudTransform('combo', wlen, lineScale * hudS * (renderParameters['hud.combo.labelY'] - 0.62));
    ctxfg.fillStyle = hudColor('combo');
    ctxfg.font = `${lineScale * hudS * renderParameters['hud.combo.labelScale'] }px ${rpcFontFamily}`;
    if (bound) {
      ctxfg.textBaseline = 'middle';
      ctxfg.fillText(tmps.combo2, 0, lineScale * hudS * 0.62);
      ctxfg.textBaseline = 'alphabetic';
      ctxfg.resetTransform();
    } else {
      ctxfg.fillText(tmps.combo2, wlen, lineScale * hudS * renderParameters['hud.combo.labelY']);
    }
  }

  // 绘制曲名和等级
  ctxfg.globalAlpha = 1;
  // 曲名/等级（下半屏：从下方滑入、向屏幕下方飞出）
  ctxfg.setTransform(1, 0, 0, 1, 0, hudSlidePx);
  // attachUI=level：绑定后跟随判定线（锚点右下角）
  ctxfg.textAlign = 'right';
  ctxfg.globalAlpha = hudA(hudAlpha('level'));
  ctxfg.fillStyle = hudColor('level');
  if (beginHudTransform('level', canvasfg.width - lineScale * hudS * 0.75, canvasfg.height - lineScale * hudS * 0.66)) {
    ctxfg.textBaseline = 'bottom';
    fillTextNode(tmps.level, 0, 0, lineScale * hudS * renderParameters['hud.difficulty.scale'] , wlen - lineScale);
    ctxfg.textBaseline = 'alphabetic';
    ctxfg.resetTransform();
  } else {
    fillTextNode(tmps.level, canvasfg.width - lineScale * hudS * 0.75, canvasfg.height - lineScale * hudS * 0.66, lineScale * hudS * renderParameters['hud.difficulty.scale'], wlen - lineScale);
  }
  // attachUI=name：绑定后跟随判定线（锚点左下角）
  ctxfg.textAlign = 'left';
  ctxfg.globalAlpha = hudA(hudAlpha('name'));
  ctxfg.fillStyle = hudColor('name');
  if (beginHudTransform('name', lineScale * hudS * 0.65, canvasfg.height - lineScale * hudS * 0.66)) {
    ctxfg.textBaseline = 'bottom';
    fillTextNode(tmps.name, 0, 0, lineScale * hudS * renderParameters['hud.title.scale'] , wlen - lineScale);
    ctxfg.textBaseline = 'alphabetic';
    ctxfg.resetTransform();
  } else {
    fillTextNode(tmps.name, lineScale * hudS * 0.65, canvasfg.height - lineScale * hudS * 0.66, lineScale * hudS * renderParameters['hud.title.scale'], wlen - lineScale);
  }
  ctxfg.resetTransform();
  // 绘制时间和帧率以及note打击数
  ctxfg.fillStyle = '#fff';
  if (timeIn.second < 0.67) ctxfg.globalAlpha = tween.easeOutSine(timeIn.second * 1.5);
  else ctxfg.globalAlpha = 1 - tween.easeOutSine(timeOut.second * 1.5);
  ctxfg.font = `${lineScale * 0.4}px ${rpcFontFamily}`;
  ctxfg.textAlign = 'left';
  if (tmps.showStat && showStat.checked) {
    ctxfg.textAlign = 'right';
    [stat.noteRank[6], stat.noteRank[7], stat.noteRank[5], stat.noteRank[4], stat.noteRank[1], stat.noteRank[3], stat.noteRank[2]].forEach((val, idx) => {
      const comboColor = ['#fe7b93', '#0ac3ff', 'lime', '#f0ed69', 'lime', '#0ac3ff', '#999'];
      ctxfg.fillStyle = comboColor[idx];
      ctxfg.fillText(val.toString(), canvasfg.width - lineScale * 0.05, canvasfg.height / 2 + lineScale * (idx - 2.8) * 0.5);
    });
    ctxfg.fillStyle = '#fff';
    ctxfg.textAlign = 'left';
    ctxfg.fillText(`DSP:  ${stat.curDispStr}`, lineScale * 0.05, canvasfg.height / 2 - lineScale * 0.15);
    ctxfg.fillText(`AVG:  ${stat.avgDispStr}`, lineScale * 0.05, canvasfg.height / 2 + lineScale * 0.35);
    ctxfg.textAlign = 'center';
    stat.combos.forEach((val, idx) => {
      const comboColor = ['#fff', '#0ac3ff', '#f0ed69', '#a0e9fd', '#fe4365'];
      ctxfg.fillStyle = comboColor[idx];
      ctxfg.fillText(val.toString(), lineScale * (idx + 0.55) * 1.1, canvasfg.height - lineScale * 0.1);
    });
  }
  if (timeIn.second >= 2.5 && timeIn.second < 3) ctxfg.globalAlpha = 1 - tween.easeOutSine(6 - timeIn.second * 2);
  else ctxfg.globalAlpha = 1 - tween.easeOutSine(timeOut.second * 1.5);
  if (timeIn.second >= 2.5) tmps.customForeDraw?.(ctxfg); // 自定义前景
  if (timeIn.second >= 2.5) main.filter?.(ctxfg, timeBgm, nowTimeMS / 1e3); // 滤镜处理
  if (checkFeedback.checked) hitFeedbackList.animate(); // 绘制打击特效0
  ctxfg.resetTransform();
  drawChartText();
  drawPauseButton();
  ctxfg.resetTransform();
}
const rpeTime = (value: number[], bpm: number): number => {
  const [bar = 0, beat = 0, division = 1] = value;
  const effectiveBpm = Number.isFinite(bpm) && bpm > 0 ? bpm : 88;
  return (bar * 4 + beat / Math.max(division, 1)) * 1.875 / effectiveBpm;
};
/** RPE 文本占位符：%P%=分数、%C%=连击、%A%=准确率（允许中间有空格） */
function replaceTextTokens(text: string): string {
  if (!text.includes('%')) return text;
  return text
    // %P% 后可跟一个数字偏移（%P%9000 = 分数 + 9000），%C%/%A% 同理
    .replace(/%\s*P\s*%\s*(-?\d+(?:\.\d+)?)?/gi, (_m, offset) => String(Math.round(stat.scoreNum + (offset == null ? 0 : Number(offset)))))
    .replace(/%\s*C\s*%\s*(-?\d+(?:\.\d+)?)?/gi, (_m, offset) => String(Math.round(stat.combo + (offset == null ? 0 : Number(offset)))))
    .replace(/%\s*A\s*%/gi, () => stat.accStr);
}

// phire core/tween.rs: impl Tweenable for String —— 逐字显示 / 倒放 / %P% 数值插值
function stringTween(x: string, y: string, t: number): string {
  if (x.includes('%P%') && y.includes('%P%')) {
    const xs = x.replace('%P%', '');
    const ys = y.replace('%P%', '');
    const xv = Number(xs) || 0;
    const yv = Number(ys) || 0;
    const value = xv + t * (yv - xv);
    return Number.isInteger(xv) && Number.isInteger(yv) ? value.toFixed(0) : value.toFixed(3);
  }
  if (x.length === 0 && y.length === 0) return '';
  if (y.length === 0) return stringTween(y, x, 1 - t);
  if (x.length === 0) return [...y].slice(0, Math.round(t * [...y].length)).join('');
  const xc = [...x];
  const yc = [...y];
  if (y.startsWith(x)) {
    // x 在 y 里：保留整个 x，再按进度补 y 多出来的字
    const take = Math.floor((yc.length - xc.length) * t) + xc.length;
    return x + yc.slice(xc.length, take).join('');
  }
  if (x.startsWith(y)) {
    // y 在 x 里：保留整个 y，再按 (1-t) 从 x 多出来的字里补
    const take = Math.round((xc.length - yc.length) * (1 - t)) + yc.length;
    return y + xc.slice(yc.length, take).join('');
  }
  if (x.includes('%P%')) return x.replace('%P%', '');
  return x;
}
/* ---------------- 谱面文字（RPE textEvents） ----------------
 * 与 phire 的关键帧语义一致（phire/src/parse/rpe.rs:289-317 parse_text_events +
 * phire/src/core/anim.rs:22-140）：每条事件在 startSeconds 写入 start 文本、endSeconds 写入 end 文本，
 * 之后一直保持最后一个关键帧的文本；文字可见性只由判定线 alpha 控制（phire/src/core/line.rs:353-370）。
 * 旧实现按 [start, start + lyric.duration] 时间窗显示，事件一结束文字就消失
 * （Introduction_2 里假难度 "SP Lv.14" 就是这样一闪而过）。
 */
interface ChartTextKeyframe {
  time: number;
  text: string;
  size: number;
  font: string | null;
  /** true = 保持文本不变（对应 phire 的 StaticTween(0)，也就是事件的 end 关键帧） */
  hold: boolean;
}
const chartTextKeyframes = new WeakMap<Renderer.JudgeLine, ChartTextKeyframe[]>();
function textKeyframesOf(line: Renderer.JudgeLine): ChartTextKeyframe[] {
  const cached = chartTextKeyframes.get(line);
  if (cached != null) return cached;
  const frames: ChartTextKeyframe[] = [];
  const first = line.textEvents[0];
  if (first != null) {
    const firstStart = first.startSeconds ?? rpeTime(first.startTime, line.bpm);
    // 首个事件不在 0 秒：补一个空关键帧，事件开始前不显示任何文字（phire 的 Keyframe::new(0.0, default, 0)）
    if (firstStart > 0) frames.push({ time: 0, text: '', size: first.size, font: first.font, hold: true });
  }
  for (const event of line.textEvents) {
    const start = event.startSeconds ?? rpeTime(event.startTime, line.bpm);
    const end = event.endSeconds ?? rpeTime(event.endTime, line.bpm);
    frames.push({ time: start, text: (event.start ?? '').trim(), size: event.size, font: event.font, hold: false });
    frames.push({ time: end, text: (event.end ?? '').trim(), size: event.size, font: event.font, hold: true });
  }
  frames.sort((a, b) => a.time - b.time);
  chartTextKeyframes.set(line, frames);
  return frames;
}
/** 当前时刻这条线要显示的文字：取最后一个 time<=timeChart 的关键帧，最后一帧之后保持不变 */
function chartTextAt(line: Renderer.JudgeLine): { text: string; size: number; font: string | null } | null {
  const frames = textKeyframesOf(line);
  if (frames.length === 0) return null;
  let cursor = -1;
  for (let i = 0; i < frames.length; i++) {
    if (frames[i].time <= timeChart) cursor = i;
    else break;
  }
  if (cursor < 0) return null;
  const current = frames[cursor];
  const next = frames[cursor + 1];
  if (next == null) return { text: current.text, size: current.size, font: current.font };
  const span = next.time - current.time;
  const t = span > 0 ? Math.max(0, Math.min(1, (timeChart - current.time) / span)) : 1;
  // start 关键帧按 stringTween 逐字 morph 到下一帧；end 关键帧（hold）保持文本不变
  const text = current.hold ? current.text : stringTween(current.text, next.text, t);
  return { text, size: current.size, font: current.font };
}
function drawChartText(): void {
  const active: { text: string; size: number; font: string | null; line: Renderer.JudgeLine }[] = [];
  for (const line of app.lines) {
    if (line.textEvents.length === 0) continue;
    if (!(line.alpha > 0.001)) continue; // 有文字事件的线只画文字，可见性完全由 alpha 控制
    const shown = chartTextAt(line);
    if (shown == null) continue;
    active.push({ ...shown, line });
  }
  if (active.length === 0) return;
  ctxfg.save();
  ctxfg.textAlign = 'center';
  ctxfg.textBaseline = 'middle'; // Phira 的谱面文字锚点是中心，canvas 默认基线会让字整体偏上
  for (const current of active) {
    // 文本颜色/大小跟随所属判定线（RPE colorEvents + scaleX/scaleYEvents，与 Phira 一致）
    const [sx, sy] = lineScaleOf(current.line);
    ctxfg.globalAlpha = Math.max(0, Math.min(1, current.line.alpha));
    ctxfg.setTransform(current.line.cosr, current.line.sinr, -current.line.sinr, current.line.cosr, current.line.offsetX, current.line.offsetY);
    ctxfg.fillStyle = rgbCss(current.line.color ?? [255, 255, 255]);
    // 字号：Phira 的谱面文字走 ui.text(...).size(1.)，而它的字号换算是 0.04 × 视口宽
    // （prpr src/ui/text.rs:95-97 get_scale = 0.04 * size * viewport_width），再乘所属判定线缩放
    // （line.rs:246 with_model(now_scale)）与 RPE 事件自带 size。
    // 旧实现用 app.lineScale（屏高 / 18.75）× 0.8，16:9 下只有 Phira 的约 0.6 倍，所以文字整体偏小。
    const fontSize = canvasfg.width * 0.04 * renderParameters['lyric.size'] * current.size * Math.sqrt(Math.abs(sx * sy));
    // 字体：事件写了 font 就用那个字体文件；否则用默认字体（phire 的 font_id=None）。
    // 不能无条件用"第一个注册的字体"，否则一套谱的字体把所有文本都串味了。
    const chartFont = current.font != null ? chartFontFamilies.get(current.font) ?? null : null;
    ctxfg.font = `${fontSize}px ${chartFont != null ? `"${chartFont}", ` : ''}${rpcFontFamily}`;
    // RPE anchor：贴图/文字锚点（0.5=居中）。只偏移纹理，不影响判定。
    const [ax, ay] = current.line.anchor ?? [0.5, 0.5];
    // RPE 的 anchor 是"对齐点"（phire 里是 draw_text_aligned 的 align），不是像素偏移
    const align: CanvasTextAlign = ax <= 0.25 ? 'left' : ax >= 0.75 ? 'right' : 'center';
    const baseline: CanvasTextBaseline = ay <= 0.25 ? 'top' : ay >= 0.75 ? 'bottom' : 'middle';
    ctxfg.textAlign = align;
    ctxfg.textBaseline = baseline;
    // 要画的文本已由 chartTextAt 按关键帧算好（stringTween 的逐字 morph 也在那里做，与 phire core/tween.rs 一致）
    const drawn = replaceTextTokens(current.text);
    if (drawn.length === 0) continue;
    // 多行折行（phire 用 .multiline()）：超过屏幕宽度时按字符折行，不再整体缩小
    const maxW = canvasfg.width * 0.92;
    const lines: string[] = [];
    {
      let line = '';
      for (const ch of drawn) {
        const test = line + ch;
        if (ctxfg.measureText(test).width > maxW && line.length > 0) {
          lines.push(line);
          line = ch;
        } else line = test;
      }
      lines.push(line);
    }
    const lineH = fontSize * 1.2;
    // baseline 决定第一行的起点（top 从 0 往下、bottom 从最后一行往上、middle 居中）
    let firstY = 0;
    if (baseline === 'middle') firstY = -((lines.length - 1) * lineH) / 2;
    else if (baseline === 'bottom') firstY = -((lines.length - 1) * lineH);
    for (let li = 0; li < lines.length; li++) ctxfg.fillText(lines[li], 0, firstY + li * lineH);
    ctxfg.textAlign = 'center';
    ctxfg.textBaseline = 'middle';
  }
  ctxfg.restore();
}
/* ---------------- 噪域 (PGS blockAreaList / 官谱噪域) ----------------
 * 与 Phira 的 prpr/src/noise_area.rs 同一套数学：区域按 appear/enable/disable/disappear
 * 生命周期显示与生效，可移动/缩放/旋转；isSubtract 区域做奇偶抵消；active 时区域内的按下被吞掉。
 */
interface NoisePoint { x: number; y: number }
interface NoisePose { center: NoisePoint; size: NoisePoint; angle: number }

/** 当前谱面是否为 RPE-Next（RPE 与官谱 PGS 的噪域缓动编号是两套表） */
function chartIsRpe(): boolean {
  const info = app.chart as unknown as { rpeVersion?: number; META?: { RPEVersion?: number } } | null;
  return Number(info?.rpeVersion ?? info?.META?.RPEVersion) > 0;
}
// 官谱 PGS（PhiraiAd prpr/src/noise_area.rs:91-135 的 ease_raw）：
// 0=Linear、1=OutSine、2=InSine、3=InOutSine、4=InQuad、5=OutQuad、6=InOutQuad、
// 7=InCubic、8=OutCubic、9=InOutCubic、10=InQuart、11=OutQuart、12=InOutQuart、13=Zero、14=One。
// 旧实现用 (type-1)//3+2 猜幂曲线，除 0/13/14 外全部错位；这里按原表逐项复刻，并保留"100 等分查表 + 线性插值"。
const noiseEasePgsRaw = (n: number, t: number): number => {
  const x = Math.min(1, Math.max(0, t));
  switch (n) {
    case 1: return 1 - Math.cos(x * Math.PI / 2);
    case 2: return Math.sin(x * Math.PI / 2);
    case 3: return (1 - Math.cos(Math.PI * x)) / 2;
    case 4: return x * x;
    case 5: return 1 - (1 - x) * (1 - x);
    case 6: return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
    case 7: return x * x * x;
    case 8: return 1 - Math.pow(1 - x, 3);
    case 9: return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    case 10: return x * x * x * x;
    case 11: return 1 - Math.pow(1 - x, 4);
    case 12: return x < 0.5 ? 8 * x * x * x * x : 1 - Math.pow(-2 * x + 2, 4) / 2;
    case 13: return 0;
    case 14: return 1;
    default: return x;
  }
};
const noiseEasePgs = (type: number, t01: number): number => {
  const t = Math.min(1, Math.max(0, t01)) * 100;
  const i = Math.min(100, Math.max(0, Math.floor(t)));
  const a = noiseEasePgsRaw(type, i / 100);
  return a + (noiseEasePgsRaw(type, Math.min(100, i + 1) / 100) - a) * (t - i);
};
const noiseEase = (type: number, t01: number): number => {
  // RPE 噪域事件的 easingType 与判定线同表（1..29，phira-docs-rpe/extend.md:49-81）
  if (chartIsRpe()) return rpeEase(type, t01);
  return noiseEasePgs(type, t01);
};
const noiseRatio = (t: number, a: number, b: number): number => (b <= a ? 1 : Math.min(1, Math.max(0, (t - a) / (b - a))));
const noiseWorld = (pt: NoisePoint, aspect: number): NoisePoint => ({ x: (pt.x - 0.5) * 10 * aspect, y: (pt.y - 0.5) * 10 });
const noiseRotate = (pt: NoisePoint, angle: number): NoisePoint => {
  const c = Math.cos(angle), sn = Math.sin(angle);
  return { x: c * pt.x - sn * pt.y, y: sn * pt.x + c * pt.y };
};
const noiseSafeDiv = (a: number, b: number): number => (Math.abs(b) < 1e-30 ? 1 : a / b);
const noiseNum = (v: unknown, fallback = 0): number => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
const noisePt = (v: unknown, fx = 0.5, fy = 0.5): NoisePoint => {
  const o = (v ?? {}) as { x?: unknown; y?: unknown };
  return { x: noiseNum(o.x, fx), y: noiseNum(o.y, fy) };
};

class NoiseArea {
  public topRight: NoisePoint;
  public bottomLeft: NoisePoint;
  public appearTime: number;
  public enableTime: number;
  public disableTime: number;
  public disappearTime: number;
  public isSubtract: boolean;
  /** 噪域所属层（RPE-Next noiseAreaLayers 的顺序下标；PGS 谱恒为 0） */
  public layer: number;
  public layerId: string;
  /** 激活区间（RPE-Next activeIntervals；官方 PGS 由 enable/disable 合成一段） */
  public intervals: { start: number; end: number; readyFlash: number }[];
  public rotateEvents: { anchor: NoisePoint; time: number; rotation: number; easeType: number }[];
  public moveEvents: { endPosition: NoisePoint; time: number; easeTypeX: number; easeTypeY: number }[];
  public scaleEvents: { anchor: NoisePoint; time: number; scale: NoisePoint; easeTypeX: number; easeTypeY: number }[];
  public constructor(raw: Record<string, unknown>) {
    this.topRight = noisePt(raw.topRightPercentage, 1, 1);
    this.bottomLeft = noisePt(raw.bottomLeftPercentage, 0, 0);
    this.appearTime = noiseNum(raw.appearTime, 0);
    // PGS 用 enable/disable 表达生效窗口，RPE-Next 用 activeIntervals —— 两者不是同一套字段。
    // 旧代码对缺失字段用 0 / Infinity 兜底再走 Math.max 链，RPE 谱（转换器只写 appearTime/disappearTime）
    // 的 disappearTime 会被吃成 Infinity：噪域永不消失、整曲常驻红色块。
    // 这里只有字段真实存在时才参与 max 链（对照 PhiraiAd noise_area.rs:199-201 的前置条件）。
    const rawEnable = Number(raw.enableTime);
    const rawDisable = Number(raw.disableTime);
    const rawDisappear = Number(raw.disappearTime);
    const hasEnable = Number.isFinite(rawEnable);
    const hasDisable = Number.isFinite(rawDisable);
    const hasDisappear = Number.isFinite(rawDisappear);
    this.enableTime = hasEnable ? Math.max(rawEnable, this.appearTime) : this.appearTime;
    this.disableTime = hasDisable
      ? Math.max(rawDisable, this.enableTime)
      : (hasDisappear ? Math.max(rawDisappear, this.enableTime) : Infinity);
    this.disappearTime = hasDisappear ? Math.max(rawDisappear, this.disableTime) : Infinity;
    this.isSubtract = raw.isSubtract === true || raw.isInvert === true;
    // RPE-Next 分层（转换器 rpe2json.ts 的 layerOf 写入 layer/layerId）：层间互不抵消，按层号独立叠加。
    this.layer = Number.isFinite(Number(raw.layer)) ? Number(raw.layer) : 0;
    this.layerId = typeof raw.layerId === 'string' ? raw.layerId : 'default';
    // RPE-Next：activeIntervals[{startTime, endTime, readyFlash}]（拍已在转换阶段换成秒）
    const rawIntervals = Array.isArray(raw.activeIntervals) ? raw.activeIntervals as Record<string, unknown>[] : [];
    if (rawIntervals.length > 0) {
      const mapped = rawIntervals
        .map(iv => {
          // 规格 §10：激活区间必须与生命周期求交集
          const start = Math.max(noiseNum(iv.startTime, this.appearTime), this.appearTime);
          const end = Math.min(noiseNum(iv.endTime, this.disappearTime), this.disappearTime);
          const flash = iv.readyFlash === true ? NOISE_READY_DURATION : (iv.readyFlash === false ? 0 : noiseNum(iv.readyFlash, NOISE_READY_DURATION));
          return { start, end, readyFlash: Math.max(0, flash) };
        })
        .filter(iv => Number.isFinite(iv.start) && Number.isFinite(iv.end) && iv.end >= iv.start)
        .sort((a, b) => a.start - b.start);
      // 起点相同的区间合并（结束取最大、预备闪烁取最大），零时长区间保留
      this.intervals = [];
      for (const iv of mapped) {
        const last = this.intervals[this.intervals.length - 1];
        if (last != null && Math.abs(last.start - iv.start) < 1e-6) {
          last.end = Math.max(last.end, iv.end);
          last.readyFlash = Math.max(last.readyFlash, iv.readyFlash);
        } else this.intervals.push({ start: iv.start, end: iv.end, readyFlash: iv.readyFlash });
      }
    } else if (this.disableTime > this.enableTime) {
      this.intervals = [{ start: this.enableTime, end: this.disableTime, readyFlash: NOISE_READY_DURATION }];
    } else {
      this.intervals = [];
    }
    const rot = Array.isArray(raw.rotateEvents) ? raw.rotateEvents : [];
    this.rotateEvents = rot.map((e: Record<string, unknown>) => ({
      anchor: noisePt(e.anchor), time: noiseNum(e.time), rotation: noiseNum(e.rotation), easeType: noiseNum(e.easeType)
    })).filter(e => Number.isFinite(e.time)).sort((a, b) => a.time - b.time);
    const mov = Array.isArray(raw.moveEvents) ? raw.moveEvents : [];
    this.moveEvents = mov.map((e: Record<string, unknown>) => ({
      endPosition: noisePt(e.endPosition), time: noiseNum(e.time), easeTypeX: noiseNum(e.easeTypeX), easeTypeY: noiseNum(e.easeTypeY)
    })).filter(e => Number.isFinite(e.time)).sort((a, b) => a.time - b.time);
    const scl = Array.isArray(raw.scaleEvents) ? raw.scaleEvents : [];
    this.scaleEvents = scl.map((e: Record<string, unknown>) => ({
      anchor: noisePt(e.anchor), time: noiseNum(e.time), scale: noisePt(e.scale, 1, 1), easeTypeX: noiseNum(e.easeTypeX), easeTypeY: noiseNum(e.easeTypeY)
    })).filter(e => Number.isFinite(e.time)).sort((a, b) => a.time - b.time);
  }
  public active(t: number): boolean {
    return this.intervals.some(iv => t >= iv.start && t < iv.end);
  }
  /** 预备闪烁（PhiraiAd: enable_time 前 0.5s；RPE 用每个区间的 readyFlash） */
  public ready(t: number): boolean {
    for (const iv of this.intervals) {
      if (iv.readyFlash > 0 && t >= iv.start - iv.readyFlash && t < iv.start) return true;
    }
    return false;
  }
  /** RPE-Next 阶段：hidden | disabled | ready（预备闪烁）| active */
  public phaseAt(t: number): 'hidden' | 'disabled' | 'ready' | 'active' {
    if (t < this.appearTime || t >= this.disappearTime) return 'hidden';
    if (this.active(t)) return 'active';
    if (this.ready(t)) return 'ready';
    return 'disabled';
  }
  public visible(t: number): boolean {
    return t >= this.appearTime && t < this.disappearTime;
  }
  public pose(t: number, aspect: number): NoisePose {
    const lo = noiseWorld(this.bottomLeft, aspect);
    const hi = noiseWorld(this.topRight, aspect);
    const base = { x: (lo.x + hi.x) / 2, y: (lo.y + hi.y) / 2 };
    let center = base;
    let scale = { x: 1, y: 1 };
    const firstScale = this.scaleEvents[0];
    if (firstScale) {
      scale = { x: firstScale.scale.x, y: firstScale.scale.y };
      for (let i = 0; i < this.scaleEvents.length; i++) {
        const e = this.scaleEvents[i];
        const next = this.scaleEvents[i + 1];
        if (!next) break;
        const r = noiseRatio(t, e.time, next.time);
        const done = t >= next.time;
        const v = {
          x: e.scale.x + (next.scale.x - e.scale.x) * (done ? 1 : noiseEase(e.easeTypeX, r)),
          y: e.scale.y + (next.scale.y - e.scale.y) * (done ? 1 : noiseEase(e.easeTypeY, r))
        };
        const anchor = noiseWorld(e.anchor, aspect);
        const rel = { x: noiseSafeDiv(v.x, e.scale.x), y: noiseSafeDiv(v.y, e.scale.y) };
        center = { x: anchor.x + (center.x - anchor.x) * rel.x, y: anchor.y + (center.y - anchor.y) * rel.y };
        scale = v;
        if (t < next.time) break;
      }
    }
    let angle = 0;
    const firstRot = this.rotateEvents[0];
    if (firstRot) {
      angle = firstRot.rotation;
      for (let i = 0; i < this.rotateEvents.length; i++) {
        const e = this.rotateEvents[i];
        const next = this.rotateEvents[i + 1];
        if (!next) break;
        const v = e.rotation + (next.rotation - e.rotation) * (t >= next.time ? 1 : noiseEase(e.easeType, noiseRatio(t, e.time, next.time)));
        const anchor = noiseWorld(e.anchor, aspect);
        const delta = noiseRotate({ x: center.x - anchor.x, y: center.y - anchor.y }, ((v - e.rotation) * Math.PI) / 180);
        center = { x: anchor.x + delta.x, y: anchor.y + delta.y };
        angle = v;
        if (t < next.time) break;
      }
    }
    const firstMove = this.moveEvents[0];
    if (firstMove) {
      let v = { x: firstMove.endPosition.x, y: firstMove.endPosition.y };
      for (let i = 0; i < this.moveEvents.length; i++) {
        const e = this.moveEvents[i];
        const next = this.moveEvents[i + 1];
        if (!next) break;
        const r = noiseRatio(t, e.time, next.time);
        const done = t >= next.time;
        v = {
          x: e.endPosition.x + (next.endPosition.x - e.endPosition.x) * (done ? 1 : noiseEase(e.easeTypeX, r)),
          y: e.endPosition.y + (next.endPosition.y - e.endPosition.y) * (done ? 1 : noiseEase(e.easeTypeY, r))
        };
        if (t < next.time) break;
      }
      const w = noiseWorld(v, aspect);
      center = { x: center.x + (w.x - base.x), y: center.y + (w.y - base.y) };
    }
    return { center, size: { x: Math.abs((hi.x - lo.x) * scale.x), y: Math.abs((hi.y - lo.y) * scale.y) }, angle: (angle * Math.PI) / 180 };
  }
  public contains(pt: NoisePoint, pose: NoisePose, adjusted: boolean): boolean {
    if (Math.abs(pose.size.x) < 1e-4 || Math.abs(pose.size.y) < 1e-4) return false;
    const d = noiseRotate({ x: pt.x - pose.center.x, y: pt.y - pose.center.y }, -pose.angle);
    const local = { x: d.x / pose.size.x, y: d.y / pose.size.y };
    const sign = this.isSubtract ? 1 : -1;
    const half = adjusted
      ? { x: 0.5 + Math.min(0.3 / Math.abs(pose.size.x), 0.25) * sign, y: 0.5 + Math.min(0.3 / Math.abs(pose.size.y), 0.25) * sign }
      : { x: 0.5, y: 0.5 };
    return Math.abs(local.x) <= half.x && Math.abs(local.y) <= half.y;
  }
}

let noiseAreas: NoiseArea[] = [];
/** noiseAreaOptions.ignoreTripleInversion：true = 退回奇偶(XOR)规则；缺省 false = 「恰好反转一次才反色」 */
let noiseIgnoreTripleInversion = false;

/** 从当前谱面重建噪域列表（谱面/练习重复体变化后调用） */
function rebuildNoiseAreas(): void {
  const chart = app.chart as unknown as { blockAreaList?: unknown[]; noiseAreaOptions?: Record<string, unknown> } | null;
  const raw = chart?.blockAreaList;
  noiseAreas = Array.isArray(raw) ? raw.map(area => new NoiseArea(area as Record<string, unknown>)) : [];
  // RPE-Next 噪域选项（rendered by 转换器 extras 透传）：官方 v3 转换器对老谱面会写 true 保持旧行为。
  noiseIgnoreTripleInversion = chart?.noiseAreaOptions?.ignoreTripleInversion === true;
}

/**
 * 画布像素坐标处是否被噪域吞掉。
 * RPE-Next 规格 §9.3/§9.4：
 *   - 层内：普通覆盖 ≥1 即有效；isInvert 恰好覆盖 1 次才反色，≥2 次不反色（三块叠一起 = 不反转）。
 *     noiseAreaOptions.ignoreTripleInversion = true 时退回旧版奇偶(XOR)规则。
 *   - 层间：互不抵消，按 noiseAreaLayers 顺序各自独立叠加，任意一层判定为覆盖即被吞。
 * 每个区域都算「严格包含」与「外扩 0.3 世界单位的容差包含」两次，两者都为覆盖才算（贴边不吞）。
 */
function noiseBlockedAt(x: number, y: number): boolean {
  if (renderParameters['noise.mechanic'] < 0.5) return false;
  if (noiseAreas.length === 0) return false;
  const w = canvasfg.width, h = canvasfg.height;
  if (!w || !h) return false;
  const aspect = w / h;
  const t = timeBgm; // 官谱：噪域用音乐时间
  const pt = { x: (x / w - 0.5) * 10 * aspect, y: (0.5 - y / h) * 10 };
  const zoneBlocked = (adjusted: boolean): boolean => {
    // 层号 → { 是否有普通覆盖, 反转覆盖次数 }
    const layers = new Map<number, { normal: boolean; invert: number }>();
    for (const area of noiseAreas) {
      if (!area.active(t)) continue;
      const pose = area.pose(t, aspect);
      if (!area.contains(pt, pose, adjusted)) continue;
      let rec = layers.get(area.layer);
      if (rec == null) {
        rec = { normal: false, invert: 0 };
        layers.set(area.layer, rec);
      }
      if (area.isSubtract) rec.invert++; else rec.normal = true;
    }
    for (const rec of layers.values()) {
      const inverted = noiseIgnoreTripleInversion ? rec.invert % 2 === 1 : rec.invert === 1;
      if (rec.normal !== inverted) return true;
    }
    return false;
  };
  return zoneBlocked(false) && zoneBlocked(true);
}

/**
 * 噪域绘制（照 PhiraiAd 提取出的官谱材质参数）：
 *   _FillColor #B63C3C / _FillOpacity 0.667  → 半透明红色填充
 *   _EdgeColor #FF5454 / _EdgeOpacity 0.8    → 更亮的红边（锯齿）
 *   _GlowColor #FF2D2D / 火花点阵             → 区域内随机红点，随时间重掷
 * 画在 1/8 分辨率画布上再关掉平滑放大，得到官谱那种硬边锯齿。
 */
/**
 * 噪域遮罩（对应 block shader 的 uMasks）：
 *   R = active compose：所有噪域先合成**一张并集**（isSubtract 用 destination-out 挖掉），
 *       相邻/重叠的噪域因此融合成一片，不再是各自一个框；
 *   G = edge：对并集做 1 格膨胀后减去并集 → 只在**整片外轮廓**上的一圈；
 *   B = glow：3 格膨胀减去 1 格膨胀 → 外侧一圈弱辉光；
 *   A = disabled（暂未使用）。
 *
 * 外轮廓的不规则锯齿：把并集按"逐行 / 逐列"随机偏移后再叠加（fray），
 * 相当于让边界一格一格地参差外扩，然后才做膨胀求环带。
 */
const hoverGlowSrc = document.createElement('canvas');
const hoverGlowAll = document.createElement('canvas');
const hoverGlowIn = document.createElement('canvas');
const hoverGlowOut = document.createElement('canvas');
// Active 的参差遮罩：既是 shader 的 uMasks.r，也是 hover 的 in/out 抠图与 render 的 clip。
// union/subtract 等中间画布按「阶段组」分池创建（active / ready / disabled 各一套）。
const noiseRaggedCanvas = document.createElement('canvas');
const noiseMaskCanvas = document.createElement('canvas');
const noiseRimCanvas = document.createElement('canvas');
const noiseGlowOnlyCanvas = document.createElement('canvas');
const noiseEdgeSourceCanvas = document.createElement('canvas');
const noiseRimDilateCanvas = document.createElement('canvas');
const noiseGlowCanvas = document.createElement('canvas');
const noiseGlowAltCanvas = document.createElement('canvas');
const noiseGlowBandCanvas = document.createElement('canvas');
const noiseGlowAccumCanvas = document.createElement('canvas');
// 遮罩分辨率：PhiraiAd 的 mask RT 是 native/8 + NEAREST，edge/glow 是 native/4 + LINEAR。
// 原版那种"粗块 + 撕裂"的轮廓就是 8 像素格子被位移场揉碎的结果，所以不能取太细。
// 逐像素 warp 只在 1/8 上做（省 4 倍 CPU，避免周期性掉帧），描边/发光在 2 倍分辨率
// （= native/4）上膨胀，1 格仍等于 4 屏幕像素，与官方 edge 同粗。
const NOISE_MASK_DIV = 8;
const NOISE_EDGE_SCALE = 2;
// PhiraiAd GlowMask 的 5 环权重（render.rs:1604，等比约 0.617 衰减）与材质里的透明度
// （materials.json 键 "5"：_EdgeOpacity 0.8 / _GlowIntensity 0.8，描边粉红、外发光红）
const NOISE_GLOW_WEIGHTS = [0.45856798, 0.28286123, 0.15658922, 0.07305908, 0.02494781];
const NOISE_EDGE_OPACITY = 0.8;
const NOISE_GLOW_OPACITY = 0.8;

function noisePrepare(target: HTMLCanvasElement, w: number, h: number): CanvasRenderingContext2D | null {
  if (target.width !== w || target.height !== h) {
    target.width = w;
    target.height = h;
  }
  const c = target.getContext('2d', { willReadFrequently: true });
  if (c == null) return null;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'source-over';
  c.clearRect(0, 0, w, h);
  return c;
}

/** 以 radius 个格子的邻域偏移重复绘制 ≈ 膨胀 */
function noiseDilate(dst: CanvasRenderingContext2D, src: HTMLCanvasElement, radius: number, w: number, h: number): void {
  for (let dx = -radius; dx <= radius; dx++) {
    for (let dy = -radius; dy <= radius; dy++) {
      if (dx * dx + dy * dy > radius * radius + radius) continue;
      dst.drawImage(src, dx, dy, w, h);
    }
  }
}

// 位移贴图（官方 _DisplaceMap = texture_30.png，256x256，Linear + Repeat）：
// BlockCompose_program_0.glsl 用它把遮罩揉出参差边缘——这是原版噪域「撕裂/粗糙」轮廓的唯一来源。
// 旧实现用逐像素随机二值抖动伪造，结果是规则的细锯齿（用户报的「边缘不是这样的」）。
let noiseDisplaceTex: { size: number; lum: Uint8Array } | null = null;
let noiseDisplaceLoading = false;
function loadNoiseDisplace(): void {
  if (noiseDisplaceTex != null || noiseDisplaceLoading) return;
  noiseDisplaceLoading = true;
  const img = new Image();
  img.onload = () => {
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const cx = c.getContext('2d', { willReadFrequently: true });
    if (cx == null) return;
    cx.drawImage(img, 0, 0);
    const d = cx.getImageData(0, 0, c.width, c.height).data;
    const lum = new Uint8Array(c.width * c.height);
    for (let i = 0; i < lum.length; i++) lum[i] = d[i * 4];
    noiseDisplaceTex = { size: c.width, lum };
  };
  img.onerror = () => { noiseDisplaceLoading = false; };
  img.src = NOISE_DISPLACE_SRC;
}

/** 双线性采样位移贴图（官方 wrap = Repeat） */
function sampleNoiseDisplace(u: number, v: number): number {
  const tex = noiseDisplaceTex;
  if (tex == null) return 0.5;
  const n = tex.size;
  const x = u * n;
  const y = v * n;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const wrap = (i: number): number => ((i % n) + n) % n;
  const xa = wrap(x0), xb = wrap(x0 + 1), ya = wrap(y0), yb = wrap(y0 + 1);
  const lum = tex.lum;
  const v00 = lum[ya * n + xa], v10 = lum[ya * n + xb];
  const v01 = lum[yb * n + xa], v11 = lum[yb * n + xb];
  const a = v00 + (v10 - v00) * fx;
  const b = v01 + (v11 - v01) * fx;
  return (a + (b - a) * fy) / 255;
}

let noiseMaskKey = '';
interface NoiseMaskGroup {
  /** uMasks 源：channel 由 buildNoiseGroup 决定（active/ready 用 R，disabled 用 A） */
  canvas: HTMLCanvasElement;
  /** 与 canvas 同尺寸的覆盖率剪影（render 的 clip 用） */
  clip: HTMLCanvasElement;
  w: number;
  h: number;
}
interface NoiseMaskSet {
  active: NoiseMaskGroup | null;
  ready: NoiseMaskGroup | null;
  disabled: NoiseMaskGroup | null;
  w: number;
  h: number;
}
let noiseMaskCache: NoiseMaskSet | null = null;
/** 15Hz 重建遮罩（画布合成 + 位移 warp + 膨胀 + getImageData 很贵，逐帧重建会掉帧） */
let noiseTrace = 'none';
function buildNoiseMaskCached(): NoiseMaskSet | null {
  const key = Math.floor(timeChart * 30) + '|' + canvasfg.width + 'x' + canvasfg.height + '|' + noiseAreas.length;
  if (key === noiseMaskKey) return noiseMaskCache;
  noiseMaskKey = key;
  noiseMaskCache = buildNoiseMask();
  noiseTrace = key + '|vis=' + noiseAreas.filter(a => a.visible(timeChart)).length + '|' + (noiseMaskCache == null ? 'null' : noiseMaskCache.w + 'x' + noiseMaskCache.h);
  return noiseMaskCache;
}

interface NoisePool {
  union: HTMLCanvasElement;
  subtract: HTMLCanvasElement;
  warp: HTMLCanvasElement;
  clip: HTMLCanvasElement;
  mask: HTMLCanvasElement;
}
const noisePool: Record<string, NoisePool> = {};
function noisePoolFor(name: string): NoisePool {
  let pool = noisePool[name];
  if (pool == null) {
    pool = {
      union: document.createElement('canvas'),
      subtract: document.createElement('canvas'),
      warp: document.createElement('canvas'),
      clip: document.createElement('canvas'),
      mask: name === 'active' ? noiseMaskCanvas : document.createElement('canvas')
    };
    noisePool[name] = pool;
  }
  return pool;
}

function noiseReadAlpha(canvas: HTMLCanvasElement, w: number, h: number): Uint8ClampedArray {
  const ctx = canvas.getContext('2d');
  return ctx == null ? new Uint8ClampedArray(w * h * 4) : ctx.getImageData(0, 0, w, h).data;
}

/**
 * 官方 BlockCompose_program_0.glsl:38-57：遮罩不是"抖动"出来的，而是把并集按 _DisplaceMap 的
 * **向量位移场**重采样后相减。位移幅度 0.1 UV（材质 6），这里逐像素 warp 出来。
 * 效果 = 边缘大幅撕裂/参差（原版观感）；旧实现按随机二值抖动，只会得到规则的细锯齿。
 */
function warpNoiseCoverage(base: Uint8ClampedArray, w: number, h: number, target: CanvasRenderingContext2D): Uint8ClampedArray {
  const image = target.createImageData(w, h);
  const data = image.data;
  if (noiseDisplaceTex == null) {
    // 贴图没就绪时先照抄（避免开机第一帧没有噪域）
    for (let i = 0; i < w * h; i++) data[i * 4 + 3] = base[i * 4 + 3];
    target.putImageData(image, 0, 0);
    return data;
  }
  // compose 用的时间/速度/方向：_BlockTime.x = time/20、_DisplaceSpeed = 2.59（材质 "6"）、dir = normalize(1,1)
  const bt = (timeBgm / 20) * 2.59;
  const dirX = 0.70710678, dirY = 0.70710678;
  const perpX = -dirY, perpY = dirX;
  // 材质 6（compose）的 _DisplaceMap_ST = (2.13, 1.02)、_DisplaceStrength = 0.1
  const stx = 2.13, sty = 1.02, strength = 0.1;
  for (let y = 0; y < h; y++) {
    const v = (y + 0.5) / h;
    for (let x = 0; x < w; x++) {
      const u = (x + 0.5) / w;
      const n1 = sampleNoiseDisplace(u * stx + dirX * bt, v * sty + dirY * bt) - 0.5;
      const n2 = sampleNoiseDisplace(u * stx + perpX * bt, v * sty + perpY * bt) - 0.5;
      const ox = (dirX * n1 + perpX * n2) * strength;
      const oy = (dirY * n1 + perpY * n2) * strength;
      // 位移后按最近邻取原始遮罩（官方 mask RT 是 NEAREST）
      let sx = Math.round((u + ox) * w - 0.5);
      let sy = Math.round((v + oy) * h - 0.5);
      if (sx < 0) sx = 0; else if (sx >= w) sx = w - 1;
      if (sy < 0) sy = 0; else if (sy >= h) sy = h - 1;
      data[(y * w + x) * 4 + 3] = base[(sy * w + sx) * 4 + 3];
    }
  }
  target.putImageData(image, 0, 0);
  return data;
}

/**
 * 把满足 phases 的噪域合成一张遮罩：normal 取并集、isSubtract 之间用 'xor' 叠成**奇偶**
 * （两块重叠 = 抵消），再与普通区域整体 'xor' —— 与 PhiraiAd blocked() 的 (a ^ b) && (c ^ d) 同构；
 * 旧实现用 destination-out 做集合差，双重反转时画面与判定对不上。
 *
 * 官方三态各有自己的遮罩：active 走位移 compose，ready 也合成但变体里不做位移，
 * disabled 由独立程序按 A 通道读（因此这里把覆盖率写进 alpha 而不是 R）。
 */
function buildNoiseGroup(name: string, phases: number[], w: number, h: number, aspect: number, warp: boolean, alphaChannel: boolean): NoiseMaskGroup | null {
  const pool = noisePoolFor(name);
  const union = noisePrepare(pool.union, w, h);
  const subtract = noisePrepare(pool.subtract, w, h);
  const maskCtx = noisePrepare(pool.mask, w, h);
  const clipCtx = noisePrepare(name === 'active' ? noiseRaggedCanvas : pool.clip, w, h);
  const warpCtx = noisePrepare(pool.warp, w, h);
  if (union == null || subtract == null || maskCtx == null || clipCtx == null || warpCtx == null) return null;

  const t = timeBgm; // 官谱：噪域用音乐时间
  let drawn = 0;
  let subtractDrawn = 0;
  for (const area of noiseAreas) {
    if (!area.visible(t)) continue;
    if (!phases.includes(noisePhase(area, t))) continue;
    const pose = area.pose(t, aspect);
    if (Math.abs(pose.size.x) < 1e-4 || Math.abs(pose.size.y) < 1e-4) continue;
    const fade = noiseFade(area, t);
    if (fade <= 0.01) continue;
    const rawW = (Math.abs(pose.size.x) / (10 * aspect)) * w;
    const rawH = (Math.abs(pose.size.y) / 10) * h;
    if (rawW < 0.3 || rawH < 0.3) continue;
    const pw = Math.max(2, rawW);
    const ph = Math.max(2, rawH);
    // 走谱面自己的映射（matX/matY），这样 setFlip 翻转时噪域会跟着谱面一起翻
    const px = (app.matX((pose.center.x / (10 * aspect)) + 0.5) / canvasfg.width) * w;
    const py = (app.matY(0.5 + pose.center.y / 10) / canvasfg.height) * h;
    const target = area.isSubtract ? subtract : union;
    target.globalCompositeOperation = area.isSubtract ? (subtractDrawn === 0 ? 'copy' : 'xor') : 'source-over';
    target.globalAlpha = fade;
    target.fillStyle = '#fff';
    target.save();
    target.translate(px, py);
    target.rotate(noiseAngleRadians(pose.angle));
    target.fillRect(-pw / 2, -ph / 2, pw, ph);
    target.restore();
    if (area.isSubtract) subtractDrawn++; else drawn++;
    if (drawn + subtractDrawn > 4000) break; // 极端谱面兜底
  }
  if (subtractDrawn > 0) {
    union.globalCompositeOperation = 'xor';
    union.globalAlpha = 1;
    union.drawImage(pool.subtract, 0, 0);
  }
  union.globalCompositeOperation = 'source-over';
  union.globalAlpha = 1;
  if (drawn === 0 && subtractDrawn === 0) return null;

  const basePixels = noiseReadAlpha(pool.union, w, h);
  const pixels = warp ? warpNoiseCoverage(basePixels, w, h, warpCtx) : basePixels;
  const clipImage = clipCtx.createImageData(w, h);
  for (let i = 0; i < w * h; i++) clipImage.data[i * 4 + 3] = pixels[i * 4 + 3];
  clipCtx.putImageData(clipImage, 0, 0);

  const maskImage = maskCtx.createImageData(w, h);
  for (let i = 0; i < maskImage.data.length; i += 4) {
    if (alphaChannel) {
      // disabled：官方 uLayer==0 分支读 uMasks.a（DisabledBlock_program_0）。
      // R 也写一份：canvas→WebGL 上传 alpha 的表现各浏览器不一致，shader 里取 max(r, a)。
      maskImage.data[i] = pixels[i + 3];
      maskImage.data[i + 3] = pixels[i + 3];
    } else {
      maskImage.data[i] = pixels[i + 3];
      maskImage.data[i + 3] = 255;
    }
  }
  maskCtx.putImageData(maskImage, 0, 0);
  return { canvas: pool.mask, clip: name === 'active' ? noiseRaggedCanvas : pool.clip, w, h };
}

/** Active 的外轮廓描边 + 5 环外发光（官方只对 active 做：render.rs:1597-1642） */
function buildNoiseEdgeGlow(w: number, h: number): void {
  // 官方 edge/glow RT = native/4（本实现里 = 遮罩的 2 倍分辨率）。
  // 逐像素 warp 已经在 1/8 分辨率做完，这里只把参差遮罩按 NEAREST 放大后在更高分辨率上膨胀，
  // 既能保住 4px 一格的描边粗细，又不用在 4 倍像素上重算位移场（旧实现掉帧的主因）。
  const ew = w * NOISE_EDGE_SCALE;
  const eh = h * NOISE_EDGE_SCALE;
  const edgeSource = noisePrepare(noiseEdgeSourceCanvas, ew, eh);
  if (edgeSource == null) return;
  // 放大时开双线性：参差遮罩是 1/8 native 的二值覆盖率，NEAREST 放大后描边就是
  // 4px 一格的硬台阶（用户报的「边缘锯齿化」）。平滑放大把台阶变成 1~2px 的灰度过渡，
  // 后面的膨胀/环带照旧按灰度算，描边粗细不变但轮廓变顺。
  edgeSource.imageSmoothingEnabled = true;
  edgeSource.imageSmoothingQuality = 'high';
  edgeSource.drawImage(noiseRaggedCanvas, 0, 0, ew, eh);

  // 2) 边框：对参差遮罩膨胀 1 格后减去自身
  const rimDilate = noisePrepare(noiseRimDilateCanvas, ew, eh);
  const rimCtx = noisePrepare(noiseRimCanvas, ew, eh);
  if (rimDilate == null || rimCtx == null) return;
  noiseDilate(rimDilate, noiseEdgeSourceCanvas, 1, ew, eh);
  const rimDilatePixels = noiseReadAlpha(noiseRimDilateCanvas, ew, eh);
  const solidPixels = noiseReadAlpha(noiseEdgeSourceCanvas, ew, eh);
  // 2b) 5 环外发光（PhiraiAd GlowMask_program_0.glsl:41-79 + render.rs:1604 的环权重）：
  //     每环把上一环再膨胀 1 格，环带 = 新环 - 旧环，只在遮罩外累加。
  const glow = new Float32Array(ew * eh);
  {
    // 环带（膨胀后 − 膨胀前）与权重累加全部交给合成器：'destination-out' 求差、'lighter' 叠加权重。
    // 旧实现每环都要 getImageData 一次（div=2 时一帧 8 次读回，掉到 60fps 以下），现在整段只读回 1 次。
    let glowFrom = noiseEdgeSourceCanvas;
    const bandCtx = noisePrepare(noiseGlowBandCanvas, ew, eh);
    const accumCtx = noisePrepare(noiseGlowAccumCanvas, ew, eh);
    if (bandCtx != null && accumCtx != null) {
      for (let ring = 0; ring < NOISE_GLOW_WEIGHTS.length; ring++) {
        const glowTarget = ring % 2 === 0 ? noiseGlowCanvas : noiseGlowAltCanvas;
        const glowCtx = noisePrepare(glowTarget, ew, eh);
        if (glowCtx == null) break;
        noiseDilate(glowCtx, glowFrom, 1, ew, eh);
        noisePrepare(noiseGlowBandCanvas, ew, eh);
        bandCtx.globalCompositeOperation = 'source-over';
        bandCtx.drawImage(glowTarget, 0, 0);
        bandCtx.globalCompositeOperation = 'destination-out';
        bandCtx.drawImage(glowFrom, 0, 0);
        bandCtx.globalCompositeOperation = 'source-over';
        accumCtx.globalCompositeOperation = 'lighter';
        accumCtx.globalAlpha = NOISE_GLOW_WEIGHTS[ring];
        accumCtx.drawImage(noiseGlowBandCanvas, 0, 0);
        accumCtx.globalAlpha = 1;
        accumCtx.globalCompositeOperation = 'source-over';
        glowFrom = glowTarget;
      }
      const glowPixels = noiseReadAlpha(noiseGlowAccumCanvas, ew, eh);
      for (let i = 0; i < ew * eh; i++) glow[i] = glowPixels[i * 4 + 3] / 255;
    }
  }

  // 3) 描边画布、外发光画布
  //    官方 edge 与 glow 是两张独立 RT、过滤方式也不同（edge NEAREST、glow LINEAR），
  //    合成一张的话要么描边被糊掉、要么外发光变成方块台阶，所以这里也分成两张。
  const rimImage = rimCtx.createImageData(ew, eh);
  const glowCtx = noisePrepare(noiseGlowOnlyCanvas, ew, eh);
  if (glowCtx == null) return;
  const glowImage = glowCtx.createImageData(ew, eh);
  for (let i = 0; i < rimImage.data.length; i += 4) {
    const ring = (rimDilatePixels[i + 3] - solidPixels[i + 3]) / 255;
    // 官方 EdgeMask 无阈值（EdgeMask_program_1.glsl:62-67 直接 max8 邻域减 compose），
    // 设阈值会把 1 texel（=4 屏幕像素）的细边整段吃掉。
    const edgeAlpha = ring * NOISE_EDGE_OPACITY;
    const glowAlpha = Math.min(1, glow[i >> 2]) * NOISE_GLOW_OPACITY;
    if (edgeAlpha > 0.002) {
      rimImage.data[i] = 255;
      rimImage.data[i + 1] = 84;
      rimImage.data[i + 2] = 84;
      rimImage.data[i + 3] = Math.round(Math.min(1, edgeAlpha) * 255);
    }
    if (glowAlpha > 0.002) {
      glowImage.data[i] = 255;
      glowImage.data[i + 1] = 46;
      glowImage.data[i + 2] = 46;
      glowImage.data[i + 3] = Math.round(Math.min(1, glowAlpha) * 255);
    }
  }
  rimCtx.putImageData(rimImage, 0, 0);
  glowCtx.putImageData(glowImage, 0, 0);
}

function buildNoiseMask(): NoiseMaskSet | null {
  if (!noiseHasVisible()) return null;
  loadNoiseDisplace();
  // 遮罩尺寸取偶数：shader 用 _EffectRT_TexelSize.zw*0.5 推逻辑分辨率，奇数会有半格偏移
  const w = Math.max(32, Math.ceil(canvasfg.width / NOISE_MASK_DIV) & ~1);
  const h = Math.max(18, Math.ceil(canvasfg.height / NOISE_MASK_DIV) & ~1);
  const aspect = canvasfg.width / canvasfg.height;
  // 三态各自一张遮罩（官方 render.rs:1392-1408 的 geometry[0..5] 也是这么分组的）：
  //   active 完整走位移 compose；ready 同样合成但渲染时不做位移、不画边框；
  //   disabled 不 warp（官方 DisabledBlock 自己在着色器里算位移），覆盖率写进 alpha。
  const active = buildNoiseGroup('active', [3], w, h, aspect, true, false);
  // ready 官方不做位移（render.rs:1571 只给 Active 传 noise RT），以前跟着 warp 会让呼吸块边缘乱抖。
  const ready = buildNoiseGroup('ready', [2], w, h, aspect, false, false);
  const disabled = buildNoiseGroup('disabled', [1, 4], w, h, aspect, false, true);
  if (active == null && ready == null && disabled == null) return null;
  if (active != null) buildNoiseEdgeGlow(w, h);
  return { active, ready, disabled, w, h };
}

/** 官谱 5 阶段（0=Hidden, 1=Disabled(前), 2=Ready, 3=Active, 4=Disabled(后)） */
const NOISE_READY_DURATION = 0.5; // disabledBlockReadyDuration / disabledBlockShowDuration，原版固定
function noisePhase(area: NoiseArea, t: number): 0 | 1 | 2 | 3 | 4 {
  switch (area.phaseAt(t)) {
    case 'hidden': return 0;
    case 'active': return 3;
    case 'ready': return 2;
    default: return t < (area.intervals[0]?.start ?? area.enableTime) ? 1 : 4;
  }
}

/** 噪域旋转角（弧度）→ 跟随谱面 matR 的符号（配合 setFlip 的镜像） */
function noiseAngleRadians(angleRadians: number): number {
  const perDegree = app.matR(1); // 每度对应的弧度（含符号）
  return angleRadians * (180 / Math.PI) * perDegree;
}

/** 官谱渐显（PhiraiAd noise_area.rs:247-256）：未激活/未预备且早于 enable 时，0.5s 内从 0 淡到 1 */
function noiseFade(area: NoiseArea, t: number): number {
  if (t < area.appearTime) return 0;
  if (area.active(t) || area.ready(t) || t >= area.enableTime) return 1;
  return Math.min(1, Math.max(0, (t - area.appearTime) / NOISE_READY_DURATION));
}

/** 噪域当前是否有可见区域（用于噪点渲染） */
function noiseHasVisible(): boolean {
  if (noiseAreas.length === 0) return false;
  const t = timeBgm; // 官谱：噪域用音乐时间
  for (const area of noiseAreas) if (area.visible(t)) return true;
  return false;
}

/** attachUI：找到挂到某个 HUD 元素上的判定线 */
function hudAnchor(name: string): Renderer.JudgeLine | null {
  for (const line of app.lines) if (line.attachUi === name) return line;
  return null;
}
/** attachUI：返回对应 HUD 元素的 alpha（未附加则为 1） */
/**
 * attachUI：按 phire `Chart::with_element` 把 HUD 元素挂到判定线上。
 *   M = T(线位置-屏幕中心) · R(绕元素锚点) · S(绕元素锚点)
 * 元素锚点 (px,py) 是它在【未绑定】时的画布位置，所以绑定时把原点搬到锚点再叠加线的位移/旋转/缩放。
 * 线位置用「相对画布中心」而不是绝对 px：RPE 里线坐标原点就是谱面中心，直接加绝对坐标会把元素推到右下角。
 */
/** attachUI 元素的基准位置：取该线第一次被渲染时的位置，之后只应用位移增量。
 *  用绝对坐标会把 HUD 元素搬到判定线所在的位置（考试谱里 score 线偏下，分数就跟着掉到屏幕中间），
 *  而 Phira 的语义是元素留在自己的 HUD 槽位上，跟着判定线「动」起来。 */
function beginHudTransform(name: string, px: number, py: number): boolean {
  const line = hudAnchor(name);
  if (line == null) return false;
  const cx = canvasfg.width / 2;
  const cy = canvasfg.height / 2;
  const rawX = Number.isFinite(line.offsetX) ? line.offsetX : cx;
  const rawY = Number.isFinite(line.offsetY) ? line.offsetY : cy;
  // phire Chart::with_element 直接吃「判定线当前位置」：translation = T(line.fetch_pos)，
  // 不再减「首帧基准」。之前用基准做相对位移，一旦基准是在线被事件推走之后才捕获的，
  // HUD 就会被整体推到右下角（重开谱面后尤其明显）。
  const followRaw = Number(renderParameters['hud.follow']);
  const followPos = Number.isFinite(followRaw) ? followRaw >= 0.5 : true;
  const dx = followPos ? rawX - cx : 0;
  const dy = followPos ? rawY - cy : 0;
  const sx = Number.isFinite(line.scaleX) && Math.abs(line.scaleX) > 1e-6 ? line.scaleX : 1;
  const sy = Number.isFinite(line.scaleY) && Math.abs(line.scaleY) > 1e-6 ? line.scaleY : 1;
  const rot = Number.isFinite(line.rotation) ? line.rotation : 0;
  ctxfg.translate(px + dx, py + dy);
  if (rot !== 0) ctxfg.rotate(rot);
  if (sx !== 1 || sy !== 1) ctxfg.scale(sx, sy);
  return true;
}

function hudAlpha(name: string): number {
  const line = hudAnchor(name);
  return line == null ? 1 : Math.max(0, Math.min(1, line.alpha));
}
/** attachUI：绑定线的颜色（line color / 染色事件）应用到 HUD 元素，未绑定用默认色 */
function hudColor(name: string, fallback = '#fff'): string {
  const line = hudAnchor(name);
  const c = line?.color as unknown as number[] | undefined;
  if (c == null || c.length < 3) return fallback;
  const r = c[0]; const g = c[1]; const b = c[2];
  if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b)) return fallback;
  return `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;
}
/** attachUI：绑定线的颜色（RGB 数组），供需要着色贴图的 HUD 元素使用 */
function hudColorRgb(name: string): number[] | null {
  const line = hudAnchor(name);
  const c = line?.color as unknown as number[] | undefined;
  if (c == null || c.length < 3) return null;
  const r = c[0]; const g = c[1]; const b = c[2];
  if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b)) return null;
  return [r, g, b];
}
/** 画布暂停键的命中区（canvasfg 后备像素），由 drawPauseButton 每帧刷新 */
const pauseButtonHit = { x: 0, y: 0, r: 0 };
/** 暂停键防误触双击窗口（毫秒）：单次点击先显示淡出圆圈，在圆圈淡化前再点一次才真正暂停 */
const PAUSE_ARM_MS = 1800;
let pauseArmUntil = 0;
function drawPauseButton() {
  // 这个画布上的暂停键就是玩家看到的唯一暂停键（用户要求用游戏自己的 HUD，
  // 而不是宿主页那套设计稿按钮）。宿主页的 .phiplay-hud-pause 已经在 app.css 里隐藏。

  const hudS = (() => { const v = Number(renderParameters['hud.scale']); return Number.isFinite(v) && v > 0 ? v : 1; })();
  const icon = app.lineScale * hudS * 0.66;
  const marginX = app.lineScale * hudS * 0.34;
  // 顶部进度条占 lineScale*0.15，先让出它，再加与左边相同的留白
  const marginY = app.lineScale * hudS * 0.15 + app.lineScale * hudS * 0.34;
  const barW = icon * 0.26;
  const barH = icon * 0.88;
  const gap = icon * 0.30;
  const paused = emitter.eq('pause');
  ctxfg.save();
  ctxfg.globalCompositeOperation = 'source-over';
  const baseAlpha = hudA(hudAlpha('pause'));
  ctxfg.globalAlpha = baseAlpha;
  // 与其它 HUD 元素一样跟随 attachUI 绑定线（phire 的 Pause 也吃 with_element），锚点取图标中心。
  // 没有绑定线时 beginHudTransform 返回 false 且不设置变换，必须自己搬到锚点；
  // 否则图标会被画在画布原点 (0,0)，表现为「暂停按钮跑到左上角、还被裁掉一半」。
  if (!beginHudTransform('pause', marginX + icon / 2, marginY + icon / 2)) ctxfg.translate(marginX + icon / 2, marginY + icon / 2);
  ctxfg.fillStyle = hudColor('pause');
  // 记下这个图标在画布后备像素里的位置，供输入层做命中判定（见 hitPauseButton）。
  const m = ctxfg.getTransform();
  pauseButtonHit.x = m.e;
  pauseButtonHit.y = m.f;
  pauseButtonHit.r = (Math.abs(m.a) * icon) / 2 + Math.abs(m.a) * icon * 0.35;
  if (paused) {
    pauseArmUntil = 0;
    ctxfg.beginPath();
    ctxfg.moveTo(-icon * 0.16, -barH / 2);
    ctxfg.lineTo(-icon * 0.16, barH / 2);
    ctxfg.lineTo(icon * 0.30, 0);
    ctxfg.closePath();
    ctxfg.fill();
  } else {
    ctxfg.fillRect(-gap / 2 - barW, -barH / 2, barW, barH);
    ctxfg.fillRect(gap / 2, -barH / 2, barW, barH);
    // 单次点击后的防误触确认圆圈：随剩余时间平滑淡出，淡化前再按一次触发暂停
    if (pauseArmUntil > 0) {
      const remain = (pauseArmUntil - performance.now()) / PAUSE_ARM_MS;
      if (remain > 0) {
        const ringR = icon * (0.78 + (1 - remain) * 0.14);
        ctxfg.save();
        ctxfg.globalAlpha = baseAlpha * Math.min(1, remain * 1.15);
        ctxfg.strokeStyle = hudColor('pause');
        ctxfg.lineWidth = Math.max(2, icon * 0.085);
        ctxfg.beginPath();
        ctxfg.arc(0, 0, ringR, 0, Math.PI * 2);
        ctxfg.stroke();
        ctxfg.restore();
      } else {
        pauseArmUntil = 0;
      }
    }
  }
  ctxfg.restore();
}
/**
 * 画布上的暂停键是玩家唯一能看到的暂停入口（宿主页那个设计稿按钮已隐藏），
 * 双击确认防误触：第一次点击显示淡出圆圈，在圆圈淡化前再点一次才暂停。
 */
function hitPauseButton(x: number, y: number): boolean {
  if (pauseButtonHit.r <= 0) return false;
  const dx = x - pauseButtonHit.x;
  const dy = y - pauseButtonHit.y;
  if (dx * dx + dy * dy > pauseButtonHit.r * pauseButtonHit.r) return false;
  if (emitter.eq('play')) {
    const now = performance.now();
    if (now < pauseArmUntil) {
      pauseArmUntil = 0;
      void mainPause();
    } else {
      pauseArmUntil = now + PAUSE_ARM_MS;
    }
  } else if (emitter.eq('pause')) {
    pauseArmUntil = 0;
    void mainPlay();
  }
  return true;
}
// 旧实现用异步的 imgShader（CPU 逐像素 getImageData/putImageData）生成着色图，未就绪时先画原图：
// enchanted love 里「图形总是闪白」就是这里 —— 每个新颜色第一次出现时会画出 1-2 帧未着色的白色贴图。
// 改为离屏画布同步着色（multiply 填色 + destination-in 还原 alpha），结果按量化颜色缓存在 LRU 里，
// 既不会闪白，也省掉了整幅图的 getImageData/putImageData 开销（走的是 canvas 合成器）。
const lineTintCache = new Map<object, Map<string, HTMLCanvasElement>>();
/** 被淘汰/未缓存的着色画布留一张备用，下一帧换色时直接复用，避免每次颜色变化都新分配一块大画布 */
const lineTintSpare = new Map<object, HTMLCanvasElement>();
/** 每张贴图最多缓存几种颜色（颜色事件按帧插值时颜色会连续变化，必须限制张数） */
const LINE_TINT_MAX_COLORS = 12;
/** 着色位图总预算，超出后淘汰最旧的颜色 */
const LINE_TINT_MAX_BYTES = 48 * 1024 * 1024;
/** 着色分辨率上限：贴图原始像素可能远超显示尺寸（stairway.png 9612x3692 一张 = 142MB） */
const LINE_TINT_MAX_SIDE = 2048;
let lineTintBytes = 0;
function tintLineImage(base: CanvasImageSource & { width: number; height: number }, rgb: number[], targetLong = 0): CanvasImageSource {
  if (rgb[0] >= 254 && rgb[1] >= 254 && rgb[2] >= 254) return base; // 默认白色不额外处理
  // 量化步长 8（原来是 16）：16 级会把谱面写的 24 量化成 32，
  // 于是 enchanted love 开场「遮罩方块」比背景（24）亮一档，看起来像背景被压暗了两次。
  // 注意 255 量化后可能变 256（非法颜色会让 fillStyle 静默沿用上一个颜色），因此夹回 255。
  const key = rgb.map(v => Math.min(255, Math.round(Math.max(0, Math.min(255, v)) / 8) * 8)).join(',');
  // 按「屏幕上的绘制尺寸」着色，而不是贴图原始像素：mask/整屏图动辄 6000x4000、9612x3692，
  // 按原图着色等于每帧分配上百 MB 的 canvas（一次 100ms+ 的卡顿就是这么来的），而实际显示不到 2000px。
  const longBase = Math.max(base.width, base.height);
  const wanted = Math.min(LINE_TINT_MAX_SIDE, Math.max(64, Math.ceil(Math.max(targetLong, 1) / 128) * 128));
  const side = Math.min(longBase, wanted);
  const scale = side / longBase;
  const cw = Math.max(1, Math.round(base.width * scale));
  const ch = Math.max(1, Math.round(base.height * scale));
  const cacheKey = cw === base.width && ch === base.height ? key : `${key}@${cw}x${ch}`;
  let byColor = lineTintCache.get(base);
  if (byColor == null) {
    byColor = new Map();
    lineTintCache.set(base, byColor);
  }
  const cached = byColor.get(cacheKey);
  if (cached != null) return cached;
  let canvas = lineTintSpare.get(base);
  if (canvas == null || canvas.width !== cw || canvas.height !== ch) {
    canvas = document.createElement('canvas');
    canvas.width = cw;
    canvas.height = ch;
  } else {
    lineTintSpare.delete(base);
  }
  const ctx = canvas.getContext('2d');
  if (ctx == null) return base;
  ctx.clearRect(0, 0, cw, ch);
  ctx.drawImage(base, 0, 0, cw, ch);
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = `rgb(${key})`;
  ctx.fillRect(0, 0, cw, ch);
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(base, 0, 0, cw, ch);
  ctx.globalCompositeOperation = 'source-over';
  const bytes = cw * ch * 4;
  while (byColor.size > 0 && (byColor.size >= LINE_TINT_MAX_COLORS || lineTintBytes + bytes > LINE_TINT_MAX_BYTES)) {
    const oldestKey = byColor.keys().next().value as string | undefined;
    if (oldestKey == null) break;
    const victim = byColor.get(oldestKey);
    byColor.delete(oldestKey);
    if (victim != null) {
      lineTintBytes -= victim.width * victim.height * 4;
      if (victim !== canvas) lineTintSpare.set(base, victim); // 留作下一帧的绘制目标
    }
  }
  if (lineTintBytes + bytes <= LINE_TINT_MAX_BYTES) {
    byColor.set(cacheKey, canvas);
    lineTintBytes += bytes;
  } else {
    lineTintSpare.set(base, canvas); // 预算不够时照样画这一帧，只是不缓存（绝不退回未着色的原图）
  }
  return canvas;
}
/**
 * 大贴图降采样（只缩位图，逻辑尺寸 line.imageW/imageH 保持原值，绘制时再拉伸回去）。
 * enchanted love 里 stairway.png 9612x3692、mask_*.png 6000x4000：单张位图 96~142MB，
 * 上传成 GPU 纹理后填充率与显存都会爆掉（实测同一帧只有几 fps）。
 */
const LINE_TEXTURE_MAX_SIDE = 2048;
async function capLineTexture(img: ImageBitmap): Promise<ImageBitmap> {
  const long = Math.max(img.width, img.height);
  if (long <= LINE_TEXTURE_MAX_SIDE) return img;
  const scale = LINE_TEXTURE_MAX_SIDE / long;
  const cw = Math.max(1, Math.round(img.width * scale));
  const ch = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d');
  if (ctx == null) return img;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, cw, ch);
  return await createImageBitmap(canvas);
}
const rgbCss = (rgb: number[]): string => `rgb(${Math.round(rgb[0])}, ${Math.round(rgb[1])}, ${Math.round(rgb[2])})`;
// RPE/Phigros 都用 scaleX=0 表达「压扁/隐藏这条线」，phire 直接把 0 乘进模型矩阵（core/line.rs with_model），
// 而这里之前把 0 兜底成 1：Introduction_2 开场那几条 scaleX=0、scaleY=4 的线因此被画成满宽 854px 的粗灰带。
const lineScaleOf = (line: Renderer.JudgeLine): [number, number] => [
  Number.isFinite(line.scaleX) ? line.scaleX : 1,
  Number.isFinite(line.scaleY) ? line.scaleY : 1
];
// 判定线函数，undefined/0:默认,1:非,2:恒成立
interface LineControlValues { alpha: number; pos: number; size: number; skew: number; y: number }
/** RPE 判定线贴图控制曲线（alphaControl / posControl / sizeControl / skewControl / yControl） */
// RPE 缓动表：phire/prpr 的 RPE_TWEEN_MAP 是 [TweenId; 30]，直接用 easingType 当下标
// （索引 0/1 = Linear、2 = SineOut、3 = SineIn、4 = QuadOut…29 = ElasticInOut，对照 phira-docs-rpe/extend.md:49-81）。
// 旧实现整体错位了一位（case 3 给的是 SineOut，但下标 3 应是 SineIn），这里按原表重写。

function lineControlValues(line: Renderer.JudgeLine, x: number): LineControlValues {
  const raw = line as unknown as Record<string, Record<string, unknown>[] | undefined>;
  // phire 的 AnimFloat 是【关键帧插值】，不是阶梯采样（阶梯会让 pos/size 在区间末尾"突然跳变"）
  const sample = (points: Record<string, unknown>[] | undefined, key: string, fallback: number): number => {
    if (points == null || points.length === 0) return fallback;
    let prevX = -Infinity;
    let prevV = fallback;
    for (const point of points) {
      const px = Number(point.x);
      const pv = Number(point[key]);
      if (!Number.isFinite(px) || !Number.isFinite(pv)) continue;
      if (px <= x) { prevX = px; prevV = pv; continue; }
      // x 落在 prevX..px 之间 -> 按起始关键帧的 easing 插值
      const span = px - prevX;
      const t = span > 1e-9 ? Math.min(1, Math.max(0, (x - prevX) / span)) : 1;
      return prevV + (pv - prevV) * rpeEase(Number(point.easing), t);
    }
    return prevV;
  };
  return {
    alpha: sample(raw.alphaControl, 'alpha', 1),
    pos: sample(raw.posControl, 'pos', 1),
    size: sample(raw.sizeControl, 'size', 1),
    skew: sample(raw.skewControl, 'skew', 0),
    y: sample(raw.yControl, 'y', 1)
  };
}

// 转换器（re/extends-main/src/pec/rpe2json.ts）会把原始的 META.RPEVersion 写进 chart.rpeVersion；
// 旧实现读 app.chart.META.RPEVersion，但转换后的谱面已经没有 META，于是永远判成 PEC 谱。
function isRpeChartNow(): boolean {
  const info = (app.chart as unknown as { rpeVersion?: number; META?: { RPEVersion?: number } } | null);
  return Number(info?.rpeVersion ?? info?.META?.RPEVersion) > 0;
}

// 每条判定线最近一帧画出的厚度（画布像素）。Hold 的条身要按「判定线宽度」裁切：
// Phira 里判定线画在音符之后（prpr/src/core/line.rs 与 note.rs 的绘制顺序），
// 条身靠近线的那一截会被线身盖住，看起来就是「在线宽上边缘截断」。
const lineThicknessPx = new WeakMap<object, number>();
function drawLine(bool: number, lineScale: number) {
    const tw = 1 - tween.easeOutSine(timeOut.second * 1.5);
  // RPE 谱的普通判定线长度取 phire 的 line_length 语义，PEC 谱保持原来的半屏宽。
  // 转换器（re/extends-main/src/pec/rpe2json.ts）会把原始的 META.RPEVersion 写进 chart.rpeVersion；
  // 旧实现读 app.chart.META.RPEVersion，但转换后的谱面已经没有 META，于是永远判成 PEC 谱。
  const isRpeChart = isRpeChartNow();
  for (const line of app.linesReversed) {
    // attachUI 的线只是 HUD 锚点，不画线身（与 Phira 的 order 过滤一致）
    if (line.attachUi != null) continue;
    // phire: alpha 为 0 的线直接跳过（core/line.rs:311-314 的 parse_alpha(...) == 0.0 早退）
    if (!(line.alpha > 0.001)) continue;
    if (line.textEvents.length === 0 && bool ^ Number(line.imageD) && timeOut.second < 0.67) {
      ctxfg.globalAlpha = line.alpha;
      ctxfg.setTransform(line.cosr * tw, line.sinr, -line.sinr * tw, line.cosr, app.wlen + (line.offsetX - app.wlen) * tw, line.offsetY); // Hiahiah
      const ctrl = lineControlValues(line, 0);
      const [sx, sy] = lineScaleOf(line);
      const isGifLine = ((line as unknown as { imageGifKey?: string | null }).imageGifKey ?? null) != null;
      // RPE 的 GIF 线：1 贴图像素 = 1 个 RPE 坐标单位（横向 ±675），与 Phigros 的 line.csv 尺度无关。
      // 用 line.csv 的 Scale/Aspect 会重复计入 scaleX/scaleY（考试谱里 scale=4 被算了两遍，放大 16 倍）。
      const imgS = isGifLine
        ? canvasfg.width / 1350
        : (line.imageU ? lineScale * 18.75 : canvasfg.height) * line.imageS / 1080;
      const imgW = imgS * line.imageW * (isGifLine ? 1 : line.imageA) * Math.abs(sx) * (ctrl.size || 1);
      const imgH = imgS * line.imageH * Math.abs(sy) * (ctrl.size || 1);
      ctxfg.globalAlpha = Math.max(0, Math.min(1, ctxfg.globalAlpha * (ctrl.alpha === 0 ? 0 : ctrl.alpha)));
      // phire: 只有标准判定线（line.png）才用通关状态色（AP/FC 染色）。
      // 这个谱把音符皮肤图（cl2.png/hd.png/dr.png…）当判定线贴图用，若也套 AP 金色就会整屏发黄。
      const lineTextureName = (line as unknown as { texture?: string | null }).texture ?? null;
      const isPlainLineTexture = lineTextureName == null || /^line\.png$/i.test(lineTextureName);
      const useIndicator = isPlainLineTexture && line.imageC && lineColor.checked && line.colorEvents.length === 0;
      const baseImage = line.imageL[useIndicator ? stat.lineStatus : 0] ?? line.imageL[0];
      // phire: texture == "line.png" 的线是程序化线（parse/rpe.rs:688 -> JudgeLineKind::Normal），
      // 由 core/line.rs:295-305 的 draw_line(-len, 0, len, 0, thickness) 画出：
      //   len       = info.line_length（Phigros 6.0，映射为半个屏幕宽）
      //   thickness = 0.0150 / aspect（约屏幕高的 0.75%）
      // 线自身的 scale 会乘进长度/厚度。之前我们给这条线画 1920x3 的贴图，长度变成 200px 左右、厚度也不对。
      if (isPlainLineTexture && !isGifLine) {
        // phire core/line.rs:288-306：普通线（line.png）的长度来自 info.line_length，
        // 只有当 line_reference_y_axis 为真时才再除以 aspect。而 phire 的 RPE 解析走的是
        // ChartSettings::default()（src/parse/rpe.rs:874），该结构的 line_reference_y_axis 是
        // derive(Default) 的 false（src/core/chart.rs:20-24），只有 pgr 解析才显式设为 true
        // （src/parse/pgr.rs:323-326）。所以 RPE 谱的普通线是：
        //   len       = info.line_length（RPE 时已乘 4000/1350/6，info.yml 默认 6.0 ⇒ 2.963 世界单位）
        //   thickness = 0.0100 世界单位
        // 世界单位 = 屏幕宽/2，因此长度不除 aspect、厚度只看屏宽（不看屏高）。
        // Introduction_2 结尾用大量短判定线拼出 “[Welcome]”，按错的（除 aspect）公式画出来笔画会断开。
        // 长度：Phira 的 line_length 默认 6.0（prpr/src/info.rs:81），并且不区分谱面格式：
        // prpr/src/core/line.rs:251 直接 `let len = res.info.line_length;`。
        // phire 只对 RPE 谱额外乘 4000/1350/6（phire/src/scene/game.rs:586-588），
        // 所以两种谱面最终都是「lineLength 个世界单位」，而 1 世界单位 = 屏宽/2：
        //   RPE：6 * 4000/1350/6 = 2.963 世界单位 ⇒ 半长 1.48W
        //   PEC：6 世界单位 ⇒ 半长 3W
        // 旧实现给 PEC 谱写死 0.5W（正好一个屏幕宽），看起来就像「判定线只有屏幕那么长」。
        const lineLengthWorld = chartLineLength * (isRpeChart ? 4000 / 1350 / 6 : 1);
        const halfLen = lineLengthWorld * (canvasfg.width * 0.5) * Math.abs(sx);
        // prpr core/line.rs:239 / :252：线厚基准是 0.01 世界单位（= 屏宽的 0.5%），
        // 但只要该线自己的 scaleY 不等于 1（被拉伸/压扁过），Phira 会把基准降到 0.0076（≈ 屏宽的 0.38%）。
        // 之前我们一律用 0.005×W，被缩放过的线会比 Phira 粗约 31%，看起来"有点小宽"。
        const lineScaled = Math.abs(Math.abs(sy) - 1) > 1e-4;
        const thick = canvasfg.width * (lineScaled ? 0.0038 : 0.005) * Math.abs(sy);
        // Hold 要按「判定线的宽度」裁切条身（判定线盖住条身靠近线的那一截），
        // 所以把每条线实际画出的厚度记下来，drawHold 里用它算裁剪半平面。
        lineThicknessPx.set(line, thick);
        if (halfLen > 0.01 && thick > 0.01) {
          // prpr core/line.rs:248-252：普通线颜色是 `color.now_opt().unwrap_or(res.judge_line_color)`，
          // 也就是"没有颜色事件时用 AP/FC 判定线指示器色"。指示器本身在
          // scene/game.rs:1029 按 miss/bad 计数在 color_perfect()（金）与默认色之间切换。
          // 旧实现这条分支只写死 line.color（白），于是 AP/FC 指示器对普通线永远不生效。
          let c: number[] = line.color != null ? [...line.color] : [255, 255, 255];
          if (useIndicator) {
            const status = stat.lineStatus;
            if (status === 1) c = [255, 255, 169]; // 全 Perfect（AP）：金
            else if (status === 3) c = [162, 238, 255]; // 已有 Good（FC）：青
          }
          ctxfg.fillStyle = `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
          // 普通判定线是**直角**线段：Phigros 里 enchanted love 那种「圆角」外观是谱师
          // 用「直角线 + 头尾各一个圆点（单独的音符/短线）」拼出来的，不是线本身带圆角。
          // 之前把它画成胶囊（roundRect）是偷懒，整条线两端多出半圆，和圆点叠在一起就成了哑铃。
          ctxfg.fillRect(-halfLen, -thick / 2, halfLen * 2, thick);
        }
        // 这里没有 save() 过，不能 restore()；也要用 continue 而不是 return（否则整条线的循环会中断）。
        continue;
      }
      const gifImage = (line as unknown as { imageGif?: HTMLImageElement | null }).imageGif;
      lineThicknessPx.set(line, Math.abs(imgH));
      ctxfg.save();
      // RPE 的 anchor 是贴图的「对齐点」：phire core/line.rs:282-351 用 position = -size*anchor 摆放，
      // anchor=[0.5,0.5] 即居中（旧实现写死）。大考试这类谱把整张图用 [1,1]/[0,1] 对齐到线的角上，
      // 忽略 anchor 会让贴图整体偏移半张图。
      const [anchX, anchY] = (line as unknown as { anchor?: [number, number] }).anchor ?? [0.5, 0.5];
      // phire core/line.rs:317-327：贴图的左上角在 (-w*ax, -h*ay)（世界 y 向上），放进 canvas（y 向下）后
      // 顶边 = (ay-1)*h，即 y 偏移是 (ay-0.5)*h；x 方向与 canvas 同向，仍是 (0.5-ax)*w。
      ctxfg.translate((ctrl.pos - 1) * imgW / 2 + (0.5 - anchX) * imgW, (ctrl.y - 1) * imgH / 2 + (anchY - 0.5) * imgH);
      if (sx < 0 || sy < 0) ctxfg.scale(sx < 0 ? -1 : 1, sy < 0 ? -1 : 1);
      if (ctrl.skew !== 0) ctxfg.transform(1, 0, ctrl.skew, 1, 0, 0);
      const gifKey = (line as unknown as { imageGifKey?: string | null }).imageGifKey ?? null;
      const frameSet = gifKey == null ? null : gifFrames.get(gifKey) ?? gifFrames.get(splitPath(gifKey).name) ?? null;
      if (frameSet != null && frameSet.frames.length > 0) {
        // gifEvents：start/end 是播放速率倍率，按音乐时间采样（默认 1）
        const events = (line as unknown as { gifEvents?: { startSeconds: number; endSeconds: number; start: number; end: number }[] }).gifEvents;
        let rate = 1;
        if (events != null && events.length > 0) {
          const t = timeBgm;
          for (const evt of events) {
            if (t >= evt.endSeconds) rate = evt.end;
            else if (t <= evt.startSeconds) { rate = evt.start; break; }
            else {
              const k = (t - evt.startSeconds) / Math.max(1e-6, evt.endSeconds - evt.startSeconds);
              rate = evt.start + (evt.end - evt.start) * k;
              break;
            }
          }
        }
        const nowMs = performance.now();
        const last = gifLastMs.get(gifKey!) ?? nowMs;
        const dt = Math.min(0.25, Math.max(0, (nowMs - last) / 1000));
        gifLastMs.set(gifKey!, nowMs);
        // 以「播放时长」累积，rate 由 gifEvents 决定；再按每帧停留时间挑帧
        const total = frameSet.duration;
        let played = (gifProgress.get(gifKey!) ?? 0) + dt * rate;
        played = total > 0 ? played % total : 0;
        gifProgress.set(gifKey!, played);
        let acc = 0;
        let index = frameSet.frames.length - 1;
        for (let i = 0; i < frameSet.frames.length; i++) {
          acc += frameSet.delay[i] ?? 0.1;
          if (played < acc) { index = i; break; }
        }
        ctxfg.drawImage(frameSet.frames[index], -imgW / 2, -imgH / 2, imgW, imgH);
      } else if (gifImage != null && gifImage.naturalWidth > 0) {
        ctxfg.drawImage(gifImage, -imgW / 2, -imgH / 2, imgW, imgH);
      } else if (baseImage != null) {
        // 第三个参数是屏幕上的绘制尺寸：着色分辨率按它取（大贴图不再按原始像素着色）
        ctxfg.drawImage(tintLineImage(baseImage, line.color ?? [255, 255, 255], Math.max(imgW, imgH)), -imgW / 2, -imgH / 2, imgW, imgH);
      }
      ctxfg.restore();
    }
  }
  ctxfg.globalAlpha = 1;
}
function fillTextNode(text: string, x: number, y: number, size: number, maxWidth: number) {
  ctxfg.font = `${size}px ${rpcFontFamily}`;
  const dx = ctxfg.measureText(text).width;
  if (dx > maxWidth) ctxfg.font = `${size / dx * maxWidth}px Custom,Noto Sans SC`;
  ctxfg.fillText(text, x, y);
  return dx;
}
/* Result rendering is owned by the TurboWarp project. */
/*
  ctxfg.resetTransform();
  ctxfg.clearRect(0, 0, canvasfg.width, canvasfg.height);
  ctxfg.globalAlpha = 1;
  const bgImageBlur = background.getImageBlur();
  ctxfg.drawImage(bgImageBlur, ...adjustSize(bgImageBlur, canvasfg, 1));
  ctxfg.fillStyle = '#000'; // 背景变暗
  ctxfg.globalAlpha = app.brightness; // 背景不透明度
  ctxfg.fillRect(0, 0, canvasfg.width, canvasfg.height);
  ctxfg.globalCompositeOperation = 'destination-out';
  ctxfg.globalAlpha = 1;
  const k = 3.7320508075688776; // tan75°
  ctxfg.setTransform(canvasfg.width - canvasfg.height / k, 0, -canvasfg.height / k, canvasfg.height, canvasfg.height / k, 0);
  ctxfg.fillRect(0, 0, 1, tween.easeOutCubic(clip((timeEnd.second - 0.13) * 0.94)));
  ctxfg.resetTransform();
  ctxfg.globalCompositeOperation = 'destination-over';
  const skew = (canvasfg.width - canvasfg.height / k) / (16 - 9 / k);
  ctxfg.setTransform(skew / 120, 0, 0, skew / 120, app.wlen - skew * 8, app.hlen - skew * 4.5); // ?
  ctxfg.drawImage(res.LevelOver4, 183, 42, 1184, 228);
  ctxfg.globalAlpha = clip((timeEnd.second - 0.27) / 0.83);
  ctxfg.drawImage(res.LevelOver1, 102, 378);
  ctxfg.globalCompositeOperation = 'source-over';
  ctxfg.globalAlpha = 1;
  ctxfg.drawImage(res.LevelOver5, 700 * tween.easeOutCubic(clip(timeEnd.second * 1.25)) - 369, 91, 20, 80);
  // 曲名和等级
  ctxfg.fillStyle = '#fff';
  ctxfg.textAlign = 'left';
  fillTextNode(inputName.value || inputName.placeholder, 700 * tween.easeOutCubic(clip(timeEnd.second * 1.25)) - 320, 160, 80, 1500);
  const textWidth = fillTextNode(levelInfoHandler.text, 700 * tween.easeOutCubic(clip(timeEnd.second * 1.25)) - 317, 212, 30, 750);
    ctxfg.font = `30px ${rpcFontFamily}`;
  // Rank图标
  ctxfg.globalAlpha = clip((timeEnd.second - 1.87) * 3.75);
  const outerSize = 293 + clip((timeEnd.second - 1.87) * 3.75) * 100;
  const innerSize = 410 - clip((timeEnd.second - 1.87) * 2.14) * 164;
  ctxfg.drawImage(res.LevelOver3, 661 - outerSize / 2, 545 - outerSize / 2, outerSize, outerSize);
  ctxfg.drawImage(res.Ranks[stat.rankStatus], 661 - innerSize / 2, 545 - innerSize / 2, innerSize, innerSize);
  // 各种数据
  ctxfg.globalAlpha = clip((timeEnd.second - 0.87) * 2.5);
  ctxfg.fillStyle = statData.newBestColor;
  ctxfg.fillText(statData.newBestStr, 898, 433);
  ctxfg.fillStyle = '#fff';
  ctxfg.textAlign = 'center';
  ctxfg.fillText(statData.scoreBest, 1180, 433);
  ctxfg.globalAlpha = clip((timeEnd.second - 1.87) * 2.5);
  ctxfg.textAlign = 'right';
  ctxfg.fillText(statData.scoreDelta, 1414, 433);
  ctxfg.globalAlpha = clip((timeEnd.second - 0.95) * 1.5);
  ctxfg.textAlign = 'left';
  ctxfg.fillText(stat.accStr, 352, 550);
  ctxfg.fillText(stat.maxcombo.toString(), 1528, 550);
  ctxfg.fillStyle = statData.textAboveColor;
  ctxfg.fillText(app.speed === 1 ? '' : statData.textAboveStr.replace('{SPEED}', app.speed.toFixed(2)), 383 + Math.min(textWidth, 750), 212);
  ctxfg.fillStyle = statData.textBelowColor;
  ctxfg.fillText(statData.textBelowStr, 1355, 595);
  ctxfg.fillStyle = '#fff';
  ctxfg.textAlign = 'center';
    ctxfg.font = `86px ${rpcFontFamily}`;
  ctxfg.globalAlpha = clip((timeEnd.second - 1.12) * 2.0);
  ctxfg.fillText(stat.scoreStr, 1075, 569);
    ctxfg.font = `26px ${rpcFontFamily}`;
  ctxfg.globalAlpha = clip((timeEnd.second - 0.87) * 2.5);
  ctxfg.fillText(stat.perfect.toString(), 891, 650);
  ctxfg.globalAlpha = clip((timeEnd.second - 1.07) * 2.5);
  ctxfg.fillText(stat.good.toString(), 1043, 650);
  ctxfg.globalAlpha = clip((timeEnd.second - 1.27) * 2.5);
  ctxfg.fillText(stat.noteRank[6].toString(), 1196, 650);
  ctxfg.globalAlpha = clip((timeEnd.second - 1.47) * 2.5);
  ctxfg.fillText(stat.noteRank[2].toString(), 1349, 650);
    ctxfg.font = `22px ${rpcFontFamily}`;
  const transition = clip((main.pressTime > 0 ? timeEnd.second - main.pressTime : 0.2 - timeEnd.second - main.pressTime) * 5.0);
  ctxfg.globalAlpha = 0.8 * clip((timeEnd.second - 0.87) * 2.5) * transition;
  ctxfg.fillStyle = '#696';
  ctxfg.fill(new Path2D('M841,718s-10,0-10,10v80s0,10,10,10h100s10,0,10-10v-80s0-10-10-10h-40l-10-20-10,20h-40z'));
  ctxfg.globalAlpha = 0.8 * clip((timeEnd.second - 1.07) * 2.5) * transition;
  ctxfg.fillStyle = '#669';
  ctxfg.fill(new Path2D('M993,718s-10,0-10,10v80s0,10,10,10h100s10,0,10-10v-80s0-10-10-10h-40l-10-20-10,20h-40z'));
  ctxfg.fillStyle = '#fff';
  ctxfg.globalAlpha = clip((timeEnd.second - 0.97) * 2.5) * transition;
  ctxfg.fillText(`Early: ${stat.noteRank[5]}`, 891, 759);
  ctxfg.fillText(`Late: ${stat.noteRank[1]}`, 891, 792);
  ctxfg.globalAlpha = clip((timeEnd.second - 1.17) * 2.5) * transition;
  ctxfg.fillText(`Early: ${stat.noteRank[7]}`, 1043, 759);
  ctxfg.fillText(`Late: ${stat.noteRank[3]}`, 1043, 792);
  ctxfg.resetTransform();
  ctxfg.globalCompositeOperation = 'destination-over';
  ctxfg.globalAlpha = 1;
  ctxfg.fillStyle = '#000';
  const bgImage = background.getImage();
  ctxfg.drawImage(bgImage, ...adjustSize(bgImage, canvasfg, 1));
  ctxfg.fillRect(0, 0, canvasfg.width, canvasfg.height);
  ctxfg.globalCompositeOperation = 'source-over';
 }
*/
function clip(num: number) {
  if (num < 0) return 0;
  if (num > 1) return 1;
  return num;
}
interface ScaledHitFX {
  effects: ScaledNote[];
  numOfParts: number;
  duration: number;
}
/** 判定线 alpha 为负时整条线（含其上的音符）都不绘制 —— prpr core/line.rs:365-373：
 *  alpha < 0 且未开启 pe_alpha_extension（RPE 谱用 ChartSettings::default()，即未开启）时直接 return，
 *  连 notes 循环都不会执行。alpha 恰好等于 0 时只是线身不可见，音符照常显示。 */
function lineHiddenByAlpha(note: Renderer.Note): boolean {
  const alpha = (note.line as unknown as { alpha?: number } | null | undefined)?.alpha;
  if (alpha != null && Number.isFinite(alpha) && alpha < 0) return true;
  // 旧版这里对**所有**音符做了一道 appear_before 剔除（用窗口高度换算成拍数），
  // 但 phira 只有在 pe_alpha_extension 开启、且判定线 alpha 落在 (-1000,-100) 时才用这个窗口
  // （prpr core/line.rs:365-385；RPE 谱用 ChartSettings::default() 即关闭），
  // 所以那道剔除会误伤正常 Hold：提前几十拍就整条不画，观感上就是「一会儿长一会儿短」。
  // 这里只对**假音符**保留窄版剔除，专门压掉 candy 3.25 / 大考试那种
  // 「几十秒之后的假 Hold 被 speed=0 提前拉成一条贯穿全屏的竖条」。
  const isFake = (note as unknown as { isFake?: boolean }).isFake === true;
  if (!isFake) return false;
  const secPerBeat = (note as unknown as { secPerBeat?: number }).secPerBeat;
  const bpm = secPerBeat != null && Number.isFinite(secPerBeat) && secPerBeat > 0 ? 60 / secPerBeat : 120;
  const appearBeats = Math.max(1, (canvasfg.height - 100) / 10);
  const beatsAhead = ((note.seconds - timeChart) * bpm) / 60;
  return Number.isFinite(beatsAhead) && beatsAhead > appearBeats;
}
// 绘制Note
function drawNotes() {
  for (const note of app.holds) { if (!lineHiddenByAlpha(note)) drawHold(note, timeChart); }
  for (const note of app.dragsReversed) { if (!lineHiddenByAlpha(note)) drawDrag(note); }
  for (const note of app.tapsReversed) { if (!lineHiddenByAlpha(note)) drawTap(note); }
  for (const note of app.flicksReversed) { if (!lineHiddenByAlpha(note)) drawFlick(note); }
}
/** 音符贴图染色缓存：multiply 混合 + destination-in 保留原 alpha */
const noteTintCache = new Map<string, HTMLCanvasElement>();
/** 具体染色：按贴图名 + 颜色缓存一张画布 */
function tintedSprite(name: string, color: [number, number, number]): HTMLCanvasElement | null {
  const sprite = noteRender.note[name];
  if (sprite == null) return null;
  if (color[0] >= 255 && color[1] >= 255 && color[2] >= 255) return null;
  const key = name + '|' + color.join(',');
  const cached = noteTintCache.get(key);
  if (cached != null) return cached;
  const image = sprite.source;
  if (image == null) return null;
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (ctx == null) return null;
  ctx.drawImage(image, 0, 0);
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = 'rgb(' + color[0] + ',' + color[1] + ',' + color[2] + ')';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(image, 0, 0);
  if (noteTintCache.size > 64) noteTintCache.clear();
  noteTintCache.set(key, canvas);
  return canvas;
}
/** RPE 每音符不透明度（0-255 -> 0-1） */
/** `isCover = 1` 的判定线（showBelow=false）：越过判定线的音符淡出并消失（phire FADEOUT_TIME = 0.16s） */
const SHOWBELOW_FADE = 0.16;
function belowHidden(note: Renderer.Note): boolean {
  // Hold 完全不参与 showBelow 判定（它必须一直显示到 hold 结束/出屏）
  if (note.type === 3) return false;
  const line = note.line as unknown as { showBelow?: boolean; offsetY?: number } | null | undefined;
  if (line == null || line.showBelow !== false) return false;
  const dt = timeChart - note.seconds;
  // Hold 不参与「过线淡出」：它本来就要贴着判定线显示到结束（phire 对 Hold 单独处理）
  if (note.type === 3) return dt >= (note.holdSeconds ?? 0);
  if (dt >= SHOWBELOW_FADE) return true;
  if (dt < 0 && line.offsetY != null && note.offsetY > line.offsetY + 0.5) return true;
  return false;
}
function belowFade(note: Renderer.Note): number {
  if (note.type === 3) return 1; // Hold 不过线淡出
  const line = note.line as unknown as { showBelow?: boolean } | null | undefined;
  if (line == null || line.showBelow !== false) return 1;
  const dt = timeChart - note.seconds;
  return dt <= 0 ? 1 : Math.max(0, 1 - dt / SHOWBELOW_FADE);
}
function noteAlphaOf(note: Renderer.Note): number {
  const raw = (note as unknown as { noteAlpha?: number }).noteAlpha;
  return raw == null ? 1 : Math.max(0, Math.min(1, raw / 255));
}
/** 画音符贴图：有色 tint 时用染色缓存，否则走原来的 full() */
function drawNoteSprite(name: string, note: Renderer.Note): void {
  const raw = note as unknown as { tint?: [number, number, number] };
  const sprite = noteRender.note[name];
  if (sprite == null) return;
  const tinted = raw.tint != null ? tintedSprite(name, raw.tint) : null;
  if (tinted != null) {
    ctxfg.drawImage(tinted, -sprite.width / 2, -sprite.height / 2, sprite.width, sprite.height);
    return;
  }
  sprite.full(ctxfg);
}

/** 应用音符的 RPE 变换：size 只缩放宽度，yOffset 纵向偏移 */
/** 音符上应用判定线的控制曲线（phire 的 CtrlObject：按音符高度采样 alpha/size/pos） */
function noteControl(note: Renderer.Note): { alpha: number; size: number; pos: number; y: number; skew: number } {
  const line = note.line as unknown as Record<string, unknown> | undefined;
  if (line == null) return { alpha: 1, size: 1, pos: 1, y: 1, skew: 0 };
  // 按音符【当前】高度采样（phire 的 init_ctrl_obj 用的是 line_height，随音符滚动变化）
  const lineY = (note.line as unknown as { offsetY?: number } | undefined)?.offsetY ?? note.offsetY;
  // phire: set_height((noteHeight - lineHeight + translationY / speed) * RPE_HEIGHT / 2)
  // 屏幕高度 = 900 个 RPE 单位，所以像素到单位是 *900/height；translationY/speed 抵消后等于 +yOffset
  const rawYOffset = (note as unknown as { yOffset?: number }).yOffset ?? 0;
  // phire: (note.height - line_height) * 450 + yOffset，其中 height 是【去掉音符自身速度】的积分高度。
  // 音符到判定线的屏幕距离 = (H_note - H_line) * spd * canvasfg.height / 2（spd = note.speed），
  // 所以反向换算要除以 spd，否则变速音符的采样轴会整体偏移。
  const noteSpeed = (note as unknown as { speed?: number }).speed ?? 1;
  const spd = Number.isFinite(noteSpeed) && Math.abs(noteSpeed) > 1e-6 ? Math.abs(noteSpeed) : 1;
  const heightUnits = (lineY - note.offsetY) / canvasfg.height * 900 / spd + rawYOffset;
  const ctrl = lineControlValues(line as unknown as Renderer.JudgeLine, heightUnits);
  return {
    alpha: Number.isFinite(ctrl.alpha) ? ctrl.alpha : 1,
    size: Number.isFinite(ctrl.size) && ctrl.size >= 0 ? ctrl.size : 1,
    pos: Number.isFinite(ctrl.pos) ? ctrl.pos : 1,
    // y 是流速倍率（phire: spd = speed * ctrl.y），表现为音符到判定线的距离缩放
    y: Number.isFinite(ctrl.y) && ctrl.y !== 0 ? ctrl.y : 1,
    skew: Number.isFinite(ctrl.skew) ? ctrl.skew : 0
  };
}

function applyNoteTransform(note: Renderer.Note, nsr: number): void {
  const raw = note as unknown as { size?: number; yOffset?: number };
  const size = raw.size != null && raw.size > 0 ? raw.size : 1;
  const yOffset = raw.yOffset ?? 0;
  const ctrl = noteControl(note);
  const pixelsPerUnit = canvasfg.height / 900; // RPE 纵向 ±450
  const sx = nsr * size * ctrl.size;
  const sy = nsr * ctrl.size;
  // phire 的 pos / y 都作用在【判定线局部坐标系】里：
  //   tr.x *= pos      —— 音符相对判定线原点的横向位移倍率
  //   spd  = speed * y —— 音符到线的纵向距离倍率
  // 所以先把位移旋进线的局部坐标、缩放、再旋回来；直接乘 canvas x/y 在判定线旋转时会歪。
  const lineRaw = note.line as unknown as { offsetX?: number; offsetY?: number } | undefined;
  const lineX = lineRaw?.offsetX ?? note.offsetX;
  const lineY = lineRaw?.offsetY ?? note.offsetY;
  const cosr = note.cosr;
  const sinr = note.sinr;
  const dx = note.offsetX - lineX;
  const dy = note.offsetY - lineY;
  const lx = (dx * cosr + dy * sinr) * ctrl.pos;
  const ly = (-dx * sinr + dy * cosr) * ctrl.y;
  const offsetX = lineX + lx * cosr - ly * sinr;
  const offsetY = lineY + lx * sinr + ly * cosr - yOffset * pixelsPerUnit;
  ctxfg.setTransform(sx * cosr, sx * sinr, -sy * sinr, sy * cosr, offsetX, offsetY);
  // skewControl：RPE 里是横向剪切（音符随纵向高度整体倾斜），phire/phira 都没实现，这里按剪切矩阵近似
  if (ctrl.skew != null && Math.abs(ctrl.skew) > 1e-6) ctxfg.transform(1, 0, ctrl.skew, 1, 0, 0);
}
function drawTap(note: Renderer.Note) {
  const HL = note.isMulti && app.multiHint;
  const nsr = app.noteScaleRatio;
  if (!note.visible || note.scored && note.badTime == null) return;
  if (belowHidden(note)) return;
  applyNoteTransform(note, nsr);
  if (note.badTime == null) {
    ctxfg.globalAlpha = (note.alpha || (note.showPoint && showPoint.checked ? 0.45 : 0)) * noteAlphaOf(note) * noteControl(note).alpha * belowFade(note);
    if (main.awawa) ctxfg.globalAlpha *= Math.max(1 + (timeChart - note.seconds) / 1.5, 0); // 过线前1.5s出现
    drawNoteSprite(HL ? 'TapHL' : 'Tap', note);
  } else {
    ctxfg.globalAlpha = 1 - clip((performance.now() - note.badTime) / 500);
    drawNoteSprite('TapBad', note);
  }
}
function drawDrag(note: Renderer.Note) {
  if (belowHidden(note)) return;
  const HL = note.isMulti && app.multiHint;
  const nsr = app.noteScaleRatio;
  if (!note.visible || note.scored && note.badTime == null) return;
  applyNoteTransform(note, nsr);
  if (note.badTime == null) {
    ctxfg.globalAlpha = (note.alpha || (note.showPoint && showPoint.checked ? 0.45 : 0)) * noteAlphaOf(note) * noteControl(note).alpha * belowFade(note);
    if (main.awawa) ctxfg.globalAlpha *= Math.max(1 + (timeChart - note.seconds) / 1.5, 0);
    drawNoteSprite(HL ? 'DragHL' : 'Drag', note);
  } else {
    // Nothing to do
  }
}
function drawHold(note: Renderer.Note, seconds: number) {
  const HL = note.isMulti && app.multiHint;
  const nsr = app.noteScaleRatio;
  // phire 对 Hold 的可见性只有「到尾巴没到」和「整体出屏」两条（core/note.rs:386/428/91-99），
  // 这里也不再看 note.visible：变速/快线上的 Hold 会被 core 的圆形可见性判据误杀。
  const skipReason = note.seconds + note.holdSeconds < seconds ? 'ended'
    : (!note.visible && Math.abs(note.offsetX) > canvasfg.width * 3) ? 'offscreen'
    : belowHidden(note) ? 'below' : null;
  if (skipReason != null) return;
  const holdHead = HL ? noteRender.note.HoldHeadHL ?? noteRender.note.HoldHead : noteRender.note.HoldHead;
  const holdBody = HL ? noteRender.note.HoldHL ?? noteRender.note.Hold : noteRender.note.Hold;
  const holdEnd = HL ? noteRender.note.HoldEndHL ?? noteRender.note.HoldEnd : noteRender.note.HoldEnd;
  if (holdBody == null) return;
  ctxfg.globalAlpha = (note.alpha || (note.showPoint && showPoint.checked ? 0.45 : 0)) * noteAlphaOf(note) * belowFade(note);
  if (main.awawa) ctxfg.globalAlpha *= Math.max(1 + (timeChart - note.seconds) / 1.5, 0);
  // 命中（含假 Hold）后把绘制原点换成判定线本身：头贴线、条身朝外。
  // 不能用「音符当前位置 + 平移反算」：Hold 没被真按住时 note.offsetY 会一路往下漂，
  // 反算出的局部坐标能到几万，条身直接被推出屏幕（27s 假 Hold「无限向上延伸」就是这么来的）。
  const holdLine = note.line as unknown as { offsetX?: number; offsetY?: number } | undefined;
  const hitHold = seconds >= note.seconds;
  // 只有假 Hold（永远处于打击状态、又不会被真手指按住）才把原点直接放到判定线上；
  // 普通 Hold 被按住时音符仍跟着手，换原点会让它「跳」到判定线（打击后跑到中间）。
  const isFakeNote = (note as unknown as { isFake?: boolean }).isFake === true;
  // 假 Hold 靠近判定线时（谱面常用 speed=0 让它停在线上）在开始时间之前就应该可见：
  // prpr core/note.rs:270-300 里假 Hold 的无头条身只要 h >= 0 就会画，不做「未开始就不画」的裁剪。
  // 但远在屏幕外的假 Hold 仍然不能画（早期版本会「从屏幕上方掉下来」或拉出几百万像素）。
  // 旧版的 fakeNear（离判定线 1.5 屏内就当成「已命中」）会把还没到时间的假 Hold 拉成
  // 一条贯穿全屏的竖条（大考试 36.12 的中央青柱、candy 3.25 的常驻竖条），这里去掉：
  // 假 Hold 只有真正过了开始时间，才把绘制原点钉到判定线上。
  const useLineOrigin = isFakeNote && hitHold;
  // 兜底：任何一个量不是有限数都会让 setTransform 把整条 Hold 画到画布原点（「打击后跑到中间」），
  // 这种情况一律退回音符自身坐标。
  const noteFinite = Number.isFinite(note.offsetX) && Number.isFinite(note.offsetY);
  const lineFinite = holdLine != null && Number.isFinite(holdLine.offsetX) && Number.isFinite(holdLine.offsetY);
  const originX = useLineOrigin && lineFinite ? (holdLine!.offsetX as number) : noteFinite ? note.offsetX : 0;
  const originY = useLineOrigin && lineFinite ? (holdLine!.offsetY as number) : noteFinite ? note.offsetY : 0;
  ctxfg.setTransform(nsr * note.cosr, nsr * note.sinr, -nsr * note.sinr, nsr * note.cosr, originX, originY);
  // 控制曲线（alpha / size / pos / y / skew）：与普通音符同一套采样（noteControl），
  // 曲线全恒等时完全走原来的路径（不重算原点、不乘 alpha），避免任何数值精度差异。
  const holdCtrl = noteControl(note);
  const ctrlFinite = [holdCtrl.alpha, holdCtrl.size, holdCtrl.pos, holdCtrl.y, holdCtrl.skew].every((v) => Number.isFinite(v));
  const ctrlActive = ctrlFinite && (holdCtrl.alpha !== 1 || holdCtrl.size !== 1 || holdCtrl.pos !== 1 || holdCtrl.y !== 1 || Math.abs(holdCtrl.skew) > 1e-6);
  if (ctrlActive) {
    const lineCx = lineFinite ? (holdLine!.offsetX as number) : originX;
    const lineCy = lineFinite ? (holdLine!.offsetY as number) : originY;
    const relX = originX - lineCx;
    const relY = originY - lineCy;
    const ctrlLx = (relX * note.cosr + relY * note.sinr) * holdCtrl.pos;
    const ctrlLy = (-relX * note.sinr + relY * note.cosr) * holdCtrl.y;
    const ctrlOx = lineCx + ctrlLx * note.cosr - ctrlLy * note.sinr;
    const ctrlOy = lineCy + ctrlLx * note.sinr + ctrlLy * note.cosr;
    const holdSx = nsr * holdCtrl.size;
    const holdSy = nsr * holdCtrl.size;
    ctxfg.setTransform(holdSx * note.cosr, holdSx * note.sinr, -holdSy * note.sinr, holdSy * note.cosr, ctrlOx, ctrlOy);
    if (Math.abs(holdCtrl.skew) > 1e-6) ctxfg.transform(1, 0, holdCtrl.skew, 1, 0, 0);
    ctxfg.globalAlpha *= holdCtrl.alpha;
    if (!Number.isFinite(ctxfg.globalAlpha)) ctxfg.globalAlpha = 0;
  }
  // RPE note.size（音符宽度倍率）：与普通音符一致，只拉宽度轴
  if (note.size != null && Number.isFinite(note.size) && note.size > 0 && note.size !== 1) ctxfg.scale(note.size, 1);
  // 命中 = 已经到判定线；假 Hold 贴近判定线时也算命中（无头、条身从线往尾巴画）。
  const hit = hitHold;
  // 注意：这里不能乘 note.speed。引擎画音符用的是 core.ts getGoodY：
  //   非 Hold：(floorPosition - line.positionY) * speed
  //   Hold（未开始）：floorPosition - line.positionY      ← 没有 speed
  // 官谱（PGS）里 Hold 的 speed 常是 2.2 之类，若条身再乘一次 speed，头在正确位置、
  // 条身却被放大 2.2 倍且与头脱开，连续 Hold（Spasmodic 78.6~91.9s）会糊成一根长条。
  const baseLength = app.scaleY / nsr * app.speed;
  const rawEndFloor = (note as unknown as { holdEndFloor?: number }).holdEndFloor;
  const constLength = baseLength * note.holdSeconds;
  // 尾巴的局部坐标：完全按引擎自己的 floor→画布公式推，再反变换回局部系。
  // core.ts setAlpha 里音符相对判定线的位移是
  //   dy = scaleY * (floor - line.positionY)          （Hold 不乘 speed，见上面的 getGoodY）
  //   offsetY = line.offsetY - dy * cosr      （上方音符 cosr=+1，下方音符 cosr=-1）
  // 命中后引擎把 Hold 的头钉在判定线上（core.ts getGoodY 对已开始的 Hold 返回 0），
  // 所以头 = 局部 0、dyHead = 0；未命中时头就是局部原点，只需要「尾巴 - 头」的差值：
  //   localTailY = -(dyTail - dyHead) / nsr
  // 这样正流速（尾巴在头上方，localTailY < 0）和负流速（尾巴在头下方，localTailY > 0）
  // 都能算对，不会再出现「负流速 Hold 跑到判定线中间/翻到另一侧」。
  const linePosY = (note.line as unknown as { positionY?: number } | undefined)?.positionY;
  const dyOfFloor = (floor: number | null | undefined): number | null => {
    if (floor == null || !Number.isFinite(floor) || linePosY == null || !Number.isFinite(linePosY)) return null;
    return app.scaleY * (floor - linePosY);
  };
  const dyHead = hit ? 0 : dyOfFloor(note.floorPosition);
  const dyTail = dyOfFloor(rawEndFloor);
  const localTailRaw = dyTail != null && dyHead != null && Number.isFinite(dyTail - dyHead)
    ? -(dyTail - dyHead) / nsr
    : NaN;
  // 局部单位 → 画布像素的系数是 nsr；超过 8 个屏幕高的条身画不出来（Chrome 的 drawImage 会直接失败，
  // 表现为「Hold 完全消失」）。甜甜饕餮糖糖里转换器给 hold 的 speed 高达 45，长度能到 240 万像素，
  // 必须夹到可视范围：反正超出屏幕的部分本来也看不见。这是「绘制」夹取，不是几何兜底。
  const bodyLenCap = (canvasfg.height * 3) / nsr;
  // floor 数据缺失（或恰好贴着线）时退回恒定速度长度，方向朝上，与普通下落 Hold 一致。
  const tailDirection = Number.isFinite(localTailRaw) && Math.abs(localTailRaw) > 0.5
    ? Math.sign(localTailRaw)
    : -1;
  const bodyLenRaw = Number.isFinite(localTailRaw) && Math.abs(localTailRaw) > 0.5
    ? Math.abs(localTailRaw)
    : Math.abs(constLength);
  // 条身长度 = 真实几何跨度（phire core/note.rs:385-434 也是纯几何，没有任何时间上限），
  // 只做「画不出来」的夹取。连续 Hold 的条身必须短于音符间隔，否则会互相叠进去糊成一根。
  const bodyLen = Math.min(bodyLenRaw, bodyLenCap);
  const tailY = tailDirection * bodyLen;
  // 音符染色（RPE note.tint）：Hold 的三个部件走染色缓存，几何与 ScaledNote 的 full/head/body/tail 对齐。
  // 纯白 tint 是「不染色」：走染色分支会拿精灵图原始宽度当局部宽度，画出来细得像根线。
  const tintRaw = (note as unknown as { tint?: [number, number, number] }).tint ?? null;
  const tint = tintRaw != null && !(tintRaw[0] === 255 && tintRaw[1] === 255 && tintRaw[2] === 255) ? tintRaw : null;
  const headName = HL ? (noteRender.note.HoldHeadHL != null ? 'HoldHeadHL' : 'HoldHead') : 'HoldHead';
  const bodyName = HL ? (noteRender.note.HoldHL != null ? 'HoldHL' : 'Hold') : 'Hold';
  const endName = HL ? (noteRender.note.HoldEndHL != null ? 'HoldEndHL' : 'HoldEnd') : 'HoldEnd';
  const tintedBody = tint != null ? tintedSprite(bodyName, tint) : null;
  const tintedHead = tint != null ? tintedSprite(headName, tint) : null;
  const tintedEnd = tint != null ? tintedSprite(endName, tint) : null;
  const partW = holdBody.width;
  const partH = holdBody.height;
  // 头：只有还没到判定线的时候才单独画（phire core/note.rs:428 的条件是 res.time < self.time）；
  // 不能用 hit 判断，因为 hit 里还包含「贴近判定线的假 Hold」，那种情况仍然应该带头。
  const drawHead = !hitHold;
  // Hold 判定线裁切：按在判定线上后直接从判定线中心（y = 0）开始裁剪，
  // 不再按线厚上移半个线宽，使条身紧贴判定线中间。
  const headEnd = 0;
  const bodyBottom = Math.min(headEnd, tailY);
  const bodyHeight = Math.abs(tailY - headEnd);
  // 条身直接从「线厚外缘」画到尾巴：bodyBottom/bodyHeight 已经把线占掉的那一截排除了，
  // 不需要 ctx.clip() —— 早期版本用超大矩形做 clip()，在 20 万像素级的条身上会让 Chrome
  // 直接放弃这次 drawImage（表现为「Hold 整条消失」），所以这里只用矩形裁剪。
  if (bodyHeight > 0.01) {
    if (tintedBody != null) ctxfg.drawImage(tintedBody, -partW / 2, bodyBottom, partW, bodyHeight);
    else holdBody.body(ctxfg, bodyBottom, bodyHeight);
  }
  if (drawHead) {
    // 负流速（尾巴在头下方）时头盖要镜像到原点上方，否则会盖在条身里。
    if (tailDirection > 0) {
      ctxfg.save();
      ctxfg.scale(1, -1);
      if (tintedHead != null) ctxfg.drawImage(tintedHead, -partW / 2, 0, partW, partH);
      else holdHead?.head(ctxfg);
      ctxfg.restore();
    } else if (tintedHead != null) ctxfg.drawImage(tintedHead, -partW / 2, 0, partW, partH);
    else holdHead?.head(ctxfg);
  }
  if (bodyHeight > 0.01) {
    if (tailDirection > 0) {
      // 反向 Hold 的尾盖贴在 tailY 外侧（局部 -y 方向），需要镜像绘制
      ctxfg.save();
      ctxfg.translate(0, tailY);
      ctxfg.scale(1, -1);
      if (tintedEnd != null) ctxfg.drawImage(tintedEnd, -partW / 2, -partH, partW, partH);
      else holdEnd?.tail(ctxfg, 0);
      ctxfg.restore();
    } else if (tintedEnd != null) ctxfg.drawImage(tintedEnd, -partW / 2, tailY - partH, partW, partH);
    else holdEnd?.tail(ctxfg, tailY);
  }
}
function drawFlick(note: Renderer.Note) {
  if (belowHidden(note)) return;
  const HL = note.isMulti && app.multiHint;
  const nsr = app.noteScaleRatio;
  if (!note.visible || note.scored && note.badTime == null) return;
  applyNoteTransform(note, nsr);
  if (note.badTime == null) {
    ctxfg.globalAlpha = (note.alpha || (note.showPoint && showPoint.checked ? 0.45 : 0)) * noteAlphaOf(note) * noteControl(note).alpha * belowFade(note);
    if (main.awawa) ctxfg.globalAlpha *= Math.max(1 + (timeChart - note.seconds) / 1.5, 0);
    drawNoteSprite(HL ? 'FlickHL' : 'Flick', note);
  } else {
    // Nothing to do
  }
}
const lineImages = new Map() as Map<ImageBitmap, LineImage>;
class LineImage {
  public image: ImageBitmap;
  public imageFC: ImageBitmap | null;
  public imageAP: null; // ImageBitmap | null;
  public imageMP: ImageBitmap | null;
  public constructor(image: ImageBitmap) {
    this.image = image;
    this.imageFC = null;
    this.imageAP = null;
    this.imageMP = null;
  }
  public async getFC() {
    if (this.imageFC == null) this.imageFC = await imgShader(this.image, '#a2eeff');
    return this.imageFC;
  }
  public async getAP() {
    /* if (this.imageAP == null) */ this.imageAP = await Promise.resolve(null); // imgShader(this.image, '#a3ffac');
    return this.imageAP;
  }
  public async getMP() {
    if (this.imageMP == null) this.imageMP = await imgShader(this.image, '#feffa9');
    return this.imageMP;
  }
}
const updateLineImage = (image: ImageBitmap) => {
  const lineImage = lineImages.get(image) || new LineImage(image);
  if (!lineImages.has(image)) lineImages.set(image, lineImage);
  return lineImage;
};
// rgba数组(0-1)转十六进制
// function rgba2hex(...rgba:number[]) {
//   return '#' + rgba.map(i => ('00' + Math.round(Number(i) * 255 || 0).toString(16)).slice(-2)).join('');
// }
// byte转人类可读
function bytefm(byte = 0) {
  let result = byte;
  if (result < 1024) return `${result}B`;
  if ((result /= 1024) < 1024) return `${result.toFixed(2)}KB`;
  if ((result /= 1024) < 1024) return `${result.toFixed(2)}MB`;
  if ((result /= 1024) < 1024) return `${result.toFixed(2)}GB`;
  if ((result /= 1024) < 1024) return `${result.toFixed(2)}TB`;
  if ((result /= 1024) < 1024) return `${result.toFixed(2)}PB`;
  if ((result /= 1024) < 1024) return `${result.toFixed(2)}EB`;
  if ((result /= 1024) < 1024) return `${result.toFixed(2)}ZB`;
  if ((result /= 1024) < 1024) return `${result.toFixed(2)}YB`;
  result /= 1024; return `${result}BB`;
}
/** 总音量（0~1）：同时压低音乐与打击音效，独立于「音效音量」的相对平衡。 */
let masterVolume = 1;
const applyVolumes = () => {
  const music = Math.min(1, app.musicVolume * masterVolume);
  const sound = Math.min(1, app.soundVolume * masterVolume);
  audio.test(() => {
    musicController.gainNode.gain.value = music;
    soundController.gainNode.gain.value = sound;
  });
};
selectVolume.addEventListener('change', evt => {
  const volume = Number((evt.target as HTMLInputElement).value);
  app.musicVolume = Math.min(1, 1 / volume);
  app.soundVolume = Math.min(1, volume);
  applyVolumes();
});
status.reg('selectVolume', selectVolume);
checkAutoPlay.addEventListener('change', evt => {
  app.playMode = (evt.target as HTMLInputElement).checked ? 1 : 0;
});
checkAutoPlay.dispatchEvent(new Event('change'));
lowRes.checkbox.addEventListener('change', evt => {
  app.setLowResFactor((evt.target as HTMLInputElement).checked ? 0.5 : 1);
});
lowRes.checkbox.dispatchEvent(new Event('change'));
// 曲绘是否可见：上游只在 RPC setBackgroundVisible 里打开背景，独立 H5 没有宿主，
// 于是 background.isVisible 永远是 false、getImageBlur() 一直返回纯黑——曲绘根本不显示。
selectbg.onchange = () => {
  const bg = bgs.get(selectbg.value);
  background.image = bg || null;
  background.isVisible = bg != null;
  if (bg) bg.setBlur();
  coverPreview.invalidate();
};
selectchart.addEventListener('change', adjustInfo);
(function() {
  const input = document.createElement('input');
  Object.assign(input, { type: 'number', min: 25, max: 1000, value: 60 });
  input.style.cssText += ';width:50px;margin-left:10px';
  input.addEventListener('change', function(this: HTMLInputElement) {
    const value = Number(this.value);
    if (value < 25) this.value = '25';
    if (value > 1000) this.value = '1000';
    frameAnimater.setFrameRate(Number(this.value));
  });
  status.reg('maxFrameNumber', input, false);
  maxFrame.container.appendChild(input);
  maxFrame.checkbox.addEventListener('change', function(this: HTMLInputElement) {
    input.classList.toggle('disabled', !this.checked);
    if (this.checked) input.dispatchEvent(new Event('change'));
    else frameAnimater.setFrameRate(0);
  });
  maxFrame.checkbox.dispatchEvent(new Event('change'));
}());
// Play
emitter.addEventListener('change', function(this: Emitter) {
  canvas.classList.toggle('fade', this.eq('stop'));
  blockMask.classList.toggle('fade', this.ne('stop'));
  btnPlay.value = this.eq('stop') ? '播放' : '停止';
  btnPause.value = this.eq('pause') ? '继续' : '暂停';
  btnPause.classList.toggle('disabled', this.eq('stop'));
  for (const elem of $$('.disabled-when-playing')) elem.classList.toggle('disabled', this.ne('stop'));
  // console.log(this);
});
btnPlay.addEventListener('click', function(this: HTMLInputElement) {
  const handler = async() => {
    if (this.classList.contains('disabled')) return;
    this.classList.add('disabled');
    await mainPlay();
    this.classList.remove('disabled');
  };
  handler();
});
btnPause.addEventListener('click', function(this: HTMLInputElement) {
  const handler = async() => {
    if (this.classList.contains('disabled')) return;
    this.classList.add('disabled');
    await mainPause();
    this.classList.remove('disabled');
  };
  handler();
});
const showPracticeError = (error: unknown): void => {
  practiceTransitioning = false;
  const message = error instanceof Error ? error.message : String(error);
  practiceError.textContent = message;
  // 面板还没打开时（例如没选谱面就点了「练习」）用全局提示弹窗，避免静默失败
  if (practiceSelector.hidden) main.error(message);
};
// 练习面板底部的实时状态（播放练习时贴在画面底部）
const practiceBadge = document.createElement('div');
practiceBadge.id = 'practice-badge';
practiceBadge.hidden = true;
document.getElementById('stage')?.append(practiceBadge);
/** 面板头部的三个时间戳：练习开始 / 实时预览 / 练习结束 */
const updatePracticeLabels = (): void => {
  const startLabel = formatPracticeTime(practiceState.start);
  const endLabel = formatPracticeTime(practiceState.end);
  const previewSeconds = practicePreviewTime ?? practiceState.start;
  practiceStartLabel.textContent = startLabel;
  practicePreviewLabel.textContent = formatPracticeTime(previewSeconds);
  practiceEndLabel.textContent = endLabel;
  practiceBadge.textContent = practiceState.mode === 'playing' ? `练习 ${startLabel} – ${endLabel}` : '';
  practiceBadge.hidden = practiceState.mode !== 'playing';
};
const syncPracticeInputs = (): void => {
  practiceSpeedInput.value = String(practiceState.speed);
  practiceLoopInput.checked = practiceState.loop;
  practiceSpeedValue.value = `${practiceState.speed.toFixed(2)}x`;
  updatePracticeLabels();
  practiceTrackHandle.redraw();
};
type PracticeChartLike = {
  judgeLineList?: { bpm: number; notesAbove?: { time: number }[]; notesBelow?: { time: number }[] }[];
};
// 练习缩略图的音符密集度：谱面还没 prerender 时也能从 chart 里直接算出秒数
const practiceNoteTimesFrom = (chart: unknown): number[] => {
  const lines = (chart as PracticeChartLike | null)?.judgeLineList ?? [];
  const times: number[] = [];
  for (const line of lines) {
    const bpm = Number(line.bpm);
    if (!Number.isFinite(bpm) || bpm <= 0) continue;
    for (const note of [...(line.notesAbove ?? []), ...(line.notesBelow ?? [])]) {
      const seconds = (Number(note.time) % 1e9) / bpm * 1.875;
      if (Number.isFinite(seconds) && seconds >= 0) times.push(seconds);
    }
  }
  return times;
};
let practiceNoteTimes: number[] = [];
// ---- 练习面板的实时预览 ----------------------------------------------------
// 打开面板时把谱面「准备」出来（prerenderChart + loadLineData），但不启动音频、不进入
// emitter('play')；拖动区间或试听时只按预览时刻静态出帧。这样既能实时看到画面，
// 又不会把 play/pause 状态机、判定与计分搅在一起。
let practicePreviewReady = false;
let practicePreviewPending = false;
let practicePreviewTime: number | null = null;
let practicePreviewFrame = 0;
let practicePreviewPlaying = false;
let practicePreviewPlayRaf = 0;
let practicePreviewPlayFrom = 0;
let practicePreviewPlayLimit = 0;
let practicePreviewPlayBaseMS = 0;

const stopPracticePreviewPlayback = (): void => {
  practicePreviewPlaying = false;
  if (practicePreviewPlayRaf !== 0) {
    window.cancelAnimationFrame(practicePreviewPlayRaf);
    practicePreviewPlayRaf = 0;
  }
};
// 退出预览：清掉播放循环、播放头，并把开场过渡计时器复位（正式播放时仍走原来的淡入）
const stopPracticePreview = (): void => {
  stopPracticePreviewPlayback();
  // 预览结束后回到闲置状态：画布重新交给 emitter 的 fade 规则（stop 时隐藏）
  canvas.classList.add('fade');
  blockMask.classList.remove('fade');
  if (practicePreviewFrame !== 0) {
    window.cancelAnimationFrame(practicePreviewFrame);
    practicePreviewFrame = 0;
  }
  practicePreviewPending = false;
  practicePreviewTime = null;
  timeIn.reset();
};
const renderPracticePreviewFrame = (seconds: number): void => {
  const chart = app.chart;
  if (chart == null || emitter.ne('stop')) return;
  // 正式播放靠 mainLoop 每帧调 resizeCanvas；预览自己出帧时必须补上，否则 canvasfg 是 0x0 会抛 drawImage DOMException
  app.resizeCanvas();
  // emitter 处于 stop 时 canvas/blockMask 带着 fade（画布透明、遮罩不透明），预览要自己把画布露出来
  canvas.classList.remove('fade');
  blockMask.classList.add('fade');
  const offsetSeconds = (chart.offset + (Number(inputOffset.value) || 0) / 1e3) / app.speed;
  const chartSeconds = Math.max(seconds - offsetSeconds, 0);
  timeChart = chartSeconds;
  timeBgm = seconds / app.speed;
  // 判定线在 timeIn >= 2.5s 才画、音符要 >= 3s（loopCanvas 里的门槛），
  // 预览直接当成开场过渡已结束，否则只能看到判定线看不到音符
  if (timeIn.second < 3.2) timeIn.addTime(3.2e3);
  app.seekLineEventIndex(chartSeconds);
  app.updateByTime(chartSeconds);
  refreshTemps();
  loopCanvas();
  drawCompositeFrame(false);
};
async function preparePracticePreview(): Promise<void> {
  if (practicePreviewReady) return;
  const chartName = selectchart.value;
  if (!chartName || !charts.has(chartName)) return;
  // 与 mainPlay 的「从未播放」分支保持一致地准备谱面，只是不起音频、不发 play 事件
  shaderEffects.clear();
  for (const warning of shaderEffects.setExtra(chartExtraText.value, name => chartShaderSources.get(name) ?? null)) {
    sendWarning(warning);
  }
  const bgm: MediaData = bgms.get(selectbgm.value) || { audio: null, video: null };
  app.bgMusic = bgm.audio;
  app.bgVideo = null; // 预览不叠背景视频，避免谱面图层视频的最后一帧残留
  app.prerenderChart(main.modify(charts.get(chartName)!));
  rebuildNoiseAreas();
  const md5 = chartsMD5.get(chartName)!;
  const format = chartsFormat.get(chartName)!;
  stat.level = levelInfoHandler.getLevelNumber();
  if (app.chart != null) stat.reset(app.chart.numOfNotes, md5, format, selectspeed.value);
  await loadLineData({ onwarn: sendWarning });
  duration0 = app.duration / app.speed;
  practicePreviewReady = true;
}
// 单帧预览（拖动时用）：同一帧内多次拖动只画一次
function queuePracticePreview(seconds: number): void {
  if (!Number.isFinite(seconds)) return;
  stopPracticePreviewPlayback();
  practicePreviewTime = seconds;
  if (!practicePreviewReady) {
    practicePreviewPending = true;
    void preparePracticePreview().then(() => {
      if (practicePreviewPending && practicePreviewTime != null) {
        practicePreviewPending = false;
        queuePracticePreview(practicePreviewTime);
      }
    });
    return;
  }
  updatePracticeLabels();
  if (practicePreviewFrame !== 0) return;
  practicePreviewFrame = window.requestAnimationFrame(() => {
    practicePreviewFrame = 0;
    if (practicePreviewTime == null || !practicePreviewReady) return;
    renderPracticePreviewFrame(practicePreviewTime);
    practiceTrackHandle.redraw();
  });
}
// 连续预览（试听）：按真实时间推进画面，到区间末尾停下（保留最后一帧）
function startPracticePreviewPlayback(from: number, limit: number, speed = app.speed): void {
  if (!practicePreviewReady || emitter.ne('stop')) return;
  stopPracticePreviewPlayback();
  const rate = Number.isFinite(speed) && speed > 0 ? speed : 1;
  practicePreviewPlayFrom = from;
  practicePreviewPlayLimit = Math.max(limit, from);
  practicePreviewPlayBaseMS = performance.now();
  practicePreviewTime = from;
  const step = (): void => {
    practicePreviewPlayRaf = 0;
    if (!practicePreviewPlaying) return;
    const seconds = practicePreviewPlayFrom + (performance.now() - practicePreviewPlayBaseMS) / 1e3 * rate;
    if (seconds >= practicePreviewPlayLimit) {
      practicePreviewTime = practicePreviewPlayLimit;
      renderPracticePreviewFrame(practicePreviewPlayLimit);
      updatePracticeLabels();
      practiceTrackHandle.redraw();
      stopPracticePreviewPlayback();
      return;
    }
    practicePreviewTime = seconds;
    renderPracticePreviewFrame(seconds);
    updatePracticeLabels();
    practiceTrackHandle.redraw();
    practicePreviewPlayRaf = window.requestAnimationFrame(step);
  };
  practicePreviewPlaying = true;
  practicePreviewPlayRaf = window.requestAnimationFrame(step);
}
const practiceTrackHandle = createPracticeTrack({
  canvas: practiceTrackCanvas,
  duration: () => practiceState.duration,
  selection: () => ({ start: practiceState.start, end: practiceState.end }),
  setSelection: (start, end) => {
    practiceState = { ...practiceState, start, end };
    syncPracticeInputs();
  },
  notes: () => practiceNoteTimes,
  preview: seconds => queuePracticePreview(seconds),
  playhead: () => practicePreviewTime,
  // 拖动黄色播放头：只移动「实时预览」时间戳，不改练习区间
  setPlayhead: seconds => { queuePracticePreview(seconds); }
});
const readPracticeSelection = () => updatePracticeSelection(practiceState, {
  start: practiceState.start,
  end: practiceState.end,
  speed: Number(practiceSpeedInput.value),
  loop: practiceLoopInput.checked
});
const stopPracticeMedia = (): void => {
  window.clearTimeout(practicePreviewTimer);
  audio.stop();
  const preview = app.chart == null ? bgms.get(selectbgm.value) : null;
  (app.bgVideo ?? preview?.video)?.pause();
};
/**
 * 练习从中途开始时，把起点之前的音符全部标成「已结算且不可见」。
 * 否则时间轴一跳到起点，autoplay 会把 0..start 的所有音符当成这一帧的输入，
 * 一次性爆出整片打击特效并让 combo 乱跳——这就是「一开练习就一大堆音符被敲」的根因。
 * 返回起点之后仍可判定的音符数，用于把计分基准缩到练习区间（AP/FC 指示器也跟着正确）。
 */
const skipNotesBeforePracticeStart = (chartSeconds: number): number => {
  let remaining = 0;
  for (const note of app.notes) {
    if (note.seconds < chartSeconds - 1e-6) {
      note.scored = true;
      note.visible = false;
      note.status = 0;
      continue;
    }
    if ((note as unknown as { isFake?: boolean }).isFake !== true) remaining += 1;
  }
  return remaining;
};
const seekPracticeStart = (): void => {
  const chart = app.chart;
  if (chart == null) throw new Error('练习谱面尚未准备完成');
  timeBgm = practiceState.start / app.speed;
  curTime = timeBgm;
  curTimeMS = performance.now();
  const chartTime = Math.max(timeBgm - (chart.offset + Number(inputOffset.value) / 1e3 || 0) / app.speed, 0);
  app.seekLineEventIndex(chartTime);
  app.updateByTime(chartTime);
  // 跳转后必须清干净判定/特效残留，并把计分基准缩到练习区间
  const remaining = skipNotesBeforePracticeStart(chartTime);
  judgeManager.list.length = 0;
  hitFeedbackList.clear();
  hitImageList.clear();
  hitWordList.clear();
  timeOut.reset();
  const chartName = selectchart.value;
  if (chartName && remaining > 0) {
    stat.level = levelInfoHandler.getLevelNumber();
    stat.reset(remaining, chartsMD5.get(chartName) ?? '', chartsFormat.get(chartName) ?? '', selectspeed.value);
  }
  // 音乐/视频也要对齐到练习起点，否则会把整首从头播（与 seekTo 的处理一致）
  playBgm(app.bgMusic, practiceState.start);
  if (app.bgVideo != null) void playVideo(app.bgVideo, practiceState.start);
};
const startPracticeRun = async(): Promise<void> => {
  stopPracticeMedia();
  stopPracticePreview();
  app.speed = practiceState.speed;
  if (emitter.ne('stop')) await mainPlay();
  practiceState = startPractice(practiceState);
  // 练习不需要开场淡入：关掉过渡动画，否则每次进练习/循环回到起点都要黑屏约 3 秒
  const previousTransition = showTransition.checked;
  showTransition.checked = false;
  try {
    await mainPlay();
  } finally {
    showTransition.checked = previousTransition;
  }
  if (emitter.eq('stop')) throw new Error('练习谱面尚未准备完成');
  seekPracticeStart();
  practiceSelector.hidden = true;
  syncPracticeInputs();
  practiceTransitioning = false;
};
async function restartPracticeInterval(): Promise<void> {
  if (emitter.ne('stop')) await mainPlay();
  practiceState = openPracticeSelector(practiceState);
  await startPracticeRun();
}
async function returnToPracticeSelector(): Promise<void> {
  if (emitter.ne('stop')) await mainPlay();
  practiceState = openPracticeSelector(practiceState);
  practiceSelector.hidden = false;
  syncPracticeInputs();
  practiceTransitioning = false;
  // 回到面板时预览要重新准备（主循环 stop 分支会清掉 duration0 / 判定状态）
  practicePreviewReady = false;
  void preparePracticePreview().then(() => {
    if (!practiceSelector.hidden) queuePracticePreview(practiceState.start);
  }).catch((error: unknown) => showPracticeError(error));
}
/**
 * 显示练习模式面板（自动暂停游戏）。
 * 预览必须在「未播放」状态下准备谱面，所以正在播放时先停一下再把面板弹出来。
 */
/**
 * 练习区间以【音乐】长度为准。刚上传完谱面时 audio.duration 还是 NaN，
 * 这时不能退到背景视频长度（candy 的 bg.mp4 只有 42s，会把 148s 的谱面截断），
 * 所以先等音频元数据，真的没有音频元素时才用视频长度兜底。
 */
async function readPracticeDuration(): Promise<number> {
  for (let i = 0; i < 30; i++) {
    const audioSeconds = bgms.get(selectbgm.value)?.audio?.duration;
    if (Number.isFinite(audioSeconds) && (audioSeconds as number) > 0) return audioSeconds as number;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  // 没有音频元素时退到谱面长度（纯视频谱），最后才用背景视频长度
  const chartSeconds = app.chart == null ? 0 : Number(app.chart.maxSeconds) + 0.5;
  if (Number.isFinite(chartSeconds) && chartSeconds > 0) return chartSeconds;
  const videoSeconds = bgms.get(selectbgm.value)?.video?.duration;
  return Number.isFinite(videoSeconds) && (videoSeconds as number) > 0 ? (videoSeconds as number) : 0;
}
async function showPracticePanel(): Promise<void> {
  if (!selectchart.value) throw new Error('未选择任何谱面');
  if (emitter.ne('stop')) await mainPlay();
  practiceError.textContent = '';
  speedBeforePractice = app.speed;
  practiceSelector.hidden = true;
  practicePreviewReady = false;
  stopPracticePreview();
  // 先准备谱面（媒体加载 + prerender + 贴图），顺带等音频元数据，
  // 这样练习区间一定以真实音乐长度为准，而不是背景视频的 42s。
  await preparePracticePreview();
  const duration = await readPracticeDuration();
  if (!Number.isFinite(duration) || duration <= 0) throw new Error('练习音频尚未准备完成');
  practiceState = openPracticeSelector(createPracticeState(duration));
  practiceNoteTimes = app.chart != null ? practiceNoteTimesFrom(app.chart) : practiceNoteTimesFrom(charts.get(selectchart.value));
  practiceSelector.hidden = false;
  syncPracticeInputs();
  queuePracticePreview(practiceState.start);
}
/** 进入练习模式（把面板弹出来即可，之后由面板上的按钮驱动） */
async function enterPracticeMode(): Promise<void> {
  await showPracticePanel();
}
/** 退出练习模式：收面板、停预览与试听、恢复进入前的速度 */
async function exitPracticeMode(): Promise<void> {
  stopPracticeMedia();
  stopPracticePreview();
  if (emitter.ne('stop')) await mainPlay();
  practiceState = stopPractice(practiceState);
  app.speed = speedBeforePractice;
  practiceSelector.hidden = true;
  practiceError.textContent = '';
  practiceTransitioning = false;
  syncPracticeInputs();
}
practiceSpeedInput.addEventListener('input', () => {
  practiceSpeedValue.value = `${Number(practiceSpeedInput.value).toFixed(2)}x`;
});
practiceLoopInput.addEventListener('change', () => {
  try {
    practiceState = updatePracticeSelection(practiceState, {
      start: practiceState.start,
      end: practiceState.end,
      speed: Number(practiceSpeedInput.value),
      loop: practiceLoopInput.checked
    });
    practiceError.textContent = '';
  } catch (error) {
    showPracticeError(error);
  }
});
const previewPractice = (): void => {
  try {
    practiceState = readPracticeSelection();
    syncPracticeInputs();
    stopPracticeMedia();
    const preview = app.chart == null ? bgms.get(selectbgm.value) : { audio: app.bgMusic, video: app.bgVideo };
    if (app.chart != null) {
      seekPracticeStart();
    }
    if (preview?.audio != null) musicController.play(preview.audio, { offset: practiceState.start, playbackrate: practiceState.speed });
    if (preview?.video != null) playVideo(preview.video, practiceState.start);
    const previewSeconds = Math.min(5, practiceState.end - practiceState.start) / practiceState.speed;
    practicePreviewTimer = window.setTimeout(() => {
      audio.stop();
      preview?.video?.pause();
      stopPracticePreviewPlayback();
    }, previewSeconds * 1e3);
    // 试听时画面也跟着动起来（与音频同速推进，到区间末尾停下）
    startPracticePreviewPlayback(practiceState.start, practiceState.start + previewSeconds * practiceState.speed, practiceState.speed);
    practiceError.textContent = '';
  } catch (error) {
    showPracticeError(error);
  }
};
practicePreviewButton.addEventListener('click', previewPractice);
const beginPractice = async(): Promise<void> => {
  try {
    practiceState = readPracticeSelection();
    syncPracticeInputs();
    await startPracticeRun();
  } catch (error) {
    showPracticeError(error);
  }
};
practiceStartButton.addEventListener('click', () => {
  beginPractice().catch((error: unknown) => showPracticeError(error));
});
practiceExitButton.addEventListener('click', () => {
  exitPracticeMode().catch((error: unknown) => showPracticeError(error));
});
btnPractice.addEventListener('click', () => {
  enterPracticeMode().catch((error: unknown) => showPracticeError(error));
});
// 练习模式的控制台/宿主 API：进入、退出、只弹面板（自动暂停）、跳预览、设区间、开始
(window as unknown as { __twphigrosPractice?: Record<string, unknown> }).__twphigrosPractice = {
  enter: () => enterPracticeMode(),
  exit: () => exitPracticeMode(),
  showPanel: () => showPracticePanel(),
  preview: (seconds: number) => queuePracticePreview(Number(seconds)),
  setRange: (start: number, end: number) => {
    practiceState = updatePracticeSelection(practiceState, { start, end, speed: practiceState.speed, loop: practiceState.loop });
    syncPracticeInputs();
    queuePracticePreview(practiceState.start);
  },
  start: () => beginPractice(),
  getState: () => ({ ...practiceState, previewTime: practicePreviewTime, previewReady: practicePreviewReady })
};
inputOffset.addEventListener('input', function(this: HTMLInputElement) {
  const value = Number(this.value);
  if (value < -400) this.value = '-400';
  if (value > 600) this.value = '600';
});
status2.reg(emitter, 'change', () => main.awawa ? 'Reversed' : ''); // TODO: 重构
status2.reg(selectflip, 'change', target => ['', 'FlipX', 'FlipY', 'FlipX&Y'][Number((target as HTMLSelectElement).value)]);
status2.reg(selectspeed, 'change', target => (target as HTMLSelectElement).value);
status2.reg(emitter, 'change', target => (target as Emitter).eq('pause') ? 'Paused' : '');
async function mainPlay(): Promise<void> {
  refreshChartVideos(app.lines?.[0]?.bpm ?? 120);
  // 预加载可能已经由 loadComplete 起过；这里只是补漏（比如 RPC 单文件灌谱），不阻塞
  void primeChartVideos();
  // 每次开谱把翻转恢复成默认（除非宿主本次显式调用过 setFlip）。
  // 站点的 flip 选择会持久化到 localStorage，旧值残留会把整张谱镜像掉。
  if (!flipExplicitlyRequested && selectflip.value !== '0') {
    selectflip.value = '0';
    selectflip.dispatchEvent(new Event('change'));
  }
  if (emitter.eq('stop')) {
    if (!selectchart.value) {
      main.error('未选择任何谱面');
      return;
    }
    for (const callback of main.before.values()) await callback();
    // Phira 谱面效果（extra.json -> shader 后处理）
    shaderEffects.clear();
    for (const warning of shaderEffects.setExtra(chartExtraText.value, name => chartShaderSources.get(name) ?? null)) {
      sendWarning(warning);
    }
    const bgm: MediaData = bgms.get(selectbgm.value) || { audio: null, video: null };
    app.bgMusic = bgm.audio;
    app.bgVideo = bgm.video;
    app.prerenderChart(main.modify(charts.get(selectchart.value)!));
  rebuildNoiseAreas();
    const md5 = chartsMD5.get(selectchart.value)!;
    const format = chartsFormat.get(selectchart.value)!;
    stat.level = levelInfoHandler.getLevelNumber();
    if (app.chart != null) stat.reset(app.chart.numOfNotes, md5, format, selectspeed.value);
    await loadLineData({ onwarn: sendWarning });
    duration0 = app.duration / app.speed;
    isInEnd = false;
    isOutStart = false;
    rpcEnded = false;
    isOutOver = false;
    timeBgm = 0;
    if (!showTransition.checked) timeIn.addTime(3e3);
    // 正式开播前等视频就绪：预热过时这里通常立刻返回，最多等 4 秒（超时也照常开播）
    await waitChartVideosReady(4000);
    audio.play(res.mute, { loop: true }); // 播放空音频(避免音画不同步)
    frameAnimater.start();
    timeIn.play();
    interact.activate();
    emitter.emit('play');
  } else {
    emitter.emit('stop');
    interact.deactive();
    // 手指若在暂停/结束时仍按着，事件会残留为"永久按住"：清掉所有虚拟按键状态
    hitManager.clear('mouse');
    hitManager.clear('touch');
    hitManager.clear('keyboard');
    audio.stop();
    frameAnimater.stop();
    // 清除原有数据
    isOutOver = false;
    hitFeedbackList.clear();
    hitImageList.clear();
    hitWordList.clear();
    timeIn.reset();
    timeOut.reset();
    curTime = 0;
    curTimeMS = 0;
    duration0 = 0;
    for (const callback of main.end.values()) await callback();
  }
}
/**
 * 调试用：跳到谱面的第 seconds 秒。
 * 走「停止 → 重新开始」的完整重置（prerenderChart 会重建音符与判定状态），再把时间轴推到目标秒数，
 * 这样不会残留已判音符/组合数错乱，画面和从头播到该秒完全一致。
 * 用法（控制台）：__twphigrosSeek(47.9) / __twphigrosSeek('73')
 */
async function seekTo(seconds: number): Promise<boolean> {
  const target = Number(seconds);
  if (app.chart == null || !Number.isFinite(target) || target < 0) return false;
  // 先确保回到 stop 状态。谱面停在结尾时时间轴定时器仍在跑，直接 play 会抛 Time has been playing，
  // 所以这里显式复位计时器与结束标记，再走 mainPlay 的完整重置分支。
  if (!emitter.eq('stop')) await mainPlay();
  frameAnimater.stop();
  timeIn.reset();
  isInEnd = false;
  isOutStart = false;
  isOutOver = false;
  hudOutRunning = false;
  hudOutTimer.reset();
  hitFeedbackList.clear();
  hitImageList.clear();
  hitWordList.clear();
  // 跳过开场过渡动画，直接进入可播放状态（否则要等 3 秒 timeIn）
  const previousTransition = showTransition.checked;
  showTransition.checked = false;
  try {
    await mainPlay();
  } finally {
    showTransition.checked = previousTransition;
  }
  if (emitter.eq('stop')) return false;
  const timeBgmTarget = target / app.speed;
  timeBgm = timeBgmTarget;
  curTime = timeBgmTarget;
  curTimeMS = performance.now();
  const offsetSeconds = (app.chart.offset + (Number(inputOffset.value) || 0) / 1e3) / app.speed;
  const chartTime = Math.max(timeBgmTarget - offsetSeconds, 0);
  app.seekLineEventIndex(chartTime);
  app.updateByTime(chartTime);
  // 音乐/视频也一起对齐，否则音画会从头开始
  playBgm(app.bgMusic, timeBgmTarget * app.speed);
  if (app.bgVideo != null) void playVideo(app.bgVideo, timeBgmTarget * app.speed);
  return true;
}
async function loadLineData({
  onwarn = (_: string) => {}
} = {}) {
  for (const line of app.lines) {
    // 内置默认贴图就是 1920x3 的白条（utils/fixme.ts 里 createCtx(1920, 3)）。
    // 贴图像素属于 RPE 的 900 高坐标系，所以 base 用画布高、imageS 取 1080/900，
    // 这样 1920x3 在 720p 下画成 1536x2.4 px，和 phire 的 draw_texture_ex(w, h) 一致；
    // 之前写 6220.8x7.68 + imageU 会让线宽到屏幕的 4.9 倍、厚度 3 倍，开场那堆竖条就是这么来的。
    line.imageW = 1920;
    line.imageH = 3;
    line.imageL = [res.JudgeLine, res.JudgeLineMP, null, res.JudgeLineFC];
    line.imageS = 1080 / 900;
    line.imageA = 1;
    line.imageD = false;
    line.imageC = true;
    line.imageU = false;
  }
  // RPE: 非 line.png 的判定线贴图（谱面把音符皮肤图当装饰线用）。
  // phire parse/rpe.rs:652 —— factor = 2 / RPE_WIDTH，即 1 贴图像素 = canvasfg.height / 1350 px，
  // 所以这里 imageS 取 1080/1350（配合下面的 imgS = 画布高 * imageS / 1080）。
  for (const line of app.lines) {
    const tex = (line as unknown as { texture?: string | null }).texture;
    if (tex == null || tex === 'line.png' || /^line\.png$/i.test(tex)) continue;
    const img = bgs.get(tex)?.base;
    if (img == null) continue;
    // imageW/imageH 是逻辑尺寸（RPE 1350 坐标系），保持原值；位图超分辨率时才降采样
    line.imageW = img.width;
    line.imageH = img.height;
    line.imageS = 1080 / 1350;
    line.imageU = false;
    const capped = await capLineTexture(img);
    const lineImage = updateLineImage(capped);
    line.imageL = await Promise.all([capped, lineImage.getMP(), lineImage.getAP(), lineImage.getFC()]);
  }
  for (const data of chartLineDataList) {
    if (selectchart.value === data.chart) {
      if (data.lineId == null) {
        onwarn('未指定判定线id');
        continue;
      }
      const line = app.lines[Number(data.lineId)] as Renderer.JudgeLine | null;
      if (line == null) {
        onwarn(`指定id的判定线不存在：${data.lineId}`);
        continue;
      }
      let image = data.image == null ? null : bgs.get(data.image)?.base;
      if (!image) {
        if (data.image != null) onwarn(`图片不存在：${data.image}`);
        image = res.NoImageBlack;
      }
      const gifKey = data.image == null ? null : splitPath(gifImages.has(data.image) ? data.image : data.image.replace(/\.[^.]+$/, '')).name;
      const gifImage = gifKey == null
        ? null
        : gifImages.get(gifKey) ?? gifImages.get(splitPath(data.image ?? '').name) ?? null;
      (line as unknown as { imageGifKey?: string | null }).imageGifKey = gifKey;
      (line as unknown as { imageGif?: HTMLImageElement | null }).imageGif = gifImage;
      // 尺寸始终以位图（首帧）为准，GIF 的 naturalWidth 可能和位图不一致导致画得过大
      line.imageW = image.width;
      line.imageH = image.height;
      const capped = await capLineTexture(image);
      const lineImage = updateLineImage(capped);
      line.imageL = await Promise.all([capped, lineImage.getMP(), lineImage.getAP(), lineImage.getFC()]);
      if (data.scaleOld != null) { // Legacy
        line.imageS = Math.abs(data.scaleOld) * 1080 / image.height;
        line.imageU = data.scaleOld > 0;
      }
      if (data.scale != null) line.imageS = data.scale;
      if (data.aspect != null) line.imageA = data.aspect;
      if (data.useBackgroundDim != null) line.imageD = data.useBackgroundDim;
      if (data.useLineScale != null) line.imageU = data.useLineScale;
    }
  }
}
async function mainPause() {
  if (emitter.eq('stop') || isOutOver) return;
  pauseArmUntil = 0;
  if (emitter.eq('play')) {
    if (app.bgVideo != null) app.bgVideo.pause();
    timeIn.pause();
    if (showTransition.checked && isOutStart) timeOut.pause();
    if (hudOutRunning) hudOutTimer.pause();
    curTime = timeBgm;
    audio.stop();
    audio.play(res.mute, { loop: true }); // TODO: 重构
    // 暂停时释放所有按下状态，恢复后不会带着旧触点继续判定
    hitManager.clear('mouse');
    hitManager.clear('touch');
    hitManager.clear('keyboard');
    emitter.emit('pause');
  } else {
    if (app.bgVideo != null) await playVideo(app.bgVideo, timeBgm * app.speed);
    timeIn.play();
    if (showTransition.checked && isOutStart) timeOut.play();
    if (hudOutRunning) hudOutTimer.play();
    if (isInEnd && !isOutStart) playBgm(app.bgMusic, timeBgm * app.speed);
    // console.log(app.bgVideo);
    emitter.emit('play');
  }
}
// Plugins
const debounce = (callback: () => void, delay: number) => {
  let timer = 0;
  return () => {
    clearTimeout(timer);
    timer = self.setTimeout(callback, delay);
  };
};
const loadPlugin = (searchValue: string, callback: () => void) => {
  inputName.addEventListener('input', debounce(() => {
    if (inputName.value === searchValue) {
      callback();
      inputName.value = '';
      inputName.dispatchEvent(new Event('input'));
    }
  }, 1e3));
};
const appendCfg = (name: string, callback: () => void) => new Checkbox(name).appendBefore(resetCfg.container).hook(callback);
main.fireModal = function(navHTML = '', contentHTML = '') {
  const cover = document.createElement('div');
  cover.classList.add('cover-dark', 'fade');
  const container = document.createElement('div');
  container.classList.add('cover-view', 'fade');
  const nav = document.createElement('div');
  nav.classList.add('view-nav');
  if (typeof navHTML === 'string') nav.innerHTML = navHTML;
  else nav.appendChild(navHTML);
  const content = document.createElement('div');
  content.classList.add('view-content');
  if (typeof contentHTML === 'string') content.innerHTML = contentHTML;
  else content.appendChild(contentHTML);
  content.addEventListener('custom-done', () => cover.click());
  container.append(nav, content);
  requestAnimationFrame(() => {
    ($('.main') as HTMLDivElement).append(cover, container);
    requestAnimationFrame(() => {
      cover.classList.remove('fade');
      container.classList.remove('fade');
    });
  });
  cover.addEventListener('click', () => {
    cover.classList.add('fade');
    cover.addEventListener('transitionend', () => {
      cover.remove();
    });
    container.classList.add('fade');
    container.addEventListener('transitionend', () => {
      container.remove();
    });
  });
  return content;
};
main.toast = (msg = '') => main.fireModal('<p>提示</p>', `<p style="white-space:pre;text-align:left;display:inline-block;">${msg}</p>`);
main.error = (msg = '') => main.fireModal('<p>错误</p>', `<p style="white-space:pre;text-align:left;display:inline-block;">${msg}</p>`);
main.define = a => a;
main.use = async m => {
  const module = await m.then(n => n.default);
  for (const data of module.contents) {
    if (data.type === 'command') loadPlugin(data.meta[0], data.meta[1]);
    else if (data.type === 'script') data.meta[0]($);
    else if (data.type === 'config') appendCfg(data.meta[0], data.meta[1]);
    else throw new TypeError(`Unknown Plugin Type: ${data.type}`);
  }
  // eslint-disable-next-line @custom/no-magic-words
  console.log('[TwPhigrosCoreDebug] plugin.registered');
  console.log(module);
  return module;
};
main.use(import('@/plugins/phizone.js') as unknown as Promise<ModuleBase>);
main.use(import('@/plugins/tips.js') as unknown as Promise<ModuleBase>);
main.use(import('@/plugins/filter.js') as unknown as Promise<ModuleBase>);
main.use(import('@/plugins/skin.js') as unknown as Promise<ModuleBase>);
main.use(import('@/plugins/export.js') as unknown as Promise<ModuleBase>);
main.use(import('@/plugins/gauge.js') as unknown as Promise<ModuleBase>);
main.use(import('@/plugins/dynamic-score.js') as unknown as Promise<ModuleBase>);
main.use(import('@/plugins/video-recorder.js') as unknown as Promise<ModuleBase>);
main.use(import('@/plugins/online.js') as unknown as Promise<ModuleBase>);
// eslint-disable-next-line @custom/no-magic-words
console.log('[TwPhigrosCoreDebug] plugins.scheduled');
// debug
self.hook = main;
// 调试用：跳到指定秒数（见 seekTo）。
(self as unknown as Record<string, unknown>).__twphigrosSeek = (seconds: number | string) => seekTo(Number(seconds));
// 调试用：直接改渲染参数，例如 __twphigrosSetParameter('debug.hud', 1) 打开左上角调试信息。
(self as unknown as Record<string, unknown>).__twphigrosSetParameter = (name: string, value: number) => setRenderParameter(name, value);
export const hook = main;
main.stat = stat;
main.app = app;
// 调试用：导出当前帧的判定线/音符状态（无副作用，仅挂在 self 上）
(self as unknown as Record<string, unknown>).__twphigrosDump = () => ({
  time: timeChart,
  duration: app.duration,
  musicDuration: app.bgMusic == null ? null : app.bgMusic.duration,
  chartMax: app.chart?.maxSeconds ?? null,
  practiceDuration: practiceState.duration,
  timeBgm,
  isOutStart,
  isOutOver,
    hud: { alpha: +hudFadeAlpha.toFixed(3), slide: +hudSlidePx.toFixed(1) },
  effects: shaderEffects.count,
  noise: { areas: noiseAreas.length, active: noiseAreas.filter(a => a.active(timeChart)).length, visible: noiseAreas.filter(a => a.visible(timeChart)).length, blockedCenter: noiseBlockedAt(canvasfg.width / 2, canvasfg.height / 2) },
  noiseDebug: noiseBlocks.debugState(),
  gif: {
    hasImageDecoder: typeof (globalThis as unknown as { ImageDecoder?: unknown }).ImageDecoder === 'function',
    images: [...gifImages.keys()],
    frames: [...gifFrames.entries()].map(([k, v]) => [k, v.frames.length]),
    progress: [...gifProgress.entries()].map(([k, v]) => [k, +v.toFixed(3)]),
    lineKeys: app.linesReversed
      .map(l => (l as unknown as { imageGifKey?: string | null }).imageGifKey ?? null)
      .filter((k): k is string => k != null)
  },
  inState: { timeIn: +timeIn.second.toFixed(2), timeOut: +timeOut.second.toFixed(2), budget: renderParameters['noise.size'], paused: emitter.eq('pause') },
  noiseTrace,
  maskPng: (() => { const mask = buildNoiseMaskCached(); const group = mask == null ? null : mask.active; return group == null ? null : group.canvas.toDataURL('image/png'); })(),
  readyPng: (() => { const mask = buildNoiseMaskCached(); const g = mask == null ? null : mask.ready; return g == null ? null : g.canvas.toDataURL('image/png'); })(),
  disabledPng: (() => { const mask = buildNoiseMaskCached(); const g = mask == null ? null : mask.disabled; return g == null ? null : g.canvas.toDataURL('image/png'); })(),
  areasInfo: noiseAreas.filter(a => a.visible(timeChart)).slice(0, 12).map(a => {
    const pose = a.pose(timeChart, canvasfg.width / canvasfg.height);
    const w = Math.max(32, Math.ceil(canvasfg.width / 5));
    const h = Math.max(18, Math.ceil(canvasfg.height / 5));
    const aspect = canvasfg.width / canvasfg.height;
    return {
      sub: a.isSubtract,
      ph: noisePhase(a, timeChart),
      en: +a.enableTime.toFixed(2),
      cx: +((pose.center.x / (10 * aspect)) + 0.5).toFixed(3),
      cy: +((0.5 - pose.center.y / 10)).toFixed(3),
      wCells: +((Math.abs(pose.size.x) / (10 * aspect)) * w).toFixed(2),
      hCells: +((Math.abs(pose.size.y) / 10) * h).toFixed(2),
      ang: +pose.angle.toFixed(2)
    };
  }),
  hitFx: (() => {
    const list = (hitImageList as unknown as { list?: HitImage[] }).list ?? [];
    return {
      count: list.length,
      tints: list.map(i => (i as unknown as { tint?: string | null }).tint ?? null),
      durations: list.map(i => i.duration),
      frameLens: list.map(i => i.effects.length),
      firstFrameSource: list.map(i => {
        const src = (i.effects[0] as unknown as { source?: ImageBitmap }).source;
        return src == null ? 'none' : src.width + 'x' + src.height;
      })
    };
  })(),
  notesNear: (() => {
    const out: Record<string, unknown>[] = [];
    for (const line of app.lines) {
      for (const note of [...line.notesAbove, ...line.notesBelow]) {
        const win = renderParameters['debug.holdWin'] ?? 88;
        if (!(note.seconds > win && note.seconds < win + 6)) continue;
        const rawEndFloor = (note as unknown as { holdEndFloor?: number }).holdEndFloor;
        const span = rawEndFloor != null && Number.isFinite(rawEndFloor) ? rawEndFloor - note.floorPosition : null;
        out.push({
          type: note.type,
          t: +note.seconds.toFixed(2),
          hold: +note.holdSeconds.toFixed(2),
          span: span == null ? null : +span.toFixed(4),
          lenPx: span == null ? null : +(span * app.scaleY / app.noteScaleRatio * app.noteScaleRatio).toFixed(1),
          y: Math.round(note.offsetY),
          x: Math.round(note.offsetX),
          vis: note.visible,
          fake: (note as unknown as { isFake?: boolean }).isFake === true,
          holdSec: +note.holdSeconds.toFixed(2),
          rot: +(note.cosr).toFixed(3),
          alpha: +(note.alpha ?? 0).toFixed(2),
          line: line.lineId
        });
      }
    }
    return out.slice(0, 24);
  })(),
  texts: app.lines.flatMap((line) => line.textEvents.map((event) => {
    const start = event.startSeconds ?? rpeTime(event.startTime, line.bpm);
    const explicitEnd = event.endSeconds ?? rpeTime(event.endTime, line.bpm);
    return { line: line.lineId, name: String((line as unknown as { name?: string }).name ?? ''), start: +start.toFixed(2), end: +explicitEnd.toFixed(2), from: (event.start ?? '').slice(0, 12), to: (event.end ?? '').slice(0, 14), alpha: +(line.alpha ?? 0).toFixed(2) };
  })).filter((it) => it.to.trim().length > 0 && it.start > 30 && it.start < 60).slice(0, 20),
  __noteUpd: __noteUpd.slice(0, 24),
  __rawDbg: __rawDbg == null ? null : { format: __rawDbg.format, image: __rawDbg.image }, 
  __linesDebug: app.lines.slice(0, 6).map((l, i) => ({
    bpm: (l as unknown as { bpm?: number }).bpm,
    firstNoteSec: (l.notesAbove?.[0] as unknown as { seconds?: number } | undefined)?.seconds,
    i,
    a: +((l.alpha ?? 1) as number).toFixed(3),
    x: +((l.offsetX ?? 0) as number).toFixed(1),
    y: +((l.offsetY ?? 0) as number).toFixed(1),
    rot: +((l.rotation ?? 0) as number).toFixed(3),
    sx: +((l.scaleX ?? 1) as number).toFixed(3),
    sy: +((l.scaleY ?? 1) as number).toFixed(3),
    img: (l as unknown as { imageW?: number }).imageW,
    hasImg: (l as unknown as { imageL?: unknown[] }).imageL?.[0] != null,
    tex: String((l as unknown as { texture?: string }).texture ?? '')
  })),
  fakeDebug: app.holds.filter(n => (n as unknown as { isFake?: boolean }).isFake === true).slice(0, 6).map(note => {
    const rawEndFloor = (note as unknown as { holdEndFloor?: number }).holdEndFloor;
    const lineFloor = (note.line as unknown as { positionY?: number } | undefined)?.positionY;
    const kk = app.scaleY / app.noteScaleRatio;
    const remain = rawEndFloor != null && lineFloor != null ? (rawEndFloor - lineFloor) * kk : NaN;
    return {
      t: +note.seconds.toFixed(2),
      hold: +note.holdSeconds.toFixed(2),
      visible: note.visible,
      secNow: +timeChart.toFixed(2),
      offsetX: +note.offsetX.toFixed(1),
      offsetY: +note.offsetY.toFixed(1),
      span: rawEndFloor != null ? +(rawEndFloor - note.floorPosition).toFixed(4) : null,
      lineFloor: lineFloor != null ? +lineFloor.toFixed(4) : null,
      remainPx: Number.isFinite(remain) ? +remain.toFixed(1) : null,
      constLen: +(app.scaleY / app.noteScaleRatio * note.speed * app.speed * note.holdSeconds).toFixed(1),
      headCanvasY: Number.isFinite((note.line as unknown as { offsetY?: number } | undefined)?.offsetY) ? +((note.line as unknown as { offsetY: number }).offsetY).toFixed(1) : null,
      bodyLen: Number.isFinite(remain) && remain >= 0 ? +Math.min(remain, 1e9).toFixed(1) : null,
      tailCanvasY: Number.isFinite(remain) && remain >= 0 ? +(((note.line as unknown as { offsetY?: number } | undefined)?.offsetY ?? 0) - Math.min(remain, 1e9) * app.noteScaleRatio).toFixed(1) : null,
      hasLine: (note as unknown as { line?: unknown }).line != null,
      lineOffY: (note.line as unknown as { offsetY?: number } | undefined)?.offsetY ?? null,
      lineOffX: (note.line as unknown as { offsetX?: number } | undefined)?.offsetX ?? null,
      tint: (note as unknown as { tint?: unknown }).tint ?? null,
      size: note.size
    };
  }),
  judgeDebug: {
    secNow: +timeChart.toFixed(2),
    perfect: stat.perfect,
    great: stat.great,
    good: stat.good,
    bad: stat.bad,
    miss: stat.miss,
    combo: stat.combo,
    maxCombo: stat.maxcombo,
    scored: -1
  },
  holdDebug: {
    scaleY: app.scaleY,
    nsr: app.noteScaleRatio,
    speed: app.speed,
    holds: app.holds.filter(n => n.seconds > 88 && n.seconds < 94).slice(0, 6).map(note => {
      const rawEndFloor = (note as unknown as { holdEndFloor?: number }).holdEndFloor;
      const span = rawEndFloor != null && Number.isFinite(rawEndFloor) ? rawEndFloor - note.floorPosition : NaN;
      const baseLength = app.scaleY / app.noteScaleRatio * note.speed * app.speed;
      return {
        t: +note.seconds.toFixed(2),
        hold: +note.holdSeconds.toFixed(2),
        span: Number.isFinite(span) ? +span.toFixed(4) : null,
        lengthPx: Number.isFinite(span) ? +(span * app.scaleY / app.noteScaleRatio).toFixed(1) : null,
        baseLength: +baseLength.toFixed(1),
        constLen: +(baseLength * note.holdSeconds).toFixed(1),
        speed: note.speed
      };
    })
  },
  lines: app.lines.map(line => ({
    id: line.lineId,
    attachUi: line.attachUi,
    color: line.color,
    sx: line.scaleX,
    sy: line.scaleY,
    alpha: line.alpha,
    rot: line.rotation,
    x: line.offsetX,
    y: line.offsetY,
    imageW: line.imageW,
    imageH: line.imageH,
    imageS: line.imageS,
    imageA: line.imageA,
    imageC: line.imageC,
    imageD: line.imageD,
    imageU: line.imageU,
    text: line.textEvents.length,
    colorEvents: line.colorEvents.length
  })),
  notes: app.notes.filter(note => note.visible).map(note => ({
    name: note.name,
    type: note.type,
    x: note.offsetX,
    y: note.offsetY,
    alpha: note.alpha
  }))
});
main.res = res;
main.audio = audio;
main.sendText = sendText;
main.sendWarning = sendWarning;
main.sendError = sendError;
main.frameAnimater = frameAnimater;
main.bgms = bgms;
main.inputName = inputName;
main.selectbgm = selectbgm;
main.selectchart = selectchart;
main.chartsMD5 = chartsMD5;
main.noteRender = noteRender;
main.reader = reader;
main.ZipReader = ZipReader;
main.status = status;
main.tmps = tmps;
main.awawa = false;
// play
interface MainOptions {
  pause: typeof pause;
  // play: typeof mainPlay;
  // stop: typeof mainPlay;
  playing: boolean;
  time: number;
}
const pause = async() => emitter.eq('play') && mainPause();
main.pause = pause;
Object.defineProperty(main, 'playing', {
  get: () => emitter.eq('play')
  // set: v => v ? mainPause() : mainPause()
});
Object.defineProperty(main, 'time', {
  get: () => timeBgm,
  set(v: number) {
    const handler = async() => {
      if (emitter.eq('stop') || isOutOver) return;
      const isPlaying = emitter.eq('play');
      if (isPlaying) await mainPause();
      timeBgm = v / app.speed;
      curTime = timeBgm;
      app.seekLineEventIndex();
      // app.notes.forEach(a => { a.status = 0;
      //   a.scored = 0;
      //   a.holdStatus = 1; });
      // stat.reset();
      if (isPlaying) await mainPause().catch((e: unknown) => console.error(e)); // FIXME: video+gauge结算时会报错
    };
    handler();
  }
});
// cover
interface MainOptions {
  cover: typeof cover;
}
const cover = {
  color: 'black',
  value: 0,
  setValueCurve(...values: number[]) { // [time, value, ...]
    if (!(values.length &= ~1)) return;
    const lastTime = performance.now();
    const lastValue = this.value;
    requestAnimationFrame(function callback(t) {
      const id = requestAnimationFrame(callback);
      let time = (t - lastTime) * 1e-3;
      if (time < 0) time = 0; // 实测有时会出现负数，可能计算出NaN导致闪屏
      for (let i = 0; i < values.length; i += 2) {
        if (time < values[i]) {
          const start = i === 0 ? lastValue : values[i - 1];
          const end = values[i + 1];
          cover.value = start + (end - start) * time / values[i];
          return;
        } time -= values[i];
      }
      if (time >= 0) {
        cover.value = values[values.length - 1];
        cancelAnimationFrame(id);
      }
    });
  }
};
main.cover = cover;
main.afterAll.set('main::cover', () => {
  if (cover.value > 0) {
    ctx.fillStyle = cover.color;
    ctx.globalAlpha = cover.value;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
});
/* exported hook */
if (new URLSearchParams(location.search).has('iframe')) {
  document.body.classList.add('iframe');
  stage.setFull(true);
  stage.resize();
}
const rpcSettings = {
  autoplay: checkAutoPlay,
  feedback: checkFeedback,
  imageBlur: checkImageBlur,
  highLight: checkHighLight,
  lineColor,
  showTransition
} as const;
const clearRpcCanvases = (): void => {
  for (const [context, target] of [[ctx, canvas], [ctxfg, canvasfg]] as const) {
    context.resetTransform();
    context.globalCompositeOperation = 'copy';
    context.globalAlpha = 0;
    context.fillStyle = 'rgba(0, 0, 0, 0)';
    context.fillRect(0, 0, target.width, target.height);
    context.clearRect(0, 0, target.width, target.height);
    context.globalCompositeOperation = 'source-over';
    context.globalAlpha = 1;
  }
};
const defaultFontFamily = 'Custom, Noto Sans SC, sans-serif';
let rpcFontFamily = defaultFontFamily;
const applyFontFamily = (family: string): void => {
  if (!CSS.supports('font-family', family)) throw new Error('字体名称无效');
  rpcFontFamily = family;
  document.documentElement.style.fontFamily = family;
};
applyFontFamily(defaultFontFamily);
clearRpcCanvases();
let rpcDestroyed = false;
let rpcEnded = false;
const fetchRpcResource = async(url: string): Promise<ArrayBuffer> => {
  const response = await fetch(url, { credentials: 'omit' });
  if (!response.ok) throw new Error(`加载资源失败（HTTP ${response.status}）：${url}`);
  return response.arrayBuffer();
};
const requiredPackFile = async(zip: Awaited<ReturnType<typeof loadAsync>>, name: string): Promise<ArrayBuffer> => {
  const file = zip.file(name);
  if (file == null) throw new Error(`资源包缺少文件：${name}`);
  return file.async('arraybuffer');
};
const packInfoNumber = (text: string, key: string, fallback: number): number => {
  const match = new RegExp(`^${key}:\\s*([0-9.]+)\\s*$`, 'm').exec(text);
  return match == null ? fallback : Number(match[1]);
};
const packInfoPair = (text: string, key: string, fallback: readonly [number, number]): readonly [number, number] => {
  const match = new RegExp(`^${key}:\\s*\\[\\s*(\\d+)\\s*,\\s*(\\d+)\\s*\\]\\s*$`, 'm').exec(text);
  return match == null ? fallback : [Number(match[1]), Number(match[2])];
};
const packImage = async(buffer: ArrayBuffer, name: string): Promise<ImageBitmap> => {
  const image = await createImageBitmap(new Blob([buffer], { type: 'image/png' }));
  if (image.width <= 0 || image.height <= 0) {
    image.close();
    throw new Error(`资源包图片 ${name} 解码后尺寸无效：${image.width}×${image.height}`);
  }
  return image;
};
/** 扫描 hold 贴图，找出顶部/底部"圆角段"有多高（左右边缘开始收敛到满宽的那一行） */
const detectHoldCaps = (img: ImageBitmap): { bottom: number; top: number } => {
  const probe = document.createElement('canvas');
  const scale = Math.min(1, 512 / Math.max(1, img.width));
  probe.width = Math.max(1, Math.round(img.width * scale));
  probe.height = Math.max(1, Math.round(img.height * Math.min(1, 1024 / Math.max(1, img.height))));
  const ctx = probe.getContext('2d', { willReadFrequently: true });
  if (ctx == null) return { bottom: 0, top: 0 };
  ctx.drawImage(img, 0, 0, probe.width, probe.height);
  const data = ctx.getImageData(0, 0, probe.width, probe.height).data;
  const insetOf = (y: number): number => {
    let left = -1;
    let right = -1;
    for (let x = 0; x < probe.width; x++) {
      if (data[(y * probe.width + x) * 4 + 3] > 8) {
        if (left < 0) left = x;
        right = x;
      }
    }
    return left < 0 ? -1 : left + (probe.width - 1 - right);
  };
  const full = insetOf(Math.floor(probe.height / 2));
  if (full < 0) return { bottom: 0, top: 0 };
  let top = 0;
  for (let y = 0; y < probe.height; y++) {
    const inset = insetOf(y);
    if (inset >= 0 && inset <= full) {
      top = y;
      break;
    }
  }
  let bottom = 0;
  for (let y = probe.height - 1; y >= 0; y--) {
    const inset = insetOf(y);
    if (inset >= 0 && inset <= full) {
      bottom = probe.height - 1 - y;
      break;
    }
  }
  const ratio = img.height / probe.height;
  return { bottom: Math.round(bottom * ratio), top: Math.round(top * ratio) };
};

const packAtlasParts = async(img: ImageBitmap, atlas: readonly [number, number]): Promise<{ head: ImageBitmap; body: ImageBitmap; end: ImageBitmap }> => {
  // info.yml 的 holdAtlas / holdAtlasMH 是【像素高度】：[底部, 顶部]。
  // 实测 PhiPack 的 hold.png（989×2000）：顶部圆角在 0~49 行、底部圆角在 1970~1999 行，正好 [50, 50]。
  // 没有 holdAtlas（或数值不可用）时按图像自动探测，避免把"整张带圆角的 hold"当条身拉伸 → 长条异常拉伸。
  let [bottom, top] = atlas;
  if (bottom <= 0 || top <= 0 || img.height - bottom - top <= 0) {
    const detected = detectHoldCaps(img);
    bottom = detected.bottom > 0 ? detected.bottom : Math.max(1, Math.round(img.height * 0.02));
    top = detected.top > 0 ? detected.top : Math.max(1, Math.round(img.height * 0.02));
  }
  if (bottom <= 0 || top <= 0 || img.height - bottom - top <= 0) {
    throw new Error(`Hold 图集切片尺寸无效：${img.width}×${img.height}，边界为 [${bottom},${top}]`);
  }
  const head = await createImageBitmap(img, 0, img.height - top, img.width, top);
  const body = await createImageBitmap(img, 0, bottom, img.width, img.height - bottom - top);
  const end = await createImageBitmap(img, 0, 0, img.width, bottom);
  if ([head, body, end].some(image => image.width <= 0 || image.height <= 0)) {
    head.close();
    body.close();
    end.close();
    throw new Error(`Hold 图集切片解码后尺寸无效：${img.width}×${img.height}，边界为 [${bottom},${top}]`);
  }
  return { head, body, end };
};
const applyPackResources = async(buffer: ArrayBuffer): Promise<{ warnings: readonly string[] }> => {
  if (emitter.ne('stop')) throw new Error('谱面播放开始后不能更换资源包');
  const zip = await loadAsync(buffer);
  const infoBuffer = await requiredPackFile(zip, 'info.yml');
  const info = new TextDecoder().decode(infoBuffer);
  const holdAtlas = packInfoPair(info, 'holdAtlas', [0, 0]);
  const holdAtlasMH = packInfoPair(info, 'holdAtlasMH', holdAtlas);
  const hitFx = packInfoPair(info, 'hitFx', [1, 1]);
  const hitFxScale = packInfoNumber(info, 'hitFxScale', 1);
  const staged: Record<string, AudioBuffer | ImageBitmap> = {};
  try {
    staged.Tap = await packImage(await requiredPackFile(zip, 'click.png'), 'click.png');
    staged.TapHL = await packImage(await requiredPackFile(zip, 'click_mh.png'), 'click_mh.png');
    staged.Drag = await packImage(await requiredPackFile(zip, 'drag.png'), 'drag.png');
    staged.DragHL = await packImage(await requiredPackFile(zip, 'drag_mh.png'), 'drag_mh.png');
    staged.Flick = await packImage(await requiredPackFile(zip, 'flick.png'), 'flick.png');
    staged.FlickHL = await packImage(await requiredPackFile(zip, 'flick_mh.png'), 'flick_mh.png');
    const hold = await packImage(await requiredPackFile(zip, 'hold.png'), 'hold.png');
    const holdHL = await packImage(await requiredPackFile(zip, 'hold_mh.png'), 'hold_mh.png');
    staged.Hold = hold;
    staged.HoldHL = holdHL;
    const holdParts = await packAtlasParts(hold, holdAtlas);
    let holdPartsHL: { head: ImageBitmap; body: ImageBitmap; end: ImageBitmap };
    try {
      holdPartsHL = await packAtlasParts(holdHL, holdAtlasMH);
    } catch (error) {
      holdParts.head.close();
      holdParts.body.close();
      holdParts.end.close();
      throw error;
    }
    hold.close();
    holdHL.close();
    delete staged.Hold;
    delete staged.HoldHL;
    staged.HoldHead = holdParts.head;
    staged.Hold = holdParts.body;
    staged.HoldEnd = holdParts.end;
    staged.HoldHeadHL = holdPartsHL.head;
    staged.HoldHL = holdPartsHL.body;
    staged.HoldEndHL = holdPartsHL.end;
    const hitFxImage = await packImage(await requiredPackFile(zip, 'hit_fx.png'), 'hit_fx.png');
    if (hitFx[0] <= 0 || hitFx[1] <= 0 || hitFxImage.width % hitFx[0] !== 0 || hitFxImage.height % hitFx[1] !== 0 || hitFxImage.width / hitFx[0] <= 0 || hitFxImage.height / hitFx[1] <= 0) {
      hitFxImage.close();
      throw new Error(`hit_fx 图集尺寸无效：图片 ${hitFxImage.width}×${hitFxImage.height}，网格为 [${hitFx[0]},${hitFx[1]}]`);
    }
    staged.HitFXRaw = hitFxImage;
    const audioNames = [['click.ogg', 'HitSong0'], ['drag.ogg', 'HitSong1'], ['flick.ogg', 'HitSong2']] as const;
    const warnings = ['资源包中的 ending.ogg、proceed.png、retry.png 未映射（没有对应的 SimPhi 语义）'];
    // 打击音效是可选资源：很多皮肤包只提供贴图（音效由播放器/宿主提供），缺了就沿用当前音效。
    const missingAudio: string[] = [];
    for (const [filename, resourceName] of audioNames) {
      const file = zip.file(filename);
      if (file == null) { missingAudio.push(filename); continue; }
      staged[resourceName] = await audio.decode(await file.async('arraybuffer'));
    }
    if (missingAudio.length > 0) warnings.push(`资源包缺少 ${missingAudio.join('、')}，沿用当前打击音效`);
    if (info.includes('shader')) warnings.push('资源包声明了 shader，但嵌入式 SimPhi 不支持 shader 资源');
    for (const name of ['Tap', 'TapHL', 'Drag', 'DragHL', 'HoldHead', 'HoldHeadHL', 'Hold', 'HoldHL', 'HoldEnd', 'HoldEndHL', 'Flick', 'FlickHL']) {
      const image = staged[name] as ImageBitmap;
      await noteRender.update(name, image, 8080 / image.width);
    }
    await noteRender.updateFX(await createImageBitmap(hitFxImage), hitFxScale, hitFxImage.width / hitFx[0], hitFxImage.height / hitFx[1]);
    for (const [name, value] of Object.entries(staged)) res[name] = value;
    return { warnings };
  } catch (error) {
    for (const value of Object.values(staged)) if (value instanceof ImageBitmap) value.close();
    throw error;
  }
};

// ---- 资源包上传（独立 H5 用；Tw 宿主走 RPC setResourcePack）----
// 支持 PhiPack 目录结构：info.yml + click/click_mh/drag/drag_mh/flick/flick_mh/hold/hold_mh(.png)
// + hit_fx.png（可选 hitFx / hitFxScale / holdAtlas / holdAtlasMH 字段）+ click/drag/flick.ogg。
let appliedPackName = '';
function installPackUploader(): void {
  const input = document.getElementById('pack-file') as HTMLInputElement | null;
  const status = document.getElementById('pack-status');
  const label = document.getElementById('uploader-pack');
  if (input == null || status == null) return;
  const setStatus = (text: string, state?: 'ok' | 'error' | 'busy'): void => {
    status.textContent = text;
    if (state == null) delete status.dataset.state;
    else status.dataset.state = state;
  };
  input.addEventListener('change', () => {
    const file = input.files == null ? null : input.files[0];
    input.value = ''; // 允许连续上传同一个文件
    if (file == null) return;
    setStatus(`正在应用：${file.name}`, 'busy');
    label?.classList.add('disabled');
    void (async() => {
      try {
        await resourceInitialization;
        const result = await applyPackResources(await file.arrayBuffer());
        appliedPackName = file.name.replace(/\.[^.]+$/, '');
        result.warnings.forEach(warning => sendWarning(warning));
        setStatus(`皮肤：${appliedPackName}${result.warnings.length > 0 ? `（${result.warnings.length} 条提示，见日志）` : ''}`, 'ok');
        sendText('资源包已应用，重新上传谱面即可生效');
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        sendError(`资源包应用失败：${Utils.escapeHTML(message)}`);
        setStatus(`皮肤：${appliedPackName || '内置贴图'}（本次失败：${message}）`, 'error');
      } finally {
        label?.classList.remove('disabled');
      }
    })();
  });
}
installPackUploader();

// ---- 总音量 / 全屏 / 网页全屏（独立 H5 用；Tw 宿主走 RPC）----
function installMasterVolume(): void {
  const input = document.getElementById('input-master-volume') as HTMLInputElement | null;
  const output = document.getElementById('master-volume-value');
  if (input == null) return;
  const sync = (): void => {
    masterVolume = Math.max(0, Math.min(1, Number(input.value) / 100));
    if (output != null) output.textContent = `${Math.round(masterVolume * 100)}%`;
    applyVolumes();
  };
  input.addEventListener('input', sync);
  sync();
}

function installDisplayControls(): void {
  const fullscreenBtn = document.getElementById('btn-fullscreen') as HTMLInputElement | null;
  const pageBtn = document.getElementById('btn-page-fullscreen') as HTMLInputElement | null;
  // 舞台尺寸由 CSS 按视口给出（16:9 顶满），这里补一次 resize 让引擎按新尺寸重建画布
  const relayout = (): void => {
    requestAnimationFrame(() => {
      window.dispatchEvent(new Event('resize'));
      setTimeout(() => window.dispatchEvent(new Event('resize')), 120);
    });
  };
  const setImmersive = (active: boolean): void => {
    document.documentElement.classList.toggle('page-fullscreen', active);
    relayout();
  };
  if (fullscreenBtn != null) {
    fullscreenBtn.addEventListener('click', () => {
      void (async() => {
        try {
          if (document.fullscreenElement != null) await document.exitFullscreen();
          else await document.documentElement.requestFullscreen();
        } catch { /* 浏览器拒绝全屏时保持原状 */ }
        relayout();
      })();
    });
    document.addEventListener('fullscreenchange', () => {
      fullscreenBtn.value = document.fullscreenElement != null ? '退出全屏' : '全屏';
      relayout();
    });
  }
  if (pageBtn != null) {
    pageBtn.addEventListener('click', () => {
      const active = !document.documentElement.classList.contains('page-fullscreen');
      setImmersive(active);
      pageBtn.value = active ? '退出网页全屏' : '网页全屏';
    });
  }
}
installMasterVolume();
installDisplayControls();
coverPreview.invalidate();

// 开始播放时把舞台滚进视野（控制面板在手机上会占满一屏，不滚过去看不到谱面）
$id('btn-play').addEventListener('click', () => {
  setTimeout(() => {
    const stage = document.getElementById('stage');
    if (stage != null && stage.offsetParent !== null) stage.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, 400);
});

const rpcPayloadString = (payload: Readonly<Record<string, unknown>>, key: string): string => {
  const value = payload[key];
  if (typeof value !== 'string' || value.trim() === '') throw new Error(`RPC 参数无效：${key}`);
  return value;
};
const clampFinite = (value: unknown, minimum: number, maximum: number, fallback: number): number => {
  const number = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(number) ? Math.min(maximum, Math.max(minimum, number)) : fallback;
};
const automaticNoteScale = (): number => {
  // core.setNoteScale 内部已按 contentWidth 等比缩放（0.1 对应 Phigros 标准 13.175% 屏宽），不再按屏幕像素二次放大
  return 0.1;
};
const applyNoteScale = (value: unknown): void => {
  const text = typeof value === 'string' ? value.trim() : '';
  const scale = text === '' || value == null ? automaticNoteScale() : clampFinite(value, 0.05, 0.25, automaticNoteScale());
  app.setNoteScale(scale);
};
const bridgeLocation = (): { href: string; origin: string; readyState: string } => {
  try {
    return { href: window.location.href, origin: window.location.origin, readyState: document.readyState };
  } catch (error) {
    // eslint-disable-next-line @custom/no-magic-words
    console.warn('[TwPhigrosCoreDebug] location.read-failed', error);
    return { href: '<unavailable>', origin: '<unavailable>', readyState: '<unavailable>' };
  }
};
// eslint-disable-next-line @custom/no-magic-words
console.log('[TwPhigrosCoreDebug] bridge.install.before', bridgeLocation());
/* eslint-disable @stylistic/indent */
try {
  installRpcBridge({
  async setResourcePack(payload) {
    const value = payload.bytes;
    if (!(value instanceof ArrayBuffer)) throw new Error('资源包 RPC 参数无效：bytes 必须是 ArrayBuffer');
    await resourceInitialization;
    const result = await applyPackResources(value);
    result.warnings.forEach(warning => sendWarning(warning));
    return { applied: true, warnings: result.warnings };
  },
  async create(payload) {
    rpcDestroyed = false;
    rpcEnded = false;
    await resourceInitialization; // 资源(NoImage*/判定线/字体)未就绪时开播会让渲染循环每帧抛错
    const chart = payload.chart;
    if (chart == null || typeof chart !== 'object' || Array.isArray(chart)) throw new Error('谱面 JSON 必须是对象');
    // eslint-disable-next-line @custom/no-magic-words
    await loadRpcFile('twphigros-chart.json', new TextEncoder().encode(JSON.stringify(chart)).buffer);
    if (typeof payload.music === 'string' && payload.music !== '') {
      // 绝对 URL 或当前嵌入宿主文档的同源路径；不会按谱面 URL 推导。
      const musicUrl = new URL(payload.music, location.href).toString();
      await loadRpcFile(payload.music.split('/').pop() || 'music.ogg', await fetchRpcResource(musicUrl));
    }
    document.body.classList.add('embedded');
    stage.setFull(true);
    stage.resize();
    app.resizeCanvas();
    applyNoteScale(payload.scale);
    return { chart: selectchart.value, prepared: Boolean(selectchart.value), playing: false };
  },
  async createArchive(payload) {
    rpcDestroyed = false;
    rpcEnded = false;
    await resourceInitialization; // 同上：避免 createArchive -> play 抢在资源初始化之前
    const url = rpcPayloadString(payload, 'url');
    let archiveUrl = '';
    let suffix: '.zip' | '.pez' = '.zip';
    try {
      archiveUrl = new URL(url, location.href).toString();
      suffix = new URL(archiveUrl).pathname.toLowerCase().endsWith('.pez') ? '.pez' : '.zip';
    } catch {
      throw new Error(`谱面归档地址无效：${url}`);
    }
    const buffer = await fetchRpcResource(archiveUrl);
    const view = new DataView(buffer);
    if (buffer.byteLength < 4 || view.getUint32(0, false) !== 0x504b0304) {
      throw new Error(`不支持的谱面归档：${suffix} 文件不是 ZIP 格式（当前仅接受带 ZIP 签名的归档）`);
    }
    await loadRpcArchive(`twphigros-archive${suffix}`, buffer);
    if (!selectchart.value) throw new Error('归档中没有可用谱面');
    // 多难度归档：按宿主指定的 diff（如 EZ/HD/IN/AT）匹配对应谱面
    if (typeof payload.diff === 'string' && payload.diff.trim() !== '' && selectchart.options.length > 1) {
      const wanted = payload.diff.trim().toUpperCase();
      const matchedInfo = chartInfoDataList.find(item =>
        item.level != null && item.level.trim().toUpperCase().startsWith(wanted)
      );
      const matchedOpt = (matchedInfo != null
        ? Array.from(selectchart.options).find(opt => opt.value.trim() === matchedInfo.chart)
        : null) ?? Array.from(selectchart.options).find(opt =>
          new RegExp(`(^|[^A-Z])${wanted}([^A-Z]|$)`, 'i').test(opt.value)
        );
      if (matchedOpt != null && selectchart.value !== matchedOpt.value) {
        selectchart.value = matchedOpt.value;
        selectchart.dispatchEvent(new Event('change'));
      }
    }
    document.body.classList.add('embedded');
    stage.setFull(true);
    stage.resize();
    app.resizeCanvas();
    if (payload.scale != null) rpcNoteScaleExplicit = true;
    applyNoteScale(payload.scale);
    return { chart: selectchart.value, music: selectbgm.value, prepared: true, playing: false };
  },
  async resetData() {
    if (emitter.ne('stop')) await mainPlay();
    chartExtraText.value = '';
    chartShaderSources.clear();
    shaderEffects.clear();
    charts.clear();
    chartsMD5.clear();
    chartsFormat.clear();
    bgms.clear();
    bgs.clear();
    chartLineDataList.length = 0;
    chartInfoDataList.length = 0;
    selectchart.replaceChildren();
    selectbgm.replaceChildren();
    selectbg.replaceChildren();
    background.image = null;
  background.isVisible = false;
  coverPreview.invalidate();
    // 重玩同一张谱时清掉所有按资源缓存的内容，避免上一局的 UI/贴图/GIF 状态串进来
    gifProgress.clear();
    gifFrames.clear();
    gifImages.clear();
    chartVideoSources.clear();
    chartVideoPreloadTask = null;
    chartFontFamilies.clear();
    lineTintCache.clear();
    effectTintCache = new WeakMap();
    app.chart = null;
    app.bgMusic = null;
    app.bgVideo = null;
    rpcEnded = false;
    rpcNoteScaleExplicit = false;
    rpcDimExplicit = false;
    rpcOffsetExplicit = false;
    flipExplicitlyRequested = false;
    document.documentElement.classList.add('rpc-hidden');
  },
  async play() {
    await resourceInitialization;
    if (emitter.eq('stop')) await mainPlay();
    else if (emitter.eq('pause')) await mainPause();
    if (emitter.eq('stop')) throw new Error('谱面尚未准备完成');
  },
  show: () => document.documentElement.classList.remove('rpc-hidden'),
  hide: () => document.documentElement.classList.add('rpc-hidden'),
  setTransparent(enabled) {
    document.documentElement.classList.toggle('rpc-transparent', enabled);
    if (enabled) clearRpcCanvases();
  },
  setPointerPassThrough(enabled) {
    stageEl.style.pointerEvents = enabled ? 'none' : 'auto';
  },
  dumpJudge() {
    return {
      secNow: +timeChart.toFixed(2),
      perfect: stat.perfect,
      great: stat.great,
      good: stat.good,
      bad: stat.bad,
      miss: stat.miss,
      combo: stat.combo,
      maxCombo: stat.maxcombo,
      playMode: app.playMode,
      badLog: judgeBadLog.slice(0, 30)
    };
  },
  setNoteScale(payload) {
    rpcNoteScaleExplicit = true;
    applyNoteScale(payload.scale);
  },
  autoNoteScale() {
    rpcNoteScaleExplicit = false;
    app.setNoteScale(automaticNoteScale());
  },
  setPlayMode(manual) {
    checkAutoPlay.checked = !manual;
    checkAutoPlay.dispatchEvent(new Event('change'));
  },
  setRenderScale(payload) {
    app.setRenderScale(clampFinite(payload.scale, 1, 4, 3));
  },
  setFlip(payload) {
    const axis = typeof payload.axis === 'string' ? payload.axis : '无';
    const code = ({ '无': 0, 'X轴': 1, 'Y轴': 2, 'X/Y轴': 3 } as Record<string, number>)[axis];
    if (code == null) throw new Error(`不支持的翻转轴：${axis}`);
    flipExplicitlyRequested = true;
    selectflip.value = code.toString();
    selectflip.dispatchEvent(new Event('change'));
  },
  capture: () => canvas.toDataURL('image/png'),
  setBackgroundVisible(visible) {
    background.isVisible = visible;
  },
  async setBackgroundImage(dataUrl) {
    const image = await createImageBitmap(await (await fetch(dataUrl)).blob());
    background.hostImage = new ImageStore(image);
  },
  setBackgroundDim(value) {
    rpcDimExplicit = true;
    background.dim = value;
    app.brightness = value;
  },
  setChartOffset(value) {
    rpcOffsetExplicit = true;
    inputOffset.value = value.toString();
  },
  setMusicVolume(value) {
    audio.test(() => { musicController.gainNode.gain.value = value; });
  },
  setSoundVolume(value) {
    audio.test(() => { soundController.gainNode.gain.value = value; });
  },
  setParameter(name, value) {
    setRenderParameter(name, value);
  },
  async setFontUrl(url) {
    const source = /^data:/i.test(url) ? url : new URL(url, location.href).href;
    const family = 'TwPhigrosRemoteFont';
    const face = new FontFace(family, `url(${JSON.stringify(source)})`);
    await face.load();
    document.fonts.add(face);
    applyFontFamily(`${family}, sans-serif`);
  },
  getResult: () => ({
    score: stat.scoreNum,
    perfect: stat.perfect,
    good: stat.good,
    goodEarly: stat.goodEarly,
    goodLate: stat.goodLate,
    bad: stat.bad,
    miss: stat.miss,
    accuracy: stat.accNum,
    maxCombo: stat.maxcombo,
    judged: stat.all,
    judgementOffset: stat.curDispMs,
    averageJudgementOffset: stat.avgDispMs
  }),
  setting(name, enabled) {
    if (name === 'audioStable') {
      audioPlaybackMode = enabled ? 'stable' : 'lowLatency';
      audio.setPlaybackMode(audioPlaybackMode);
      return;
    }
    if (name === 'rendererEvents') {
      rendererEventsEnabled = enabled;
      return;
    }
    const checkbox = Object.entries(rpcSettings).find(([settingName]) => settingName === name)?.[1];
    if (checkbox == null) throw new Error(`Unsupported setting: ${name}`);
    checkbox.checked = enabled;
    checkbox.dispatchEvent(new Event('change'));
  },
  pause: async() => { await main.pause(); },
  resume: async() => { if (emitter.eq('pause')) await mainPause(); },
  togglePause: async() => { await mainPause(); },
  practiceOpen: enterPracticeMode,
  async practiceSetRange(payload) {
    if (practiceSelector.hidden) await showPracticePanel();
    if (practiceSelector.hidden) throw new Error('练习选择器尚未准备完成');
    practiceState = updatePracticeSelection(practiceState, payload);
    syncPracticeInputs();
  },
  practicePreview: previewPractice,
  practiceStart: beginPractice,
  practiceExit: exitPracticeMode,
  end: async() => {
    if (emitter.eq('stop')) return;
    isOutStart = true;
  },
  async destroy() {
    if (emitter.ne('stop')) await mainPlay();
    rpcDestroyed = true;
    document.documentElement.classList.add('rpc-hidden');
  },
  getState: () => rpcDestroyed ? 'destroyed' : !selectchart.value ? 'uncreated' : rpcEnded || isOutOver ? 'ended' : emitter.eq('play') ? 'playing' : emitter.eq('pause') ? 'paused' : 'ready',
  getTelemetry: () => ({
    progress: duration0 > 0 ? Math.max(0, Math.min(1, timeBgm / duration0)) : 0,
    time: timeBgm,
    duration: duration0,
    speed: app.speed,
    score: stat.scoreNum,
    perfect: stat.perfect,
    good: stat.good,
    goodEarly: stat.goodEarly,
    goodLate: stat.goodLate,
    bad: stat.bad,
    miss: stat.miss,
    accuracy: stat.accNum,
    combo: stat.combo,
    maxCombo: stat.maxcombo,
    autoplay: app.playMode === 1,
    judgementOffset: stat.curDispMs,
    averageJudgementOffset: stat.avgDispMs
  })
  });
  // eslint-disable-next-line @custom/no-magic-words
  console.log('[TwPhigrosCoreDebug] bridge.install.after', bridgeLocation());
} catch (error) {
  // eslint-disable-next-line @custom/no-magic-words
  console.error('[TwPhigrosCoreDebug] bridge.install.error', bridgeLocation(), error);
  throw error;
}
/* eslint-enable @stylistic/indent */






