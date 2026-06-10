// ============ Game state, economy & logic ============
import {
  GEAR, STAFF, PERKS, PRESTIGE_UPGRADES, ENEMIES, BOSSES, ACHIEVEMENTS,
  ACHIEVEMENT_BONUS, CERT_BONUS, milestoneMult,
  enemyHp, enemyGold, certsFromEarnings,
  BOSS_HP_MULT, BOSS_GOLD_MULT, BOSS_BASE_TIME, KILLS_PER_LEVEL, BOSS_EVERY,
} from './data.js';

// ---- Tiny event bus ----
export const bus = {
  handlers: {},
  on(ev, fn) { (this.handlers[ev] ??= []).push(fn); },
  emit(ev, data) { for (const fn of (this.handlers[ev] || [])) fn(data); },
};

const SAVE_KEY = 'ctrl-alt-defeat-save-v1';

// ---- Mutable game state ----
export const G = {
  cash: 0,
  totalEarned: 0,   // lifetime, for achievements
  runEarned: 0,     // this prestige run, for cert calc
  certs: 0,         // spendable
  totalCerts: 0,    // lifetime earned
  prestiges: 0,
  level: 1,
  highestLevel: 1,
  kills: 0,         // progress within current level
  farmMode: false,  // true when player manually went back a level
  gear: {},         // id -> level
  staff: {},        // id -> level
  perks: {},        // id -> true
  prestigeUp: {},   // id -> tier
  achievements: {}, // id -> true
  stats: { clicks: 0, killsTotal: 0, bossKills: 0, critCount: 0, playTime: 0 },
  buyAmount: 1,     // 1 | 10 | 'max'
  muted: false,
  enemy: null,      // { def, hp, maxHp, isBoss, timer, maxTimer }
  pendingSpawn: 0.5,
  savedAt: Date.now(),
};

// ---- Cached derived values (recomputed via recalc) ----
export const C = {
  clickDmg: 1, dps: 0, critChance: 0, critMult: 4,
  goldMult: 1, bossTimeBonus: 0, clickSynergy: 0,
};

function perkSum(effect) {
  let add = 0;
  for (const p of PERKS) if (G.perks[p.id] && p.effect === effect) add += p.value;
  return add;
}
function prestigeSum(effect) {
  let add = 0;
  for (const u of PRESTIGE_UPGRADES) {
    const t = G.prestigeUp[u.id] || 0;
    if (t > 0 && u.effect === effect) add += u.value * t;
  }
  return add;
}

export function recalc() {
  const achCount = Object.keys(G.achievements).length;
  const achMult = 1 + achCount * ACHIEVEMENT_BONUS;
  const certMult = 1 + G.totalCerts * CERT_BONUS;
  const globalMult = achMult * certMult * (1 + perkSum('global')) * (1 + prestigeSum('global'));

  let dpsBase = 0;
  for (const s of STAFF) {
    const lvl = G.staff[s.id] || 0;
    if (lvl > 0) dpsBase += s.baseDps * lvl * milestoneMult(lvl);
  }
  const dpsMult = (1 + perkSum('dpsMult')) * (1 + prestigeSum('dpsMult'));
  C.dps = dpsBase * dpsMult * globalMult;

  let clickBase = 1;
  for (const g of GEAR) {
    const lvl = G.gear[g.id] || 0;
    if (lvl > 0) clickBase += g.baseDmg * lvl * milestoneMult(lvl);
  }
  const clickMult = (1 + perkSum('clickMult')) * (1 + prestigeSum('clickMult'));
  C.clickSynergy = perkSum('clickSynergy');
  C.clickDmg = clickBase * clickMult * globalMult + C.dps * C.clickSynergy;

  C.critChance = Math.min(0.5, 0.02 + perkSum('critChance') + prestigeSum('critChance'));
  C.critMult = 4 + perkSum('critMult');
  C.goldMult = (1 + perkSum('gold')) * (1 + prestigeSum('gold')) * globalMult;
  C.bossTimeBonus = perkSum('bossTime');
}

