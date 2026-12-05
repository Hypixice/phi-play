/**
 * 本地资源缓存：首次进入把音频/头像/成绩图等静态资源抓进 CacheStorage，
 * 之后所有播放与显示都走「缓存优先」的 blob URL。
 *
 * 说明：
 *  - 只用 CacheStorage（`window.caches`），不依赖 Service Worker，兼容性好；
 *  - 不支持 CacheStorage 的浏览器（或非安全上下文）自动退化为直连 URL；
 *  - 一次会话内对同一 URL 复用同一个 blob URL，避免反复 createObjectURL 造成泄漏。
 */

const CACHE_NAME = 'phiplay-assets-v1';
const objectUrls = new Map<string, string>();
const pending = new Map<string, Promise<string>>();

export function cacheSupported(): boolean {
  return typeof window !== 'undefined' && 'caches' in window;
}

async function openCache(): Promise<Cache | null> {
  if (!cacheSupported()) return null;
  try {
    return await window.caches.open(CACHE_NAME);
  } catch {
    return null;
  }
}

async function readCached(url: string): Promise<Blob | null> {
  const cache = await openCache();
  if (cache == null) return null;
  try {
    const response = await cache.match(url);
    if (response == null) return null;
    return await response.blob();
  } catch {
    return null;
  }
}

async function writeCached(url: string, blob: Blob): Promise<void> {
  const cache = await openCache();
  if (cache == null) return;
  try {
    await cache.put(url, new Response(blob, { headers: { 'Content-Type': blob.type || 'application/octet-stream' } }));
  } catch { /* 配额或权限问题：忽略 */ }
}

/** 把资源取成对象 URL（缓存优先）。失败时返回绝对 URL，保证 iOS Safari 与子路径部署均可用 */
export async function assetUrl(url: string): Promise<string> {
  const resolved = typeof document !== 'undefined' ? new URL(url, document.baseURI).href : url;
  const cached = objectUrls.get(resolved);
  if (cached != null) return cached;
  const running = pending.get(resolved);
  if (running != null) return running;
  const task = (async (): Promise<string> => {
    let blob = await readCached(resolved);
    if (blob == null) {
      try {
        const response = await fetch(resolved);
        if (!response.ok) return resolved;
        blob = await response.blob();
        await writeCached(resolved, blob);
      } catch {
        return resolved;
      }
    }
    try {
      const objectUrl = URL.createObjectURL(blob);
      objectUrls.set(resolved, objectUrl);
      return objectUrl;
    } catch {
      return resolved;
    }
  })();
  pending.set(resolved, task);
  const result = await task;
  pending.delete(resolved);
  return result;
}

/** 资源是否已经在缓存里（用于「是否首次进入」的判断） */
export async function isCached(url: string): Promise<boolean> {
  return (await readCached(url)) != null;
}

/** 批量预热，返回成功条数；onProgress 用来驱动提示文案 */
export async function precache(urls: readonly string[], onProgress?: (done: number, total: number) => void): Promise<number> {
  let done = 0;
  for (const url of urls) {
    try {
      await assetUrl(url);
      done += 1;
    } catch { /* 单个失败不影响其它 */ }
    onProgress?.(done, urls.length);
  }
  return done;
}

/** UI 层所有静态资源清单（与 ui/public 下保持一致） */
export const AUDIO_FILES = [
  'title',
  'chapter',
  'ui-click',
  'ui-expand',
  'ui-start',
  'ui-switch',
  'ui-pause',
  'ui-pause-back',
  'ui-result',
  'ui-touch-start'
] as const;

export function audioUrl(name: string): string {
  return `./audio/${name}.ogg`;
}

export const STATIC_ASSETS: readonly string[] = [
  ...AUDIO_FILES.map(audioUrl),
  './avatar/default.png',
  './fonts/Phigros.woff2',
  './packs/phi-default.pack',
  './grades/AP.svg',
  './grades/V.svg',
  './grades/S.svg',
  './grades/A.svg',
  './grades/B.svg',
  './grades/C.svg',
  './grades/F.svg'
];
