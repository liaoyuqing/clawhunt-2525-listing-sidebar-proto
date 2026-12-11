/* 截图生成器（node tests/take-screenshots.cjs）
 * 用本机无头浏览器真实打开原型页面并截图，输出到 docs/screenshots/。
 * 退出码：0=全部截图成功；1=有截图失败；2=环境错误。
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'docs', 'screenshots');
const SIDEBAR = path.join(ROOT, 'app', 'sidebar.html');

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

/* 每张截图：文件名 → 查询串 → 画面内容说明 */
const SHOTS = [
  { file: '01-state-vacant.png',      query: 'listing=vacant',              w: 520,  h: 1100, desc: 'AC1 画板1 空置：房源基础信息、4 个实景照片位、目录价 24,000 元/工位·月、状态历史 3 条、底部「预留/延长预留/释放/创建报价并锁定」四个按钮' },
  { file: '02-state-reserved.png',    query: 'listing=reserved',            w: 520,  h: 1100, desc: 'AC1+AC3 画板2 已预留（他人）：状态标签「已预留」，提示区显示预留人「周明轩（演示账号）（他人）」与剩余时间 23 小时 30 分钟，「预留」按钮置灰并给出置灰原因' },
  { file: '03-state-locked.png',      query: 'listing=locked',              w: 520,  h: 1100, desc: 'AC1 画板3 已锁定：状态标签「已锁定」，提示区显示关联报价编号 QT-2026-1187 与「创建报价时自动锁定」说明' },
  { file: '04-state-leased.png',      query: 'listing=leased',              w: 520,  h: 1100, desc: 'AC1 画板4 已出租：状态标签「已出租」，提示区显示租户企业「虚构企业·南屿智能（示例）」与合同到期日 2027-03-31' },
  { file: '05-reserve-modal.png',     query: 'listing=vacant&modal=reserve', w: 860, h: 720, desc: 'AC2 预留弹窗：关联线索下拉（3 条虚构线索）、预留天数 1-7 天共 7 个单选项且默认高亮 3 天、摘要显示「将被预留 3 天」与到期时间' },
  { file: '06-reserve-modal-7days.png', query: 'listing=vacant&modal=reserve&days=7', w: 860, h: 720, desc: 'AC2 预留弹窗切换到 7 天：单选高亮第 7 项，摘要「将被预留 7 天」，到期时间顺延 7 天' },
  { file: '07-reserved-other-locked.png', query: 'listing=reserved&now=2026-12-11T20:00:00%2B08:00', w: 520, h: 1100, desc: 'AC3 他人已预留（把演示当前时间设为 2026-12-11 20:00，剩余时间随当前时间实时算成 13 小时 30 分钟）：预留按钮为灰色禁用态，底部提示写明「该房源已被 周明轩（演示账号）预留，无法再次预留」' },
  { file: '08-extend-disabled.png',   query: 'listing=reserved_extended',   w: 520,  h: 1100, desc: 'AC4 已延长 1 次的预留：延长预留按钮为灰色禁用态，提示区「延长次数 1 / 1」，底部提示写明「该预留已延长过 1 次，不能再次延长」' },
  { file: '09-release-modal.png',     query: 'listing=reserved_mine&modal=release', w: 860, h: 620, desc: '释放弹窗：确认释放房源 甲-A-1207 的预留，展示当前预留人，说明释放后回到空置' },
  { file: '10-conflict-toast.png',    query: 'listing=vacant&conflict=1',   w: 860,  h: 760,  desc: 'AC3 并发冲突：模拟他人抢先预留后，后提交者看到「已被他人预留」提示条，含预留人与剩余时间' },
  { file: '11-photo-missing.png',     query: 'listing=photo_missing',       w: 520,  h: 1000, desc: '边界态 照片缺失：4 个照片位中 2 个显示虚线「照片缺失」提示' },
  { file: '12-history-empty.png',     query: 'listing=history_empty',       w: 520,  h: 900,  desc: '边界态 状态历史为空：历史区块显示「暂无状态变更记录」空态' },
  { file: '13-error-toast.png',       query: 'listing=vacant&error=1',      w: 860,  h: 620,  desc: '边界态 操作失败/报错：顶部提示条显示「操作失败：服务暂时不可用，请稍后重试」' },
  { file: '14-boards-overview.png',   query: '',                            w: 2000, h: 1200, desc: '画板总览页：并排展示空置/已预留/已预留（本人）/已预留（已延长 1 次）/已锁定/已出租/照片缺失/状态历史为空 共 8 块 480px 侧栏画板', page: 'boards.html' }
];

function toUrl(file, query) {
  const rel = file.replace(/\\/g, '/');
  const base = 'file:///' + rel;
  return query ? base + '?' + query : base;
}

/* 清单里只记仓库内相对路径（形如 app/sidebar.html?listing=vacant），
 * 不记本机绝对路径：清单要能跟着仓库走，换机器打开也能定位到同一个页面。 */
function toRelUrl(file, query) {
  const rel = path.relative(ROOT, file).replace(/\\/g, '/');
  return query ? rel + '?' + query : rel;
}

function main() {
  const browser = findBrowser();
  if (!browser) {
    console.error('未找到可用的 Chromium 内核浏览器（msedge/chrome）');
    process.exitCode = 2;
    return;
  }
  fs.mkdirSync(OUT, { recursive: true });
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'proto-shot-'));
  const manifest = [];
  let failed = 0;

  for (const shot of SHOTS) {
    const page = shot.page ? path.join(ROOT, 'app', shot.page) : SIDEBAR;
    const url = toUrl(page, shot.query);
    const outFile = path.join(OUT, shot.file);
    if (fs.existsSync(outFile)) fs.unlinkSync(outFile);
    const res = spawnSync(browser, [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      '--hide-scrollbars',
      '--virtual-time-budget=6000',
      '--user-data-dir=' + profile,
      '--window-size=' + shot.w + ',' + shot.h,
      '--screenshot=' + outFile,
      url
    ], { encoding: 'utf8', timeout: 90000 });

    const exists = fs.existsSync(outFile);
    const size = exists ? fs.statSync(outFile).size : 0;
    if (!exists || size < 1000) {
      failed += 1;
      console.error('[FAIL] ' + shot.file + '  未生成或过小 (' + size + ' 字节)');
      console.error((res.stderr || '').slice(0, 500));
      continue;
    }
    manifest.push({ file: 'docs/screenshots/' + shot.file, bytes: size, url: toRelUrl(page, shot.query), desc: shot.desc });
    console.log('[OK] ' + shot.file + '  ' + size + ' bytes  ' + shot.w + 'x' + shot.h);
  }

  fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify({
    generatedAt: new Date().toISOString(),
    browser: path.basename(browser),
    count: manifest.length,
    shots: manifest
  }, null, 2), 'utf8');
  console.log('截图总数: ' + manifest.length + '  失败: ' + failed);
  console.log('清单文件: docs/screenshots/manifest.json');
  process.exitCode = failed === 0 ? 0 : 1;
}

main();
