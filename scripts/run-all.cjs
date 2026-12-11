/* 一键复跑全部校验并把真实输出落盘（node scripts/run-all.cjs）
 * 依次执行：
 *   1) node --test tests/                     → docs/checks/unit-tests.log
 *   2) node tests/run-dom-tests.cjs           → docs/checks/dom-tests.log
 *   3) node tests/take-screenshots.cjs        → docs/checks/screenshots.log
 *   4) node scripts/make-ac-log.cjs           → docs/checks/ac-states.log
 * 退出码：0=四步全部成功；1=有步骤失败；2=环境错误（缺浏览器等）。
 * 不依赖任何第三方包，Node 18+ 即可运行。
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'docs', 'checks');

const STEPS = [
  { name: 'unit-tests', log: 'unit-tests.log', args: ['--test', 'tests/'] },
  { name: 'dom-tests', log: 'dom-tests.log', args: ['tests/run-dom-tests.cjs'] },
  { name: 'screenshots', log: 'screenshots.log', args: ['tests/take-screenshots.cjs'] },
  { name: 'ac-states', log: 'ac-states-run.log', args: ['scripts/make-ac-log.cjs'] }
];

function main() {
  fs.mkdirSync(OUT, { recursive: true });
  let failed = 0;
  const summary = [];
  for (const step of STEPS) {
    const started = new Date();
    const res = spawnSync(process.execPath, step.args, {
      cwd: ROOT,
      encoding: 'utf8',
      maxBuffer: 32 * 1024 * 1024
    });
    const exit = res.status === null ? 'null' : res.status;
    const text = [
      '# 命令: node ' + step.args.join(' '),
      '# 工作目录: 仓库根目录',
      '# 开始时间: ' + started.toISOString(),
      '# 退出码: ' + exit,
      '',
      (res.stdout || ''),
      (res.stderr ? '\n--- stderr ---\n' + res.stderr : '')
    ].join('\n');
    fs.writeFileSync(path.join(OUT, step.log), text, 'utf8');
    const ok = exit === 0;
    if (!ok) failed += 1;
    summary.push([
      step.name,
      'node ' + step.args.join(' '),
      'EXIT=' + exit,
      'docs/checks/' + step.log
    ].join(' | '));
    console.log('[' + (ok ? 'OK' : 'FAIL') + '] ' + step.name + '  EXIT=' + exit + '  → docs/checks/' + step.log);
    if (!ok) console.error((res.stderr || res.stdout || '').slice(0, 800));
  }
  console.log('');
  for (const s of summary) console.log(s);
  console.log('');
  console.log('步骤总数: ' + STEPS.length + '  失败: ' + failed);
  process.exitCode = failed === 0 ? 0 : 1;
}

main();