/**
 * 谱面市场（对接 Phira 社区公开谱面接口 / 本地或云端 pyapi 代理）
 *
 * 支持：
 *  - 搜索、分类（常规/整活/纯配置/视觉）、排序（最新/评分/名称）、分页；
 *  - 卡片内直接试听预览音频；
 *  - 一键拉取 .pez 谱面并走本地 importChartFile() 自动导入曲库；
 *  - 可配置代理地址（支持直连 api.phira.cn 或自建 pyapi 代理解决 CORS）。
 */
import { sfx } from './audio';

export interface MarketChartItem {
  id: number;
  name: string;
  level: string;
  difficulty?: number;
  charter: string;
  composer: string;
  illustrator?: string;
  description?: string;
  illustration: string;
  preview: string;
  file: string;
  rating?: number;
  ratingCount?: number;
}

export interface MarketOptions {
  /** 已导入的文件名集合，用来标记「已导入」 */
  getImportedNames: () => Set<string>;
  /** 下载完成后交由宿主导入并落库 */
  onImportFile: (file: File) => Promise<void>;
  onToast: (message: string) => void;
}

const API_BASE_KEY = 'biligros_market_api_base';
const DEFAULT_DIRECT_API = 'https://api.phira.cn';
const DEFAULT_LOCAL_PROXY = 'http://127.0.0.1:8787';

function getSavedApiBase(): string {
  try {
    const saved = localStorage.getItem(API_BASE_KEY);
    if (saved != null && saved.trim() !== '') return saved.trim().replace(/\/+$/, '');
  } catch { /* ignore */ }
  // api.phira.cn 已原生支持 CORS（Access-Control-Allow-Origin: *），默认直连即可，也可在接口设置切换到本地 pyapi
  return DEFAULT_DIRECT_API;
}

function saveApiBase(base: string): void {
  try {
    localStorage.setItem(API_BASE_KEY, base.trim().replace(/\/+$/, ''));
  } catch { /* ignore */ }
}

