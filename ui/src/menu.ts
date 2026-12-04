/**
 * 章节页左上角的多功能菜单与章节/谱面管理器：
 * 支持新建章节、重命名/删除章节、导入谱面至当前章节、谱面跨章节移动与删除。
 */
import { sfx } from './audio';
import type { Chapter } from './chapters';
import type { StoredChart } from './storage';

export interface ChapterMenuOptions {
  anchor: HTMLElement;
  activeChapterTitle?: string;
  onImport(): void;
  onNewChapter(): void;
  onManage(): void;
}

let activeMenu: HTMLElement | null = null;

export function closeChapterMenu(): void {
  activeMenu?.remove();
  activeMenu = null;
}

export function openChapterMenu(options: ChapterMenuOptions): void {
  if (activeMenu != null) {
    closeChapterMenu();
    return;
  }
  const rect = options.anchor.getBoundingClientRect();
  const menu = document.createElement('div');
  menu.className = 'phi-chapter-menu';
  const importLabel = options.activeChapterTitle
    ? `导入谱面（至「${escapeHtml(options.activeChapterTitle)}」）`
    : '导入谱面';
  menu.innerHTML = `
    <button type="button" data-role="import">${importLabel}</button>
    <button type="button" data-role="new">新建章节</button>
    <button type="button" data-role="manage">管理章节与谱面</button>
  `;
  menu.style.left = `${Math.round(rect.left)}px`;
  menu.style.top = `${Math.round(rect.bottom + 8)}px`;
  document.body.append(menu);
  activeMenu = menu;

  menu.querySelector('[data-role="new"]')!.addEventListener('click', () => {
    sfx.play('ui-click', 0.35);
    closeChapterMenu();
    options.onNewChapter();
  });
  menu.querySelector('[data-role="import"]')!.addEventListener('click', () => {
    sfx.play('ui-click', 0.35);
    closeChapterMenu();
    options.onImport();
  });
  menu.querySelector('[data-role="manage"]')!.addEventListener('click', () => {
    sfx.play('ui-click', 0.35);
    closeChapterMenu();
    options.onManage();
  });

  const onDown = (event: PointerEvent): void => {
    if (menu.contains(event.target as Node)) return;
    window.removeEventListener('pointerdown', onDown, true);
    closeChapterMenu();
  };
  window.setTimeout(() => window.addEventListener('pointerdown', onDown, true), 0);
}

export interface ManagerOptions {
  getCharts(): StoredChart[];
  getChapters(): Chapter[];
  onClose(): void;
  onCreateChapter(name: string): Promise<void>;
  onRenameChapter(chapterId: string, name: string): Promise<void>;
  onDeleteChapter(chapterId: string): Promise<void>;
  onDeleteChart(chartId: string): Promise<void>;
  onMoveChart(chartId: string, chapterId: string): Promise<void>;
}

