/* ============================================================================
 * 粤理通 · 分学段智能自学与期末冲刺计划引擎 (StudyPlanner v2.1)
 * 零外部依赖 | 支持人教版/沪粤版分教材学期映射 + 按学段聚焦编排 + 期末模拟日
 * ============================================================================ */
(function () {
  'use strict';

  const PLAN_STORAGE_KEY = 'gd_physics_study_plan_v2';

  const EDITION_NAMES = {
    renjiao: '人教版',
    huyue: '沪粤版'
  };

  const ALL_MODULE_IDS = [
    'm1', 'm2', 'm3', 'm4', 'm5',
    'm6', 'm7', 'm8', 'm9',
    'm10', 'm11', 'm12', 'm13', 'm14',
    'm15'
  ];

  // 按教材版本（人教版 vs 沪粤版）精准映射各学期模块范围
  const EDITION_SCOPES = {
    renjiao: {
      g8a: ['m1', 'm2', 'm3', 'm4', 'm5'],
      g8b: ['m6', 'm7', 'm8', 'm9'],
      g9a: ['m10', 'm11', 'm12', 'm13'],
      g9:  ['m10', 'm11', 'm12', 'm13', 'm14'],
      exp: ['m15'],
      all: ALL_MODULE_IDS.slice()
    },
    huyue: {
      g8a: ['m1', 'm2', 'm3', 'm4', 'm5'],
      g8b: ['m6', 'm7', 'm8'],
      g9a: ['m9', 'm10', 'm11', 'm12'],
      g9:  ['m9', 'm10', 'm11', 'm12', 'm13', 'm14'],
      exp: ['m15'],
      all: ALL_MODULE_IDS.slice()
    }
  };

  const SCOPE_LABELS_BY_EDITION = {
    renjiao: {
      g8a: '八上期末（人教版 M1–M5）',
      g8b: '八下期末（人教版 M6–M9）',
      g9a: '九上期末（人教版 M10–M13）',
      g9:  '九年级全册（人教版 M10–M14）',
      exp: '广东中考21实验（M15）',
      all: '初中全册（M1–M15）',
      custom: '自选专题'
    },
    huyue: {
      g8a: '八上期末（沪粤版 M1–M5）',
      g8b: '八下期末（沪粤版 M6–M8）',
      g9a: '九上期末（沪粤版 M9–M12）',
      g9:  '九年级全册（沪粤版 M9–M14）',
      exp: '广东中考21实验（M15）',
      all: '初中全册（M1–M15）',
      custom: '自选专题'
    }
  };

  function normalizeEdition(edition) {
    return edition === 'huyue' ? 'huyue' : 'renjiao';
  }

  function getModulesForScope(scope, edition) {
    const ed = normalizeEdition(edition);
    const map = EDITION_SCOPES[ed] || EDITION_SCOPES.renjiao;
    if (scope === 'custom') return [];
    const list = map[scope];
    return Array.isArray(list) ? list.slice() : ALL_MODULE_IDS.slice();
  }

  function getScopeLabel(scope, edition) {
    const ed = normalizeEdition(edition);
    const labels = SCOPE_LABELS_BY_EDITION[ed] || SCOPE_LABELS_BY_EDITION.renjiao;
    return labels[scope] || '';
  }

  function getScopeNote(scope, edition) {
    const ed = normalizeEdition(edition);
    const edName = EDITION_NAMES[ed];
    if (ed === 'huyue') {
      if (scope === 'g8a') {
        return '按当前所选教材（沪粤版）八上学期范围聚焦编排（注：M1 机械运动部分延伸至八下，跨章细节以学校进度为准）';
      }
      if (scope === 'g8b') {
        return '按当前所选教材（沪粤版）八下核心力学范围聚焦编排（M6–M8，不含九上 M9 功与机械能；另可按校进度参考 M10 分子动理论基础，跨章细节以学校进度为准）';
      }
      if (scope === 'g9a') {
        return '按当前所选教材（沪粤版）九上学期范围聚焦编排（M9–M12：功与机械能/内能热机/电路/欧姆定律，不含九下第18章家庭电路，跨章细节以学校进度为准）';
      }
      if (scope === 'g9') {
        return '按当前所选教材（沪粤版）九年级全册范围聚焦编排（M9–M14 含九上+九下全册，跨章细节以学校进度为准）';
      }
    }
    return `按当前所选教材（${edName}）学期范围聚焦编排（跨章细节以学校进度为准）`;
  }

  function getStages(edition) {
    const ed = normalizeEdition(edition);
    if (ed === 'huyue') {
      return [
        { key: 'g8a', label: '八年级上册', desc: '按沪粤版八上学期聚焦 M1–M5（注：M1机械运动部分延伸至八下，跨章细节以学校进度为准）' },
        { key: 'g8b', label: '八年级下册', desc: '按沪粤版八下核心力学聚焦 M6–M8（力/压强/浮力，不含九上 M9；另可按校进度参考 M10 分子动理论基础）' },
        { key: 'g9',  label: '九年级', desc: '按沪粤版支持九上 M9–M12（功与机械能/内能/电路/欧姆定律，不含九下家庭电路）与九年级全册 M9–M14' },
        { key: 'all', label: '全册 / 中考总复习', desc: '覆盖初中全册 M1–M15 及广东中考高频压轴专题' }
      ];
    }
    return [
      { key: 'g8a', label: '八年级上册', desc: '按人教版八上学期聚焦 M1–M5（声/光/热/密度），跨章细节以学校进度为准' },
      { key: 'g8b', label: '八年级下册', desc: '按人教版八下学期聚焦 M6–M9（力/压强/浮力/功与机械），跨章细节以学校进度为准' },
      { key: 'g9',  label: '九年级', desc: '按人教版支持九上电热 M10–M13 期末冲刺与九年级全册 M10–M14（跨章细节以学校进度为准）' },
      { key: 'all', label: '全册 / 中考总复习', desc: '覆盖初中全册 M1–M15 及广东中考高频压轴专题' }
    ];
  }

  const BASE_PRESETS = [
    // ---- 八年级上册 ----
    {
      id: 'g8a_final7', stage: 'g8a', badge: '🔥 期末热选',
      name: '八上期末 7 天冲刺复习',
      desc: '按当前教材八上范围（M1–M5）：Day 1–5 逐模块快刷核心考点与实验，Day 6 错题清零，Day 7 期末综合模拟',
      huyueDesc: '按沪粤版八上范围（M1–M5，注M1部分延伸至八下）：Day 1–5 逐模块快刷核心考点，Day 6 错题清零，Day 7 期末综合模拟',
      mode: 'review_only', scope: 'g8a', moduleIds: [], totalDays: 7, reviewInterval: 0, includeFinalMock: true
    },
    {
      id: 'g8a_final3', stage: 'g8a', badge: '⚡ 考前急救',
      name: '八上期末 3 天考前急救',
      desc: '按当前教材八上范围（M1–M5）：Day 1 运动/声/物态易错，Day 2 光学透镜+密度重难点，Day 3 期末综合模拟与错题清零',
      huyueDesc: '按沪粤版八上范围（M1–M5）：Day 1 运动/声/物态易错，Day 2 光学透镜+密度重难点，Day 3 期末综合模拟与错题清零',
      mode: 'review_only', scope: 'g8a', moduleIds: [], totalDays: 3, reviewInterval: 0, includeFinalMock: true
    },
    {
      id: 'g8a_sys21', stage: 'g8a', badge: '同步扎实',
      name: '八上 21 天同步系统学习',
      desc: '按当前教材八上范围（M1–M5）从头扎实学，核心大模块拆分推进，每学 3 天插 1 天复习巩固日',
      huyueDesc: '按沪粤版八上范围（M1–M5，跨章以学校进度为准）从头扎实学，每学 3 天插 1 天复习巩固日',
      mode: 'systematic', scope: 'g8a', moduleIds: [], totalDays: 21, reviewInterval: 3, includeFinalMock: false
    },

    // ---- 八年级下册 ----
    {
      id: 'g8b_final7', stage: 'g8b', badge: '🔥 期末热选',
      name: '八下期末 7 天力学冲刺',
      desc: '按人教版八下（M6–M9）：力学/压强/浮力/功与机械全覆盖 + 错题薄弱巩固 + Day 7 八下期末综合模拟',
      huyueDesc: '按沪粤版八下核心力学（M6–M8：力/压强/浮力，不含九上 M9）+ 错题攻坚 + Day 7 八下期末综合模拟（可按校进度参考 M10 基础）',
      mode: 'review_only', scope: 'g8b', moduleIds: [], totalDays: 7, reviewInterval: 0, includeFinalMock: true
    },
    {
      id: 'g8b_final3', stage: 'g8b', badge: '⚡ 压轴急救',
      name: '八下期末 3 天压轴急救',
      desc: '按人教版八下（M6–M9）：Day 1 受力+压强，Day 2 浮力+杠杆滑轮，Day 3 八下期末模拟与错题清零',
      huyueDesc: '按沪粤版八下（M6–M8）：Day 1 受力与运动+压强，Day 2 浮力重难点，Day 3 八下期末模拟与错题清零',
      mode: 'review_only', scope: 'g8b', moduleIds: [], totalDays: 3, reviewInterval: 0, includeFinalMock: true
    },
    {
      id: 'g8b_sys21', stage: 'g8b', badge: '同步扎实',
      name: '八下 21 天力学系统通关',
      desc: '按人教版八下（M6–M9）攻克初二力学分水岭，每学 3 天自动插入 1 天八下复习巩固日',
      huyueDesc: '按沪粤版八下核心力学（M6–M8）精耕力/压强/浮力，每学 3 天自动插入 1 天复习巩固日',
      mode: 'systematic', scope: 'g8b', moduleIds: [], totalDays: 21, reviewInterval: 3, includeFinalMock: false
    },

    // ---- 九年级 ----
    {
      id: 'g9a_final7', stage: 'g9', badge: '🔥 九上期末',
      name: '九上期末 7 天核心冲刺',
      desc: '按人教版九上（M10–M13：内能热机/电路/欧姆定律/电功率与家庭电路）+ 错题攻坚 + Day 7 期末综合模拟',
      huyueDesc: '按沪粤版九上（M9–M12：功与机械能/内能热机/电路/欧姆定律，不含九下家庭电路）+ 错题攻坚 + Day 7 期末综合模拟',
      mode: 'review_only', scope: 'g9a', moduleIds: [], totalDays: 7, reviewInterval: 0, includeFinalMock: true
    },
    {
      id: 'g9_final14', stage: 'g9', badge: '⚡ 全面冲刺',
      name: '九年级 14 天综合冲刺',
      desc: '按人教版九年级全册（M10–M14 含电与磁信息能源）+ 薄弱复练 + 末日综合模拟冲刺',
      huyueDesc: '按沪粤版九年级全册（M9–M14 含功与机械能/电热/家庭电路/电磁）+ 薄弱复练 + 末日综合模拟冲刺',
      mode: 'review_only', scope: 'g9', moduleIds: [], totalDays: 14, reviewInterval: 0, includeFinalMock: true
    },
    {
      id: 'g9_sys30', stage: 'g9', badge: '同步系统',
      name: '九年级 30 天同步系统通关',
      desc: '按人教版九年级全册（M10–M14）从头扎实推进，每学 5 天插入 1 天九年级复习巩固日',
      huyueDesc: '按沪粤版九年级全册（M9–M14）从头扎实推进，每学 5 天插入 1 天九年级复习巩固日',
      mode: 'systematic', scope: 'g9', moduleIds: [], totalDays: 30, reviewInterval: 5, includeFinalMock: false
    },

    // ---- 全册 / 中考总复习 (4 套) ----
    {
      id: 'sys30', stage: 'all', badge: '推荐首选',
      name: '30天从头系统通关（推荐）',
      desc: '覆盖全册 M1–M15，每学 3 天插入 1 天复习巩固，每天约 18–22 分钟',
      mode: 'systematic', scope: 'all', moduleIds: [], totalDays: 30, reviewInterval: 3, includeFinalMock: false
    },
    {
      id: 'sys50', stage: 'all', badge: '轻负荷',
      name: '50天学期稳扎稳打',
      desc: '覆盖全册 M1–M15，大模块拆分概念实验与分层闯关，每 5 天插 1 天复习',
      mode: 'systematic', scope: 'all', moduleIds: [], totalDays: 50, reviewInterval: 5, includeFinalMock: false
    },
    {
      id: 'sprint14', stage: 'all', badge: '中考抢分',
      name: '14天广东中考高频重点冲刺',
      desc: '聚焦光学/力学/压强浮力/功与机械/电路/欧姆/电功率/21实验 9 大核心模块，每 3 天复习',
      mode: 'systematic', scope: 'custom', moduleIds: ['m4', 'm6', 'm7', 'm8', 'm9', 'm11', 'm12', 'm13', 'm15'],
      totalDays: 14, reviewInterval: 3, includeFinalMock: false
    },
    {
      id: 'review5', stage: 'all', badge: '考前急救',
      name: '5天全册考前复习巩固冲刺',
      desc: '覆盖全册 M1–M15：优先清零错题本与低掌握度模块 + Day 5 全册仿真综合模拟',
      mode: 'review_only', scope: 'all', moduleIds: [], totalDays: 5, reviewInterval: 0, includeFinalMock: true
    }
  ];

  function getPresets(edition) {
    const ed = normalizeEdition(edition);
    return BASE_PRESETS.map(p => ({
      id: p.id,
      stage: p.stage,
      badge: p.badge,
      name: p.name,
      desc: (ed === 'huyue' && p.huyueDesc) ? p.huyueDesc : p.desc,
      mode: p.mode,
      scope: p.scope,
      moduleIds: p.moduleIds ? p.moduleIds.slice() : [],
      totalDays: p.totalDays,
      reviewInterval: p.reviewInterval,
      includeFinalMock: p.includeFinalMock
    }));
  }

  function getAllModules(ctx) {
    if (ctx && Array.isArray(ctx.modules) && ctx.modules.length) return ctx.modules;
    if (typeof window !== 'undefined' && window.GD_PHYSICS_DATA && Array.isArray(window.GD_PHYSICS_DATA.modules)) {
      return window.GD_PHYSICS_DATA.modules;
    }
    return [];
  }

  function clampInt(val, min, max, fallback) {
    const n = parseInt(val, 10);
    if (Number.isNaN(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  }

  function inferStage(scope, selectedMods, edition) {
    if (scope === 'g8a') return 'g8a';
    if (scope === 'g8b') return 'g8b';
    if (scope === 'g9a' || scope === 'g9') return 'g9';
    if (scope === 'all' || scope === 'exp') return 'all';
    if (selectedMods && selectedMods.length) {
      const ed = normalizeEdition(edition);
      const ids = selectedMods.map(m => m.id);
      for (const st of ['g8a', 'g8b', 'g9']) {
        const set = new Set(getModulesForScope(st, ed));
        if (ids.every(id => set.has(id))) return st;
      }
    }
    return 'all';
  }

  function resolveSelectedModules(config, allModules, edition) {
    if (!allModules.length) return [];
    const scope = (config && config.scope) || 'all';
    const ed = normalizeEdition((config && config.edition) || edition);
    const modMap = Object.fromEntries(allModules.map(m => [m.id, m]));

    if (scope === 'g8a' || scope === 'g8b' || scope === 'g9a' || scope === 'g9' || scope === 'exp') {
      const targetIds = getModulesForScope(scope, ed);
      const filtered = targetIds.map(id => modMap[id]).filter(Boolean);
      return filtered.length ? filtered : allModules.slice();
    }
    if (scope === 'custom') {
      const rawIds = (Array.isArray(config.moduleIds) && config.moduleIds.length)
        ? config.moduleIds
        : (Array.isArray(config.focusModuleIds) ? config.focusModuleIds : []);
      if (rawIds.length) {
        const set = new Set(rawIds);
        const filtered = allModules.filter(m => set.has(m.id));
        if (filtered.length) return filtered;
      }
    }
    return allModules.slice();
  }

  function splitAtomIndices(atomCount, partIndex, partTotal) {
    if (atomCount <= 0) return [];
    if (partTotal <= 1) return Array.from({ length: atomCount }, (_, i) => i);
    const start = Math.floor(((partIndex - 1) * atomCount) / partTotal);
    const end = Math.floor((partIndex * atomCount) / partTotal);
    if (end <= start) return [Math.min(atomCount - 1, start)];
    const out = [];
    for (let i = start; i < end; i++) out.push(i);
    return out;
  }

  function buildSystematicPlan(config, selected, allModules) {
    const totalDays = clampInt(config.totalDays, 5, 120, 30);
    const rawInt = parseInt(config.reviewInterval, 10);
    const reviewInterval = (!rawInt || rawInt <= 0) ? 0 : clampInt(rawInt, 2, 14, 3);
    if (!selected.length) return { days: [], stats: { totalDays: 0, studyDaysCount: 0, reviewDaysCount: 0, examDaysCount: 0, moduleCount: 0, avgMinutesPerDay: 0 } };

    const slotTypes = [];
    let streak = 0;
    for (let d = 1; d <= totalDays; d++) {
      if (reviewInterval >= 2 && streak === reviewInterval) {
        slotTypes.push('review');
        streak = 0;
      } else {
        slotTypes.push('study');
        streak++;
      }
    }

    const S = slotTypes.filter(t => t === 'study').length;
    const M = selected.length;
    const studyPayloads = [];

    if (S >= M) {
      const counts = selected.map(() => 1);
      let extra = S - M;
      const priorityOrder = selected
        .map((m, idx) => ({ idx, weight: (m.hot ? 12 : 0) + (m.atoms ? m.atoms.length : 4) }))
        .sort((a, b) => b.weight - a.weight);
      let cursor = 0;
      while (extra > 0) {
        counts[priorityOrder[cursor % priorityOrder.length].idx]++;
        extra--; cursor++;
      }
      selected.forEach((mod, i) => {
        const k = counts[i];
        const atomLen = (mod.atoms && mod.atoms.length) ? mod.atoms.length : 4;
        for (let p = 1; p <= k; p++) {
          const atomIndices = splitAtomIndices(atomLen, p, k);
          let subtitle = '完整通关：微课精讲 + 互动实验 + 4题闯关';
          let estMinutes = 22, recommendedStep = 1;
          if (k === 2) {
            subtitle = p === 1 ? '第 1/2 天：核心微课精讲 + 动手实验通关' : '第 2/2 天：核心考点深化 + 分层 4 题闯关与复盘';
            estMinutes = p === 1 ? 16 : 18;
            recommendedStep = p === 1 ? 1 : 3;
          } else if (k >= 3) {
            if (p === 1) { subtitle = `第 1/${k} 天：生活情景微课 + 基础原子知识点精学`; estMinutes = 15; recommendedStep = 1; }
            else if (p < k) { subtitle = `第 ${p}/${k} 天：动手交互实验验证 + 易错避坑深化`; estMinutes = 15; recommendedStep = 2; }
            else { subtitle = `第 ${k}/${k} 天：全章口诀串联 + 分层 4 题闯关验收`; estMinutes = 18; recommendedStep = 3; }
          }
          studyPayloads.push({
            title: k > 1 ? `${mod.code} ${mod.title}（${p}/${k}）` : `${mod.code} ${mod.title}`,
            subtitle, moduleIds: [mod.id], primaryModuleId: mod.id,
            partIndex: p, partTotal: k, atomIndices, estMinutes, recommendedStep
          });
        }
      });
    } else {
      let startIdx = 0;
      for (let slot = 0; slot < S; slot++) {
        const take = Math.ceil((M - startIdx) / (S - slot));
        const chunk = selected.slice(startIdx, startIdx + take);
        startIdx += take;
        const ids = chunk.map(m => m.id);
        const primary = chunk[0];
        studyPayloads.push({
          title: chunk.length > 1 ? `${chunk.map(m => m.code).join(' + ')} 联学通关` : `${primary.code} ${primary.title}`,
          subtitle: chunk.length > 1 ? `紧凑提速日：依次完成 ${chunk.map(m => m.code + ' ' + m.title).join('、')}` : '完整通关：微课精讲 + 互动实验 + 4题闯关',
          moduleIds: ids, primaryModuleId: primary.id, partIndex: 1, partTotal: 1,
          atomIndices: Array.from({ length: (primary.atoms || []).length }, (_, i) => i),
          estMinutes: Math.min(35, 16 + chunk.length * 8), recommendedStep: 1
        });
      }
    }

    const modMap = Object.fromEntries(allModules.map(m => [m.id, m]));
    const days = [];
    let studyPtr = 0, reviewRound = 0, recentModIds = [], allStudiedIds = [];

    for (let d = 1; d <= totalDays; d++) {
      if (slotTypes[d - 1] === 'study') {
        const pay = studyPayloads[studyPtr++];
        pay.moduleIds.forEach(id => {
          if (!recentModIds.includes(id)) recentModIds.push(id);
          if (!allStudiedIds.includes(id)) allStudiedIds.push(id);
        });
        days.push({
          dayNum: d, type: 'study', title: pay.title, subtitle: pay.subtitle,
          moduleIds: pay.moduleIds, primaryModuleId: pay.primaryModuleId,
          reviewModuleIds: [], partIndex: pay.partIndex, partTotal: pay.partTotal,
          atomIndices: pay.atomIndices, estMinutes: pay.estMinutes, recommendedStep: pay.recommendedStep
        });
      } else {
        reviewRound++;
        const revIds = recentModIds.length ? recentModIds.slice() : allStudiedIds.slice(-3);
        const codeStr = revIds.map(id => modMap[id] ? modMap[id].code : id.toUpperCase()).join(' / ');
        days.push({
          dayNum: d, type: 'review',
          title: `第 ${reviewRound} 轮复习巩固日（${codeStr}）`,
          subtitle: `回顾前 ${reviewInterval} 天核心口诀 + 范围内错题清零 + 4题混合自测`,
          moduleIds: revIds, primaryModuleId: revIds[0] || selected[0].id,
          reviewModuleIds: revIds, partIndex: 1, partTotal: 1,
          atomIndices: [], estMinutes: 15, recommendedStep: 1
        });
        recentModIds = [];
      }
    }

    const totalMins = days.reduce((s, x) => s + x.estMinutes, 0);
    return {
      days,
      stats: {
        totalDays, studyDaysCount: S, reviewDaysCount: totalDays - S, examDaysCount: 0,
        moduleCount: M, avgMinutesPerDay: Math.round(totalMins / Math.max(1, totalDays))
      }
    };
  }

  function buildReviewOnlyPlan(config, selected, allModules, ctx, edition) {
    const totalDays = clampInt(config.totalDays, 1, 30, 7);
    if (!selected.length) {
      return { days: [], stats: { totalDays: 0, studyDaysCount: 0, reviewDaysCount: 0, examDaysCount: 0, moduleCount: 0, avgMinutesPerDay: 0 } };
    }
    const includeFinalMock = (config.includeFinalMock !== false) && totalDays >= 2;
    const scopeIds = selected.map(m => m.id);
    const scopeSet = new Set(scopeIds);
    const scopeLabel = getScopeLabel(config.scope, edition) || (selected.length <= 5 ? `${selected.map(m => m.code).join('/')}专题` : '自选专题');

    const wrongBook = (ctx && ctx.wrongBook) || {};
    const masteryMap = (ctx && ctx.masteryMap) || {};
    const questions = (ctx && ctx.questions) || (typeof window !== 'undefined' && window.GD_PHYSICS_DATA ? window.GD_PHYSICS_DATA.questions : []) || [];
    const qMap = Object.fromEntries(questions.map(q => [q.id, q]));

    // 仅统计当前聚焦范围内的未攻克错题
    const wrongCountByMod = {};
    Object.values(wrongBook).forEach(wb => {
      if (!wb.mastered && qMap[wb.qid] && scopeSet.has(qMap[wb.qid].topic)) {
        const tid = qMap[wb.qid].topic;
        wrongCountByMod[tid] = (wrongCountByMod[tid] || 0) + 1;
      }
    });

    const rankedWeak = selected.slice().sort((a, b) => {
      const wa = wrongCountByMod[a.id] || 0, wb = wrongCountByMod[b.id] || 0;
      if (wa !== wb) return wb - wa;
      const ma = typeof masteryMap[a.id] === 'number' ? masteryMap[a.id] : (a.baseMastery || 70);
      const mb = typeof masteryMap[b.id] === 'number' ? masteryMap[b.id] : (b.baseMastery || 70);
      if (ma !== mb) return ma - mb;
      return (b.hot ? 1 : 0) - (a.hot ? 1 : 0);
    });

    const modMap = Object.fromEntries(allModules.map(m => [m.id, m]));
    const reviewDaysCount = includeFinalMock ? (totalDays - 1) : totalDays;
    const M = selected.length;
    const days = [];

    if (reviewDaysCount >= M) {
      for (let i = 0; i < M; i++) {
        const m = selected[i];
        days.push({
          dayNum: i + 1,
          type: 'review',
          title: `专题快刷：${m.code} ${m.title}`,
          subtitle: '速览本模块考场口诀与避坑表 + 对应实验回看 + 4题高频复测',
          moduleIds: [m.id],
          primaryModuleId: m.id,
          reviewModuleIds: [m.id],
          partIndex: 1, partTotal: 1, atomIndices: [], estMinutes: 18, recommendedStep: 1
        });
      }
      const extraDays = reviewDaysCount - M;
      for (let e = 0; e < extraDays; e++) {
        const take = Math.min(3, Math.max(1, rankedWeak.length));
        const picked = [];
        for (let j = 0; j < take; j++) {
          const cand = rankedWeak[(e * 2 + j) % rankedWeak.length];
          if (cand && !picked.includes(cand.id)) picked.push(cand.id);
        }
        const codes = picked.map(id => modMap[id] ? modMap[id].code : id).join(' / ');
        days.push({
          dayNum: M + e + 1,
          type: 'review',
          title: `错题清零与薄弱攻坚（${codes}）`,
          subtitle: '集中攻克本范围未清零错题 + 低掌握度模块变式强化',
          moduleIds: picked,
          primaryModuleId: picked[0],
          reviewModuleIds: picked,
          partIndex: 1, partTotal: 1, atomIndices: [], estMinutes: 20, recommendedStep: 1
        });
      }
    } else {
      let startIdx = 0;
      for (let d = 0; d < reviewDaysCount; d++) {
        const take = Math.ceil((M - startIdx) / (reviewDaysCount - d));
        const chunk = selected.slice(startIdx, startIdx + take);
        startIdx += take;
        const ids = chunk.map(m => m.id);
        const titles = chunk.map(m => `${m.code} ${m.title.slice(0, 5)}`).join(' + ');
        days.push({
          dayNum: d + 1,
          type: 'review',
          title: `考前快刷：${titles}`,
          subtitle: '高频易错口诀速查 + 本日模块错题清零 + 4题跨模块混合巩固',
          moduleIds: ids,
          primaryModuleId: ids[0],
          reviewModuleIds: ids,
          partIndex: 1, partTotal: 1, atomIndices: [], estMinutes: 20, recommendedStep: 1
        });
      }
    }

    // 末日：期末 / 阶段综合模拟考日（按实际抽题数动态展示，不写死 6 题）
    if (includeFinalMock) {
      const availQCount = questions.filter(q => scopeSet.has(q.topic)).length;
      const mockCount = Math.min(6, availQCount > 0 ? availQCount : Math.max(1, selected.length * 4));
      days.push({
        dayNum: totalDays,
        type: 'exam',
        title: `📝 ${scopeLabel}综合模拟冲刺`,
        subtitle: `本范围核心公式雷区一页速览 + ${mockCount}题独立仿真小测（交卷后诊断） + 剩余错题清零`,
        moduleIds: scopeIds.slice(),
        primaryModuleId: scopeIds[0],
        reviewModuleIds: scopeIds.slice(),
        partIndex: 1, partTotal: 1, atomIndices: [], estMinutes: 25, recommendedStep: 1
      });
    }

    const totalMins = days.reduce((s, x) => s + x.estMinutes, 0);
    return {
      days,
      stats: {
        totalDays,
        studyDaysCount: 0,
        reviewDaysCount,
        examDaysCount: includeFinalMock ? 1 : 0,
        moduleCount: M,
        avgMinutesPerDay: Math.round(totalMins / Math.max(1, totalDays))
      }
    };
  }

  function generatePlan(config, ctx) {
    const safeCfg = config || {};
    const edition = normalizeEdition(safeCfg.edition || (ctx && ctx.edition) || 'renjiao');
    const allModules = getAllModules(ctx);
    const mode = safeCfg.mode === 'review_only' ? 'review_only' : 'systematic';
    const scope = safeCfg.scope || 'all';
    const selected = resolveSelectedModules(safeCfg, allModules, edition);
    const scopeModuleIds = selected.map(m => m.id);
    const stage = safeCfg.stage || inferStage(scope, selected, edition);

    const built = mode === 'review_only'
      ? buildReviewOnlyPlan(safeCfg, selected, allModules, ctx, edition)
      : buildSystematicPlan(safeCfg, selected, allModules);

    const scLabel = getScopeLabel(scope, edition) || (selected.length <= 5 ? selected.map(m => m.code).join('/') : '自定义范围');
    const scopeNote = getScopeNote(scope, edition);
    const defaultName = mode === 'review_only'
      ? `${scLabel} ${built.stats.totalDays}天冲刺复习`
      : `${scLabel} ${built.stats.totalDays}天系统计划${safeCfg.reviewInterval > 0 ? `（每${safeCfg.reviewInterval}天复习）` : ''}`;

    return {
      id: 'plan_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
      presetId: safeCfg.presetId || safeCfg.id || 'custom',
      edition,
      stage,
      name: (safeCfg.name && safeCfg.name.trim()) ? safeCfg.name.trim() : defaultName,
      mode,
      scope,
      scopeLabel: scLabel,
      scopeNote,
      scopeModuleIds,
      moduleIds: Array.isArray(safeCfg.moduleIds) ? safeCfg.moduleIds.slice() : [],
      totalDays: built.stats.totalDays,
      reviewInterval: mode === 'review_only' ? 0 : (parseInt(safeCfg.reviewInterval, 10) || 0),
      includeFinalMock: mode === 'review_only' ? (safeCfg.includeFinalMock !== false && built.stats.totalDays >= 2) : false,
      createdAt: new Date().toISOString().slice(0, 10),
      days: built.days,
      stats: built.stats
    };
  }

  function computeStreak(completedDays, totalDays) {
    const nums = Object.keys(completedDays || {})
      .filter(k => completedDays[k])
      .map(k => parseInt(k, 10))
      .filter(n => !Number.isNaN(n) && n >= 1 && n <= totalDays)
      .sort((a, b) => a - b);
    if (!nums.length) return 0;
    let streak = 1;
    for (let i = nums.length - 1; i > 0; i--) {
      if (nums[i] - nums[i - 1] === 1) streak++;
      else break;
    }
    return streak;
  }

  function createDefaultPlanState(ctx) {
    const ed = normalizeEdition(ctx && ctx.edition);
    const preset = getPresets(ed).find(p => p.id === 'sys30') || getPresets(ed)[0];
    const plan = generatePlan(Object.assign({}, preset, { edition: ed }), ctx);
    const completedDays = {};
    if (plan.days.length >= 3) {
      completedDays[1] = true;
      completedDays[2] = true;
    }
    return { plan, currentDay: Math.min(3, plan.days.length || 1), completedDays };
  }

  function hydratePlanCompat(plan, ctx) {
    const allModules = getAllModules(ctx);
    plan.edition = normalizeEdition(plan.edition || (ctx && ctx.edition) || 'renjiao');
    if (!Array.isArray(plan.scopeModuleIds) || !plan.scopeModuleIds.length) {
      const set = new Set();
      (plan.days || []).forEach(d => {
        (d.moduleIds || []).forEach(id => set.add(id));
        (d.reviewModuleIds || []).forEach(id => set.add(id));
      });
      plan.scopeModuleIds = set.size ? [...set] : allModules.map(m => m.id);
    }
    if (!plan.stage) {
      const sel = allModules.filter(m => plan.scopeModuleIds.includes(m.id));
      plan.stage = inferStage(plan.scope, sel, plan.edition);
    }
    if (!plan.scopeLabel) plan.scopeLabel = getScopeLabel(plan.scope, plan.edition) || '自定义范围';
    if (!plan.scopeNote) plan.scopeNote = getScopeNote(plan.scope, plan.edition);
    return plan;
  }

  function loadState(ctx) {
    try {
      const raw = localStorage.getItem(PLAN_STORAGE_KEY);
      if (!raw) {
        const def = createDefaultPlanState(ctx);
        saveState(def);
        return def;
      }
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.plan || !Array.isArray(parsed.plan.days) || !parsed.plan.days.length) {
        const def = createDefaultPlanState(ctx);
        saveState(def);
        return def;
      }
      hydratePlanCompat(parsed.plan, ctx);
      parsed.completedDays = parsed.completedDays || {};
      parsed.currentDay = clampInt(parsed.currentDay, 1, parsed.plan.days.length, 1);
      return parsed;
    } catch (e) {
      return createDefaultPlanState(ctx);
    }
  }

  function saveState(planState) {
    try { localStorage.setItem(PLAN_STORAGE_KEY, JSON.stringify(planState)); } catch (e) {}
  }

  function createAndSavePlan(config, ctx) {
    const plan = generatePlan(config, ctx);
    const st = { plan, currentDay: 1, completedDays: {} };
    saveState(st);
    return st;
  }

  function markDayDone(planState, dayNum, done) {
    if (!planState || !planState.plan) return planState;
    const d = clampInt(dayNum, 1, planState.plan.days.length, 1);
    planState.completedDays = planState.completedDays || {};
    if (done) {
      planState.completedDays[d] = true;
      if (d === planState.currentDay) {
        const nextPending = planState.plan.days.find(x => x.dayNum > d && !planState.completedDays[x.dayNum]);
        if (nextPending) planState.currentDay = nextPending.dayNum;
      }
    } else {
      delete planState.completedDays[d];
      planState.currentDay = d;
    }
    saveState(planState);
    return planState;
  }

  function setCurrentDay(planState, dayNum) {
    if (!planState || !planState.plan) return planState;
    planState.currentDay = clampInt(dayNum, 1, planState.plan.days.length, 1);
    saveState(planState);
    return planState;
  }

  function getProgress(planState) {
    const days = (planState && planState.plan && planState.plan.days) || [];
    const totalDays = days.length;
    const completedDays = (planState && planState.completedDays) || {};
    const completedCount = days.filter(d => !!completedDays[d.dayNum]).length;
    const percent = totalDays ? Math.round((completedCount / totalDays) * 100) : 0;
    const streakDays = computeStreak(completedDays, totalDays);
    const remainingDays = Math.max(0, totalDays - completedCount);
    const curIdx = Math.max(0, Math.min(totalDays - 1, (planState.currentDay || 1) - 1));
    const currentDayObj = days[curIdx] || null;
    const nextDayObj = days[curIdx + 1] || null;
    const estDate = new Date(Date.now() + remainingDays * 86400000);
    const expectedFinishLabel = remainingDays === 0
      ? '已全部达成！'
      : `${estDate.getMonth() + 1}月${estDate.getDate()}日（还剩 ${remainingDays} 天）`;
    return {
      completedCount, totalDays, percent, streakDays, remainingDays,
      currentDayObj, nextDayObj, expectedFinishLabel
    };
  }

  window.StudyPlanner = {
    getModulesForScope,
    getScopeLabel,
    getScopeNote,
    getStages,
    getPresets,
    getPresetsByStage: (st, edition) => getPresets(edition).filter(p => p.stage === st),
    previewPlan: generatePlan,
    createAndSavePlan,
    loadState,
    saveState,
    createDefaultPlanState,
    markDayDone,
    setCurrentDay,
    getProgress
  };
})();
