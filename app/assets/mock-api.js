/* 房源侧栏原型 · 接口桩（mock）
 * 作用：模拟后端房源/预留接口，让「并发预留冲突」是真实发生的竞态，
 * 而不是前端把按钮写死成灰。本文件不连接任何外部服务、不发送任何数据。
 */
(function (root) {
  'use strict';

  const D = root.ProtoDomain;
  const M = root.ProtoMock;

  /* 服务端状态仓库：与页面首次渲染时拿到的快照彼此独立，
   * 页面看到的是快照，提交时服务端才知道是否已被他人抢占。 */
  const server = {};
  M.order.forEach(function (key) {
    server[key] = D.clone(M.listings[key]);
  });

  function snapshot(key) {
    return D.clone(server[key]);
  }

  function isReservedByOther(listing, actorId) {
    return listing.status === D.STATUS.RESERVED && listing.reservation.holderId !== actorId;
  }

  /* 预留：服务端先做并发检查 */
  function reserve(key, payload) {
    const listing = server[key];
    const actorId = (payload.actor && payload.actor.id) || 'U-1027';
    if (isReservedByOther(listing, actorId)) {
      const remainingMs = D.remainingMs(listing, payload.now);
      return {
        ok: false,
        httpStatus: 409,
        code: D.ERROR_CODE.ALREADY_RESERVED,
        message: D.ERROR_MESSAGE.ALREADY_RESERVED,
        holderId: listing.reservation.holderId,
        holderName: listing.reservation.holderName,
        remainingText: D.formatRemaining(remainingMs),
        expiresAt: listing.reservation.expiresAt
      };
    }
    const res = D.reserve(listing, {
      now: payload.now,
      actor: payload.actor,
      days: payload.days,
      leadId: payload.leadId,
      leadName: payload.leadName
    });
    if (!res.ok) return { ok: false, httpStatus: 400, code: res.code, message: res.message };
    return { ok: true, httpStatus: 200, listing: snapshot(key), expiresAt: res.expiresAt };
  }

  function extend(key, payload) {
    const listing = server[key];
    const res = D.extend(listing, payload);
    if (!res.ok) return { ok: false, httpStatus: 400, code: res.code, message: res.message };
    return { ok: true, httpStatus: 200, listing: snapshot(key), expiresAt: res.expiresAt };
  }

  function release(key, payload) {
    const listing = server[key];
    const res = D.release(listing, payload);
    if (!res.ok) return { ok: false, httpStatus: 403, code: res.code, message: res.message };
    return { ok: true, httpStatus: 200, listing: snapshot(key) };
  }

  function lock(key, payload) {
    const listing = server[key];
    const res = D.lock(listing, payload);
    if (!res.ok) return { ok: false, httpStatus: 400, code: res.code, message: res.message };
    return { ok: true, httpStatus: 200, listing: snapshot(key) };
  }

  /* 演示用：模拟「另一名招商同事在同一时刻抢先预留了该房源」，
   * 用来在原型里复现并发冲突（后提交者看到「已被他人预留」）。 */
  function simulateConcurrentReserve(key, opts) {
    const o = opts || {};
    const listing = server[key];
    const other = { id: o.actorId || 'U-2043', name: o.actorName || '周明轩（演示账号）' };
    const days = o.days || 3;
    const res = D.reserve(listing, {
      now: o.now || M.NOW,
      actor: other,
      days: days,
      leadId: o.leadId || M.leads[0].id,
      leadName: o.leadName || M.leads[0].name
    });
    return { ok: res.ok, listing: snapshot(key) };
  }

  /* 重置服务端状态到初始 mock 数据（测试用例之间互不污染） */
  function reset() {
    M.order.forEach(function (key) {
      server[key] = D.clone(M.listings[key]);
    });
  }

  root.ProtoApi = {
    reset: reset,
    snapshot: snapshot,
    reserve: reserve,
    extend: extend,
    release: release,
    lock: lock,
    simulateConcurrentReserve: simulateConcurrentReserve,
    serverState: function (key) { return snapshot(key); }
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);