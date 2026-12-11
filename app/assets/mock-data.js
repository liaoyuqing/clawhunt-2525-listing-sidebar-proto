/* 房源侧栏原型 · 虚构测试数据（全部为演示用途，人名/企业名均为虚构示例）
 * 所有时间用固定字符串，保证每次打开与截图结果完全一致。
 */
(function (root) {
  'use strict';

  const NOW = '2026-12-11T10:00:00+08:00';

  const actors = {
    me: { id: 'U-1027', name: '林一舟（演示账号）' },
    other: { id: 'U-2043', name: '周明轩（演示账号）' },
    supervisor: { id: 'U-0010', name: '招商主管（演示账号）', isSupervisor: true }
  };

  const leads = [
    { id: 'LD-2026-0431', name: '虚构线索·云栖工作室（示例）· 12 工位' },
    { id: 'LD-2026-0455', name: '虚构线索·星野设计（示例）· 8 工位' },
    { id: 'LD-2026-0468', name: '虚构线索·白鹿科技（示例）· 20 工位' }
  ];

  function photos(prefix, missingCount) {
    const labels = ['朝向采光面', '工位区', '会议区', '走廊入口'];
    return labels.map((label, i) => ({
      id: prefix + '-P' + (i + 1),
      label: label,
      state: i < (missingCount || 0) ? 'missing' : 'ready'
    }));
  }

  function history(rows) {
    return rows.map((r) => ({
      time: r[0],
      actor: r[1],
      action: r[2],
      from: r[3],
      to: r[4],
      lead: r[5] || ''
    }));
  }

  const listings = {
    vacant: {
      id: 'a1f2c3d4-1111-4000-8000-000000000001',
      code: '甲-A-1203',
      site: '示例园区·甲座（虚构）',
      floor: 12,
      areaSqm: 68,
      deskCount: 12,
      orientation: '东南',
      amenities: ['窗户', '独立空调', '白板墙'],
      photos: photos('VAC-1203', 0),
      priceCents: 2400000,
      priceUnit: 'per_desk_month',
      status: 'vacant',
      reservation: null,
      quote: null,
      tenant: null,
      history: history([
        ['2026-12-01T09:12:00+08:00', '运维演示账号', '房源上架', '—', '空置', ''],
        ['2026-11-28T15:40:00+08:00', '招商主管（演示账号）', '更新目录价', '空置', '空置', ''],
        ['2026-11-20T11:05:00+08:00', '运维演示账号', '房源上架', '—', '空置', '']
      ])
    },

    reserved: {
      id: 'a1f2c3d4-1111-4000-8000-000000000002',
      code: '甲-A-1205',
      site: '示例园区·甲座（虚构）',
      floor: 12,
      areaSqm: 52,
      deskCount: 8,
      orientation: '南',
      amenities: ['窗户', '独立空调'],
      photos: photos('RES-1205', 0),
      priceCents: 32000,
      priceUnit: 'per_sqm_month',
      status: 'reserved',
      reservation: {
        holderId: actors.other.id,
        holderName: actors.other.name,
        leadId: leads[0].id,
        leadName: leads[0].name,
        days: 3,
        startedAt: '2026-12-09T09:30:00+08:00',
        expiresAt: '2026-12-12T09:30:00+08:00',
        extendCount: 0,
        extendDays: 0
      },
      quote: null,
      tenant: null,
      history: history([
        ['2026-12-09T09:30:00+08:00', actors.other.name, '预留 3 天', '空置', '已预留', leads[0].name],
        ['2026-12-01T09:12:00+08:00', '运维演示账号', '房源上架', '—', '空置', '']
      ])
    },

    reserved_mine: {
      id: 'a1f2c3d4-1111-4000-8000-000000000003',
      code: '甲-A-1207',
      site: '示例园区·甲座（虚构）',
      floor: 12,
      areaSqm: 84,
      deskCount: 16,
      orientation: '东北',
      amenities: ['窗户', '独立空调', '白板墙'],
      photos: photos('RSM-1207', 0),
      priceCents: 2200000,
      priceUnit: 'per_desk_month',
      status: 'reserved',
      reservation: {
        holderId: actors.me.id,
        holderName: actors.me.name,
        leadId: leads[1].id,
        leadName: leads[1].name,
        days: 3,
        startedAt: '2026-12-10T14:00:00+08:00',
        expiresAt: '2026-12-13T14:00:00+08:00',
        extendCount: 0,
        extendDays: 0
      },
      quote: null,
      tenant: null,
      history: history([
        ['2026-12-10T14:00:00+08:00', actors.me.name, '预留 3 天', '空置', '已预留', leads[1].name],
        ['2026-12-01T09:12:00+08:00', '运维演示账号', '房源上架', '—', '空置', '']
      ])
    },

    reserved_extended: {
      id: 'a1f2c3d4-1111-4000-8000-000000000004',
      code: '甲-A-1209',
      site: '示例园区·甲座（虚构）',
      floor: 12,
      areaSqm: 60,
      deskCount: 10,
      orientation: '西',
      amenities: ['窗户', '白板墙'],
      photos: photos('RSE-1209', 0),
      priceCents: 30000,
      priceUnit: 'per_sqm_month',
      status: 'reserved',
      reservation: {
        holderId: actors.me.id,
        holderName: actors.me.name,
        leadId: leads[2].id,
        leadName: leads[2].name,
        days: 3,
        startedAt: '2026-12-08T10:00:00+08:00',
        expiresAt: '2026-12-14T10:00:00+08:00',
        extendCount: 1,
        extendDays: 3
      },
      quote: null,
      tenant: null,
      history: history([
        ['2026-12-11T09:05:00+08:00', actors.me.name, '延长预留 3 天（第 1 次）', '已预留', '已预留', leads[2].name],
        ['2026-12-08T10:00:00+08:00', actors.me.name, '预留 3 天', '空置', '已预留', leads[2].name]
      ])
    },

    locked: {
      id: 'a1f2c3d4-1111-4000-8000-000000000005',
      code: '甲-A-1211',
      site: '示例园区·甲座（虚构）',
      floor: 12,
      areaSqm: 96,
      deskCount: 18,
      orientation: '北',
      amenities: ['窗户', '独立空调', '白板墙'],
      photos: photos('LOC-1211', 0),
      priceCents: 2400000,
      priceUnit: 'per_desk_month',
      status: 'locked',
      reservation: null,
      quote: {
        code: 'QT-2026-1187',
        createdAt: '2026-12-10T16:20:00+08:00',
        operator: '招商主管（演示账号）',
        amountCents: 2880000
      },
      tenant: null,
      history: history([
        ['2026-12-10T16:20:00+08:00', '招商主管（演示账号）', '创建报价并锁定（QT-2026-1187）', '空置', '已锁定', ''],
        ['2026-12-01T09:12:00+08:00', '运维演示账号', '房源上架', '—', '空置', '']
      ])
    },

    leased: {
      id: 'a1f2c3d4-1111-4000-8000-000000000006',
      code: '甲-A-1215',
      site: '示例园区·甲座（虚构）',
      floor: 12,
      areaSqm: 120,
      deskCount: 24,
      orientation: '东南',
      amenities: ['窗户', '独立空调', '白板墙'],
      photos: photos('LEA-1215', 0),
      priceCents: 2600000,
      priceUnit: 'per_desk_month',
      status: 'leased',
      reservation: null,
      quote: null,
      tenant: {
        name: '虚构企业·南屿智能（示例）',
        contact: '对接人·示例（虚构）',
        contractEnd: '2027-03-31'
      },
      history: history([
        ['2026-11-15T10:00:00+08:00', '招商主管（演示账号）', '签署合同并出租', '已锁定', '已出租', ''],
        ['2026-11-02T15:30:00+08:00', '招商主管（演示账号）', '创建报价并锁定（QT-2026-0984）', '空置', '已锁定', ''],
        ['2026-11-02T15:30:00+08:00', '招商主管（演示账号）', '房源上架', '—', '空置', '']
      ])
    },

    photo_missing: {
      id: 'a1f2c3d4-1111-4000-8000-000000000007',
      code: '甲-A-1217',
      site: '示例园区·乙座（虚构）',
      floor: 8,
      areaSqm: 45,
      deskCount: 6,
      orientation: '东',
      amenities: ['独立空调'],
      photos: photos('PM-1217', 2),
      priceCents: 1800000,
      priceUnit: 'per_desk_month',
      status: 'vacant',
      reservation: null,
      quote: null,
      tenant: null,
      history: history([
        ['2026-12-05T11:20:00+08:00', '运维演示账号', '房源上架', '—', '空置', '']
      ])
    },

    history_empty: {
      id: 'a1f2c3d4-1111-4000-8000-000000000008',
      code: '甲-A-1219',
      site: '示例园区·乙座（虚构）',
      floor: 8,
      areaSqm: 38,
      deskCount: 4,
      orientation: '南',
      amenities: ['窗户'],
      photos: photos('HE-1219', 0),
      priceCents: 1600000,
      priceUnit: 'per_desk_month',
      status: 'vacant',
      reservation: null,
      quote: null,
      tenant: null,
      history: []
    }
  };

  root.ProtoMock = {
    NOW: NOW,
    actors: actors,
    leads: leads,
    listings: listings,
    order: ['vacant', 'reserved', 'reserved_mine', 'reserved_extended', 'locked', 'leased', 'photo_missing', 'history_empty']
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);