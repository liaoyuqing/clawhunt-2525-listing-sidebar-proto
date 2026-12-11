/* 领域规则单元测试（node --test，零依赖）
 * 运行：node --test tests/
 * 覆盖：预留天数校验、并发冲突、延长次数上限、释放权限、锁定、状态历史条数。 */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const D = require(path.join(__dirname, '..', 'app', 'assets', 'domain.js'));

const NOW = '2026-12-11T10:00:00+08:00';
const ME = { id: 'U-1027', name: '演示账号甲' };
const OTHER = { id: 'U-2043', name: '演示账号乙' };
const SUPER = { id: 'U-0010', name: '招商主管（演示账号）', isSupervisor: true };

function vacantListing() {
  return {
    id: 'l1',
    code: '甲-A-1203',
    site: '示例园区·甲座（虚构）',
    floor: 12,
    areaSqm: 68,
    deskCount: 12,
    orientation: '东南',
    amenities: ['窗户', '独立空调', '白板墙'],
    photos: [
      { id: 'p1', label: '朝向采光面', state: 'ready' },
      { id: 'p2', label: '工位区', state: 'ready' },
      { id: 'p3', label: '会议区', state: 'ready' },
      { id: 'p4', label: '走廊入口', state: 'ready' }
    ],
    priceCents: 2400000,
    priceUnit: 'per_desk_month',
    status: 'vacant',
    reservation: null,
    quote: null,
    tenant: null,
    history: []
  };
}

function reservedListing() {
  const l = vacantListing();
  l.status = 'reserved';
  l.reservation = {
    holderId: OTHER.id,
    holderName: OTHER.name,
    leadId: 'LD-1',
    leadName: '虚构线索（示例）',
    days: 3,
    startedAt: '2026-12-09T09:30:00+08:00',
    expiresAt: '2026-12-12T09:30:00+08:00',
    extendCount: 0,
    extendDays: 0
  };
  return l;
}

test('AC2: 预留天数合法区间为 1-7 天，默认 3 天', () => {
  assert.deepEqual(D.dayOptions(), [1, 2, 3, 4, 5, 6, 7]);
  assert.equal(D.RESERVE_DAYS.MIN, 1);
  assert.equal(D.RESERVE_DAYS.MAX, 7);
  assert.equal(D.RESERVE_DAYS.DEFAULT, 3);
});

test('AC2: 预留弹窗默认选中 3 天', () => {
  const l = vacantListing();
  const r = D.reserve(l, { now: NOW, actor: ME, days: D.RESERVE_DAYS.DEFAULT, leadId: 'LD-1', leadName: '虚构线索（示例）' });
  assert.equal(r.ok, true);
  assert.equal(r.days, 3);
  assert.equal(l.reservation.days, 3);
});

test('AC2: 天数超出 1-7 区间被拒绝', () => {
  for (const days of [0, 8, -1, 2.5]) {
    const l = vacantListing();
    const r = D.reserve(l, { now: NOW, actor: ME, days: days, leadId: 'LD-1' });
    assert.equal(r.ok, false, '天数 ' + days + ' 应被拒绝');
    assert.equal(r.code, D.ERROR_CODE.INVALID_DAYS);
    assert.equal(l.status, 'vacant', '拒绝后状态不变');
  }
});

test('AC2: 未选择关联线索时拒绝预留', () => {
  const l = vacantListing();
  const r = D.reserve(l, { now: NOW, actor: ME, days: 3, leadId: '' });
  assert.equal(r.ok, false);
  assert.equal(l.status, 'vacant');
});

test('AC2: 预留成功后到期时间 = 现在 + 天数', () => {
  const l = vacantListing();
  const r = D.reserve(l, { now: NOW, actor: ME, days: 5, leadId: 'LD-1' });
  assert.equal(r.ok, true);
  assert.equal(new Date(r.expiresAt).getTime() - new Date(NOW).getTime(), 5 * D.DAY_MS);
  assert.equal(l.status, D.STATUS.RESERVED);
});

test('AC3: 他人已预留时，预留返回冲突并带预留人与剩余时间', () => {
  const l = reservedListing();
  const r = D.reserve(l, { now: NOW, actor: ME, days: 3, leadId: 'LD-1' });
  assert.equal(r.ok, false);
  assert.equal(r.code, D.ERROR_CODE.ALREADY_RESERVED);
  assert.equal(r.holderName, OTHER.name);
  // 到期 2026-12-12T09:30+08:00，当前 2026-12-11T10:00+08:00 → 剩 23 小时 30 分钟
  assert.equal(r.remainingText, '23 小时 30 分钟');
  assert.equal(r.remainingMs, 23.5 * 3600 * 1000);
});

test('AC3: 侧栏在他人预留时预留按钮置灰，并显示预留人与剩余时间', () => {
  const l = reservedListing();
  const v = D.buildView(l, ME, NOW);
  const reserveBtn = v.actions.find((a) => a.key === 'reserve');
  assert.equal(reserveBtn.enabled, false);
  assert.match(reserveBtn.disabledReason, /周明轩|演示账号乙/);
  assert.equal(v.holderName, OTHER.name);
  assert.equal(v.holderIsMe, false);
  assert.equal(v.remainingText, '23 小时 30 分钟');
});

test('AC3: 剩余时间随时间推移递减，到期后为 0', () => {
  const l = reservedListing();
  const v1 = D.buildView(l, ME, '2026-12-12T09:29:00+08:00');
  assert.equal(v1.remainingMs, 60 * 1000);
  assert.equal(v1.remainingText, '1 分钟');
  const v2 = D.buildView(l, ME, '2026-12-13T10:00:00+08:00');
  assert.equal(v2.remainingMs, 0);
  assert.equal(v2.remainingText, '已到期');
});

