/**
 * 材质包（skin pack）管理。
 *
 * 一份材质包就是一个 zip：音符贴图 png + 打击音效 ogg。核心页通过
 * RPC `setResourcePack` 拿到原始字节自己解；UI 这边也需要同一份字节，
 * 因为「设置页的打击测试区」要在宿主里放音效——不能借用 iframe 内部的
 * 播放（那要先把谱面跑起来）。
 *
 * 所以这里是唯一出口：默认包 + 用户上传的自定义包（存 IndexedDB）。
 */

import JSZip from 'jszip';
import { storage } from './storage';

export const DEFAULT_PACK_URL = './packs/phi-default.pack';

const KEY_BYTES = 'resourcePackBlob';
const KEY_NAME = 'resourcePackName';

export interface ResolvedPack {
  bytes: ArrayBuffer;
  /** 展示用文件名 */
  name: string;
  /** true 表示用户自己导入的 */
  custom: boolean;
}

let cached: ResolvedPack | null = null;

/** 缓存打包音频的 blob URL，换包时要先撤销，不然一直占内存 */
let audioCache: { pack: ResolvedPack; urls: Record<string, string> } | null = null;

export async function getCustomPack(): Promise<ResolvedPack | null> {
  const blob = await storage.getProfileValue<Blob>(KEY_BYTES);
  if (!(blob instanceof Blob)) return null;
  const name = (await storage.getProfileValue<string>(KEY_NAME)) || 'custom.pack';
  return { bytes: await blob.arrayBuffer(), name, custom: true };
}

export async function getCustomPackName(): Promise<string | null> {
  const blob = await storage.getProfileValue<Blob>(KEY_BYTES);
  if (!(blob instanceof Blob)) return null;
  return (await storage.getProfileValue<string>(KEY_NAME)) || 'custom.pack';
}

/** 默认包 / 自定义包，二选一。调用方只关心「最终要给核心哪份字节」。 */
export async function resolvePack(): Promise<ResolvedPack> {
  if (cached != null) return cached;
  const custom = await getCustomPack();
  if (custom != null) {
    cached = custom;
    return cached;
  }
  const res = await fetch(DEFAULT_PACK_URL);
  if (!res.ok) throw new Error('读取默认材质包失败：HTTP ' + res.status);
  cached = { bytes: await res.arrayBuffer(), name: 'phi-default.pack', custom: false };
  return cached;
}

/** 只读校验：必须是能打开的 zip，且至少有一张音符贴图，避免用户瞎选文件。 */
async function inspectPack(bytes: ArrayBuffer): Promise<{ notes: string[]; sounds: string[] }> {
  const zip = await JSZip.loadAsync(bytes);
  const names = Object.keys(zip.files).filter(k => !zip.files[k].dir);
  const base = (k: string) => (k.split('/').pop() || k).toLowerCase();
  const notes = names.filter(k => /\.(png|jpg|jpeg|webp)$/i.test(k) && /(note|click|drag|flick|hold)/i.test(base(k)));
  const sounds = names.filter(k => /\.(ogg|mp3|wav)$/i.test(k));
  if (notes.length === 0 && sounds.length === 0) {
    throw new Error('这个压缩包里没有音符贴图或音效，不是 PhiPlay 材质包');
  }
  return { notes, sounds };
}

export async function importCustomPack(file: File): Promise<string> {
  const bytes = await file.arrayBuffer();
  await inspectPack(bytes); // 不合格直接抛，不写库
  await storage.putProfileValue(KEY_BYTES, new Blob([bytes], { type: 'application/zip' }));
  await storage.putProfileValue(KEY_NAME, file.name);
  cached = null;
  revokeAudioCache();
  return file.name;
}

export async function clearCustomPack(): Promise<void> {
  await storage.putProfileValue(KEY_BYTES, null);
  await storage.putProfileValue(KEY_NAME, null);
  cached = null;
  revokeAudioCache();
}

function revokeAudioCache() {
  if (audioCache == null) return;
  for (const url of Object.values(audioCache.urls)) URL.revokeObjectURL(url);
  audioCache = null;
}

/**
 * 把包里的音效解成 blob URL，键是去掉扩展名的文件名（click / drag / flick …）。
 * 设置页的打击音效就从这里取 click。
 */
export async function getPackSounds(pack?: ResolvedPack): Promise<Record<string, string>> {
  const target = pack ?? (await resolvePack());
  if (audioCache != null && audioCache.pack === target) return audioCache.urls;

  revokeAudioCache();
  const zip = await JSZip.loadAsync(target.bytes);
  const urls: Record<string, string> = {};
  for (const key of Object.keys(zip.files)) {
    const entry = zip.files[key];
    if (entry.dir || !/\.(ogg|mp3|wav)$/i.test(key)) continue;
    const base = (key.split('/').pop() || key).replace(/\.[^.]+$/, '').toLowerCase();
    if (urls[base] != null) continue;
    urls[base] = URL.createObjectURL(await entry.async('blob'));
  }
  audioCache = { pack: target, urls };
  return urls;
}

/** 当前生效的包名（设置页 / MOD 页显示用） */
export async function currentPackLabel(): Promise<string> {
  const pack = await resolvePack();
  return pack.custom ? pack.name : '默认材质包';
}
