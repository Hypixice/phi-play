/**
 * 组装 GitHub Pages 目录（deploy/）：
 *
 *   deploy/            ← 核心引擎（engine/dist），也就是「不带 UI 的测试页」
 *   deploy/play/       ← UI 框架（ui/dist），会以 ../ 作为核心地址挂 iframe
 *
 * 这样线上：
 *   https://<user>.github.io/<repo>/        → 核心页
 *   https://<user>.github.io/<repo>/play/   → UI 版
 */
import { cp, mkdir, readdir, rm, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import process from 'node:process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const engineDist = path.join(root, 'engine', 'dist');
const uiDist = path.join(root, 'ui', 'dist');
const out = path.join(root, 'deploy');

async function assertDir(dir, hint) {
  if (!existsSync(dir) || !(await stat(dir)).isDirectory()) {
    console.error(`[build-pages] 找不到 ${dir}`);
    console.error(`[build-pages] ${hint}`);
    process.exit(1);
  }
  const entries = await readdir(dir);
  if (entries.length === 0) {
    console.error(`[build-pages] ${dir} 是空目录，${hint}`);
    process.exit(1);
  }
}

await assertDir(engineDist, '请先运行 npm --prefix engine run build');
await assertDir(uiDist, '请先运行 npm --prefix ui run build');

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });

// 1. 核心页（根路径）
await cp(engineDist, out, { recursive: true });

// 2. UI 版（/play/）
const playDir = path.join(out, 'play');
await cp(uiDist, playDir, { recursive: true });

// UI 开发模式下会把引擎复制到 public/engine，线上不需要这一份
const staleEngine = path.join(playDir, 'engine');
if (existsSync(staleEngine)) await rm(staleEngine, { recursive: true, force: true });

console.log('[build-pages] 完成：');
console.log(`  ${path.relative(root, out)}/        ← 核心页 (engine/dist)`);
console.log(`  ${path.relative(root, playDir)}/   ← UI 版 (ui/dist)`);
