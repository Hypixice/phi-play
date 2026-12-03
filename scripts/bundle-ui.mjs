#!/usr/bin/env node
/**
 * 把核心引擎的构建产物拷进 UI 的静态目录，
 * 让 UI 打包后自带一份 engine/（iframe 指向 ./engine/index.html）。
 */
import { cp, rm, stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const from = resolve(root, 'engine/dist');
const to = resolve(root, 'ui/public/engine');

await stat(from).catch(() => {
  console.error('找不到 engine/dist，请先构建核心：npm --prefix engine run build');
  process.exit(1);
});

await rm(to, { recursive: true, force: true });
await cp(from, to, { recursive: true });
console.log(`bundle-ui: ${from} -> ${to}`);
