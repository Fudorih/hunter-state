// ============================================================
// GENERATOR.JS v10 — Оптимизированный фасад
// ============================================================

const STAT_POINTS = { str: 'Сила', agi: 'Ловкость', int: 'Разум', vit: 'Воля' };
const STAT_COLORS = { str: '#ff5c5c', agi: '#00f0ff', int: '#bc00ff', vit: '#00ff88' };

const STAT_KEYWORDS = {
  str: /бег|прыг|отжим|присед|сил|тяжел|поднят|жим|штанг|турник|брусь|спорт|кросс|плаван|гиря|качат|пресс|упраж|трениров|ходьб|шаг/i,
  agi: /гибк|растяж|ловк|скорост|реакц|координ|йог|пилатес|танц|баланс|жонгл|скакалк|координац/i,
  int: /чит|книг|учеб|изуч|конспект|план|код|программ|язык|слова|задач|анализ|стратег|курс|лекц|теори|разбор/i,
  vit: /вол|терпен|вынос|медитац|дисциплин|стойк|сон|режим|вода|сахар|привычк|отказ|ранн|подъем|холод|душ|практик/i
};

function guessStat(text) {
  const t = String(text || '');
  if (STAT_KEYWORDS.str.test(t)) return 'str';
  if (STAT_KEYWORDS.int.test(t)) return 'int';
  if (STAT_KEYWORDS.vit.test(t)) return 'vit';
  if (STAT_KEYWORDS.agi.test(t)) return 'agi';
  return 'int';
}

function parseLoad(text) {
  const s = String(text || '').toLowerCase();
  const setsMatch = s.match(/(\d+)\s*(?:подход\w*|х|x|\*)\s*(?:по\s*)?(\d+)/i) || s.match(/(\d+)\s*[xх\*]\s*(\d+)/i);
  if (setsMatch) {
    const sets = parseInt(setsMatch[1], 10), perSet = parseInt(setsMatch[2], 10);
    return { amount: sets * perSet, unit: 'reps', sets, perSet };
  }
  const repsMatch = s.match(/(\d+)\s*(?:раз\w*|повтор\w*|отжим\w*|присед\w*|подтяг\w*|прыж\w*)/i);
  if (repsMatch) return { amount: parseInt(repsMatch[1], 10), unit: 'reps', sets: null, perSet: null };
  const kmMatch = s.match(/(\d+(?:[.,]\d+)?)\s*(?:км|километр\w*)/i);
  if (kmMatch) return { amount: parseFloat(kmMatch[1].replace(',', '.')), unit: 'km', sets: null, perSet: null };
  const stepsMatch = s.match(/(\d[\d\s]*)\s*(?:шаг\w*)/i);
  if (stepsMatch) return { amount: parseInt(stepsMatch[1].replace(/\s/g, ''), 10), unit: 'steps', sets: null, perSet: null };
  const minMatch = s.match(/(\d+)\s*(?:мин\w*)/i);
  if (minMatch) return { amount: parseInt(minMatch[1], 10), unit: 'min', sets: null, perSet: null };
  const pagesMatch = s.match(/(\d+)\s*(?:страниц\w*|стр\b)/i);
  if (pagesMatch) return { amount: parseInt(pagesMatch[1], 10), unit: 'pages', sets: null, perSet: null };
  const wordsMatch = s.match(/(\d+)\s*(?:слов\w*)/i);
  if (wordsMatch) return { amount: parseInt(wordsMatch[1], 10), unit: 'words', sets: null, perSet: null };
  const litersMatch = s.match(/(\d+(?:[.,]\d+)?)\s*(?:л\b|литр\w*)/i);
  if (litersMatch) return { amount: parseFloat(litersMatch[1].replace(',', '.')), unit: 'liters', sets: null, perSet: null };
  const daysMatch = s.match(/(\d+)\s*(?:дн\w*|день|дня)/i);
  if (daysMatch) return { amount: parseInt(daysMatch[1], 10), unit: 'days', sets: null, perSet: null };
  const generic = s.match(/(\d+(?:[.,]\d+)?)/);
  if (generic) return { amount: parseFloat(generic[1].replace(',', '.')), unit: 'generic', sets: null, perSet: null };
  return { amount: null, unit: null, sets: null, perSet: null };
}

