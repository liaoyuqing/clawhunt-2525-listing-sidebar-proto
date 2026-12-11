/* AC 状态同值日志生成器（node scripts/make-ac-log.cjs）
 * 输入：docs/checks/dom-tests.json（DOM 交互实测结果）+ docs/screenshots/manifest.json（真实截图清单）
 * 输出：docs/checks/ac-states.log（固定字段：AC / 状态项 / 期望值 / 实测值 / 证据文件）
 * 退出码：0=生成成功且全部 AC 用例通过；1=存在失败用例；2=输入文件缺失或解析失败。
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const DOM = path.join(ROOT, 'docs', 'checks', 'dom-tests.json');
const MANIFEST = path.join(ROOT, 'docs', 'screenshots', 'manifest.json');
const OUT = path.join(ROOT, 'docs', 'checks', 'ac-states.log');

/* 关键 DOM 用例 → 截图证据文件（一一对应，证据必须是真实截取本工程页面的 PNG） */
const EVIDENCE = {
  'AC1-vacant': 'docs/screenshots/01-state-vacant.png',
  'AC1-reserved': 'docs/screenshots/02-state-reserved.png',
  'AC1-locked': 'docs/screenshots/03-state-locked.png',
  'AC1-leased': 'docs/screenshots/04-state-leased.png',
  'AC1-width-css': 'docs/screenshots/01-state-vacant.png',
  'AC2-default': 'docs/screenshots/05-reserve-modal.png',
  'AC2-default-highlight': 'docs/screenshots/05-reserve-modal.png',
  'AC2-summary': 'docs/screenshots/05-reserve-modal.png',
  'AC2-switch-7': 'docs/screenshots/06-reserve-modal-7days.png',
  'AC3-disabled': 'docs/screenshots/02-state-reserved.png',
  'AC3-holder': 'docs/screenshots/02-state-reserved.png',
  'AC3-remaining': 'docs/screenshots/02-state-reserved.png',
  'AC3-hint': 'docs/screenshots/02-state-reserved.png',
  'AC3-conflict-title': 'docs/screenshots/10-conflict-toast.png',
  'AC3-conflict-desc': 'docs/screenshots/10-conflict-toast.png',
  'AC4-disabled': 'docs/screenshots/08-extend-disabled.png',
  'AC4-count': 'docs/screenshots/08-extend-disabled.png',
  'AC4-hint': 'docs/screenshots/08-extend-disabled.png',
  'AC1-boards-count': 'docs/screenshots/14-boards-overview.png',
  'AC1-boards-空置': 'docs/screenshots/14-boards-overview.png',
  'AC1-boards-已预留': 'docs/screenshots/14-boards-overview.png',
  'AC1-boards-已锁定': 'docs/screenshots/14-boards-overview.png',
  'AC1-boards-已出租': 'docs/screenshots/14-boards-overview.png'
};

function readJson(p) {
  return JSON.parse(fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, ''));
}

function main() {
  let dom;
  let manifest;
  try {
    dom = readJson(DOM);
    manifest = readJson(MANIFEST);
  } catch (e) {
    console.error('读不到实测结果: ' + e.message);
    process.exitCode = 2;
    return;
  }

  const shotSet = new Set(manifest.shots.map((s) => s.file));
  const lines = [];
  lines.push('# AC 状态同值日志（由 node scripts/make-ac-log.cjs 生成，请勿手改）');
  lines.push('# 字段：AC | 状态项 | 期望值 | 实测值 | 证据文件');
  lines.push('# DOM 实测来源：docs/checks/dom-tests.json（无头浏览器真实点击，' + dom.total + ' 条用例，通过 ' + dom.passed + '，失败 ' + dom.failed + '）');
  lines.push('# 截图来源：docs/screenshots/manifest.json（' + manifest.count + ' 张真实截取 PNG）');
  lines.push('# 生成时间：' + new Date().toISOString());
  lines.push('');

  let missing = 0;
  for (const r of dom.results) {
    const ac = r.ac === '-' ? 'OTHER' : r.ac;
    const ev = EVIDENCE[r.id] || 'docs/checks/dom-tests.json';
    if (EVIDENCE[r.id] && !shotSet.has(EVIDENCE[r.id])) {
      console.error('证据截图不存在: ' + EVIDENCE[r.id] + '（用例 ' + r.id + '）');
      missing += 1;
    }
    lines.push([
      ac,
      r.name,
      r.expected,
      r.actual,
      ev
    ].join(' | ') + ' | ' + (r.pass ? 'PASS' : 'FAIL'));
  }
  lines.push('');
  lines.push('# 汇总：AC 用例 ' + dom.total + ' 条，通过 ' + dom.passed + ' 条，失败 ' + dom.failed + ' 条');
  lines.push('# 截图证据 ' + manifest.count + ' 张，全部由 tests/take-screenshots.cjs 无头浏览器真实截取本工程页面');

  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, lines.join('\n') + '\n', 'utf8');
  console.log('AC 状态日志: docs/checks/ac-states.log（' + dom.total + ' 行用例，失败 ' + dom.failed + '）');
  if (missing) {
    console.error('有 ' + missing + ' 条证据截图缺失');
    process.exitCode = 2;
    return;
  }
  process.exitCode = dom.failed === 0 ? 0 : 1;
}

main();