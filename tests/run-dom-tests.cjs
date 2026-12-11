/* DOM 交互测试运行器（node tests/run-dom-tests.cjs）
 * 用本机无头浏览器打开 tests/dom-harness.html，执行真实点击，
 * 解析页面内 test-results 的 JSON，输出到 docs/checks/dom-tests.json。
 * 退出码：0=全部通过；1=存在失败；2=环境或运行失败。
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const HARNESS = path.join(__dirname, 'dom-harness.html');
const OUT_DIR = path.join(ROOT, 'docs', 'checks');

/* 浏览器定位：优先按环境变量找 Chromium 内核浏览器（msedge/chrome），
 * 找不到再退回常见安装路径；这样脚本在别的机器上也能跑。 */
function candidateBrowsers() {
  const roots = [
    process.env['ProgramFiles(x86)'],
    process.env.ProgramFiles,
    process.env.LOCALAPPDATA,
    '/Applications',
    '/usr/bin',
    '/usr/local/bin'
  ].filter(Boolean);
  const rel = [
    'Microsoft/Edge/Application/msedge.exe',
    'Microsoft/Edge/Application/msedge',
    'Google/Chrome/Application/chrome.exe',
    'Google/Chrome/Application/chrome'
  ];
  const out = [];
  for (const root of roots) {
    for (const r of rel) {
      const p = path.join(root, r.replace(/\//g, path.sep));
      if (!out.includes(p)) out.push(p);
    }
  }
  out.push('/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome');
  return out;
}

function findBrowser() {
  const list = candidateBrowsers();
  for (const p of list) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

function decodeEntities(s) {
  return s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&');
}

function main() {
  const browser = findBrowser();
  if (!browser) {
    console.error('未找到可用的 Chromium 内核浏览器（msedge/chrome）');
    process.exitCode = 2;
    return;
  }
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'proto-dom-'));
  const url = 'file:///' + HARNESS.replace(/\\/g, '/').replace(/ /g, '%20');
  const res = spawnSync(browser, [
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    '--virtual-time-budget=8000',
    '--user-data-dir=' + profile,
    '--dump-dom',
    url
  ], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });

  if (res.error) {
    console.error('启动浏览器失败: ' + res.error.message);
    process.exitCode = 2;
    return;
  }
  const html = res.stdout || '';
  const m = html.match(/<pre id="test-results">([\s\S]*?)<\/pre>/);
  if (!m) {
    console.error('未取到测试结果块，浏览器输出长度 ' + html.length);
    fs.writeFileSync(path.join(OUT_DIR, 'dom-tests.raw.html'), html, 'utf8');
    console.error((res.stderr || '').slice(0, 800));
    process.exitCode = 2;
    return;
  }
  let results;
  try {
    results = JSON.parse(decodeEntities(m[1]));
  } catch (e) {
    console.error('测试结果 JSON 解析失败: ' + e.message);
    process.exitCode = 2;
    return;
  }
  /* ---- 附加检查：画板总览页 app/boards.html 里 8 块侧栏画板是否齐全 ---- */
  const boardsFile = path.join(ROOT, 'app', 'boards.html');
  const boardsUrl = 'file:///' + boardsFile.replace(/\\/g, '/').replace(/ /g, '%20');
  const bres = spawnSync(browser, [
    '--headless=new', '--disable-gpu', '--no-sandbox',
    '--virtual-time-budget=8000', '--user-data-dir=' + profile, '--dump-dom', boardsUrl
  ], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
  const bhtml = bres.stdout || '';
  const boardCount = (bhtml.match(/data-board=/g) || []).length;
  results.push({
    id: 'AC1-boards-count', ac: 'AC1',
    name: '画板总览页侧栏画板数量',
    expected: '8', actual: String(boardCount),
    pass: boardCount === 8,
    detail: 'app/boards.html'
  });
  for (const label of ['空置', '已预留', '已锁定', '已出租']) {
    const hit = bhtml.indexOf('>' + label + '<') >= 0 || bhtml.indexOf(label + '</span>') >= 0;
    results.push({
      id: 'AC1-boards-' + label, ac: 'AC1',
      name: '画板总览页含状态「' + label + '」',
      expected: 'true', actual: String(hit),
      pass: hit,
      detail: 'app/boards.html'
    });
  }
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const pass = results.filter((r) => r.pass).length;
  const fail = results.length - pass;
  const payload = {
    runner: 'tests/run-dom-tests.cjs',
    browser: path.basename(browser),
    harness: 'tests/dom-harness.html',
    generatedAt: new Date().toISOString(),
    total: results.length,
    passed: pass,
    failed: fail,
    results: results
  };
  fs.writeFileSync(path.join(OUT_DIR, 'dom-tests.json'), JSON.stringify(payload, null, 2), 'utf8');

  console.log('浏览器: ' + path.basename(browser));
  console.log('用例总数: ' + results.length + '  通过: ' + pass + '  失败: ' + fail);
  for (const r of results) {
    if (!r.pass) {
      console.log('  [FAIL] ' + r.id + ' | ' + r.name + ' | 期望=' + r.expected + ' | 实测=' + r.actual);
    }
  }
  console.log('结果文件: docs/checks/dom-tests.json');
  process.exitCode = fail === 0 ? 0 : 1;
}

main();