function estimateExp(stat, load, base = 10) {
  const { amount, unit, sets } = load || {};
  let exp = base;
  const log2 = n => Math.log2(n + 1);
  if (amount == null || unit == null) {}
  else if (unit === 'reps') {
    if (stat === 'str' || stat === 'agi') {
      const perSetBonus = sets ? Math.min(sets, 10) * 2 : 0;
      exp += Math.round(Math.min(40, log2(amount) * 6)) + perSetBonus;
    } else exp += Math.round(Math.min(15, log2(amount) * 2));
  } else if (unit === 'km') {
    if (stat === 'str' || stat === 'agi') exp += Math.round(Math.min(50, amount * 10 + log2(amount) * 4));
    else exp += Math.round(Math.min(20, amount * 4));
  } else if (unit === 'steps') exp += Math.round(Math.min(30, log2(amount) * 2.5));
  else if (unit === 'min') {
    if (stat === 'vit') exp += Math.round(Math.min(15, log2(amount) * 1.5));
    else if (stat === 'int') exp += Math.round(Math.min(20, log2(amount) * 2.5));
    else exp += Math.round(Math.min(25, log2(amount) * 3));
  } else if (unit === 'pages') {
    if (stat === 'int') exp += Math.round(Math.min(25, log2(amount) * 3));
    else exp += Math.round(Math.min(12, log2(amount) * 1.5));
  } else if (unit === 'words') exp += Math.round(Math.min(15, log2(amount) * 2));
  else if (unit === 'liters') {
    if (stat === 'vit') exp += Math.round(Math.min(15, amount * 5));
    else exp += Math.round(Math.min(10, amount * 3));
  } else if (unit === 'days') exp += Math.round(Math.min(20, amount * 3));
  else exp += Math.round(Math.min(20, log2(amount) * 2.5));
  if (stat === 'str' || stat === 'vit') exp = Math.round(exp * 1.15);
  if (stat === 'agi') exp = Math.round(exp * 1.1);
  return Math.min(100, Math.max(5, exp));
}

function maybeSkill(stat, exp, rng = Math.random) {
  const pool = {
    str: ['Сила', 'Выносливость', 'Дисциплина'],
    agi: ['Гибкость', 'Координация', 'Ловкость'],
    int: ['Концентрация', 'Логика', 'Память', 'Стратегия'],
    vit: ['Воля', 'Терпение', 'Дисциплина', 'Стойкость']
  }[stat] || [];
  if (!pool.length) return null;
  const chance = Math.min(0.8, 0.2 + exp / 120);
  if (rng() > chance) return null;
  return pool[Math.floor(rng() * pool.length)];
}

function nodeKey(action, load, cond) {
  const volBucket = load && load.amount != null ? (load.sets ? `s${load.sets}x${load.perSet}` : `a${Math.round(load.amount / 5) * 5}`) : 'v0';
  return `${action.id}#${volBucket}${cond ? '|' + cond.toLowerCase().replace(/\s+/g, '_') : ''}`;
}

// ---------- Кэш памяти ----------
const ENGINE_MEMORY_KEY = 'path_of_growth_engine_v1';
let memoryCache = null;

function loadEngineMemory() {
  if (memoryCache) return memoryCache;
  try {
    const raw = localStorage.getItem(ENGINE_MEMORY_KEY);
    memoryCache = raw ? JSON.parse(raw) : {};
    return memoryCache;
  } catch (e) { return {}; }
}

function saveEngineMemory(mem) {
  memoryCache = mem;
  try { localStorage.setItem(ENGINE_MEMORY_KEY, JSON.stringify(mem)); } catch (e) {}
}

function invalidateMemoryCache() {
  memoryCache = null;
}

// ---------- Фасад ----------
function generateSmartQuest(customActions = [], level = 1) {
  if (!window.Engine) return { name: 'Отжимания 10 раз', stat: 'str', points: 1, exp: 15, skill: null, type: 'pushups', source: 'builtin' };
  
  window.Engine.init({
    customActions,
    memory: loadEngineMemory(),
    seed: Date.now()
  });
  const q = window.Engine.generate({ level });
  saveEngineMemory(window.Engine.toJSON());
  return q;
}

function generateSmartChain(customActions = [], level = 1) {
  if (!window.Engine) return { title: 'Цепочка', steps: [] };
  
  window.Engine.init({
    customActions,
    memory: loadEngineMemory(),
    seed: Date.now()
  });
  const chain = window.Engine.generateChain({ level });
  saveEngineMemory(window.Engine.toJSON());
  return chain;
}

// Экспорт
if (typeof window !== 'undefined') {
  window.guessStat = guessStat;
  window.parseLoad = parseLoad;
  window.estimateExp = estimateExp;
  window.maybeSkill = maybeSkill;
  window.nodeKey = nodeKey;
  window.STAT_POINTS = STAT_POINTS;
  window.STAT_COLORS = STAT_COLORS;
  window.generateSmartQuest = generateSmartQuest;
  window.generateSmartChain = generateSmartChain;
  window.invalidateMemoryCache = invalidateMemoryCache;
}