test('AC4: 延长预留最多 1 次，第二次被拒绝', () => {
  const l = reservedListing();
  l.reservation.holderId = ME.id;
  l.reservation.holderName = ME.name;
  const r1 = D.extend(l, { now: NOW, actor: ME, days: 3 });
  assert.equal(r1.ok, true);
  assert.equal(l.reservation.extendCount, 1);
  const r2 = D.extend(l, { now: NOW, actor: ME, days: 3 });
  assert.equal(r2.ok, false);
  assert.equal(r2.code, D.ERROR_CODE.EXTEND_LIMIT_REACHED);
  assert.equal(l.reservation.extendCount, 1);
});

test('AC4: 已延长过 1 次的预留，延长按钮置灰', () => {
  const l = reservedListing();
  l.reservation.holderId = ME.id;
  l.reservation.holderName = ME.name;
  l.reservation.extendCount = 1;
  l.reservation.extendDays = 3;
  const v = D.buildView(l, ME, NOW);
  const btn = v.actions.find((a) => a.key === 'extend');
  assert.equal(btn.enabled, false);
  assert.equal(btn.disabledReason, D.ERROR_MESSAGE.EXTEND_LIMIT_REACHED);
  assert.equal(v.extendCount, 1);
  assert.equal(v.extendLimit, 1);
});

test('AC4: 非预留人不能延长', () => {
  const l = reservedListing();
  const r = D.extend(l, { now: NOW, actor: ME, days: 3 });
  assert.equal(r.ok, false);
  assert.equal(r.code, D.ERROR_CODE.EXTEND_NOT_OWNER);
});

test('释放：仅预留人或主管可操作', () => {
  const l = reservedListing();
  const byOther = D.release(l, { now: NOW, actor: ME });
  assert.equal(byOther.ok, false);
  assert.equal(byOther.code, D.ERROR_CODE.FORBIDDEN);
  assert.equal(l.status, 'reserved');

  const byHolder = D.release(l, { now: NOW, actor: { id: OTHER.id, name: OTHER.name } });
  assert.equal(byHolder.ok, true);
  assert.equal(l.status, 'vacant');
  assert.equal(l.reservation, null);
});

test('释放：主管可释放他人预留', () => {
  const l = reservedListing();
  const r = D.release(l, { now: NOW, actor: SUPER });
  assert.equal(r.ok, true);
  assert.equal(l.status, 'vacant');
});

test('锁定：创建报价后状态为已锁定并记录关联报价编号', () => {
  const l = vacantListing();
  const r = D.lock(l, { now: NOW, actor: SUPER, quoteCode: 'QT-2026-1187', amountCents: 2880000 });
  assert.equal(r.ok, true);
  assert.equal(l.status, D.STATUS.LOCKED);
  assert.equal(l.quote.code, 'QT-2026-1187');
  const v = D.buildView(l, SUPER, NOW);
  assert.equal(v.quoteCode, 'QT-2026-1187');
});

test('锁定：非空置房源不能再次锁定', () => {
  const l = reservedListing();
  const r = D.lock(l, { now: NOW, actor: SUPER, quoteCode: 'QT-X' });
  assert.equal(r.ok, false);
  assert.equal(r.code, D.ERROR_CODE.NOT_VACANT);
});

test('状态历史最多保留 10 条', () => {
  const l = vacantListing();
  for (let i = 0; i < 14; i += 1) {
    D.reserve(l, { now: NOW, actor: ME, days: 3, leadId: 'LD-' + i });
    D.release(l, { now: NOW, actor: ME });
  }
  assert.equal(l.history.length, D.HISTORY_LIMIT);
  assert.equal(D.HISTORY_LIMIT, 10);
});

test('侧栏视图包含需求要求的基础信息字段', () => {
  const l = vacantListing();
  const v = D.buildView(l, ME, NOW);
  const labels = v.basic.map((r) => r.label);
  for (const need of ['房源编号', '楼层', '面积', '工位数', '朝向']) {
    assert.ok(labels.includes(need), '缺少字段 ' + need);
  }
  assert.equal(v.amenities.length, 3);
  assert.equal(v.photos.length, 4);
  assert.match(v.priceText, /元\/工位·月$/);
});

test('已出租房源显示租户企业与合同到期日', () => {
  const l = vacantListing();
  l.status = 'leased';
  l.tenant = { name: '虚构企业·南屿智能（示例）', contact: '对接人·示例（虚构）', contractEnd: '2027-03-31' };
  const v = D.buildView(l, ME, NOW);
  assert.equal(v.tenantName, '虚构企业·南屿智能（示例）');
  assert.equal(v.contractEnd, '2027-03-31');
});

test('照片缺失时 photoMissing 为真', () => {
  const l = vacantListing();
  l.photos = [
    { id: 'p1', label: 'a', state: 'missing' },
    { id: 'p2', label: 'b', state: 'ready' }
  ];
  const v = D.buildView(l, ME, NOW);
  assert.equal(v.photoMissing, true);
});

test('状态历史为空时 historyEmpty 为真', () => {
  const l = vacantListing();
  l.history = [];
  const v = D.buildView(l, ME, NOW);
  assert.equal(v.historyEmpty, true);
  assert.equal(v.history.length, 0);
});

test('价格按分转元显示', () => {
  const l = vacantListing();
  l.priceCents = 32000;
  l.priceUnit = 'per_sqm_month';
  const v = D.buildView(l, ME, NOW);
  assert.equal(v.priceText, '320 元/平方米·月');
});