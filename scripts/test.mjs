// 跨平台契约测试入口：自己展开 glob 再交给 node --test。
// 原因：`node --test "engine/tests/*.test.mjs"` 的 glob 行为在 Node 20 / 21 / 22+ 上不一致，
// 加引号时旧版 Node 把它当字面路径直接报错（CI 就挂在 node 20 上）。
import { readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, resolve } from 'node:path';

const testDir = resolve('engine/tests');
const files = readdirSync(testDir)
  .filter((name) => name.endsWith('.test.mjs'))
  .sort()
  .map((name) => join(testDir, name));

if (!files.length) {
  console.error('找不到任何测试文件：' + testDir);
  process.exit(1);
}

console.log('运行 ' + files.length + ' 个测试文件');
const result = spawnSync(process.execPath, ['--test', '--test-reporter=spec', ...files], {
  stdio: 'inherit',
});
process.exit(result.status ?? 1);
