// ============================================================
// ENGINE.JS v10 — Оптимизированная версия (Lazy Init)
// ============================================================

(function (global) {
    'use strict';
  
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    const pick = (arr, rng) => arr[Math.floor(rng() * arr.length)];
  
    function makeRng(seed = Date.now()) {
      let a = seed >>> 0;
      return function () {
        a |= 0; a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }
  
    // ---------- Граф ----------
    class ActionGraph {
      constructor() {
        this.nodes = new Map();
        this.inEdges = new Map();
      }
      addNode(node) {
        if (!node.roles) node.roles = ['main'];
        if (!node.requires) node.requires = [];
        if (!node.enables) node.enables = [];
        if (!Array.isArray(node.enables) || (node.enables[0] && typeof node.enables[0] === 'string')) {
          node.enables = (node.enables || []).map(e => typeof e === 'string' ? { id: e, w: 0.7 } : e);
        }
        if (node.effort == null) node.effort = 2;
        if (node.origin == null) node.origin = 'builtin';
        if (node.trust == null) node.trust = node.origin === 'user' ? 0.5 : 0.8;
        this.nodes.set(node.id, node);
      }
      addEdge(fromId, toId, w = 0.7) {
        const from = this.nodes.get(fromId);
        const to = this.nodes.get(toId);
        if (!from || !to) return false;
        if (!from.enables.some(e => e.id === toId)) from.enables.push({ id: toId, w });
        if (!to.requires.includes(fromId)) to.requires.push(fromId);
        if (!this.inEdges.has(toId)) this.inEdges.set(toId, new Map());
        this.inEdges.get(toId).set(fromId, w);
        return true;
      }
      get(id) { return this.nodes.get(id); }
      all() { return Array.from(this.nodes.values()); }
      byRole(role, stat) {
        return this.all().filter(n => n.roles.includes(role) && (!stat || n.stat === stat));
      }
      edgeWeight(prevId, nextId) {
        const prev = this.nodes.get(prevId);
        if (!prev) return 0;
        const e = prev.enables.find(x => x.id === nextId);
        return e ? e.w : 0;
      }
    }
  
    // ---------- Память ----------
    class UserMemory {
      constructor(data = {}) {
        this.history = data.history || [];
        this.trust = new Map(data.trust || []);
        this.usedNodes = new Map(data.usedNodes || []);
        this.globalNodeIndex = data.globalNodeIndex || 0;
        this.lastChainByStat = new Map(data.lastChainByStat || []);
        this.hardWindow = 10;
        this.softWindow = 50;
      }
      toJSON() {
        return {
          history: this.history.slice(-100), // Ограничиваем историю, чтобы не росла бесконечно
          trust: Array.from(this.trust.entries()),
          usedNodes: Array.from(this.usedNodes.entries()),
          globalNodeIndex: this.globalNodeIndex,
          lastChainByStat: Array.from(this.lastChainByStat.entries())
        };
      }
      trustOf(actionId) {
        return this.trust.has(actionId) ? this.trust.get(actionId) : null;
      }
      isAvailable(actionId, nodeKey) {
        const lastByAction = [...this.history].reverse().find(h => h.actionId === actionId);
        if (lastByAction) {
          const idx = this.history.lastIndexOf(lastByAction); // Быстрее чем indexOf
          if (this.history.length - idx < this.hardWindow) return false;
        }
        const rec = this.usedNodes.get(nodeKey);
        if (rec && (this.globalNodeIndex - rec.lastIdx) < this.softWindow) return false;
        return true;
      }
      markUsed(actionId, nodeKey) {
        this.globalNodeIndex++;
        const rec = this.usedNodes.get(nodeKey) || { lastIdx: 0, count: 0 };
        rec.lastIdx = this.globalNodeIndex;
        rec.count++;
        this.usedNodes.set(nodeKey, rec);
      }
      recordOutcome(actionId, nodeKey, success, role, stat) {
        this.history.push({ actionId, nodeKey, ts: Date.now(), success, role, stat });
        const prev = this.trust.get(actionId) || 0.5;
        this.trust.set(actionId, clamp(prev + (success ? 0.08 : -0.12), 0.05, 1));
      }
      markChain(stat) {
        this.lastChainByStat.set(stat, { ts: Date.now(), stat });
      }
      recentChainPenalty(stat, n = 2) {
        const recent = [...this.lastChainByStat.values()].sort((a, b) => b.ts - a.ts).slice(0, n).map(x => x.stat);
        return recent.includes(stat) ? 0.5 : 1.0;
      }
    }
  
    // ---------- Контекст ----------
    const Context = {
      timeOfDay(date = new Date()) {
        const h = date.getHours();
        if (h >= 5 && h < 11) return 'morning';
        if (h >= 11 && h < 17) return 'day';
        if (h >= 17 && h < 22) return 'evening';
        return 'night';
      },
      moodFromHistory(memory) {
        const last20 = memory.history.slice(-20);
        if (!last20.length) return 'neutral';
        const ratio = last20.filter(h => h.success).length / last20.length;
        if (ratio >= 0.7) return 'high';
        if (ratio <= 0.3) return 'low';
        return 'neutral';
      },
      fit(node, ctx) {
        const tod = ctx.timeOfDay, mood = ctx.mood;
        let fit = 1.0;
        const tags = node.tags || [], roles = node.roles || [];
        if (tod === 'morning') {
          if (roles.includes('warmup')) fit += 0.3;
          if (tags.includes('cold') || tags.includes('habit')) fit += 0.2;
          if (roles.includes('reflect') || roles.includes('recover')) fit -= 0.3;
        }
        if (tod === 'evening') {
          if (roles.includes('reflect') || roles.includes('recover') || roles.includes('cooldown')) fit += 0.3;
          if (roles.includes('warmup') && tags.includes('cardio')) fit -= 0.2;
        }
        if (tod === 'night') {
          if (tags.includes('sleep') || tags.includes('habit') || roles.includes('reflect')) fit += 0.2;
          if (roles.includes('main') || roles.includes('act')) fit -= 0.5;
        }
        if (mood === 'low') {
          if (node.effort <= 2) fit += 0.2;
          if (node.effort >= 4) fit -= 0.3;
        } else if (mood === 'high') {
          if (node.effort >= 4) fit += 0.1;
        }
        return clamp(fit, 0.1, 1.5);
      }
    };
  
    // ---------- Скоринг ----------
    const Scorer = {
      novelty(node, memory, windowSize = 20) {
        const recent = memory.history.slice(-windowSize);
        return 1 / (1 + recent.filter(h => h.actionId === node.id).length);
      },
      trustScore(node, memory) {
        const t = memory.trustOf(node.id);
        return t == null ? (node.origin === 'user' ? 0.5 : 0.8) : t;
      },
      recencyPenalty(node, memory, lastN = 3) {
        return memory.history.slice(-lastN).some(h => h.actionId === node.id) ? 0.2 : 1.0;
      },
      score(candidate, memory, ctx, prevId, graph) {
        const node = candidate.node;
        const edgeW = prevId ? graph.edgeWeight(prevId, node.id) : 0.7;
        return (
          1.0 * this.novelty(node, memory) +
          1.2 * this.trustScore(node, memory) +
          1.0 * Context.fit(node, ctx) +
          0.8 * edgeW +
          0.6 * this.recencyPenalty(node, memory) +
          0.3 * candidate.serendipity
        );
      }
    };
  
    function controlledExploration(cands, scores, rng, topK = 3, epsilon = 0.15) {
      if (!cands.length) return null;
      if (rng() < epsilon) {
        const idxs = cands.map((_, i) => i).sort((a, b) => scores[b] - scores[a]).slice(0, topK);
        return cands[idxs[Math.floor(rng() * idxs.length)]];
      }
      const total = scores.reduce((s, x) => s + Math.max(0.01, x), 0);
      let r = rng() * total;
      for (let i = 0; i < cands.length; i++) {
        r -= Math.max(0.01, scores[i]);
        if (r <= 0) return cands[i];
      }
      return cands[cands.length - 1];
    }
  
    // ---------- Шаблоны ----------
    const ROLE_PROBABILITIES = {
      str: [{ role: 'warmup', p: 0.9, maxRepeat: 1 }, { role: 'main', p: 1.0, maxRepeat: 3 }, { role: 'cooldown', p: 0.7, maxRepeat: 1 }],
      agi: [{ role: 'warmup', p: 0.8, maxRepeat: 1 }, { role: 'main', p: 1.0, maxRepeat: 3 }, { role: 'cooldown', p: 0.6, maxRepeat: 1 }],
      int: [{ role: 'recall', p: 0.5, maxRepeat: 1 }, { role: 'learn', p: 1.0, maxRepeat: 2 }, { role: 'apply', p: 0.9, maxRepeat: 2 }, { role: 'reflect', p: 0.6, maxRepeat: 1 }],
      vit: [{ role: 'prepare', p: 0.6, maxRepeat: 1 }, { role: 'act', p: 1.0, maxRepeat: 2 }, { role: 'recover', p: 0.7, maxRepeat: 1 }]
    };
  
    const CHAIN_TITLES = {
      str: ['Силовой вызов', 'Железный путь', 'Путь атлета'],
      agi: ['Путь гибкости', 'Танец тела', 'Ловкость хищника'],
      int: ['Умственный марафон', 'Путь знаний', 'Глубокое погружение'],
      vit: ['Железная воля', 'Путь дисциплины', 'Испытание духа']
    };
  
    function buildProbabilisticRoles(stat, rng) {
      const spec = ROLE_PROBABILITIES[stat] || ROLE_PROBABILITIES.int;
      const roles = [];
      spec.forEach(s => {
        if (rng() > s.p) return;
        const n = 1 + Math.floor(rng() * s.maxRepeat);
        for (let i = 0; i < n; i++) roles.push(s.role);
      });
      if (!roles.some(r => ['main', 'act', 'learn'].includes(r))) {
        roles.push(stat === 'int' ? 'learn' : stat === 'vit' ? 'act' : 'main');
      }
      return roles;
    }
  
    // ---------- Материализация ----------
    function materialize(node, role, level, rng, shared) {
      const scale = Math.min(2.0, 1 + Math.log10(Math.max(1, level)) * 0.6);
      const cond = (node.conditions && node.conditions.length) ? pick(node.conditions, rng) : '';
      let name = node.text;
      let load = { amount: null, unit: null, sets: null, perSet: null };
      const ri = (mn, mx) => Math.floor(rng() * (mx - mn + 1)) + mn;
  
      if (node.repRange) {
        const [mn, mx] = node.repRange;
        const reps = Math.round(ri(mn, mx) * scale);
        if (node.setChance > 0 && rng() < node.setChance && node.setRange) {
          const [smn, smx] = node.setRange;
          const sets = ri(smn, Math.min(smx, Math.max(smn, Math.round(scale * 2))));
          const perSet = Math.max(1, Math.round(reps / sets));
          name = `${node.text} — ${sets} подхода по ${perSet} раз`;
          load = { amount: sets * perSet, unit: 'reps', sets, perSet };
        } else {
          name = `${node.text} ${reps} раз`;
          load = { amount: reps, unit: 'reps', sets: null, perSet: null };
        }
      } else if (node.timeRange) {
        const [mn, mx] = node.timeRange;
        const t = Math.round(ri(mn, mx) * scale);
        name = `${node.text} ${t} мин`;
        load = { amount: t, unit: 'min', sets: null, perSet: null };
      } else if (node.distRange) {
        const [mn, mx] = node.distRange;
        const d = +(mn + rng() * (mx * scale - mn)).toFixed(1);
        name = `${node.text} ${d} км`;
        load = { amount: d, unit: 'km', sets: null, perSet: null };
      } else if (node.pageRange) {
        const [mn, mx] = node.pageRange;
        const p = Math.round(ri(mn, mx) * scale);
        name = `${node.text} ${p} страниц`;
        load = { amount: p, unit: 'pages', sets: null, perSet: null };
      } else if (node.volRange) {
        const [mn, mx] = node.volRange;
        const v = +(mn + rng() * (mx * Math.min(1.3, scale) - mn)).toFixed(1);
        name = `${node.text} ${v} л`;
        load = { amount: v, unit: 'liters', sets: null, perSet: null };
      } else if (node.dayRange) {
        const [mn, mx] = node.dayRange;
        const d = ri(mn, mx);
        name = `${node.text} ${d} дн.`;
        load = { amount: d, unit: 'days', sets: null, perSet: null };
      }
  
      if (cond) name += ` (${cond})`;
      const nodeKey = shared.nodeKey(node, load, cond);
      const exp = shared.estimateExp(node.stat, load, 8 + Math.floor(rng() * 5));
      return {
        name: name.charAt(0).toUpperCase() + name.slice(1),
        stat: node.stat,
        points: 1,
        exp,
        skill: rng() < 0.4 ? shared.maybeSkill(node.stat, exp, rng) : null,
        type: node.id,
        source: node.origin,
        nodeKey,
        role
      };
    }
  
    function builtinNodes() {
      return [
        { id: 'warmup', text: 'Разминка', stat: 'str', roles: ['warmup'], enables: [{id:'pushups',w:0.9},{id:'squats',w:0.9},{id:'run',w:0.8}], effort: 1, timeRange: [3,7], tags: ['warmup'] },
        { id: 'pushups', text: 'Отжимания', stat: 'str', roles: ['main'], enables: [{id:'plank',w:0.9},{id:'cooldown',w:0.5}], effort: 3, repRange: [8,25], setRange: [2,4], setChance: 0.8, tags: ['push'] },
        { id: 'squats', text: 'Приседания', stat: 'str', roles: ['main'], enables: [{id:'lunges',w:0.8},{id:'cooldown',w:0.5}], effort: 3, repRange: [12,35], setRange: [2,4], setChance: 0.8, tags: ['legs'] },
        { id: 'pullups', text: 'Подтягивания', stat: 'str', roles: ['main'], enables: [{id:'plank',w:0.8},{id:'cooldown',w:0.5}], effort: 4, repRange: [3,12], setRange: [2,4], setChance: 0.75, tags: ['pull'] },
        { id: 'plank', text: 'Планка', stat: 'str', roles: ['main','cooldown'], enables: [{id:'cooldown',w:0.7}], effort: 2, timeRange: [30,90], tags: ['core'] },
        { id: 'run', text: 'Бег', stat: 'str', roles: ['main'], enables: [{id:'cooldown',w:0.9},{id:'stretch',w:0.7}], effort: 4, distRange: [1,5], tags: ['cardio'] },
        { id: 'cooldown', text: 'Заминка', stat: 'str', roles: ['cooldown'], enables: [], effort: 1, timeRange: [5,10], tags: ['cooldown'] },
        
        { id: 'stretch', text: 'Растяжка', stat: 'agi', roles: ['warmup','cooldown'], enables: [{id:'yoga',w:0.9},{id:'balance',w:0.7}], effort: 1, timeRange: [5,20], tags: ['flex'] },
        { id: 'yoga', text: 'Йога', stat: 'agi', roles: ['main'], enables: [{id:'balance',w:0.8},{id:'cooldown2',w:0.6}], effort: 2, timeRange: [10,30], tags: ['flex'] },
        { id: 'balance', text: 'Упражнение на баланс', stat: 'agi', roles: ['main'], enables: [{id:'cooldown2',w:0.7}], effort: 2, timeRange: [20,60], tags: ['coord'] },
        { id: 'jump_rope', text: 'Прыжки на скакалке', stat: 'agi', roles: ['warmup','main'], enables: [{id:'stretch',w:0.7},{id:'cooldown2',w:0.6}], effort: 3, repRange: [30,120], setRange: [2,4], setChance: 0.7, tags: ['cardio'] },
        { id: 'cooldown2', text: 'Заминка', stat: 'agi', roles: ['cooldown'], enables: [], effort: 1, timeRange: [5,10], tags: ['cooldown'] },
  
        { id: 'recall', text: 'Вспомнить вчерашнее', stat: 'int', roles: ['recall'], enables: [{id:'read',w:0.8},{id:'study',w:0.9},{id:'lecture',w:0.8}], effort: 1, timeRange: [3,7], tags: ['recall'] },
        { id: 'read', text: 'Чтение книги', stat: 'int', roles: ['learn'], enables: [{id:'notes',w:0.9},{id:'apply_task',w:0.7}], effort: 2, pageRange: [10,40], tags: ['read'] },
        { id: 'study', text: 'Изучение темы', stat: 'int', roles: ['learn'], enables: [{id:'notes',w:0.9},{id:'apply_task',w:0.8}], effort: 3, timeRange: [15,45], tags: ['study'] },
        { id: 'notes', text: 'Конспект', stat: 'int', roles: ['apply'], enables: [{id:'reflect_mind',w:0.8}], effort: 2, timeRange: [10,20], tags: ['write'] },
        { id: 'apply_task', text: 'Практическая задача', stat: 'int', roles: ['apply'], enables: [{id:'reflect_mind',w:0.8}], effort: 3, timeRange: [15,30], tags: ['logic'] },
        { id: 'reflect_mind', text: 'Рефлексия по теме', stat: 'int', roles: ['reflect'], enables: [], effort: 1, timeRange: [5,10], tags: ['reflect'] },
  
        { id: 'prepare', text: 'Подготовка к практике', stat: 'vit', roles: ['prepare'], enables: [{id:'meditate',w:0.9},{id:'breath',w:0.9},{id:'cold',w:0.8}], effort: 1, timeRange: [2,5], tags: ['prepare'] },
        { id: 'water', text: 'Выпить воды', stat: 'vit', roles: ['act'], enables: [], effort: 1, volRange: [1.5,2.5], tags: ['habit'] },
        { id: 'meditate', text: 'Медитация', stat: 'vit', roles: ['act'], enables: [{id:'reflect_will',w:0.8}], effort: 2, timeRange: [5,20], tags: ['focus'] },
        { id: 'breath', text: 'Дыхательная практика', stat: 'vit', roles: ['act'], enables: [{id:'reflect_will',w:0.8}], effort: 1, timeRange: [5,15], tags: ['calm'] },
        { id: 'cold', text: 'Холодный душ', stat: 'vit', roles: ['act'], enables: [{id:'reflect_will',w:0.7}], effort: 3, timeRange: [30,90], tags: ['cold'] },
        { id: 'reflect_will', text: 'Рефлексия дня', stat: 'vit', roles: ['recover'], enables: [], effort: 1, timeRange: [5,10], tags: ['reflect'] }
      ];
    }
  
    // ---------- Shared ----------
    function getShared() {
      const g = global;
      return {
        parseLoad: g.parseLoad || fallbackParseLoad,
        estimateExp: g.estimateExp || fallbackEstimateExp,
        maybeSkill: g.maybeSkill || fallbackMaybeSkill,
        guessStat: g.guessStat || (() => 'int'),
        nodeKey: g.nodeKey || fallbackNodeKey
      };
    }
    function fallbackNodeKey(action, load, cond) {
      const volBucket = load && load.amount != null ? (load.sets ? `s${load.sets}x${load.perSet}` : `a${Math.round(load.amount / 5) * 5}`) : 'v0';
      return `${action.id}#${volBucket}${cond ? '|' + cond.toLowerCase().replace(/\s+/g, '_') : ''}`;
    }
    function fallbackParseLoad(text) { return { amount: null, unit: null, sets: null, perSet: null }; }
    function fallbackEstimateExp(s, l, b = 10) { return b; }
    function fallbackMaybeSkill() { return null; }
  
    // ---------- ENGINE ----------
    const Engine = {
      _graph: null,
      _memory: null,
      _rng: null,
      _shared: null,
      _initialized: false,
  
      // Инициализация вызывается 1 раз
      init({ customActions = [], memory = null, seed = Date.now() } = {}) {
        // Если граф уже есть и действия не менялись — не пересобираем
        if (this._initialized && this._graph && this._graph.nodes.size > 0) {
          // Обновляем только память, если пришла новая
          if (memory) this._memory = new UserMemory(memory);
          return this;
        }
  
        const shared = getShared();
        const graph = new ActionGraph();
        builtinNodes().forEach(n => graph.addNode(n));
        (customActions || []).forEach((a, i) => {
          const stat = a.stat || shared.guessStat(a.text);
          const id = 'u_' + i + '_' + (a.text || '').toLowerCase().replace(/\s+/g, '_').slice(0, 12);
          graph.addNode({
            id, text: a.text, stat, roles: a.roles || ['main'], enables: a.enables || [], requires: a.requires || [],
            effort: a.effort || 2, origin: 'user', trust: a.trust == null ? 0.5 : a.trust, tags: a.tags || [stat]
          });
        });
        this._graph = graph;
        this._memory = new UserMemory(memory || {});
        this._rng = makeRng(seed);
        this._shared = shared;
        this._initialized = true;
        return this;
      },
  
      // Обновление памяти без пересборки графа (для completeQuest)
      updateMemory(memoryData) {
        if (this._memory) {
          this._memory = new UserMemory(memoryData || {});
        } else {
          this._memory = new UserMemory(memoryData || {});
        }
        return this;
      },
  
      setSeed(seed) { this._rng = makeRng(seed); },
      graph() { return this._graph; },
      memory() { return this._memory; },
  
      generate({ level = 1, stat = null, allowRoles = null } = {}) {
        if (!this._initialized) this.init(); // Lazy init fallback
        const g = this._graph, m = this._memory, rng = this._rng, shared = this._shared;
        const ctx = { timeOfDay: Context.timeOfDay(), mood: Context.moodFromHistory(m) };
        const chosenStat = stat || pick(['str','agi','int','vit'], rng);
        const roles = allowRoles || ['main', 'learn', 'act', 'warmup'];
        const role = pick(roles, rng);
  
        let candidates = g.byRole(role, chosenStat).map(n => {
          const nodeKey = fallbackNodeKey(n, { amount: null }, '');
          return { node: n, nodeKey, serendipity: rng() };
        }).filter(c => m.isAvailable(c.node.id, c.nodeKey));
  
        if (!candidates.length) {
          candidates = g.byRole(role, chosenStat).map(n => ({
            node: n, nodeKey: fallbackNodeKey(n, { amount: null }, ''), serendipity: rng()
          }));
        }
        if (!candidates.length) return { name: 'Отжимания 10 раз', stat: 'str', points: 1, exp: 15, skill: null, type: 'pushups', source: 'builtin' };
  
        const scores = candidates.map(c => Scorer.score(c, m, ctx, null, g) + c.serendipity * 0.2);
        const chosen = controlledExploration(candidates, scores, rng);
        const quest = materialize(chosen.node, role, level, rng, shared);
        m.markUsed(chosen.node.id, quest.nodeKey);
        quest.explain = this._explain(chosen.node, ctx, m);
        return quest;
      },
  
      generateChain({ level = 1, stat = null, customActions = [] } = {}) {
        if (!this._initialized) this.init({ customActions }); // Lazy init
        const g = this._graph, m = this._memory, rng = this._rng, shared = this._shared;
        const ctx = { timeOfDay: Context.timeOfDay(), mood: Context.moodFromHistory(m) };
  
        const stats = ['str','agi','int','vit'].map(s => ({ s, w: m.recentChainPenalty(s) }));
        const chosenStat = stat || (() => {
          const total = stats.reduce((a, x) => a + x.w, 0);
          let r = rng() * total;
          for (const x of stats) { r -= x.w; if (r <= 0) return x.s; }
          return stats[0].s;
        })();
  
        const roles = buildProbabilisticRoles(chosenStat, rng);
        const title = pick(CHAIN_TITLES[chosenStat], rng);
  
        const steps = [];
        let prevId = null;
        for (let i = 0; i < roles.length; i++) {
          const role = roles[i];
          const stepLevel = level + i * 3;
          let candidates = g.byRole(role, chosenStat).map(n => {
            const nodeKey = fallbackNodeKey(n, { amount: null }, '');
            return { node: n, nodeKey, serendipity: rng() };
          }).filter(c => m.isAvailable(c.node.id, c.nodeKey));
  
          if (!candidates.length) {
            candidates = g.byRole(role, chosenStat).map(n => ({
              node: n, nodeKey: fallbackNodeKey(n, { amount: null }, ''), serendipity: rng()
            }));
          }
          if (!candidates.length) continue;
  
          const scores = candidates.map(c => Scorer.score(c, m, ctx, prevId, g));
          const chosen = controlledExploration(candidates, scores, rng);
          const quest = materialize(chosen.node, role, stepLevel, rng, shared);
          m.markUsed(chosen.node.id, quest.nodeKey);
          steps.push({ name: quest.name, stat: chosenStat, exp: quest.exp, points: 1, skill: quest.skill, nodeKey: quest.nodeKey, role, type: quest.type });
          prevId = chosen.node.id;
        }
        if (steps.length) steps[steps.length - 1].exp = Math.min(120, steps[steps.length - 1].exp + 20);
        m.markChain(chosenStat);
        return { title, steps, stat: chosenStat };
      },
  
      recordOutcome(actionId, nodeKey, success, role, stat) {
        if (!this._memory) return;
        this._memory.recordOutcome(actionId, nodeKey, success, role, stat);
      },
  
      _explain(node, ctx, m) {
        const parts = [];
        const t = m.trustOf(node.id);
        if (t != null) parts.push(`trust ${t.toFixed(2)}`);
        parts.push(ctx.timeOfDay);
        if (ctx.mood !== 'neutral') parts.push(`настроение ${ctx.mood}`);
        return parts.join(' · ');
      },
  
      toJSON() {
        return this._memory ? this._memory.toJSON() : null;
      }
    };
  
    global.Engine = Engine;
    global.EngineUtil = { makeRng, clamp, pick };
  })(typeof window !== 'undefined' ? window : globalThis);