/** 章节与谱面综合管理面板 */
export function openManager(options: ManagerOptions): void {
  const overlay = document.createElement('div');
  overlay.className = 'phi-manager';
  document.body.append(overlay);

  const close = (): void => {
    overlay.remove();
    options.onClose();
  };

  const render = (): void => {
    const chapters = options.getChapters();
    const charts = options.getCharts();
    const validIds = new Set(chapters.map(c => c.id));
    const fallbackChapId = chapters[0]?.id ?? 'local';

    const chapRows = chapters.map(ch => {
      const count = charts.filter(item => {
        const cid = item.chapterId != null && validIds.has(item.chapterId) ? item.chapterId : fallbackChapId;
        return cid === ch.id;
      }).length;
      const canDelete = chapters.length > 1 && ch.id !== 'local';
      return `
        <div class="phi-manager__chap-row" data-chap="${escapeHtml(ch.id)}">
          <div class="phi-manager__meta">
            <b>${escapeHtml(ch.title)}</b>
            <span>${count} 首谱面${ch.id === 'local' ? ' · 默认合集' : ''}</span>
          </div>
          <div class="phi-manager__chap-actions">
            <button type="button" class="phi-btn phi-btn--sm" data-role="rename-chap">重命名</button>
            ${canDelete ? '<button type="button" class="phi-manager__del" data-role="del-chap">删除</button>' : ''}
          </div>
        </div>
      `;
    }).join('');

    const chartRows = charts.map(chart => {
      const effectiveChapId = chart.chapterId != null && validIds.has(chart.chapterId)
        ? chart.chapterId
        : fallbackChapId;
      const optionsHtml = chapters
        .map(chapter => `<option value="${escapeHtml(chapter.id)}"${effectiveChapId === chapter.id ? ' selected' : ''}>${escapeHtml(chapter.title)}</option>`)
        .join('');
      return `
        <div class="phi-manager__row" data-chart="${escapeHtml(chart.id)}">
          <div class="phi-manager__meta">
            <b>${escapeHtml(chart.title)}</b>
            <span>${escapeHtml(chart.artist)} · ${chart.diffs.map(diff => `${diff.name} ${diff.level}`).join(' / ')}</span>
          </div>
          <select class="phi-manager__select" data-role="chapter">
            ${optionsHtml}
          </select>
          <button type="button" class="phi-manager__del" data-role="delete">删除</button>
        </div>
      `;
    }).join('');

    overlay.innerHTML = `
      <div class="phi-manager__panel">
        <div class="phi-manager__head">
          <span>章节与谱面管理（${chapters.length} 个合集 · ${charts.length} 首谱面）</span>
          <button type="button" class="phi-manager__close" data-role="close">✕</button>
        </div>
        <div class="phi-manager__list">
          <div class="phi-manager__section-head">
            <span>章节合集</span>
            <button type="button" class="phi-btn phi-btn--sm phi-btn--primary" data-role="add-chap">+ 新建章节</button>
          </div>
          ${chapRows}
          <div class="phi-manager__section-head" style="margin-top:10px">
            <span>已导入谱面</span>
          </div>
          ${chartRows || '<div class="phi-manager__empty">还没有导入谱面</div>'}
        </div>
      </div>
    `;

    overlay.querySelector('[data-role="close"]')!.addEventListener('click', () => {
      sfx.play('ui-click', 0.35);
      close();
    });

    overlay.querySelector('[data-role="add-chap"]')!.addEventListener('click', () => {
      sfx.play('ui-click', 0.35);
      const name = promptText('新章节名称', '');
      if (name == null) return;
      void options.onCreateChapter(name).then(render);
    });

    overlay.querySelectorAll<HTMLElement>('.phi-manager__chap-row').forEach(row => {
      const chapId = row.dataset.chap ?? '';
      const cur = chapters.find(c => c.id === chapId);
      row.querySelector('[data-role="rename-chap"]')?.addEventListener('click', () => {
        sfx.play('ui-click', 0.35);
        const nextName = promptText('重命名章节', cur?.title ?? '');
        if (nextName == null) return;
        void options.onRenameChapter(chapId, nextName).then(render);
      });
      row.querySelector('[data-role="del-chap"]')?.addEventListener('click', () => {
        sfx.play('ui-click', 0.35);
        if (!window.confirm(`删除章节「${cur?.title ?? ''}」？（其中的谱面会自动移回默认章节）`)) return;
        void options.onDeleteChapter(chapId).then(render);
      });
    });

    overlay.querySelectorAll<HTMLElement>('.phi-manager__row').forEach(row => {
      const chartId = row.dataset.chart ?? '';
      row.querySelector('[data-role="chapter"]')?.addEventListener('change', event => {
        sfx.play('ui-click', 0.35);
        const value = (event.target as HTMLSelectElement).value;
        void options.onMoveChart(chartId, value).then(render);
      });
      row.querySelector('[data-role="delete"]')?.addEventListener('click', () => {
        sfx.play('ui-click', 0.35);
        if (!window.confirm('删除这个谱面及其成绩记录？')) return;
        void options.onDeleteChart(chartId).then(render);
      });
    });
  };

  overlay.addEventListener('click', event => {
    if (event.target === overlay) {
      sfx.play('ui-click', 0.35);
      close();
    }
  });

  render();
}

export function promptText(title: string, value = ''): string | null {
  const input = window.prompt(title, value);
  if (input == null) return null;
  const text = input.trim();
  return text === '' ? null : text;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