function isProxyBase(base: string): boolean {
  return !/api\.phira\.cn$/i.test(base.replace(/^https?:\/\//i, '').replace(/\/.*$/, ''));
}

function resolveResourceUrl(base: string, rawUrl: string): string {
  if (!rawUrl) return '';
  if (isProxyBase(base)) {
    return `${base}/api/proxy?url=${encodeURIComponent(rawUrl)}`;
  }
  return rawUrl;
}

function escapeHtml(text: string): string {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function chartFileName(item: MarketChartItem): string {
  const safe = (item.name || `phira-${item.id}`).replace(/[\\/:*?"<>|]+/g, '_').slice(0, 64);
  return `${safe}-${item.id}.pez`;
}

export function openChartMarket(options: MarketOptions): void {
  document.querySelectorAll('.phi-market-backdrop').forEach(el => el.remove());

  let apiBase = getSavedApiBase();
  let search = '';
  let division = '';
  let order = '-updated';
  let page = 1;
  let totalCount = 0;
  let loading = false;
  let items: MarketChartItem[] = [];
  let errorText = '';
  const importingIds = new Set<number>();

  let previewAudio: HTMLAudioElement | null = null;
  let previewId: number | null = null;

  const stopPreview = (): void => {
    if (previewAudio != null) {
      previewAudio.pause();
      previewAudio.src = '';
      previewAudio = null;
    }
    previewId = null;
  };

  const backdrop = document.createElement('div');
  backdrop.className = 'phi-market-backdrop';
  backdrop.innerHTML = `
    <div class="phi-market" role="dialog" aria-modal="true">
      <div class="phi-market__head">
        <div class="phi-market__title-group">
          <span class="phi-dialog__bar"></span>
          <span class="phi-market__title">谱面市场</span>
          <span class="phi-market__sub">Phira Community</span>
        </div>
        <div class="phi-market__head-right">
          <button type="button" class="phi-market__chip" data-role="toggle-api"><span>接口设置</span></button>
          <button type="button" class="phi-market__close" data-role="close">✕</button>
        </div>
      </div>

      <div class="phi-market__api-bar" data-role="api-bar" hidden>
        <span class="phi-market__api-lbl">API / pyapi 代理：</span>
        <input type="text" class="phi-market__api-input" data-role="api-input" value="${escapeHtml(apiBase)}" placeholder="http://127.0.0.1:8787 或 https://api.phira.cn" />
        <button type="button" class="phi-market__chip" data-role="api-local"><span>本地 pyapi</span></button>
        <button type="button" class="phi-market__chip" data-role="api-direct"><span>直连 Phira</span></button>
        <button type="button" class="phi-market__chip phi-market__chip--primary" data-role="api-apply"><span>应用</span></button>
      </div>

      <div class="phi-market__toolbar">
        <form class="phi-market__search" data-role="search-form">
          <input type="text" class="phi-market__search-input" data-role="search-input" placeholder="搜索曲名、曲师、谱师..." />
          <button type="submit" class="phi-market__btn-slanted"><span>搜索</span></button>
        </form>
        <div class="phi-market__filters">
          <select class="phi-market__select" data-role="division">
            <option value="">全部分类</option>
            <option value="regular">常规 (Regular)</option>
            <option value="troll">整活 (Troll)</option>
            <option value="plain">纯配置 (Plain)</option>
            <option value="visual">视觉 (Visual)</option>
          </select>
          <select class="phi-market__select" data-role="order">
            <option value="-updated">最新更新</option>
            <option value="-rating">最高评分</option>
            <option value="name">按名称</option>
          </select>
        </div>
      </div>

      <div class="phi-market__body" data-role="body"></div>

      <div class="phi-market__foot">
        <span class="phi-market__status" data-role="status">准备就绪</span>
        <div class="phi-market__pager">
          <button type="button" class="phi-market__btn-slanted" data-role="prev"><span>上一页</span></button>
          <span class="phi-market__page-num tabular" data-role="page-num">1</span>
          <button type="button" class="phi-market__btn-slanted" data-role="next"><span>下一页</span></button>
        </div>
      </div>
    </div>
  `;

  document.body.append(backdrop);
  requestAnimationFrame(() => backdrop.classList.add('open'));

  const bodyEl = backdrop.querySelector<HTMLElement>('[data-role="body"]')!;
  const statusEl = backdrop.querySelector<HTMLElement>('[data-role="status"]')!;
  const pageNumEl = backdrop.querySelector<HTMLElement>('[data-role="page-num"]')!;
  const prevBtn = backdrop.querySelector<HTMLButtonElement>('[data-role="prev"]')!;
  const nextBtn = backdrop.querySelector<HTMLButtonElement>('[data-role="next"]')!;
  const apiBar = backdrop.querySelector<HTMLElement>('[data-role="api-bar"]')!;
  const apiInput = backdrop.querySelector<HTMLInputElement>('[data-role="api-input"]')!;
  const searchInput = backdrop.querySelector<HTMLInputElement>('[data-role="search-input"]')!;
  const divisionSelect = backdrop.querySelector<HTMLSelectElement>('[data-role="division"]')!;
  const orderSelect = backdrop.querySelector<HTMLSelectElement>('[data-role="order"]')!;

  const close = (): void => {
    stopPreview();
    window.removeEventListener('keydown', onKey, true);
    backdrop.classList.remove('open');
    window.setTimeout(() => backdrop.remove(), 180);
  };

  const onKey = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      sfx.play('ui-click', 0.35);
      close();
    }
  };
  window.addEventListener('keydown', onKey, true);

  const renderCards = (): void => {
    const imported = options.getImportedNames();
    const maxPage = Math.max(1, Math.ceil(totalCount / 24));
    pageNumEl.textContent = `${page} / ${maxPage}`;
    prevBtn.disabled = loading || page <= 1;
    nextBtn.disabled = loading || page >= maxPage;

    if (loading) {
      bodyEl.innerHTML = '<div class="phi-market__empty">正在加载 Phira 社区谱面...</div>';
      statusEl.textContent = `连接源：${apiBase}`;
      return;
    }

    if (errorText) {
      bodyEl.innerHTML = `
        <div class="phi-market__empty phi-market__empty--err">
          <p>${escapeHtml(errorText)}</p>
          <p class="phi-market__hint">提示：浏览器直连 api.phira.cn 可能被 CORS 拦截；可运行项目内 <code>python pyapi/server.py</code> 并在右上角「接口设置」中切换到 <code>http://127.0.0.1:8787</code>。</p>
          <button type="button" class="phi-market__btn-slanted" data-role="retry"><span>重试</span></button>
        </div>
      `;
      bodyEl.querySelector('[data-role="retry"]')?.addEventListener('click', () => void fetchPage());
      statusEl.textContent = `连接失败 · ${apiBase}`;
      return;
    }

    if (items.length === 0) {
      bodyEl.innerHTML = '<div class="phi-market__empty">没有找到匹配的谱面</div>';
      statusEl.textContent = `共 0 首 · ${apiBase}`;
      return;
    }

    statusEl.textContent = `共 ${totalCount} 首 · 源：${apiBase}`;
    bodyEl.innerHTML = `<div class="phi-market__grid">${items.map(item => {
      const fname = chartFileName(item);
      const isImported = imported.has(fname);
      const isBusy = importingIds.has(item.id);
      const isPlaying = previewId === item.id;
      const coverUrl = resolveResourceUrl(apiBase, item.illustration);
      const ratingStr = typeof item.rating === 'number' && item.rating > 0 ? `★ ${(item.rating * 5).toFixed(1)}` : '';
      return `
        <div class="phi-market__card" data-id="${item.id}">
          <div class="phi-market__cover">
            <img src="${escapeHtml(coverUrl)}" alt="${escapeHtml(item.name)}" loading="lazy" />
            <span class="phi-market__lv tabular">${escapeHtml(item.level || 'IN')}</span>
            ${ratingStr ? `<span class="phi-market__rating tabular">${escapeHtml(ratingStr)}</span>` : ''}
          </div>
          <div class="phi-market__info">
            <div class="phi-market__name" title="${escapeHtml(item.name)}">${escapeHtml(item.name)}</div>
            <div class="phi-market__meta" title="${escapeHtml(item.composer)} / ${escapeHtml(item.charter)}">${escapeHtml(item.composer || '未知曲师')} · ${escapeHtml(item.charter || '未知谱师')}</div>
          </div>
          <div class="phi-market__actions">
            <button type="button" class="phi-market__act ${isPlaying ? 'is-active' : ''}" data-act="preview">
              <span>${isPlaying ? '停止试听' : '试听'}</span>
            </button>
            <button type="button" class="phi-market__act phi-market__act--dl ${isImported ? 'is-done' : ''}" data-act="download" ${isBusy ? 'disabled' : ''}>
              <span>${isBusy ? '导入中...' : isImported ? '重新导入' : '下载导入'}</span>
            </button>
          </div>
        </div>
      `;
    }).join('')}</div>`;

    bodyEl.querySelectorAll<HTMLElement>('.phi-market__card').forEach(cardEl => {
      const id = Number(cardEl.dataset.id);
      const item = items.find(i => i.id === id);
      if (item == null) return;

      cardEl.querySelector('[data-act="preview"]')?.addEventListener('click', () => {
        sfx.play('ui-click', 0.35);
        if (previewId === item.id) {
          stopPreview();
          renderCards();
          return;
        }
        stopPreview();
        if (!item.preview) {
          options.onToast('该谱面没有预览音频');
          return;
        }
        const audio = new Audio(resolveResourceUrl(apiBase, item.preview));
        audio.volume = 0.72;
        audio.addEventListener('ended', () => {
          stopPreview();
          renderCards();
        });
        audio.addEventListener('error', () => {
          stopPreview();
          options.onToast('试听加载失败（可能需要通过 pyapi 代理）');
          renderCards();
        });
        previewAudio = audio;
        previewId = item.id;
        renderCards();
        void audio.play().catch(() => {
          stopPreview();
          renderCards();
        });
      });

      cardEl.querySelector('[data-act="download"]')?.addEventListener('click', () => {
        if (importingIds.has(item.id)) return;
        sfx.play('ui-click', 0.38);
        void downloadAndImport(item);
      });
    });
  };

  const downloadAndImport = async (item: MarketChartItem): Promise<void> => {
    if (!item.file) {
      options.onToast('该谱面缺少下载链接');
      return;
    }
    importingIds.add(item.id);
    renderCards();
    try {
      const url = resolveResourceUrl(apiBase, item.file);
      const resp = await fetch(url);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const blob = await resp.blob();
      const file = new File([blob], chartFileName(item), { type: 'application/zip' });
      await options.onImportFile(file);
      sfx.play('ui-expand', 0.45);
      options.onToast(`已导入：${item.name}`);
    } catch (error) {
      console.error('[biligros] 市场谱面下载失败', item.name, error);
      options.onToast(`下载失败：${error instanceof Error ? error.message : String(error)}`);
    } finally {
      importingIds.delete(item.id);
      renderCards();
    }
  };

  const fetchPage = async (): Promise<void> => {
    loading = true;
    errorText = '';
    renderCards();
    try {
      const params = new URLSearchParams({
        page: String(page),
        pageNum: '24',
        order
      });
      if (search.trim()) params.set('search', search.trim());
      if (division) params.set('division', division);

      const endpoint = isProxyBase(apiBase)
        ? `${apiBase}/api/charts?${params.toString()}`
        : `${apiBase}/chart?${params.toString()}`;

      let resp: Response;
      try {
        resp = await fetch(endpoint);
      } catch (err) {
        // 本地默认尝试 127.0.0.1:8787 没开时，自动回退一次直连 api.phira.cn
        if (apiBase === DEFAULT_LOCAL_PROXY) {
          apiBase = DEFAULT_DIRECT_API;
          apiInput.value = apiBase;
          resp = await fetch(`${DEFAULT_DIRECT_API}/chart?${params.toString()}`);
        } else {
          throw err;
        }
      }
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = (await resp.json()) as { count?: number; results?: MarketChartItem[]; result?: MarketChartItem[] };
      totalCount = Number(data.count) || 0;
      const list = Array.isArray(data.results) ? data.results : Array.isArray(data.result) ? data.result : [];
      items = list;
    } catch (error) {
      items = [];
      totalCount = 0;
      errorText = `无法拉取谱面列表：${error instanceof Error ? error.message : String(error)}`;
    } finally {
      loading = false;
      renderCards();
    }
  };

  backdrop.querySelector('[data-role="close"]')?.addEventListener('click', () => {
    sfx.play('ui-click', 0.35);
    close();
  });
  backdrop.addEventListener('click', event => {
    if (event.target === backdrop) {
      sfx.play('ui-click', 0.35);
      close();
    }
  });
  backdrop.querySelector('[data-role="toggle-api"]')?.addEventListener('click', () => {
    sfx.play('ui-click', 0.35);
    apiBar.hidden = !apiBar.hidden;
  });
  backdrop.querySelector('[data-role="api-local"]')?.addEventListener('click', () => {
    apiInput.value = DEFAULT_LOCAL_PROXY;
  });
  backdrop.querySelector('[data-role="api-direct"]')?.addEventListener('click', () => {
    apiInput.value = DEFAULT_DIRECT_API;
  });
  backdrop.querySelector('[data-role="api-apply"]')?.addEventListener('click', () => {
    const next = apiInput.value.trim().replace(/\/+$/, '');
    if (!next) return;
    apiBase = next;
    saveApiBase(apiBase);
    page = 1;
    sfx.play('ui-click', 0.38);
    void fetchPage();
  });

  backdrop.querySelector('[data-role="search-form"]')?.addEventListener('submit', event => {
    event.preventDefault();
    search = searchInput.value;
    page = 1;
    sfx.play('ui-click', 0.35);
    void fetchPage();
  });
  divisionSelect.addEventListener('change', () => {
    division = divisionSelect.value;
    page = 1;
    sfx.play('ui-click', 0.35);
    void fetchPage();
  });
  orderSelect.addEventListener('change', () => {
    order = orderSelect.value;
    page = 1;
    sfx.play('ui-click', 0.35);
    void fetchPage();
  });
  prevBtn.addEventListener('click', () => {
    if (page <= 1) return;
    page -= 1;
    sfx.play('ui-click', 0.35);
    void fetchPage();
  });
  nextBtn.addEventListener('click', () => {
    page += 1;
    sfx.play('ui-click', 0.35);
    void fetchPage();
  });

  void fetchPage();
}