// ---- Costs & buying ----
export function costOf(def, ownedLevel, count) {
  // geometric series: base * g^owned * (g^count - 1) / (g - 1)
  const g = def.growth;
  return def.baseCost * Math.pow(g, ownedLevel) * (Math.pow(g, count) - 1) / (g - 1);
}
export function maxBuyable(def, ownedLevel, cash) {
  const g = def.growth;
  const unit = def.baseCost * Math.pow(g, ownedLevel);
  if (cash < unit) return 0;
  return Math.floor(Math.log(cash * (g - 1) / unit + 1) / Math.log(g));
}
export function buyInfo(def, owned) {
  // resolves buyAmount setting into {count, cost}
  if (G.buyAmount === 'max') {
    const count = Math.max(1, maxBuyable(def, owned, G.cash));
    return { count, cost: costOf(def, owned, count) };
  }
  return { count: G.buyAmount, cost: costOf(def, owned, G.buyAmount) };
}

export function buyGear(id) { return buyUnit(GEAR, G.gear, id); }
export function buyStaff(id) { return buyUnit(STAFF, G.staff, id); }

function buyUnit(list, store, id) {
  const def = list.find(d => d.id === id);
  const owned = store[id] || 0;
  const { count, cost } = buyInfo(def, owned);
  if (G.cash < cost) return false;
  G.cash -= cost;
  store[id] = owned + count;
  recalc();
  bus.emit('buy', { def, count });
  return true;
}

export function buyPerk(id) {
  const p = PERKS.find(x => x.id === id);
  if (!p || G.perks[id] || G.cash < p.cost || G.highestLevel < p.unlock) return false;
  G.cash -= p.cost;
  G.perks[id] = true;
  recalc();
  bus.emit('buy', { def: p, count: 1 });
  return true;
}

export function buyPrestigeUpgrade(id) {
  const u = PRESTIGE_UPGRADES.find(x => x.id === id);
  const tier = G.prestigeUp[id] || 0;
  if (!u || tier >= u.maxTier) return false;
  const cost = u.costs[tier];
  if (G.certs < cost) return false;
  G.certs -= cost;
  G.prestigeUp[id] = tier + 1;
  recalc();
  bus.emit('buy', { def: u, count: 1, prestige: true });
  return true;
}

// ---- Enemy & combat ----
export function isBossLevel(level) { return level % BOSS_EVERY === 0; }

function pickEnemyDef(level) {
  if (isBossLevel(level)) {
    return { ...BOSSES[(level / BOSS_EVERY - 1) % BOSSES.length], isBoss: true };
  }
  return { ...ENEMIES[Math.floor(Math.random() * ENEMIES.length)], isBoss: false };
}

export function spawnEnemy() {
  const def = pickEnemyDef(G.level);
  const isBoss = def.isBoss;
  const hp = enemyHp(G.level) * (isBoss ? BOSS_HP_MULT : 1);
  G.enemy = {
    def, isBoss,
    hp, maxHp: hp,
    timer: isBoss ? BOSS_BASE_TIME + C.bossTimeBonus : null,
    maxTimer: isBoss ? BOSS_BASE_TIME + C.bossTimeBonus : null,
  };
  bus.emit('enemySpawn', G.enemy);
}

export function clickAttack() {
  if (!G.enemy || G.enemy.hp <= 0) {
    bus.emit('clickMiss');
    return;
  }
  G.stats.clicks++;
  let dmg = C.clickDmg;
  const crit = Math.random() < C.critChance;
  if (crit) { dmg *= C.critMult; G.stats.critCount++; }
  bus.emit('enemyHit', { dmg, crit, click: true });
  damageEnemy(dmg);
}

function damageEnemy(dmg) {
  const e = G.enemy;
  if (!e || e.hp <= 0) return;
  e.hp -= dmg;
  if (e.hp <= 0) {
    e.hp = 0;
    killEnemy();
  }
}

function killEnemy() {
  const e = G.enemy;
  const gold = enemyGold(G.level) * (e.isBoss ? BOSS_GOLD_MULT : 1) * C.goldMult;
  earn(gold);
  G.stats.killsTotal++;
  if (e.isBoss) G.stats.bossKills++;

  bus.emit('enemyKilled', { enemy: e, gold });

  if (e.isBoss) {
    advanceLevel();
  } else {
    G.kills++;
    if (G.kills >= KILLS_PER_LEVEL) {
      if (G.farmMode) G.kills = 0; // stay & farm
      else advanceLevel();
    }
  }
  G.enemy = null;
  G.pendingSpawn = e.isBoss ? 1.0 : 0.55;
}

function advanceLevel() {
  G.level++;
  G.kills = 0;
  if (G.level > G.highestLevel) G.highestLevel = G.level;
  G.farmMode = false;
  bus.emit('levelChange', { up: true });
}

