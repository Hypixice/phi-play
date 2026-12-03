// 生成 src/buildInfo.ts：把构建时间与源码指纹写进包里。
// 目的：游戏里 dev 信息（左上角调试层）能直接看出跑到的是哪一次构建，
// 避免「改了但用户其实还跑着旧扩展」这种扯不清的情况。
// 指纹取 src 下所有 .ts/.css 与 public 下的 html：改脚本、样式、面板结构都会变。
import { createHash } from 'crypto';
import { readFileSync, writeFileSync, readdirSync, statSync } from 'fs';
import { resolve } from 'path';
import { fileURLToPath } from 'url';

const dir = fileURLToPath(new URL('.', import.meta.url));
const rootDir = resolve(dir, '..');
const srcDir = resolve(rootDir, 'src');
const publicDir = resolve(rootDir, 'public');

function walk(path, exts) {
  const out = [];
  for (const name of readdirSync(path)) {
    const full = resolve(path, name);
    const st = statSync(full);
    if (st.isDirectory()) out.push(...walk(full, exts));
    else if (exts.some(ext => name.endsWith(ext)) && name !== 'buildInfo.ts') out.push(full); // buildInfo 自身参与哈希会导致每次都变
  }
  return out;
}

const hash = createHash('sha1');
const files = [...walk(srcDir, ['.ts', '.css']), ...walk(publicDir, ['.html'])].sort();
for (const file of files) {
  hash.update(file.slice(rootDir.length).replace(/\\/g, '/'));
  hash.update(readFileSync(file));
}
const short = hash.digest('hex').slice(0, 8);

const now = new Date();
const pad = (n) => String(n).padStart(2, '0');
const stamp = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate())
  + ' ' + pad(now.getHours()) + ':' + pad(now.getMinutes());

const target = resolve(srcDir, 'buildInfo.ts');
const body = '// 由 scripts/stamp.js 自动生成，请勿手改。\n'
  + 'export const BUILD_STAMP = ' + JSON.stringify(stamp) + ';\n'
  + 'export const BUILD_HASH = ' + JSON.stringify(short) + ';\n';
writeFileSync(target, body, 'utf-8');
console.log('Build stamp: ' + stamp + ' #' + short + ' (' + files.length + ' source files)');
