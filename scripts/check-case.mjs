// 检查 import 路径的大小写是否与磁盘上的真实文件名完全一致（Linux CI 区分大小写）
import { readFileSync, readdirSync, statSync } from 'fs';
import { dirname, resolve, join, relative } from 'path';

const ROOT = resolve('engine/src');
const exts = ['', '.ts', '.tsx', '.js', '.mjs', '.json', '.css', '.png', '/index.ts'];

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walk(p, out);
    else if (/\.(ts|tsx|js|mjs)$/.test(name)) out.push(p);
  }
  return out;
}

// 把路径逐段与磁盘上的实际名字比对
function caseOk(base, relPath) {
  const parts = relPath.split('/').filter((p) => p && p !== '.');
  let cur = base;
  for (const part of parts) {
    if (part === '..') { cur = dirname(cur); continue; }
    let entries;
    try { entries = readdirSync(cur); } catch { return true; } // 不存在就交给 TS 报错
    if (!entries.includes(part)) {
      const ci = entries.find((e) => e.toLowerCase() === part.toLowerCase());
      if (ci) return { bad: part, real: ci, dir: cur };
      return true; // 真正不存在，不归本脚本管
    }
    cur = join(cur, part);
  }
  return true;
}

const problems = [];
for (const file of walk(ROOT)) {
  const src = readFileSync(file, 'utf8');
  const re = /(?:from\s+|import\s*\(\s*)['"]([^'"]+)['"]/g;
  let m;
  while ((m = re.exec(src))) {
    let spec = m[1];
    if (spec.startsWith('.')) {
      const base = dirname(file);
      for (const ext of exts) {
        const target = resolve(base, spec + ext);
        const relFromBase = relative(base, target).split('\\').join('/');
        const r = caseOk(base, relFromBase);
        if (r && r.bad) {
          problems.push(`${relative(process.cwd(), file)}: ${spec} -> 大小写不符，真实为 ${r.real}`);
          break;
        }
        try { if (statSync(target).isFile()) break; } catch {}
      }
    } else if (spec.startsWith('@/')) {
      const r = caseOk(ROOT, spec.slice(2));
      if (r && r.bad) problems.push(`${relative(process.cwd(), file)}: ${spec} -> 大小写不符，真实为 ${r.real}`);
    }
  }
}

console.log(problems.length ? problems.join('\n') : 'no case mismatch');
