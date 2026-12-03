// eslint-disable-next-line @custom/no-magic-words
const RPC_NAMESPACE = 'twphigros';
const RPC_OPERATIONS = [
  'create',
  'createArchive',
  'setResourcePack',
  'resetData',
  'play',
  'show',
  'hide',
  'setTransparent',
  'setPointerPassThrough',
  'setNoteScale',
  'dumpJudge',
  'autoNoteScale',
  'setPlayMode',
  'setRenderScale',
  'setFlip',
  'capture',
  'setBackgroundVisible',
  'setBackgroundImage',
  'setBackgroundDim',
  'setChartOffset',
  'setMusicVolume',
  'setSoundVolume',
  'setParameter',
  'setFontUrl',
  'getResult',
  'setting',
  'pause',
  'resume',
  'togglePause',
  'practiceOpen',
  'practiceSetRange',
  'practicePreview',
  'practiceStart',
  'practiceExit',
  'end',
  'destroy'
] as const;
type RpcOperation = typeof RPC_OPERATIONS[number];
type PlaybackState = 'uncreated' | 'ready' | 'playing' | 'paused' | 'ended' | 'destroyed';
interface RpcRequest {
  readonly namespace: typeof RPC_NAMESPACE;
  readonly type: 'request';
  readonly id: string;
  readonly op: RpcOperation;
  readonly payload: Readonly<Record<string, unknown>>;
}
interface Telemetry {
  readonly progress: number;
  readonly time: number;
  readonly duration: number;
  readonly speed: number;
  readonly score: number;
  readonly perfect: number;
  readonly good: number;
  readonly goodEarly: number;
  readonly goodLate: number;
  readonly bad: number;
  readonly miss: number;
  readonly accuracy: number;
  readonly combo: number;
  readonly maxCombo: number;
  readonly autoplay: boolean;
  readonly judgementOffset: number;
  readonly averageJudgementOffset: number;
}
export interface RpcBridgeActions {
  readonly create: (payload: Readonly<Record<string, unknown>>) => Promise<unknown>;
  readonly createArchive: (payload: Readonly<Record<string, unknown>>) => Promise<unknown>;
  readonly setResourcePack: (payload: Readonly<Record<string, unknown>>) => Promise<unknown>;
  readonly resetData: () => Promise<void>;
  readonly play: () => Promise<void>;
  readonly show: () => void;
  readonly hide: () => void;
  readonly setTransparent: (enabled: boolean) => void;
  readonly setPointerPassThrough: (enabled: boolean) => void;
  readonly setNoteScale: (payload: Readonly<Record<string, unknown>>) => void;
  readonly dumpJudge: () => unknown;
  readonly autoNoteScale: () => void;
  readonly setPlayMode: (manual: boolean) => void;
  readonly setRenderScale: (payload: Readonly<Record<string, unknown>>) => void;
  readonly setFlip: (payload: Readonly<Record<string, unknown>>) => void;
  readonly capture: () => string;
  readonly setBackgroundVisible: (visible: boolean) => void;
  readonly setBackgroundImage: (dataUrl: string) => Promise<void>;
  readonly setBackgroundDim: (value: number) => void;
  readonly setChartOffset: (value: number) => void;
  readonly setMusicVolume: (value: number) => void;
  readonly setSoundVolume: (value: number) => void;
  readonly setParameter: (name: string, value: number) => void;
  readonly setFontUrl: (url: string) => Promise<void>;
  readonly getResult: () => Readonly<Record<string, number>>;
  readonly setting: (name: string, enabled: boolean) => void;
  readonly pause: () => Promise<void>;
  readonly resume: () => Promise<void>;
  readonly togglePause: () => Promise<void>;
  readonly practiceOpen: () => Promise<void>;
  readonly practiceSetRange: (payload: Readonly<Record<string, unknown>>) => Promise<void>;
  readonly practicePreview: () => void;
  readonly practiceStart: () => Promise<void>;
  readonly practiceExit: () => Promise<void>;
  readonly end: () => Promise<void>;
  readonly destroy: () => Promise<void>;
  readonly getState: () => PlaybackState;
  readonly getTelemetry: () => Telemetry;
}
class RpcRequestError extends Error {
  public readonly name = 'RpcRequestError';
}
function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function parseConcreteOrigin(value: string | null): string | null {
  if (value == null || value === '') return null;
  try {
    const origin = new URL(value).origin;
    return origin === 'null' ? null : origin;
  } catch {
    return null;
  }
}
function resolveParentOrigin(): string | null {
  const referrerOrigin = parseConcreteOrigin(document.referrer);
  if (referrerOrigin != null) return referrerOrigin;
  return parseConcreteOrigin(new URL(window.location.href).searchParams.get('parentOrigin'));
}
function parseRequest(value: unknown): RpcRequest | null {
  if (!isRecord(value) || value.namespace !== RPC_NAMESPACE || value.type !== 'request') return null;
  if (typeof value.id !== 'string' || !value.id || typeof value.op !== 'string') return null;
  const operation = RPC_OPERATIONS.find(candidate => candidate === value.op);
  if (operation == null) return null;
  if (value.payload != null && !isRecord(value.payload)) return null;
  return {
    namespace: RPC_NAMESPACE,
    type: 'request',
    id: value.id,
    op: operation,
    payload: value.payload || {}
  };
}
function requiredBoolean(payload: Readonly<Record<string, unknown>>, key: string): boolean {
  const value = payload[key];
  if (typeof value !== 'boolean') throw new RpcRequestError(`Invalid boolean payload field: ${key}`);
  return value;
}
function requiredString(payload: Readonly<Record<string, unknown>>, key: string): string {
  const value = payload[key];
  if (typeof value !== 'string' || !value) throw new RpcRequestError(`Invalid string payload field: ${key}`);
  return value;
}
function postEvent(targetOrigin: string, event: string, payload: object = {}): void {
  window.parent.postMessage({ namespace: RPC_NAMESPACE, type: 'event', event, ...payload }, targetOrigin);
}
function bridgeLocation(): { href: string; origin: string; readyState: string } {
  try {
    return { href: window.location.href, origin: window.location.origin, readyState: document.readyState };
  } catch (error) {
    // eslint-disable-next-line @custom/no-magic-words
    console.warn('[TwPhigrosCoreDebug] location.read-failed', error);
    return { href: '<unavailable>', origin: '<unavailable>', readyState: '<unavailable>' };
  }
}
async function dispatchRequest(request: RpcRequest, actions: RpcBridgeActions): Promise<unknown> {
  switch (request.op) {
    case 'create':
      return actions.create(request.payload);
    case 'createArchive':
      return actions.createArchive(request.payload);
    case 'setResourcePack':
      return actions.setResourcePack(request.payload);
    case 'resetData':
      return actions.resetData();
    case 'play':
      return actions.play();
    case 'show':
      return actions.show();
    case 'hide':
      return actions.hide();
    case 'setTransparent':
      return actions.setTransparent(requiredBoolean(request.payload, 'enabled'));
    case 'setPointerPassThrough':
      return actions.setPointerPassThrough(requiredBoolean(request.payload, 'enabled'));
    case 'setNoteScale':
      return actions.setNoteScale(request.payload);
    case 'dumpJudge':
      return actions.dumpJudge();
    case 'autoNoteScale':
      return actions.autoNoteScale();
    case 'setPlayMode':
      return actions.setPlayMode(requiredBoolean(request.payload, 'manual'));
    case 'setRenderScale':
      return actions.setRenderScale(request.payload);
    case 'setFlip':
      return actions.setFlip(request.payload);
    case 'capture':
      return actions.capture();
    case 'setBackgroundVisible':
      return actions.setBackgroundVisible(requiredBoolean(request.payload, 'visible'));
    case 'setBackgroundImage':
      return actions.setBackgroundImage(requiredString(request.payload, 'dataUrl'));
    case 'setBackgroundDim': {
      const value = request.payload.value;
      if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 1) throw new RpcRequestError('Invalid background dim');
      return actions.setBackgroundDim(value);
    }
    case 'setChartOffset': {
      const value = request.payload.offset;
      if (typeof value !== 'number' || !Number.isFinite(value) || value < -400 || value > 600) throw new RpcRequestError('Invalid chart offset');
      return actions.setChartOffset(value);
    }
    case 'setMusicVolume': {
      const value = request.payload.value;
      if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 1) throw new RpcRequestError('Invalid music volume');
      return actions.setMusicVolume(value);
    }
    case 'setSoundVolume': {
      const value = request.payload.value;
      if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 1) throw new RpcRequestError('Invalid sound volume');
      return actions.setSoundVolume(value);
    }
    case 'setParameter': {
      const name = requiredString(request.payload, 'name');
      const value = request.payload.value;
      if (typeof value !== 'number' || !Number.isFinite(value)) throw new RpcRequestError('Invalid parameter value');
      return actions.setParameter(name, value);
    }
    case 'setFontUrl':
      return actions.setFontUrl(requiredString(request.payload, 'url'));
    case 'getResult':
      return actions.getResult();
    case 'setting':
      return actions.setting(requiredString(request.payload, 'name'), requiredBoolean(request.payload, 'enabled'));
    case 'pause':
      return actions.pause();
    case 'resume':
      return actions.resume();
    case 'togglePause':
      return actions.togglePause();
    case 'practiceOpen':
      return actions.practiceOpen();
    case 'practiceSetRange': {
      const start = request.payload.start;
      const end = request.payload.end;
      const speed = request.payload.speed;
      const loop = request.payload.loop;
      if ([start, end, speed].some(value => typeof value !== 'number' || !Number.isFinite(value))) throw new RpcRequestError('Invalid practice range');
      if (typeof loop !== 'boolean') throw new RpcRequestError('Invalid practice loop');
      return actions.practiceSetRange(request.payload);
    }
    case 'practicePreview':
      return actions.practicePreview();
    case 'practiceStart':
      return actions.practiceStart();
    case 'practiceExit':
      return actions.practiceExit();
    case 'end':
      return actions.end();
    case 'destroy':
      return actions.destroy();
    default:
      return assertNever(request.op);
  }
}
function assertNever(value: never): never {
  throw new RpcRequestError(`Unsupported RPC operation: ${String(value)}`);
}
export function installRpcBridge(actions: RpcBridgeActions): void {
  // eslint-disable-next-line @custom/no-magic-words
  console.log('[TwPhigrosCoreDebug] bridge.install.enter', bridgeLocation());
  let lastState: PlaybackState | null = null;
  let lastTelemetry = '';
  let lastTelemetryTime = Number.NEGATIVE_INFINITY;
  const parentOrigin = resolveParentOrigin();
  const targetOrigin = parentOrigin ?? '*'; // srcdoc/blob-hosted iframes can hide the embedder origin, so fall back to "*" only when we cannot derive a concrete one.
  const postBridgeEvent = (event: string, payload: object = {}): void => {
    if (event === 'bridgeReady' || event === 'hostReady') {
      // eslint-disable-next-line @custom/no-magic-words
      console.log('[TwPhigrosCoreDebug] bridge.send', event, bridgeLocation());
    }
    postEvent(targetOrigin, event, payload);
  };
  const publishState = () => {
    const state = actions.getState();
    if (state !== lastState) {
      const previousState = lastState;
      lastState = state;
      postBridgeEvent('state', { state });
      if (previousState === 'playing' && state === 'paused') postBridgeEvent('paused');
       if (state === 'ended') postBridgeEvent('ended', { ...actions.getTelemetry(), result: actions.getResult() });
    }
    const telemetry = actions.getTelemetry();
    const serialized = JSON.stringify(telemetry);
    const now = performance.now();
    if (serialized !== lastTelemetry && now - lastTelemetryTime >= 100) {
      lastTelemetry = serialized;
      lastTelemetryTime = now;
      postBridgeEvent('progress', telemetry);
    }
  };
  window.addEventListener('message', event => {
    if (event.source !== window.parent) return;
    if (isRecord(event.data) && event.data.namespace === RPC_NAMESPACE && event.data.type === 'probe') {
      // eslint-disable-next-line @custom/no-magic-words
      console.log('[TwPhigrosCoreDebug] bridge.probe.received', bridgeLocation());
      postBridgeEvent('bridgeReady');
      postBridgeEvent('hostReady');
      postBridgeEvent('ready', { ...actions.getTelemetry(), prepared: false });
      publishState();
      return;
    }
    if (parentOrigin != null && event.origin !== parentOrigin) return;
    const request = parseRequest(event.data);
    if (request == null) return;
    const handler = async() => {
      try {
        const result = await dispatchRequest(request, actions);
        window.parent.postMessage({ namespace: RPC_NAMESPACE, type: 'response', id: request.id, ok: true, result }, targetOrigin);
        if (isRecord(result) && result.prepared === true) postBridgeEvent('ready', { ...actions.getTelemetry(), prepared: true });
      } catch (error) { // no-excuse-ok: catch -- RPC boundary must translate every failure.
        const message = error instanceof Error ? error.message : String(error);
        window.parent.postMessage({ namespace: RPC_NAMESPACE, type: 'response', id: request.id, ok: false, error: message }, targetOrigin);
        postBridgeEvent('error', { error: message });
      }
      publishState();
    };
    handler().catch((error: unknown) => {
      window.setTimeout(() => { throw error });
    });
  });
  // eslint-disable-next-line @custom/no-magic-words
  console.log('[TwPhigrosCoreDebug] bridge.listener.installed', bridgeLocation());
  postBridgeEvent('bridgeReady');
  postBridgeEvent('hostReady');
  window.setInterval(publishState, 100);
  postBridgeEvent('ready', { ...actions.getTelemetry(), prepared: false });
  publishState();
}
