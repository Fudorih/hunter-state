// ==================== 1. БАЗА ====================
const RANKS = [
    { letter: 'F', name: 'Спящий', color: '#5c7a9e', threshold: 0, max: 79 },
    { letter: 'E', name: 'Искатель', color: '#8b9dc3', threshold: 80, max: 159 },
    { letter: 'D', name: 'Практик', color: '#00f0ff', threshold: 160, max: 319 },
    { letter: 'C', name: 'Мастер', color: '#00ff88', threshold: 320, max: 639 },
    { letter: 'B', name: 'Архитектор', color: '#ffc800', threshold: 640, max: 1279 },
    { letter: 'A', name: 'Легенда', color: '#ff8800', threshold: 1280, max: 2559 },
    { letter: 'S', name: 'Просветлённый', color: '#ff0055', threshold: 2560, max: 5119 },
    { letter: 'X', name: 'За гранью', color: '#bc00ff', threshold: 5120, max: Infinity }
  ];
  
  const CLASSES = [
    { id: 'none', name: 'Нет класса', bonus: [], desc: 'Выберите класс на 10 уровне' },
    { id: 'strateg', name: 'Стратег', bonus: ['int', 'agi'], desc: '+20% к Разуму и Ловкости', bonusText: 'Разум, Ловкость' },
    { id: 'warrior', name: 'Воин', bonus: ['str', 'vit'], desc: '+20% к Силе и Воле', bonusText: 'Сила, Воля' },
    { id: 'tracker', name: 'Следопыт', bonus: ['agi', 'str'], desc: '+20% к Ловкости и Силе', bonusText: 'Ловкость, Сила' },
    { id: 'mage', name: 'Маг', bonus: ['int', 'vit'], desc: '+20% к Разуму и Воле', bonusText: 'Разум, Воля' },
    { id: 'leader', name: 'Лидер', bonus: ['vit', 'int'], desc: '+20% к Воле и Разуму', bonusText: 'Воля, Разум' }
  ];
  
  // Титулы привязаны к достижениям (id достижения-золото)
  const TITLE_DEFS = {
    first_step:   { name: 'Первопроходец', icon: '👣', rarity: 'common', desc: 'Первый шаг сделан' },
    habit:        { name: 'Человек привычки', icon: '🌿', rarity: 'common', desc: '10 задач позади' },
    foundation:   { name: 'Фундамент', icon: '🧱', rarity: 'rare', desc: '50 задач — это база' },
    mountain:     { name: 'Покоритель гор', icon: '🏔️', rarity: 'epic', desc: '100 задач пройдено' },
    streak7:      { name: 'Недельный воин', icon: '☀️', rarity: 'rare', desc: '7 дней подряд' },
    streak30:     { name: 'Несокрушимый', icon: '🌋', rarity: 'legendary', desc: '30 дней дисциплины' },
    rank_c:       { name: 'Мастер', icon: '🎖️', rarity: 'rare', desc: 'Достигнут ранг C' },
    rank_b:       { name: 'Архитектор судьбы', icon: '🏛️', rarity: 'epic', desc: 'Достигнут ранг B' },
    rank_a:       { name: 'Легенда', icon: '👑', rarity: 'legendary', desc: 'Достигнут ранг A' },
    lvl10:        { name: 'Посвящённый', icon: '⭐', rarity: 'rare', desc: '10 уровень' },
    lvl20:        { name: 'Ветеран', icon: '🌟', rarity: 'epic', desc: '20 уровень' },
    lvl50:        { name: 'Абсолют', icon: '💫', rarity: 'legendary', desc: '50 уровень' },
    balance:      { name: 'Гармония', icon: '☯️', rarity: 'epic', desc: 'Все статы 50+' },
    skillmaster:  { name: 'Эрудит', icon: '📚', rarity: 'rare', desc: '5 навыков' },
    collector:    { name: 'Коллекционер', icon: '🗃️', rarity: 'epic', desc: '3 титула' },
    chainmaster:  { name: 'Архитектор цепочек', icon: '🔗', rarity: 'rare', desc: 'Завершить цепочку' }
  };
  
  const rankIndex = letter => RANKS.findIndex(r => r.letter === letter);
  const $ = id => document.getElementById(id);
  const SKILL_RANKS = ['E','D','C','B','A','S'];
  const esc = s => String(s).replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  const pickText = hex => {
    const c = hex.replace('#','');
    const r = parseInt(c.substr(0,2),16)||0, g = parseInt(c.substr(2,2),16)||0, b = parseInt(c.substr(4,2),16)||0;
    return ((0.299*r + 0.587*g + 0.114*b) / 255) > 0.6 ? '#000' : '#fff';
  };
  const todayStr = () => new Date().toISOString().slice(0,10);
  
  // ==================== 2. СОСТОЯНИЕ ====================
  let state = {
    name: 'Пользователь', title: '', cls: 'none', rank: 'F',
    level: 1, exp: 0, maxExp: 100, statPoints: 0,
    energy: 100, maxEnergy: 100,
    stats: [
      { id: 'str', name: 'Сила', value: 10 },
      { id: 'agi', name: 'Ловкость', value: 10 },
      { id: 'int', name: 'Разум', value: 10 },
      { id: 'vit', name: 'Воля', value: 10 }
    ],
    skills: [],
    avatar: null,
    quests: [],
    chains: {},
    customActions: [], // [{text, stat}]
    completedQuestNames: [],
    streak: 0, lastActiveDay: null,
    totalCompleted: 0, titlesEarned: [], // массив id титулов
    achievements: {},
    dailyQuests: [],
    lastDailyReset: null,
    classChosen: false,
    chainsCompleted: 0
  };
  
  let pendingImportData = null;
  
  let toastTimer;
  function toast(msg) {
    const t = $('toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2000);
  }
  
  function vibrate(pattern) {
    if ('vibrate' in navigator) navigator.vibrate(pattern);
  }
  
  // ==================== 3. ДОСТИЖЕНИЯ ====================
  // Многоуровневые: {id, icon, name, desc, rarity, titles:[], check, progress}
  function buildAchievements() {
    const list = [];
    const push = (a) => list.push(a);
  
    push({
      id: 'first_step', icon: '🌱', name: 'Первый шаг', desc: 'Выполни 1 задачу',
      rarity: 'common', titles: ['first_step'],
      check: s => s.totalCompleted >= 1,
      progress: s => Math.min(1, s.totalCompleted / 1)
    });
    push({
      id: 'habit', icon: '🌿', name: 'Привычка', desc: 'Выполни 10 задач',
      rarity: 'rare', titles: ['habit'],
      check: s => s.totalCompleted >= 10,
      progress: s => Math.min(1, s.totalCompleted / 10)
    });
    push({
      id: 'foundation', icon: '🧱', name: 'Фундамент', desc: 'Выполни 50 задач',
      rarity: 'epic', titles: ['foundation'],
      check: s => s.totalCompleted >= 50,
      progress: s => Math.min(1, s.totalCompleted / 50)
    });
    push({
      id: 'mountain', icon: '🏔️', name: 'Покоритель гор', desc: 'Выполни 100 задач',
      rarity: 'legendary', titles: ['mountain'],
      check: s => s.totalCompleted >= 100,
      progress: s => Math.min(1, s.totalCompleted / 100)
    });
  
    push({
      id: 'streak3', icon: '🔥', name: 'Разогрев', desc: 'Серия 3 дня',
      rarity: 'common', titles: [],
      check: s => s.streak >= 3,
      progress: s => Math.min(1, s.streak / 3)
    });
    push({
      id: 'streak7', icon: '☀️', name: 'Неделя', desc: 'Серия 7 дней',
      rarity: 'rare', titles: ['streak7'],
      check: s => s.streak >= 7,
      progress: s => Math.min(1, s.streak / 7)
    });
    push({
      id: 'streak30', icon: '🌋', name: 'Несокрушимый', desc: 'Серия 30 дней',
      rarity: 'legendary', titles: ['streak30'],
      check: s => s.streak >= 30,
      progress: s => Math.min(1, s.streak / 30)
    });
  
    // Ранги: каждое даёт титул
    const rankTitles = { C: 'rank_c', B: 'rank_b', A: 'rank_a' };
    RANKS.forEach(r => {
      if (r.letter === 'F') return;
      push({
        id: 'rank_' + r.letter,
        icon: r.letter === 'X' ? '🌌' : '🏅',
        name: 'Ранг ' + r.letter,
        desc: `Достигни ранга ${r.letter}`,
        rarity: r.letter === 'A' || r.letter === 'S' || r.letter === 'X' ? 'legendary'
              : r.letter === 'B' ? 'epic'
              : r.letter === 'C' ? 'rare' : 'common',
        titles: rankTitles[r.letter] ? [rankTitles[r.letter]] : [],
        check: s => rankIndex(s.rank) >= rankIndex(r.letter),
        progress: s => rankIndex(s.rank) >= rankIndex(r.letter) ? 1 : 0
      });
    });
  
    [5, 10, 20, 50].forEach(lvl => {
      push({
        id: 'lvl' + lvl, icon: lvl >= 50 ? '💫' : lvl >= 20 ? '🌟' : '⭐',
        name: 'Уровень ' + lvl, desc: `Достигни ${lvl} уровня`,
        rarity: lvl >= 50 ? 'legendary' : lvl >= 20 ? 'epic' : lvl >= 10 ? 'rare' : 'common',
        titles: lvl === 10 ? ['lvl10'] : lvl === 20 ? ['lvl20'] : lvl === 50 ? ['lvl50'] : [],
        check: s => s.level >= lvl,
        progress: s => Math.min(1, s.level / lvl)
      });
    });
  
    // Коллекции
    push({
      id: 'balance', icon: '☯️', name: 'Гармония', desc: 'Все статы 50+',
      rarity: 'epic', titles: ['balance'],
      check: s => s.stats.every(x => x.value >= 50),
      progress: s => Math.min(1, Math.min(...s.stats.map(x => x.value)) / 50)
    });
    push({
      id: 'skillmaster', icon: '📚', name: 'Эрудит', desc: '5 навыков',
      rarity: 'rare', titles: ['skillmaster'],
      check: s => s.skills.length >= 5,
      progress: s => Math.min(1, s.skills.length / 5)
    });
    push({
      id: 'collector', icon: '🗃️', name: 'Коллекционер', desc: '3 титула',
      rarity: 'epic', titles: ['collector'],
      check: s => s.titlesEarned.length >= 3,
      progress: s => Math.min(1, s.titlesEarned.length / 3)
    });
    push({
      id: 'chainmaster', icon: '🔗', name: 'Архитектор цепочек', desc: 'Заверши цепочку',
      rarity: 'rare', titles: ['chainmaster'],
      check: s => (s.chainsCompleted || 0) >= 1,
      progress: s => Math.min(1, (s.chainsCompleted || 0) / 1)
    });
  
    // Скрытые (видны только после разблокировки)
    push({
      id: 'nightowl', icon: '🦉', name: 'Полуночник', desc: 'Выполни задачу после 23:00',
      rarity: 'rare', titles: [], hidden: true,
      check: () => new Date().getHours() >= 23,
      progress: () => 0
    });
    push({
      id: 'earlybird', icon: '🐦', name: 'Ранняя пташка', desc: 'Выполни задачу до 7:00',
      rarity: 'rare', titles: [], hidden: true,
      check: () => new Date().getHours() < 7,
      progress: () => 0
    });
  
    return list;
  }
  const ACHIEVEMENTS = buildAchievements();
  
  // ==================== 4. СОХРАНЕНИЕ ====================
  function save() {
    try { localStorage.setItem('path_of_growth_v8', JSON.stringify(state)); } catch(e) {}
  }
  function load() {
    try {
      const raw = localStorage.getItem('path_of_growth_v8');
      if (!raw) {
        for (let i = 0; i < 3; i++) generateSmartQuestBtn(false);
        return;
      }
      const d = JSON.parse(raw);
      state = { ...state, ...d };
      state.stats = state.stats.filter(s => ['str','agi','int','vit'].includes(s.id));
      if (!Array.isArray(state.customActions)) state.customActions = [];
      if (!Array.isArray(state.titlesEarned)) state.titlesEarned = [];
    } catch(e) { console.error(e); }
  }
  
  // ==================== 5. ВКЛАДКИ ====================
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
      btn.classList.add('active');
      $(`tab-${btn.dataset.tab}`).classList.add('active');
      if (btn.dataset.tab === 'achievements') renderAchievements();
    });
  });
  
  // ==================== 6. СТРИК И ЭНЕРГИЯ ====================
  function updateStreak() {
    const today = todayStr();
    if (state.lastActiveDay === today) return;
    if (state.lastActiveDay) {
      const last = new Date(state.lastActiveDay + 'T00:00:00');
      const now = new Date(today + 'T00:00:00');
      const diff = Math.round((now - last) / 86400000);
      if (diff === 1) state.streak++;
      else if (diff > 1) state.streak = 1;
    } else state.streak = 1;
    state.lastActiveDay = today;
    save();
  }
  const streakMultiplier = () => Math.min(2, 1 + state.streak * 0.1);
  
  function checkDailyReset() {
    const today = todayStr();
    if (state.lastDailyReset === today) return;
    state.dailyQuests = [];
    for (let i = 0; i < 3; i++) {
      const q = generateSmartQuest(state.customActions);
      q.id = Date.now() + Math.random();
      q.createdAt = Date.now();
      q.done = false;
      q.repeat = 'daily';
      state.dailyQuests.push(q);
    }
    state.lastDailyReset = today;
    save();
  }
  
  // ==================== 7. БИБЛИОТЕКА ДЕЙСТВИЙ ====================
  function addCustomAction() {
    const text = $('ca-text').value.trim();
    const stat = $('ca-stat').value;
    if (!text) return toast('Введите действие');
    if (state.customActions.some(a => a.text.toLowerCase() === text.toLowerCase() && a.stat === stat)) {
      return toast('Такое действие уже есть');
    }
    state.customActions.push({ text, stat });
    $('ca-text').value = '';
    save();
    renderCustomActions();
    toast('✅ Действие добавлено');
  }
  
  function removeCustomAction(idx) {
    state.customActions.splice(idx, 1);
    save();
    renderCustomActions();
  }
  
  function renderCustomActions() {
    const wrap = $('custom-actions-list');
    if (!state.customActions.length) {
      wrap.innerHTML = `<span class="action-empty">Библиотека пуста. Генератор будет использовать базу.</span>`;
      return;
    }
    wrap.innerHTML = state.customActions.map((a, i) => `
      <span class="action-tag">
        <span class="stat-dot ${a.stat}"></span>
        ${esc(a.text)}
        <button onclick="removeCustomAction(${i})" title="Удалить">✕</button>
      </span>
    `).join('');
    const hint = $('gen-hint');
    if (hint) {
      hint.textContent = `Использует ${state.customActions.length} действий из библиотеки.`;
    }
  }
  
  // ==================== 8. ГЕНЕРАТОР ====================
  function generateSmartQuestBtn(showToast = true) {
    const q = generateSmartQuest(state.customActions);
    q.id = Date.now() + Math.random();
    q.createdAt = Date.now();
    q.done = false;
    q.deadline = 0;
    q.nextQuestName = null;
  
    state.quests.push(q);
    save(); renderQuests();
    if (showToast) {
      toast('🎲 Задача сгенерирована');
      vibrate(20);
    }
  }
  
  function generateSmartChainBtn() {
    const chainData = generateSmartChain();
    const chainId = 'chain_' + Date.now();
    state.chains[chainId] = chainData.steps.map((step, i) => ({ ...step, chainId, stepIdx: i }));
  
    const firstStep = state.chains[chainId][0];
    const newQ = {
      id: Date.now() + Math.random(),
      name: `[${chainData.title}] ${firstStep.name}`,
      exp: firstStep.exp,
      points: firstStep.points,
      stat: firstStep.stat,
      skill: firstStep.skill,
      title: null,
      deadline: 0,
      nextQuestName: null,
      done: false,
      createdAt: Date.now(),
      isChainStep: chainId,
      stepIdx: 0
    };
    state.quests.push(newQ);
    save(); renderQuests();
    toast(`🔗 Цепочка «${chainData.title}» начата!`);
    vibrate([30, 50, 30]);
  }
  
  function addCustomQuest() {
    const name = $('q-name').value.trim();
    if (!name) return toast('Введите название');
  
    let stat = 'int';
    const lower = name.toLowerCase();
    if (lower.match(/бег|прыг|отжим|присед|сил|тяжел|поднят|жим/)) stat = 'str';
    else if (lower.match(/гибк|растяж|ловк|скорост|реакц|координ/)) stat = 'agi';
    else if (lower.match(/вол|терпен|вынос|медитац|дисциплин|стойк/)) stat = 'vit';
  
    const q = {
      id: Date.now(),
      name,
      exp: +$('q-exp').value || 15,
      points: 1, stat,
      skill: null,
      title: null,
      deadline: +$('q-deadline').value || 0,
      nextQuestName: null,
      repeat: $('q-repeat-daily').checked ? 'daily' : null,
      done: false, createdAt: Date.now()
    };
    (q.repeat === 'daily' ? state.dailyQuests : state.quests).push(q);
    $('q-name').value = '';
    $('q-deadline').value = 0;
    $('q-repeat-daily').checked = false;
    save(); renderQuests(); toast('Задача добавлена');
  }
  
  // ==================== 9. ВЫПОЛНЕНИЕ ====================
  const isOverdue = q => q.deadline && q.createdAt && Date.now() > q.createdAt + q.deadline * 3600000;
  
  function findQuest(id) {
    for (const [arr, src] of [[state.quests,'main'],[state.dailyQuests,'daily']]) {
      const i = arr.findIndex(q => q.id === id);
      if (i !== -1) return { arr, i, q: arr[i], src };
    }
    return null;
  }
  
  function completeQuest(id) {
    const f = findQuest(id); if (!f) return;
    const { arr, i, q, src } = f;
  
    if (state.energy < 10) {
      return toast('❌ Недостаточно энергии! Отдохни.');
    }
    state.energy -= 10;
    vibrate([50, 50, 50]);
  
    let expGain = q.exp;
    if (isOverdue(q)) expGain = Math.round(expGain * 0.5);
    expGain = Math.round(expGain * (1 + state.titlesEarned.length * 0.05));
    expGain = Math.round(expGain * streakMultiplier());
  
    state.exp += expGain;
    state.totalCompleted++;
  
    if (q.points > 0) {
      const classData = CLASSES.find(c => c.id === state.cls);
      let gain = 1;
      if (classData && classData.bonus.includes(q.stat)) gain = Math.round(1 * 1.2);
      const statObj = state.stats.find(s => s.id === q.stat);
      if (statObj) {
        statObj.value += gain;
        toast(`📈 +${gain} к характеристике ${statObj.name}`);
        recalcLevelAndRank();
      }
    }
  
    if (q.skill) {
      const existing = state.skills.find(s => s.name === q.skill);
      if (existing) {
        const curIdx = SKILL_RANKS.indexOf(existing.rank);
        if (curIdx < SKILL_RANKS.length - 1) {
          existing.rank = SKILL_RANKS[curIdx + 1];
          toast(`✨ Навык ${q.skill} повышен до ранга ${existing.rank}!`);
        }
      } else {
        state.skills.push({ name: q.skill, rank: 'E', color: '#00f0ff' });
        toast(`✨ Получен навык: ${q.skill} (Ранг E)`);
      }
    }
  
    // ЦЕПОЧКИ
    if (q.isChainStep && state.chains[q.isChainStep]) {
      const chainSteps = state.chains[q.isChainStep];
      const nextStepIdx = q.stepIdx + 1;
  
      if (nextStepIdx < chainSteps.length) {
        const nextStep = chainSteps[nextStepIdx];
        const newQ = {
          id: Date.now() + Math.random(),
          name: `[${q.name.split(']')[0].replace('[', '')}] ${nextStep.name}`,
          exp: nextStep.exp,
          points: nextStep.points,
          stat: nextStep.stat,
          skill: nextStep.skill,
          title: null,
          deadline: 0,
          nextQuestName: null,
          done: false,
          createdAt: Date.now(),
          isChainStep: q.isChainStep,
          stepIdx: nextStepIdx
        };
        state.quests.push(newQ);
        toast(`🔗 Следующий этап цепочки открыт!`);
      } else {
        delete state.chains[q.isChainStep];
        state.chainsCompleted = (state.chainsCompleted || 0) + 1;
        toast('🔗 Цепочка завершена!');
      }
    }
  
    if (src === 'main') {
      state.completedQuestNames.push(q.name);
      arr.splice(i, 1);
    } else { q.done = true; q.doneAt = todayStr(); }
  
    while (state.exp >= state.maxExp) {
      state.exp -= state.maxExp;
      state.level++;
      state.maxExp = Math.round(state.maxExp * 1.2);
      toast(`🎉 НОВЫЙ УРОВЕНЬ: ${state.level}!`);
      vibrate([100, 50, 100, 50, 100]);
    }
  
    updateStreak();
    checkAchievements();
  
    if (window.Engine) {
      window.Engine.updateMemory(window.Engine.memory().toJSON());
      window.Engine.recordOutcome(q.type || q.actionId || 'unknown', q.nodeKey || null, true, q.role || null, q.stat);
      try {
        const mem = window.Engine.toJSON();
        localStorage.setItem('path_of_growth_engine_v1', JSON.stringify(mem));
        if (window.invalidateMemoryCache) window.invalidateMemoryCache(); // Сброс кэша в generator.js
      } catch(e) {}
    }
  
    save(); renderQuests(); renderCard();
    toast(`✅ +${expGain} EXP`);
  
    if (state.level >= 10 && !state.classChosen && state.cls === 'none') {
      setTimeout(openClassModal, 500);
    }
  }
  
  function abandonQuest(id) {
    if (src === 'main') arr.splice(i, 1);
    else { q.done = true; q.doneAt = todayStr(); }
  
    if (window.Engine) {
      window.Engine.updateMemory(window.Engine.memory().toJSON());
      window.Engine.recordOutcome(q.type || q.actionId || 'unknown', q.nodeKey || null, false, q.role || null, q.stat);
      try {
        const mem = window.Engine.toJSON();
        localStorage.setItem('path_of_growth_engine_v1', JSON.stringify(mem));
        if (window.invalidateMemoryCache) window.invalidateMemoryCache(); // Сброс кэша
      } catch(e) {}
    }
  
    save(); renderQuests(); toast('Задача отменена');
}
  // ==================== 10. РАНГИ ====================
  function recalcLevelAndRank() {
    const total = state.stats.reduce((s, x) => s + x.value, 0);
    let idx = 0;
    RANKS.forEach((r, i) => { if (total >= r.threshold) idx = i; });
    const old = state.rank;
    state.rank = RANKS[idx].letter;
    if (old !== state.rank && rankIndex(old) < rankIndex(state.rank)) {
      toast(`🎉 Ранг: ${RANKS[idx].name} (${state.rank})`);
      spawnConfetti();
      vibrate([200, 100, 200]);
      checkAchievements();
    }
  }
  
  // ==================== 11. ДОСТИЖЕНИЯ ====================
  function checkAchievements() {
    ACHIEVEMENTS.forEach(a => {
      const already = state.achievements[a.id];
      if (!already && a.check(state)) {
        state.achievements[a.id] = true;
        toast(`🏆 ${a.name}`);
        // выдаем титулы
        (a.titles || []).forEach(tid => {
          if (!state.titlesEarned.includes(tid)) {
            state.titlesEarned.push(tid);
            const def = TITLE_DEFS[tid];
            if (def) toast(`📛 Титул: ${def.name}`);
          }
        });
      }
    });
  }
  
  function renderAchievements() {
    $('ach-grid').innerHTML = ACHIEVEMENTS.map(a => {
      const unlocked = !!state.achievements[a.id];
      if (a.hidden && !unlocked) return '';
      const prog = a.progress ? Math.round(a.progress(state) * 100) : 0;
      const titles = (a.titles || []).map(tid => TITLE_DEFS[tid]?.name).filter(Boolean);
      return `
        <div class="ach-item ${unlocked ? 'unlocked rarity-' + a.rarity : ''}">
          <div class="ach-icon">${a.icon}</div>
          <div class="ach-info">
            <h4>${esc(a.name)}
              <span class="ach-rarity ${a.rarity}">${a.rarity}</span>
            </h4>
            <p>${esc(a.desc)}</p>
            ${unlocked ? '' : `<div class="ach-progress"><div class="ach-progress-fill" style="width:${prog}%"></div></div>`}
            ${titles.length ? `<div class="ach-titles">📛 ${titles.map(esc).join(', ')}</div>` : ''}
          </div>
        </div>
      `;
    }).join('');
  }
  
  // ==================== 12. КЛАССЫ ====================
  function openClassModal() {
    if (state.level < 10 && !state.classChosen) {
      return toast('Выбор класса доступен с 10 уровня!');
    }
    if (state.classChosen) {
      const cur = CLASSES.find(c => c.id === state.cls);
      $('class-modal-title').textContent = "Ваш класс";
      $('class-modal-desc').innerHTML = `Вы уже выбрали класс: <b>${cur.name}</b>.<br>${cur.desc}`;
      $('class-options-list').innerHTML = '';
      $('class-confirm-btn').style.display = 'none';
      $('class-modal').classList.add('active');
      return;
    }
    $('class-modal-title').textContent = "Выбор класса (10 уровень)";
    $('class-modal-desc').textContent = "Выбери путь, который определит твоё развитие.";
    const available = CLASSES.filter(c => c.id !== 'none');
    $('class-options-list').innerHTML = available.map(c => `
      <div class="class-card" data-id="${c.id}" onclick="selectClassCard('${c.id}')">
        <h4>${esc(c.name)}</h4>
        <p>${esc(c.desc)}</p>
        <div class="bonus">Бонус: ${c.bonusText}</div>
      </div>
    `).join('');
    $('class-confirm-btn').style.display = 'block';
    $('class-modal').classList.add('active');
  }
  
  let selectedClassId = null;
  function selectClassCard(id) {
    selectedClassId = id;
    document.querySelectorAll('.class-card').forEach(el => el.classList.toggle('selected', el.dataset.id === id));
  }
  function confirmClassChoice() {
    if (!selectedClassId) return toast('Выберите класс');
    if (state.level < 10) return toast('Нужен 10 уровень!');
    state.cls = selectedClassId;
    state.classChosen = true;
    save(); renderCard();
    $('class-modal').classList.remove('active');
    toast('Класс выбран!');
  }
  function closeClassModal() { $('class-modal').classList.remove('active'); }
  
  // ==================== 13. РАНГИ МОДАЛКА ====================
  function openRanksModal() {
    const total = state.stats.reduce((s, x) => s + x.value, 0);
    const currentIdx = rankIndex(state.rank);
    $('rank-table-list').innerHTML = RANKS.map((r, i) => {
      const isCurrent = i === currentIdx;
      const isLocked = i > currentIdx;
      let progress = 0;
      if (isCurrent) {
        const range = r.max - r.threshold;
        const cur = total - r.threshold;
        progress = Math.min(100, (cur / range) * 100);
      } else if (!isLocked) progress = 100;
      const rangeText = r.max === Infinity ? `от ${r.threshold}` : `${r.threshold} - ${r.max}`;
      return `
        <div class="rank-row ${isCurrent ? 'current' : ''} ${isLocked ? 'locked' : ''}">
          <div class="rank-row-letter" style="color:${r.color};">${r.letter}</div>
          <div class="rank-row-info">
            <div class="rank-row-name">${esc(r.name)}</div>
            <div class="rank-row-threshold">Статы: ${rangeText}</div>
          </div>
          <div class="rank-row-bar"><div class="rank-row-bar-fill" style="width:${progress}%"></div></div>
        </div>`;
    }).join('');
    $('ranks-modal').classList.add('active');
  }
  function closeRanksModal() { $('ranks-modal').classList.remove('active'); }
  
  // ==================== 14. ТИТУЛЫ ====================
  function titleBadgeHTML(tid, active) {
    const def = TITLE_DEFS[tid];
    if (!def) return '';
    return `<div class="title-badge rarity-${def.rarity} ${active ? 'active' : ''}"
              onclick="selectTitle('${tid}')"
              title="${esc(def.desc)}">
              <span class="title-icon">${def.icon}</span>${esc(def.name)}
            </div>`;
  }
  
  function openTitlesModal() {
    if (state.titlesEarned.length === 0) return toast('У вас пока нет титулов');
    $('titles-list-modal').innerHTML = state.titlesEarned
      .map(tid => {
        const def = TITLE_DEFS[tid]; if (!def) return '';
        return `<div class="title-badge rarity-${def.rarity} ${state.title === tid ? 'active' : ''}"
                  onclick="selectTitle('${tid}')" style="padding:12px;font-size:0.9rem;width:100%;justify-content:flex-start;">
                  <span class="title-icon">${def.icon}</span>
                  <span>${esc(def.name)}<span class="title-desc">${esc(def.desc)}</span></span>
                </div>`;
      }).join('');
    $('titles-modal').classList.add('active');
  }
  function closeTitlesModal() { $('titles-modal').classList.remove('active'); }
  function selectTitle(tid) {
    state.title = tid;
    save(); renderCard(); closeTitlesModal();
    const def = TITLE_DEFS[tid];
    toast(`Титул изменён на «${def?.name || tid}»`);
  }
  
  // ==================== 15. ИМПОРТ ====================
  $('file-import').addEventListener('change', e => {
    const file = e.target.files[0]; if (!file) return;
    const r = new FileReader();
    r.onload = ev => {
      try {
        const data = JSON.parse(ev.target.result);
        if (!data || typeof data !== 'object') throw new Error('bad');
        pendingImportData = data;
        $('import-modal').classList.add('active');
      } catch (err) { toast('❌ Ошибка чтения файла'); }
    };
    r.readAsText(file);
  });
  
  function closeImportModal() {
    $('import-modal').classList.remove('active');
    $('file-import').value = '';
    pendingImportData = null;
  }
  
  function doImport(mode) {
    if (!pendingImportData) return;
    const d = pendingImportData;
  
    if (mode === 'replace') {
      state = { ...state, ...d };
      state.stats = state.stats.filter(s => ['str','agi','int','vit'].includes(s.id));
      if (!Array.isArray(state.customActions)) state.customActions = [];
      if (!Array.isArray(state.titlesEarned)) state.titlesEarned = [];
    } else if (mode === 'merge') {
      const newStats = JSON.parse(JSON.stringify(state.stats));
      (d.stats || []).forEach(s => {
        const target = newStats.find(x => x.id === s.id);
        if (target) target.value += Math.max(0, s.value - 10);
      });
      state.stats = newStats;
  
      state.level = Math.max(state.level || 1, d.level || 1);
      state.exp = (state.exp || 0) + (d.exp || 0);
      state.totalCompleted = (state.totalCompleted || 0) + (d.totalCompleted || 0);
      state.streak = Math.max(state.streak || 0, d.streak || 0);
  
      const mergeArr = (a, b) => {
        const res = [...(a||[])];
        (b||[]).forEach(item => { if (!res.includes(item)) res.push(item); });
        return res;
      };
      state.titlesEarned = mergeArr(state.titlesEarned, d.titlesEarned);
      state.completedQuestNames = mergeArr(state.completedQuestNames, d.completedQuestNames);
  
      const mergedSkills = [...state.skills];
      (d.skills || []).forEach(s => {
        if (!mergedSkills.some(x => x.name === s.name)) mergedSkills.push(s);
      });
      state.skills = mergedSkills;
  
      const mergedActions = [...state.customActions];
      (d.customActions || []).forEach(a => {
        if (!mergedActions.some(x => x.text === a.text && x.stat === a.stat)) mergedActions.push(a);
      });
      state.customActions = mergedActions;
    }
  
    save();
    renderCard(); renderQuests(); renderCustomActions();
    closeImportModal();
    toast('📂 Импорт успешен');
  }
  
  // ==================== 16. РЕНДЕР ====================
  function renderCard() {
    $('inp-name').value = state.name;
    $('card-name').textContent = state.name || 'Пользователь';
    const titleDef = TITLE_DEFS[state.title];
    $('card-title').textContent = titleDef ? `${titleDef.icon} ${titleDef.name}` : '—';
  
    const clsData = CLASSES.find(c => c.id === state.cls);
    $('card-class').textContent = clsData?.name || 'Нет класса';
    $('card-level').textContent = state.level;
  
    const engPct = (state.energy / state.maxEnergy) * 100;
    $('energy-fill').style.width = engPct + '%';
    $('energy-val').textContent = state.energy;
  
    const mult = streakMultiplier();
    $('card-streak').textContent = state.streak;
    $('card-mult').textContent = mult.toFixed(1);
    $('streak-card').classList.toggle('cold', state.streak === 0);
    const stepPct = state.streak >= 10 ? 100 : (state.streak % 10) / 10 * 100;
    $('streak-progress-fill').style.width = stepPct + '%';
    $('streak-hint').textContent = state.streak === 0
      ? 'Начни сегодня'
      : state.streak >= 10
        ? 'Максимум ×2.0'
        : `До ×${(Math.min(2, 1 + (Math.floor(state.streak / 10) + 1) * 0.1)).toFixed(1)} ещё ${10 - (state.streak % 10)} дн.`;
  
    const expPct = Math.min((state.exp / state.maxExp) * 100, 100);
    $('card-exp').style.width = expPct + '%';
    $('card-exp-text').textContent = Math.floor(expPct) + '%';
  
    const rankObj = RANKS.find(r => r.letter === state.rank) || RANKS[0];
    $('card-rank').textContent = state.rank;
    $('card-rank').style.color = rankObj.color;
    $('card-rank').style.textShadow = `0 0 20px ${rankObj.color}40`;
    $('card-rank-name').textContent = rankObj.name;
  
    const total = state.stats.reduce((s, x) => s + x.value, 0);
    let statsHTML = state.stats.map(s =>
      `<div class="stat-item"><span class="stat-label">${esc(s.name)}</span><span class="stat-value">${s.value}</span></div>`).join('');
    statsHTML += `<div class="stat-item stat-total"><span class="stat-label">Сумма статов</span><span class="stat-value">${total}</span></div>`;
    $('card-stats').innerHTML = statsHTML;
  
    $('card-skills').innerHTML = state.skills.map(s => `
      <div class="skill-row"><span class="skill-name">${esc(s.name)}</span>
      <span class="skill-rank" style="background:${s.color};color:${pickText(s.color)};">${s.rank}</span></div>`).join('');
  
    if (state.titlesEarned.length) {
      $('titles-view').innerHTML = state.titlesEarned
        .map(tid => titleBadgeHTML(tid, state.title === tid))
        .join('');
    } else {
      $('titles-view').innerHTML = `<span style="color:var(--muted);font-size:0.75rem;">Пока нет</span>`;
    }
  
    const av = $('card-avatar');
    av.innerHTML = state.avatar ? `<img src="${state.avatar}" alt="avatar">` : '🗡';
  
    drawChart();
  }
  
  let chart = null;
  function drawChart() {
    const labels = state.stats.map(s => s.name);
    const data = state.stats.map(s => s.value);
    if (chart) { chart.data.labels = labels; chart.data.datasets[0].data = data; chart.update('none'); return; }
    chart = new Chart($('chart'), {
      type: 'radar',
      data: { labels, datasets: [{ data, backgroundColor: 'rgba(0,240,255,0.1)', borderColor: '#00f0ff', borderWidth: 2, pointBackgroundColor: '#00f0ff', pointBorderColor: '#fff', pointRadius: 3 }] },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: { r: { beginAtZero: true, min: 0, max: 100,
          ticks: { stepSize: 25, color: '#5c7a9e', backdropColor: 'transparent', font: { size: 9, family: 'Share Tech Mono' } },
          grid: { color: 'rgba(128,128,128,0.1)' },
          angleLines: { color: 'rgba(128,128,128,0.1)' },
          pointLabels: { color: '#e0f0ff', font: { size: 10, family: 'Rajdhani' } } } }
      }
    });
  }
  
  let updateRaf = null;
  function scheduleUpdate() {
    if (updateRaf) cancelAnimationFrame(updateRaf);
    updateRaf = requestAnimationFrame(() => { renderCard(); save(); });
  }
  
  // ==================== 17. СПИСОК КВЕСТОВ ====================
  function questHTML(q, source) {
    const overdue = isOverdue(q);
    const completedToday = q.done && q.doneAt === todayStr();
    let rewards = `<span class="reward-tag exp">+${q.exp} EXP</span>`;
    const statName = state.stats.find(s => s.id === q.stat)?.name || 'Разум';
    rewards += `<span class="reward-tag points">+1 ${statName}</span>`;
    if (q.skill) rewards += `<span class="reward-tag skill">Навык: ${esc(q.skill)}</span>`;
    if (overdue) rewards += `<span class="reward-tag danger">⚠ −50%</span>`;
    if (q.explain) rewards += `<span class="reward-tag" style="color:var(--muted);font-style:italic;">${esc(q.explain)}</span>`;
  
    const badge = source === 'daily' ? '📅 ' : '';
    const actions = completedToday
      ? `<button class="quest-btn" disabled>Выполнено</button>`
      : `<button class="quest-btn primary" onclick="completeQuest(${q.id})">Выполнить</button>
         <button class="quest-btn ghost" onclick="abandonQuest(${q.id})">Отказаться</button>`;
  
    return `
      <div class="quest-item ${overdue ? 'overdue' : ''}">
        <div class="quest-info">
          <h3>${badge}${esc(q.name)}</h3>
          <div class="quest-rewards">${rewards}</div>
        </div>
        <div class="quest-actions">${actions}</div>
      </div>`;
  }
  
  function renderQuests() {
    const dailyActive = state.dailyQuests.filter(q => !q.done || q.doneAt === todayStr());
    let html = '';
    if (state.quests.length) html += state.quests.map(q => questHTML(q, 'main')).join('');
    if (dailyActive.length) html += `<div class="quest-section">Ежедневные</div>` + dailyActive.map(q => questHTML(q, 'daily')).join('');
    $('quest-list').innerHTML = html || `<div style="text-align:center;color:var(--muted);padding:24px;font-size:0.85rem;">Нет активных задач</div>`;
  }
  
  // ==================== 18. СОБЫТИЯ ====================
  document.addEventListener('input', e => {
    if (e.target.id === 'inp-name') { state.name = e.target.value; scheduleUpdate(); }
  });
  
  document.addEventListener('click', e => {
    const a = e.target.dataset.action; if (!a) return;
    if (a === 'clearAvatar') { state.avatar = null; scheduleUpdate(); }
    if (a === 'reset' && confirm('Сбросить весь прогресс?')) {
      localStorage.removeItem('path_of_growth_v8'); location.reload();
    }
    if (a === 'save') {
      toast('Экспорт...');
      setTimeout(() => {
        html2canvas($('card'), { backgroundColor: getComputedStyle(document.body).backgroundColor, scale: 2, useCORS: true })
          .then(canvas => {
            const link = document.createElement('a');
            link.download = `growth_${(state.name || 'hero').replace(/\s+/g, '_')}.png`;
            link.href = canvas.toDataURL('image/png'); link.click();
            toast('✅ Готово');
          })
          .catch(err => { toast('❌ Ошибка'); console.error(err); });
      }, 100);
    }
    if (a === 'exportJson') {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `growth_${todayStr()}.json`;
      link.click(); URL.revokeObjectURL(link.href);
      toast('📦 Сохранено');
    }
  });
  
  $('file-avatar').addEventListener('change', e => {
    const file = e.target.files[0]; if (!file) return;
    const r = new FileReader();
    r.onload = ev => { state.avatar = ev.target.result; scheduleUpdate(); };
    r.readAsDataURL(file);
  });
  
  // ==================== 19. КОНФЕТТИ ====================
  function spawnConfetti() {
    const canvas = $('confetti-canvas');
    canvas.style.display = 'block';
    canvas.width = innerWidth; canvas.height = innerHeight;
    const ctx = canvas.getContext('2d');
    const colors = ['#00f0ff', '#bc00ff', '#ffc800', '#ff0055'];
    const parts = Array.from({ length: 100 }, () => ({
      x: Math.random() * canvas.width, y: -20 - Math.random() * 200,
      vx: (Math.random() - 0.5) * 4, vy: 2 + Math.random() * 4,
      size: 4 + Math.random() * 5, color: colors[Math.floor(Math.random() * colors.length)],
      rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.2
    }));
    let frame = 0;
    (function anim() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      parts.forEach(p => {
        p.x += p.vx; p.y += p.vy; p.vy += 0.08; p.rot += p.vr;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.fillStyle = p.color; ctx.fillRect(-p.size/2, -p.size/2, p.size, p.size);
        ctx.restore();
      });
      if (++frame < 180) requestAnimationFrame(anim);
      else { ctx.clearRect(0, 0, canvas.width, canvas.height); canvas.style.display = 'none'; }
    })();
  }
  
  // ==================== 20. PWA ====================
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js')
        .then(reg => console.log('PWA: Service Worker зарегистрирован!'))
        .catch(err => console.error('PWA: Ошибка', err));
    });
  }
  
  document.addEventListener('click', (e) => {
    if (e.target.closest('button') || e.target.closest('.btn') || e.target.closest('.tab-btn')) {
      if (!e.target.closest('[onclick*="completeQuest"]')) vibrate(20);
    }
  });
  
  // ==================== 21. СТАРТ ====================
  load();
  if (!localStorage.getItem('path_of_growth_v8')) {
    state.level = 1;
    state.exp = 0;
    state.maxExp = 100;
    state.rank = 'F';
    save();
  }
  checkDailyReset();
  updateStreak();
  recalcLevelAndRank();
  renderCustomActions();
  renderCard();
  renderQuests();
  renderAchievements();
  checkAchievements();