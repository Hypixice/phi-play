/**
 * 章节页左上角的多功能按钮：新建章节 / 导入谱面 / 管理谱面。
 * 纯 UI 组件，自己建 DOM（不依赖设计稿里没有的样式）。
 */
import type { Chapter } from './chapters';
import type { StoredChart } from './storage';

export interface ChapterMenuOptions {
  anchor: HTMLElement;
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
  menu.innerHTML = `
    <button type="button" data-role="new">新建章节</button>
    <button type="button" data-role="import">导入谱面</button>
    <button type="button" data-role="manage">管理谱面</button>
  `;
  menu.style.left = `${Math.round(rect.left)}px`;
  menu.style.top = `${Math.round(rect.bottom + 8)}px`;
  document.body.append(menu);
  activeMenu = menu;

  menu.querySelector('[data-role="new"]')!.addEventListener('click', () => {
    closeChapterMenu();
    options.onNewChapter();
  });
  menu.querySelector('[data-role="import"]')!.addEventListener('click', () => {
    closeChapterMenu();
    options.onImport();
  });
  menu.querySelector('[data-role="manage"]')!.addEventListener('click', () => {
    closeChapterMenu();
    options.onManage();
  });

  const onDown = (event: PointerEvent): void => {
    if (menu.contains(event.target as Node)) return;
    window.removeEventListener('pointerdown', onDown, true);
    closeChapterMenu();
  };
  // 让本次点击先走完，再挂监听
  window.setTimeout(() => window.addEventListener('pointerdown', onDown, true), 0);
}

export interface ManagerOptions {
  charts: StoredChart[];
  chapters: Chapter[];
  onClose(): void;
  onDelete(chartId: string): void;
  onMove(chartId: string, chapterId: string | undefined): void;
}

/** 谱面管理面板：列表 + 删除 + 归入章节 */
export function openManager(options: ManagerOptions): void {
  const overlay = document.createElement('div');
  overlay.className = 'phi-manager';
  const rows = options.charts.map(chart => {
    const optionsHtml = options.chapters
      .map(chapter => `<option value="${chapter.id}"${chart.chapterId === chapter.id ? ' selected' : ''}>${escapeHtml(chapter.title)}</option>`)
      .join('');
    return `
      <div class="phi-manager__row" data-chart="${escapeHtml(chart.id)}">
        <div class="phi-manager__meta">
          <b>${escapeHtml(chart.title)}</b>
          <span>${escapeHtml(chart.artist)} · ${chart.diffs.map(diff => `${diff.name} ${diff.level}`).join(' / ')}</span>
        </div>
        <select class="phi-manager__select" data-role="chapter">
          <option value=""${chart.chapterId == null ? ' selected' : ''}>未分组</option>
          ${optionsHtml}
        </select>
        <button type="button" class="phi-manager__del" data-role="delete">删除</button>
      </div>
    `;
  }).join('');

  overlay.innerHTML = `
    <div class="phi-manager__panel">
      <div class="phi-manager__head">
        <span>谱面管理（${options.charts.length}）</span>
        <button type="button" class="phi-manager__close" data-role="close">✕</button>
      </div>
      <div class="phi-manager__list">
        ${rows || '<div class="phi-manager__empty">还没有导入谱面</div>'}
      </div>
    </div>
  `;
  document.body.append(overlay);

  overlay.querySelector('[data-role="close"]')!.addEventListener('click', () => {
    overlay.remove();
    options.onClose();
  });
  overlay.addEventListener('click', event => {
    if (event.target === overlay) {
      overlay.remove();
      options.onClose();
    }
  });
  overlay.querySelectorAll<HTMLElement>('.phi-manager__row').forEach(row => {
    const chartId = row.dataset.chart ?? '';
    row.querySelector('[data-role="chapter"]')?.addEventListener('change', event => {
      const value = (event.target as HTMLSelectElement).value;
      options.onMove(chartId, value === '' ? undefined : value);
    });
    row.querySelector('[data-role="delete"]')?.addEventListener('click', () => {
      if (!window.confirm('删除这个谱面及其成绩记录？')) return;
      row.remove();
      options.onDelete(chartId);
    });
  });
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