export function earn(amount) {
  G.cash += amount;
  G.totalEarned += amount;
  G.runEarned += amount;
}

export function goLevelDown() {
  if (G.level <= 1) return;
  G.level--;
  G.kills = 0;
  G.farmMode = true;
  G.enemy = null;
  G.pendingSpawn = 0.3;
  bus.emit('levelChange', { up: false });
}
export function goLevelUp() {
  if (G.level >= G.highestLevel) return;
  G.level++;
  G.kills = 0;
  if (G.level >= G.highestLevel) G.farmMode = false;
  G.enemy = null;
  G.pendingSpawn = 0.3;
  bus.emit('levelChange', { up: true });
}

// ---- Main tick (called from rAF loop) ----
export function update(dt) {
  G.stats.playTime += dt;

  if (G.enemy && G.enemy.hp > 0) {
    if (C.dps > 0) damageEnemy(C.dps * dt);
    // boss timer
    const e = G.enemy;
    if (e && e.isBoss && e.hp > 0 && e.timer !== null) {
      e.timer -= dt;
      if (e.timer <= 0) {
        bus.emit('bossFailed', e);
        e.hp = e.maxHp;
        e.timer = e.maxTimer;
      }
    }
  } else if (!G.enemy) {
    G.pendingSpawn -= dt;
    if (G.pendingSpawn <= 0) spawnEnemy();
  }
}

// ---- Achievements ----
export function checkAchievements() {
  let earned = false;
  for (const a of ACHIEVEMENTS) {
    if (!G.achievements[a.id] && a.check(G)) {
      G.achievements[a.id] = true;
      earned = true;
      bus.emit('achievement', a);
    }
  }
  if (earned) recalc();
}

// ---- Prestige ----
export function pendingCerts() {
  return certsFromEarnings(G.runEarned);
}

export function doPrestige() {
  const gain = pendingCerts();
  if (gain < 1) return false;
  G.certs += gain;
  G.totalCerts += gain;
  G.prestiges++;
  G.cash = 0;
  G.runEarned = 0;
  G.kills = 0;
  G.gear = {};
  G.staff = {};
  G.perks = {};
  G.enemy = null;
  G.pendingSpawn = 1.2;
  G.farmMode = false;

  const startLvl = 1 + (G.prestigeUp.headstart || 0) * 5;
  G.level = Math.min(startLvl, Math.max(1, G.highestLevel - 1));
  const internLvl = (G.prestigeUp.oldintern || 0) * 15;
  if (internLvl > 0) G.staff.intern = internLvl;

  recalc();
  checkAchievements();
  bus.emit('prestige', { gain });
  save();
  return true;
}

// ---- Save / Load ----
export function save() {
  const { enemy, pendingSpawn, ...persist } = G;
  persist.savedAt = Date.now();
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(persist)); } catch (e) { /* storage full/blocked */ }
}

export function load() {
  let raw;
  try { raw = localStorage.getItem(SAVE_KEY); } catch (e) { raw = null; }
  if (!raw) { recalc(); return null; }
  try {
    const data = JSON.parse(raw);
    for (const k of Object.keys(data)) {
      if (k === 'stats') Object.assign(G.stats, data.stats);
      else if (k in G) G[k] = data[k];
    }
    G.enemy = null;
    G.pendingSpawn = 0.5;
    recalc();

    // Offline earnings: 50% DPS-as-income while away, capped at 8h
    const away = Math.max(0, (Date.now() - (data.savedAt || Date.now())) / 1000);
    if (away > 90 && C.dps > 0) {
      const capped = Math.min(away, 8 * 3600);
      const gain = C.dps / 7 * C.goldMult * capped * 0.5; // dps→gold uses same hp/7 ratio
      earn(gain);
      return { away, gain };
    }
    return { away: 0, gain: 0 };
  } catch (e) {
    console.warn('Save corrupted, starting fresh', e);
    recalc();
    return null;
  }
}

export function hardReset() {
  try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ }
  location.reload();
}

export function exportSave() {
  const { enemy, pendingSpawn, ...persist } = G;
  persist.savedAt = Date.now();
  return btoa(unescape(encodeURIComponent(JSON.stringify(persist))));
}
export function importSave(str) {
  try {
    const data = JSON.parse(decodeURIComponent(escape(atob(str.trim()))));
    if (typeof data.totalEarned !== 'number') return false;
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    location.reload();
    return true;
  } catch (e) { return false; }
}
