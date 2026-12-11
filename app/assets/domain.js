/* 房源侧栏原型 · 领域规则模块（纯逻辑，零外部依赖）
 * 同一份文件被两处加载：
 *   1) 浏览器：普通 <script> 加载，挂到 window.ProtoDomain（这样本地双击 file:// 就能跑，不用起服务）
 *   2) Node 测试：CommonJS require，供 node --test 直接断言纯函数
 * 所有时间为 ISO 字符串入参，便于测试注入固定「当前时间」得到确定性结果。
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ProtoDomain = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const DAY_MS = 24 * 60 * 60 * 1000;

  const STATUS = { VACANT: 'vacant', RESERVED: 'reserved', LOCKED: 'locked', LEASED: 'leased' };
  const STATUS_LABEL = { vacant: '空置', reserved: '已预留', locked: '已锁定', leased: '已出租' };

  const RESERVE_DAYS = { MIN: 1, MAX: 7, DEFAULT: 3 };
  const MAX_EXTEND_TIMES = 1;
  const HISTORY_LIMIT = 10;

  const ERROR_CODE = {
    INVALID_DAYS: 'INVALID_DAYS',
    ALREADY_RESERVED: 'ALREADY_RESERVED',
    NOT_VACANT: 'NOT_VACANT',
    EXTEND_LIMIT_REACHED: 'EXTEND_LIMIT_REACHED',
    EXTEND_NOT_OWNER: 'EXTEND_NOT_OWNER',
    NOT_RESERVED: 'NOT_RESERVED',
    FORBIDDEN: 'FORBIDDEN',
    SERVER_ERROR: 'SERVER_ERROR'
  };

  const ERROR_MESSAGE = {
    INVALID_DAYS: '预留天数须在 1-7 天之间',
    ALREADY_RESERVED: '已被他人预留',
    NOT_VACANT: '当前房源状态不允许该操作',
    EXTEND_LIMIT_REACHED: '该预留已延长过 1 次，不能再次延长',
    EXTEND_NOT_OWNER: '只有预留人可以延长',
    NOT_RESERVED: '房源当前不是预留状态',
    FORBIDDEN: '只有预留人或主管可以释放',
    SERVER_ERROR: '操作失败：服务暂时不可用，请稍后重试'
  };

  function fail(code, extra) {
    return Object.assign({ ok: false, code: code, message: ERROR_MESSAGE[code] || code }, extra || {});
  }

  function clone(listing) {
    return JSON.parse(JSON.stringify(listing));
  }

  function ms(iso) {
    return new Date(iso).getTime();
  }

  function isValidDays(days) {
    return Number.isInteger(days) && days >= RESERVE_DAYS.MIN && days <= RESERVE_DAYS.MAX;
  }

  function dayOptions() {
    const out = [];
    for (let d = RESERVE_DAYS.MIN; d <= RESERVE_DAYS.MAX; d += 1) out.push(d);
    return out;
  }

  function remainingMs(listing, now) {
    if (!listing.reservation) return 0;
    return Math.max(0, ms(listing.reservation.expiresAt) - ms(now));
  }

  function formatRemaining(delta) {
    if (!delta || delta <= 0) return '已到期';
    const d = Math.floor(delta / DAY_MS);
    const h = Math.floor((delta % DAY_MS) / 3600000);
    const m = Math.floor((delta % 3600000) / 60000);
    if (d > 0) return d + ' 天 ' + h + ' 小时';
    if (h > 0) return h + ' 小时 ' + m + ' 分钟';
    return m + ' 分钟';
  }

  function formatClock(iso) {
    const d = new Date(iso);
    const p = (n) => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

  function formatPrice(listing) {
    const yuan = listing.priceCents / 100;
    const unit = listing.priceUnit === 'per_sqm_month' ? ' 元/平方米·月' : ' 元/工位·月';
    return yuan.toLocaleString('zh-CN') + unit;
  }

  function pushHistory(listing, entry) {
    listing.history = (listing.history || []).concat([entry]);
    if (listing.history.length > HISTORY_LIMIT) {
      listing.history = listing.history.slice(listing.history.length - HISTORY_LIMIT);
    }
  }

  /* 预留：选关联线索 + 1-7 天（默认 3 天）；房源已被他人预留时返回 ALREADY_RESERVED */
  function reserve(listing, opts) {
    const o = opts || {};
    const now = o.now;
    const actor = o.actor || {};
    const days = o.days;
    if (!isValidDays(days)) {
      return fail(ERROR_CODE.INVALID_DAYS, { days: days, allowedDays: dayOptions() });
    }
    if (!o.leadId) {
      return fail(ERROR_CODE.INVALID_DAYS, { message: '请先选择关联线索', days: days });
    }
    if (listing.status === STATUS.RESERVED) {
      return fail(ERROR_CODE.ALREADY_RESERVED, {
        holderId: listing.reservation.holderId,
        holderName: listing.reservation.holderName,
        remainingMs: remainingMs(listing, now),
        remainingText: formatRemaining(remainingMs(listing, now)),
        expiresAt: listing.reservation.expiresAt
      });
    }
    if (listing.status !== STATUS.VACANT) {
      return fail(ERROR_CODE.NOT_VACANT, { status: listing.status });
    }
    const expiresAt = new Date(ms(now) + days * DAY_MS).toISOString();
    listing.status = STATUS.RESERVED;
    listing.reservation = {
      holderId: actor.id || 'demo-user',
      holderName: actor.name || '演示账号',
      leadId: o.leadId,
      leadName: o.leadName || o.leadId,
      days: days,
      startedAt: now,
      expiresAt: expiresAt,
      extendCount: 0,
      extendDays: 0
    };
    pushHistory(listing, {
      time: now,
      actor: actor.name || '演示账号',
      action: '预留 ' + days + ' 天',
      from: STATUS_LABEL[STATUS.VACANT],
      to: STATUS_LABEL[STATUS.RESERVED],
      lead: o.leadName || o.leadId
    });
    return { ok: true, listing: listing, expiresAt: expiresAt, days: days };
  }

  /* 延长预留：最多延长 1 次；只能预留人本人操作 */
  function canExtend(listing, actor) {
    if (listing.status !== STATUS.RESERVED) {
      return { allowed: false, reason: ERROR_MESSAGE.NOT_RESERVED, code: ERROR_CODE.NOT_RESERVED };
    }
    if (listing.reservation.holderId !== (actor && actor.id)) {
      return { allowed: false, reason: ERROR_MESSAGE.EXTEND_NOT_OWNER, code: ERROR_CODE.EXTEND_NOT_OWNER };
    }
    if (listing.reservation.extendCount >= MAX_EXTEND_TIMES) {
      return { allowed: false, reason: ERROR_MESSAGE.EXTEND_LIMIT_REACHED, code: ERROR_CODE.EXTEND_LIMIT_REACHED };
    }
    return { allowed: true, reason: '', code: null };
  }

  function extend(listing, opts) {
    const o = opts || {};
    const actor = o.actor || {};
    const gate = canExtend(listing, actor);
    if (!gate.allowed) return fail(gate.code);
    const days = Number.isInteger(o.days) && o.days > 0 ? o.days : listing.reservation.days;
    const expiresAt = new Date(ms(listing.reservation.expiresAt) + days * DAY_MS).toISOString();
    listing.reservation.expiresAt = expiresAt;
    listing.reservation.extendCount += 1;
    listing.reservation.extendDays += days;
    pushHistory(listing, {
      time: o.now,
      actor: actor.name || '演示账号',
      action: '延长预留 ' + days + ' 天（第 ' + listing.reservation.extendCount + ' 次）',
      from: STATUS_LABEL[STATUS.RESERVED],
      to: STATUS_LABEL[STATUS.RESERVED],
      lead: listing.reservation.leadName
    });
    return { ok: true, listing: listing, expiresAt: expiresAt, extendCount: listing.reservation.extendCount };
  }

  /* 释放：仅预留人或主管 */
  function canRelease(listing, actor) {
    if (listing.status !== STATUS.RESERVED) {
      return { allowed: false, reason: ERROR_MESSAGE.NOT_RESERVED, code: ERROR_CODE.NOT_RESERVED };
    }
    const isHolder = listing.reservation.holderId === (actor && actor.id);
    const isSupervisor = !!(actor && actor.isSupervisor);
    if (!isHolder && !isSupervisor) {
      return { allowed: false, reason: ERROR_MESSAGE.FORBIDDEN, code: ERROR_CODE.FORBIDDEN };
    }
    return { allowed: true, reason: '', code: null };
  }

  function release(listing, opts) {
    const o = opts || {};
    const actor = o.actor || {};
    const gate = canRelease(listing, actor);
    if (!gate.allowed) return fail(gate.code);
    const holder = listing.reservation.holderName;
    listing.reservation = null;
    listing.status = STATUS.VACANT;
    pushHistory(listing, {
      time: o.now,
      actor: actor.name || '演示账号',
      action: '释放预留（原预留人：' + holder + '）',
      from: STATUS_LABEL[STATUS.RESERVED],
      to: STATUS_LABEL[STATUS.VACANT],
      lead: ''
    });
    return { ok: true, listing: listing };
  }

  /* 锁定：创建报价时自动锁定，侧栏展示关联报价编号 */
  function lock(listing, opts) {
    const o = opts || {};
    if (listing.status !== STATUS.VACANT) {
      return fail(ERROR_CODE.NOT_VACANT, { status: listing.status });
    }
    listing.status = STATUS.LOCKED;
    listing.quote = {
      code: o.quoteCode,
      createdAt: o.now,
      operator: (o.actor && o.actor.name) || '演示账号',
      amountCents: o.amountCents || 0
    };
    pushHistory(listing, {
      time: o.now,
      actor: (o.actor && o.actor.name) || '演示账号',
      action: '创建报价并锁定（' + o.quoteCode + '）',
      from: STATUS_LABEL[STATUS.VACANT],
      to: STATUS_LABEL[STATUS.LOCKED],
      lead: ''
    });
    return { ok: true, listing: listing, quote: listing.quote };
  }

  /* 侧栏底部操作按钮的可点性判定（AC3 置灰、AC4 置灰都在这里落地） */
  function buildActions(listing, actor, now) {
    const reserveBlocked = listing.status === STATUS.RESERVED;
    let reserveReason = '';
    if (reserveBlocked) {
      reserveReason = '该房源已被 ' + listing.reservation.holderName + ' 预留，无法再次预留';
    } else if (listing.status === STATUS.LOCKED) {
      reserveReason = '房源已锁定（报价 ' + listing.quote.code + '），请先释放报价';
    } else if (listing.status === STATUS.LEASED) {
      reserveReason = '房源已出租，不可预留';
    }
    const extendGate = canExtend(listing, actor);
    const releaseGate = canRelease(listing, actor);
    const extendDays = listing.reservation ? listing.reservation.days : RESERVE_DAYS.DEFAULT;
    return [
      {
        key: 'reserve',
        label: '预留',
        testid: 'reserve-button',
        enabled: listing.status === STATUS.VACANT,
        disabledReason: reserveReason
      },
      {
        key: 'extend',
        label: '延长预留 ' + extendDays + ' 天',
        testid: 'extend-button',
        enabled: extendGate.allowed,
        disabledReason: extendGate.reason
      },
      {
        key: 'release',
        label: '释放',
        testid: 'release-button',
        enabled: releaseGate.allowed,
        disabledReason: releaseGate.reason
      },
      {
        key: 'lock',
        label: '创建报价并锁定',
        testid: 'lock-button',
        enabled: listing.status === STATUS.VACANT,
        disabledReason: listing.status === STATUS.VACANT ? '' : '当前状态不可锁定',
      }
    ];
  }

  /* 侧栏视图模型：浏览器渲染与 Node 断言共用同一份计算 */
  function buildView(listing, actor, now) {
    const rem = remainingMs(listing, now);
    const res = listing.reservation;
    const isMine = !!(res && res.holderId === (actor && actor.id));
    return {
      id: listing.id,
      code: listing.code,
      site: listing.site,
      status: listing.status,
      statusLabel: STATUS_LABEL[listing.status],
      basic: [
        { label: '房源编号', value: listing.code },
        { label: '所在园区', value: listing.site },
        { label: '楼层', value: listing.floor + ' 层' },
        { label: '面积', value: listing.areaSqm + ' ㎡' },
        { label: '工位数', value: listing.deskCount + ' 个' },
        { label: '朝向', value: listing.orientation }
      ],
      amenities: listing.amenities.slice(),
      photos: listing.photos.slice(),
      photoMissing: listing.photos.some((p) => p.state === 'missing'),
      priceCents: listing.priceCents,
      priceUnit: listing.priceUnit,
      priceText: formatPrice(listing),
      quoteCode: listing.quote ? listing.quote.code : '',
      tenantName: listing.tenant ? listing.tenant.name : '',
      tenantContact: listing.tenant ? listing.tenant.contact : '',
      contractEnd: listing.tenant ? listing.tenant.contractEnd : '',
      holderName: res ? res.holderName : '',
      holderIsMe: isMine,
      holderLead: res ? res.leadName : '',
      reservedAt: res ? formatClock(res.startedAt) : '',
      expiresAt: res ? formatClock(res.expiresAt) : '',
      remainingText: res ? formatRemaining(rem) : '',
      remainingMs: rem,
      extendCount: res ? res.extendCount : 0,
      extendLimit: MAX_EXTEND_TIMES,
      historyEmpty: !listing.history || listing.history.length === 0,
      history: (listing.history || []).slice(-HISTORY_LIMIT).reverse().map((h) => ({
        time: formatClock(h.time),
        actor: h.actor,
        action: h.action,
        change: h.from + ' → ' + h.to
      })),
      actions: buildActions(listing, actor, now)
    };
  }

  return {
    DAY_MS: DAY_MS,
    STATUS: STATUS,
    STATUS_LABEL: STATUS_LABEL,
    RESERVE_DAYS: RESERVE_DAYS,
    MAX_EXTEND_TIMES: MAX_EXTEND_TIMES,
    HISTORY_LIMIT: HISTORY_LIMIT,
    ERROR_CODE: ERROR_CODE,
    ERROR_MESSAGE: ERROR_MESSAGE,
    dayOptions: dayOptions,
    isValidDays: isValidDays,
    clone: clone,
    ms: ms,
    remainingMs: remainingMs,
    formatRemaining: formatRemaining,
    formatClock: formatClock,
    formatPrice: formatPrice,
    reserve: reserve,
    extend: extend,
    canExtend: canExtend,
    release: release,
    canRelease: canRelease,
    lock: lock,
    buildActions: buildActions,
    buildView: buildView
  };
});