/* 房源侧栏原型 · 渲染与交互层
 * 纯前端、无构建、无外部依赖：双击 index.html 即可运行。
 * 所有视图都由 ProtoDomain.buildView 计算，DOM 断言与截图共用同一份结果。
 */
(function () {
  'use strict';

  const D = window.ProtoDomain;
  const M = window.ProtoMock;
  const API = window.ProtoApi;
  const NL = String.fromCharCode(10);

  const state = {
    listingKey: 'vacant',
    actor: M.actors.me,
    now: M.NOW
  };

  function esc(s) {
    return String(s === undefined || s === null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function photosHtml(photos) {
    return photos.map(function (p) {
      const cls = p.state === 'missing' ? 'photo missing' : 'photo ready';
      const txt = p.state === 'missing' ? '照片缺失<br>' + p.label : p.label;
      return '<div class="' + cls + '" data-photo-state="' + p.state + '" data-photo-id="' + esc(p.id) + '">' + txt + '</div>';
    }).join('');
  }

  function tagsHtml(amenities) {
    return amenities.map(function (a) {
      return '<span class="tag on">' + esc(a) + '</span>';
    }).join('');
  }

  function kvHtml(rows) {
    return rows.map(function (r) {
      return '<dt>' + esc(r.label) + '</dt><dd>' + esc(r.value) + '</dd>';
    }).join('');
  }

  function statusNotice(v) {
    if (v.status === D.STATUS.RESERVED) {
      const mine = v.holderIsMe ? '（本人）' : '（他人）';
      return '<div class="notice warn" data-block="reservation">' +
        '<div class="row"><span class="label">预留人</span><span class="value" data-field="holder-name">' + esc(v.holderName) + mine + '</span></div>' +
        '<div class="row"><span class="label">剩余时间</span><span class="value" data-field="remaining">' + esc(v.remainingText) + '</span></div>' +
        '<div class="row"><span class="label">关联线索</span><span class="value" data-field="lead">' + esc(v.holderLead) + '</span></div>' +
        '<div class="row"><span class="label">预留时间</span><span class="value">' + esc(v.reservedAt) + ' → ' + esc(v.expiresAt) + '</span></div>' +
        '<div class="row"><span class="label">延长次数</span><span class="value" data-field="extend-count">' + v.extendCount + ' / ' + v.extendLimit + '</span></div>' +
        '</div>';
    }
    if (v.status === D.STATUS.LOCKED) {
      return '<div class="notice" data-block="quote">' +
        '<div class="row"><span class="label">关联报价编号</span><span class="value" data-field="quote-code">' + esc(v.quoteCode) + '</span></div>' +
        '<div class="row"><span class="label">锁定来源</span><span class="value">创建报价时自动锁定</span></div>' +
        '</div>';
    }
    if (v.status === D.STATUS.LEASED) {
      return '<div class="notice tenant" data-block="tenant">' +
        '<div class="row"><span class="label">租户企业</span><span class="value" data-field="tenant-name">' + esc(v.tenantName) + '</span></div>' +
        '<div class="row"><span class="label">合同到期日</span><span class="value" data-field="contract-end">' + esc(v.contractEnd) + '</span></div>' +
        '<div class="row"><span class="label">对接人</span><span class="value">' + esc(v.tenantContact) + '</span></div>' +
        '</div>';
    }
    return '<div class="notice" data-block="vacant"><span class="label">当前状态</span><span class="value">空置，可直接发起预留</span></div>';
  }

  function historyHtml(v) {
    if (v.historyEmpty) {
      return '<div class="empty" data-block="history-empty">暂无状态变更记录</div>';
    }
    const items = v.history.map(function (h) {
      return '<li><div class="t">' + esc(h.time) + '</div>' +
        '<div class="a">' + esc(h.actor) + '</div>' +
        '<div class="c">' + esc(h.action) + '</div>' +
        '<div class="c">' + esc(h.change) + '</div></li>';
    }).join('');
    return '<ul class="history" data-block="history">' + items + '</ul>';
  }

  function actionsHtml(v) {
    return v.actions.map(function (a) {
      const dis = a.enabled ? '' : ' disabled';
      const cls = (a.key === 'release') ? 'btn danger' : ((a.key === 'extend') ? 'btn secondary' : 'btn');
      return '<button type="button" class="' + cls + '" data-action="' + a.key + '" data-testid="' + a.testid + '"' + dis + '>' + esc(a.label) + '</button>';
    }).join('');
  }

  function sidebarHtml(v) {
    return [
      '<aside class="sidebar" data-sidebar-width="480" data-status="' + esc(v.status) + '">',
      '  <div class="sb-header">',
      '    <div class="row1">',
      '      <div><h1 class="sb-code" data-field="code">' + esc(v.code) + '</h1><p class="sb-site" data-field="site">' + esc(v.site) + '</p></div>',
      '      <span class="badge ' + esc(v.status) + '" data-field="status">' + esc(v.statusLabel) + '</span>',
      '    </div>',
      '  </div>',
      '  <div class="sb-body">',
      '    <section class="section"><h2>房源基础信息</h2>',
      '      <dl class="kv">' + kvHtml(v.basic) + '</dl>',
      '      <div style="margin-top:10px"><div style="color:var(--td-text-secondary);margin-bottom:6px">配套</div><div class="tags" data-block="amenities">' + tagsHtml(v.amenities) + '</div></div>',
      '    </section>',
      '    <section class="section"><h2>实景照片</h2><div class="photos" data-block="photos">' + photosHtml(v.photos) + '</div></section>',
      '    <section class="section"><h2>价格信息</h2>',
      '      <div class="price" data-field="price">' + esc(v.priceText) + '</div>',
      '      <div style="color:var(--td-text-secondary);font-size:13px">目录价（' + (v.priceUnit === 'per_sqm_month' ? '按面积' : '按工位') + '）</div>',
      '    </section>',
      '    <section class="section"><h2>当前状态与租户信息</h2>' + statusNotice(v) + '</section>',
      '    <section class="section"><h2>状态历史（最近 ' + D.HISTORY_LIMIT + ' 条）</h2>' + historyHtml(v) + '</section>',
      '  </div>',
      '  <div class="sb-footer">',
      '    <div class="btn-row">' + actionsHtml(v) + '</div>',
      '    <div class="hint" data-field="action-hint"></div>',
      '  </div>',
      '</aside>'
    ].join(NL);
  }

  function reserveModalHtml(selectedDays, leadId) {
    const days = D.dayOptions();
    const cur = selectedDays || D.RESERVE_DAYS.DEFAULT;
    const opts = M.leads.map(function (l) {
      return '<option value="' + esc(l.id) + '"' + (l.id === leadId ? ' selected' : '') + '>' + esc(l.name) + '</option>';
    }).join('');
    const radios = days.map(function (d) {
      return '<label class="day-label' + (d === cur ? ' checked' : '') + '" data-day="' + d + '">' +
        '<input type="radio" name="reserveDays" value="' + d + '"' + (d === cur ? ' checked' : '') + '>' + d + ' 天</label>';
    }).join('');
    return [
      '<div class="mask" data-modal="reserve">',
      '  <div class="modal" role="dialog" aria-modal="true">',
      '    <h3>预留房源</h3>',
      '    <div class="content">',
      '      <div class="field"><label for="leadSelect">关联线索</label><select id="leadSelect" data-field="lead-select">' + opts + '</select></div>',
      '      <div class="field"><label>预留天数（1-7 天，默认 3 天）</label><div class="days" data-field="days-group">' + radios + '</div>',
      '        <div class="days-hint" data-field="days-hint">可选择 1-7 天；默认 3 天；到期自动释放。</div></div>',
      '      <div class="summary">房源 <b data-field="modal-code">--</b> 将被预留 <b data-field="modal-days">' + cur + '</b> 天，到期时间 <b data-field="modal-expire">--</b>。</div>',
      '    </div>',
      '    <div class="footer"><button type="button" class="btn secondary" data-modal-cancel>取消</button><button type="button" class="btn" data-testid="reserve-confirm">确认预留</button></div>',
      '  </div>',
      '</div>'
    ].join(NL);
  }

  function releaseModalHtml() {
    return [
      '<div class="mask" data-modal="release">',
      '  <div class="modal" role="dialog" aria-modal="true">',
      '    <h3>释放预留</h3>',
      '    <div class="content">',
      '      <p>确认释放房源 <b data-field="modal-code">--</b> 的预留？</p>',
      '      <div class="summary">当前预留人：<b data-field="modal-holder">--</b><br>释放后房源回到「空置」，可重新发起预留。</div>',
      '    </div>',
      '    <div class="footer"><button type="button" class="btn secondary" data-modal-cancel>取消</button><button type="button" class="btn danger" data-testid="release-confirm">确认释放</button></div>',
      '  </div>',
      '</div>'
    ].join(NL);
  }

  function toastHtml(title, desc) {
    return '<div class="toast" data-block="toast"><div class="t" data-field="toast-title">' + esc(title) + '</div><div class="d" data-field="toast-desc">' + esc(desc) + '</div></div>';
  }

  function currentView() {
    const listing = API.snapshot(state.listingKey);
    return D.buildView(listing, state.actor, state.now);
  }

  function renderSidebarInto(el) {
    const v = currentView();
    el.innerHTML = sidebarHtml(v);
    return v;
  }

  function setHint(v, scope) {
    const host = scope || document;
    const hint = host.querySelector('[data-field="action-hint"]');
    if (!hint) return;
    const blocked = v.actions.filter(function (a) { return !a.enabled && a.disabledReason; });
    hint.textContent = blocked.length ? blocked.map(function (a) { return a.label + '：' + a.disabledReason; }).join('；') : '';
    hint.className = blocked.length ? 'hint warn' : 'hint';
  }

  function updateModalSummary() {
    const layer = document.getElementById('layer');
    if (!layer) return;
    const picked = layer.querySelector('[name="reserveDays"]:checked');
    const days = Number((picked && picked.value) || D.RESERVE_DAYS.DEFAULT);
    const expire = new Date(D.ms(state.now) + days * D.DAY_MS);
    const p = (n) => String(n).padStart(2, '0');
    layer.querySelector('[data-field="modal-days"]').textContent = days;
    layer.querySelector('[data-field="modal-expire"]').textContent =
      expire.getFullYear() + '-' + p(expire.getMonth() + 1) + '-' + p(expire.getDate()) + ' ' + p(expire.getHours()) + ':' + p(expire.getMinutes());
  }

  function openReserveModal(opts) {
    const o = opts || {};
    const v = currentView();
    const layer = document.getElementById('layer');
    layer.innerHTML = reserveModalHtml(o.days || D.RESERVE_DAYS.DEFAULT, o.leadId);
    layer.querySelector('[data-field="modal-code"]').textContent = v.code;
    updateModalSummary();
    layer.querySelectorAll('[name="reserveDays"]').forEach(function (input) {
      input.addEventListener('change', function () {
        layer.querySelectorAll('.day-label').forEach(function (l) { l.classList.remove('checked'); });
        input.closest('.day-label').classList.add('checked');
        updateModalSummary();
      });
    });
    layer.querySelector('[data-modal-cancel]').addEventListener('click', function () { layer.innerHTML = ''; });
    layer.querySelector('[data-testid="reserve-confirm"]').addEventListener('click', submitReserve);
  }

  function showToast(title, desc) {
    let el = document.querySelector('[data-block="toast"]');
    if (!el) {
      el = document.createElement('div');
      el.setAttribute('data-block', 'toast-host');
      document.body.appendChild(el);
    }
    el.innerHTML = toastHtml(title, desc);
  }

  function submitReserve() {
    const layer = document.getElementById('layer');
    const picked = layer.querySelector('[name="reserveDays"]:checked');
    const days = Number((picked && picked.value) || D.RESERVE_DAYS.DEFAULT);
    const leadSelect = layer.querySelector('[data-field="lead-select"]');
    const leadId = leadSelect ? leadSelect.value : M.leads[0].id;
    const lead = M.leads.filter(function (l) { return l.id === leadId; })[0];
    const res = API.reserve(state.listingKey, {
      now: state.now,
      actor: state.actor,
      days: days,
      leadId: leadId,
      leadName: lead ? lead.name : leadId
    });
    if (!res.ok) {
      layer.innerHTML = '';
      showToast('已被他人预留', res.holderName ? (res.holderName + ' 刚刚预留了该房源，剩余时间 ' + res.remainingText + '，请更换房源或联系释放。') : res.message);
      renderSidebarInto(document.getElementById('sidebar-root'));
      setHint(currentView());
      return;
    }
    layer.innerHTML = '';
    showToast('预留成功', '已为你预留 ' + days + ' 天，到期时间 ' + D.formatClock(res.expiresAt) + '。');
    renderSidebarInto(document.getElementById('sidebar-root'));
    setHint(currentView());
  }

  function openReleaseModal() {
    const v = currentView();
    const layer = document.getElementById('layer');
    layer.innerHTML = releaseModalHtml();
    layer.querySelector('[data-field="modal-code"]').textContent = v.code;
    layer.querySelector('[data-field="modal-holder"]').textContent = v.holderName;
    layer.querySelector('[data-modal-cancel]').addEventListener('click', function () { layer.innerHTML = ''; });
    layer.querySelector('[data-testid="release-confirm"]').addEventListener('click', function () {
      const res = API.release(state.listingKey, { now: state.now, actor: state.actor });
      layer.innerHTML = '';
      if (!res.ok) { showToast('释放失败', res.message); return; }
      showToast('已释放', '房源 ' + res.listing.code + ' 已回到空置状态。');
      renderSidebarInto(document.getElementById('sidebar-root'));
      setHint(currentView());
    });
  }

  function doExtend() {
    const res = API.extend(state.listingKey, { now: state.now, actor: state.actor });
    if (!res.ok) { showToast('无法延长', res.message); return; }
    showToast('延长成功', '已延长 ' + res.listing.reservation.extendDays + ' 天（第 ' + res.listing.reservation.extendCount + ' 次），再次延长将不可用。');
    renderSidebarInto(document.getElementById('sidebar-root'));
    setHint(currentView());
  }

  function doLock() {
    const code = 'QT-2026-' + (1300 + Math.floor(D.ms(state.now) / 60000) % 600);
    const res = API.lock(state.listingKey, { now: state.now, actor: state.actor, quoteCode: code, amountCents: currentView().priceCents });
    if (!res.ok) { showToast('锁定失败', res.message); return; }
    showToast('已锁定', '创建报价 ' + code + '，房源已自动锁定。');
    renderSidebarInto(document.getElementById('sidebar-root'));
    setHint(currentView());
  }

  function bindSidebar(root) {
    root.addEventListener('click', function (ev) {
      const btn = ev.target.closest('[data-action]');
      if (!btn || btn.disabled) return;
      const action = btn.getAttribute('data-action');
      if (action === 'reserve') openReserveModal();
      else if (action === 'release') openReleaseModal();
      else if (action === 'extend') doExtend();
      else if (action === 'lock') doLock();
    });
  }

  function queryParams() {
    const out = {};
    const raw = String(window.location.search || '');
    const qs = raw.charAt(0) === '?' ? raw.slice(1) : raw;
    qs.split('&').forEach(function (kv) {
      if (!kv) return;
      const i = kv.indexOf('=');
      const k = i < 0 ? kv : kv.slice(0, i);
      const val = i < 0 ? '' : decodeURIComponent(kv.slice(i + 1));
      out[k] = val;
    });
    return out;
  }

  function applyQuery() {
    const q = queryParams();
    if (q.listing && M.listings[q.listing]) state.listingKey = q.listing;
    if (q.actor && M.actors[q.actor]) state.actor = M.actors[q.actor];
    if (q.now) state.now = q.now;
    return q;
  }

  window.ProtoApp = {
    state: state,
    renderSidebarInto: renderSidebarInto,
    sidebarHtml: sidebarHtml,
    currentView: currentView,
    openReserveModal: openReserveModal,
    openReleaseModal: openReleaseModal,
    showToast: showToast,
    bindSidebar: bindSidebar,
    applyQuery: applyQuery,
    setHint: setHint,
    doExtend: doExtend
  };

  document.addEventListener('DOMContentLoaded', function () {
    const q = applyQuery();
    const root = document.getElementById('sidebar-root');
    if (root) {
      const v = renderSidebarInto(root);
      bindSidebar(root);
      setHint(v);
    }
    if (q.modal === 'reserve') {
      openReserveModal({ days: q.days ? Number(q.days) : undefined });
    }
    if (q.modal === 'release') {
      openReleaseModal();
    }
    if (q.conflict === '1') {
      API.simulateConcurrentReserve(state.listingKey, { now: state.now });
      const res = API.reserve(state.listingKey, {
        now: state.now,
        actor: state.actor,
        days: Number(q.days || 3),
        leadId: M.leads[0].id,
        leadName: M.leads[0].name
      });
      if (root) { renderSidebarInto(root); setHint(currentView()); }
      showToast('已被他人预留', res.holderName + ' 刚刚预留了该房源，剩余时间 ' + res.remainingText + '，请更换房源或联系释放。');
    }
    if (q.error === '1') {
      showToast('操作失败', D.ERROR_MESSAGE.SERVER_ERROR);
    }
  });
})();