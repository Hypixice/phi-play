/**
 * 本地存档层（IndexedDB）。
 * UI 框架自己的数据，引擎（核心）完全不碰这里：
 *   charts  —— 导入的谱面（原始文件 Blob + 解析出的元信息 + 封面）
 *   scores  —— 每个谱面/难度若干条成绩记录
 *   profile —— 玩家名、头像、挑战值等
 */

export interface ChartDiff {
  /** 难度名，如 EZ / HD / IN / AT / SP */
  name: string;
  /** 定数（字符串，'?' 表示未知） */
  level: string;
}

export interface StoredChart {
  id: string;
  title: string;
  artist: string;
  charter: string;
  illus: string;
  /** 封面（缩略图 dataURL，列表直接用） */
  cover: string | null;
  /** 曲绘宽度（0 表示「已经尝试升级过但失败」，避免每次启动都重试） */
  coverW?: number;
  /** 原始谱面文件，播放时交给核心 */
  file: Blob;
  fileName: string;
  diffs: ChartDiff[];
  /** 所属章节（章节管理里新建的分组），空表示「未分组」 */
  chapterId?: string;
  /** 音频在压缩包内的文件名（选曲预览用；空串表示交给核心自己找） */
  musicName?: string;
  /** Phira 的预览区间（秒），null 表示未提供 */
  previewStart?: number | null;
  previewEnd?: number | null;
  importedAt: number;
}

export interface StoredScore {
  chartId: string;
  diff: string;
  score: number;
  acc: number;
  grade: string;
  combo: number;
  ts: number;
  level: string;
}

export interface StoredProfile {
  key: 'main';
  name: string;
  avatar: string | null;
  challenge: number;
}

const DB_NAME = 'phiplay';
const DB_VERSION = 1;

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise != null) return dbPromise;
  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('charts')) db.createObjectStore('charts', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('scores')) db.createObjectStore('scores', { keyPath: ['chartId', 'diff'] });
      if (!db.objectStoreNames.contains('profile')) db.createObjectStore('profile', { keyPath: 'key' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('打开本地数据库失败'));
  });
  return dbPromise;
}

function run<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest | void): Promise<T> {
  return openDb().then(db => new Promise<T>((resolve, reject) => {
    const tx = db.transaction(store, mode);
    const objectStore = tx.objectStore(store);
    let result: unknown;
    const request = fn(objectStore);
    if (request instanceof IDBRequest) request.onsuccess = () => { result = request.result; };
    tx.oncomplete = () => resolve(result as T);
    tx.onerror = () => reject(tx.error ?? new Error('本地数据库操作失败'));
    tx.onabort = () => reject(tx.error ?? new Error('本地数据库操作中止'));
  }));
}

export const storage = {
  init: (): Promise<void> => openDb().then(() => undefined),

  listCharts(): Promise<StoredChart[]> {
    return run<StoredChart[]>('charts', 'readonly', s => s.getAll()).then(list =>
      list.sort((a, b) => a.importedAt - b.importedAt));
  },
  putChart(chart: StoredChart): Promise<void> {
    return run<void>('charts', 'readwrite', s => s.put(chart));
  },
  deleteChart(id: string): Promise<void> {
    return run<void>('charts', 'readwrite', s => s.delete(id))
      .then(() => run<void>('scores', 'readwrite', s => s.delete(IDBKeyRange.bound([id, ''], [id, '\uffff'], false, false))));
  },

  listScores(): Promise<StoredScore[]> {
    return run<StoredScore[]>('scores', 'readonly', s => s.getAll());
  },
  putScore(score: StoredScore): Promise<void> {
    return run<void>('scores', 'readwrite', s => s.put(score));
  },
  deleteScore(chartId: string, diff: string): Promise<void> {
    return run<void>('scores', 'readwrite', s => s.delete([chartId, diff]));
  },

  getProfile(): Promise<StoredProfile | undefined> {
    return run<StoredProfile | undefined>('profile', 'readonly', s => s.get('main'));
  },
  putProfile(profile: StoredProfile): Promise<void> {
    return run<void>('profile', 'readwrite', s => s.put(profile));
  },

  /** profile store 里的通用键值（章节列表、设置等 UI 侧数据） */
  getProfileValue<T>(key: string): Promise<T | undefined> {
    return run<{ key: string; value: T } | undefined>('profile', 'readonly', s => s.get(key))
      .then(record => record?.value);
  },
  putProfileValue<T>(key: string, value: T): Promise<void> {
    return run<void>('profile', 'readwrite', s => s.put({ key, value }));
  }
};
