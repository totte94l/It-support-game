// ============ DOM UI: shop, overlays, FX numbers, toasts, modals ============
import {
  GEAR, STAFF, PERKS, PRESTIGE_UPGRADES, ACHIEVEMENTS, NAG_LINES,
  fmt, fmtMoney, milestoneMult, nextMilestone, KILLS_PER_LEVEL,
} from './data.js';
import {
  G, C, bus, buyInfo, buyGear, buyStaff, buyPerk, buyPrestigeUpgrade,
  pendingCerts, doPrestige, goLevelDown, goLevelUp, isBossLevel,
  hardReset, exportSave, importSave, save,
} from './state.js';
import { getEnemyScreenPos } from './world.js';

const $ = (id) => document.getElementById(id);
const fxLayer = $('fx-layer');

// cached DOM refs per shop item: id -> {root, levelEl, btn, costEl, countEl, milestoneEl, descEl}
const itemRefs = { gear: {}, staff: {}, perks: {}, prestige: {} };
let awardRefs = {};
let bubbleTimer = 0;
let nagTimer = 6;

// ============ Init ============

export function initUI() {
  buildTabs();
  buildBuyAmount();
  buildShopPages();
  buildLevelControls();
  buildSettings();
  wireEvents();
}

function buildTabs() {
  document.querySelectorAll('.tab').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-page').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      $(`page-${btn.dataset.tab}`).classList.add('active');
      btn.classList.remove('attention');
    });
  });
}

function buildBuyAmount() {
  document.querySelectorAll('.buy-amt').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.buy-amt').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      G.buyAmount = btn.dataset.amt === 'max' ? 'max' : parseInt(btn.dataset.amt, 10);
      refreshShopNumbers();
    });
  });
}

function buildLevelControls() {
  $('level-down').addEventListener('click', goLevelDown);
  $('level-up').addEventListener('click', goLevelUp);
  // build pips
  const pips = $('level-pips');
  for (let i = 0; i < KILLS_PER_LEVEL; i++) {
    const pip = document.createElement('div');
    pip.className = 'pip';
    pips.appendChild(pip);
  }
}

// ============ Shop construction ============

function shopItemEl({ icon, name, desc }) {
  const root = document.createElement('div');
  root.className = 'shop-item';
  root.innerHTML = `
    <div class="item-icon">${icon}</div>
    <div class="item-body">
      <div class="item-name"><span class="nm">${name}</span><span class="item-level"></span></div>
      <div class="item-desc">${desc}</div>
      <div class="item-milestone"></div>
    </div>
    <button class="item-buy"></button>`;
  return {
    root,
    levelEl: root.querySelector('.item-level'),
    descEl: root.querySelector('.item-desc'),
    milestoneEl: root.querySelector('.item-milestone'),
    btn: root.querySelector('.item-buy'),
  };
}

function buildShopPages() {
  // --- Gear ---
  const gearPage = $('page-gear');
  const gh = document.createElement('div');
  gh.className = 'section-head';
  gh.textContent = 'Tools of the trade — boost your click';
  gearPage.appendChild(gh);
  for (const def of GEAR) {
    const refs = shopItemEl(def);
    refs.btn.addEventListener('click', () => { if (buyGear(def.id)) flashBought(refs.root); });
    gearPage.appendChild(refs.root);
    itemRefs.gear[def.id] = refs;
  }

  // --- Staff ---
  const staffPage = $('page-staff');
  const sh = document.createElement('div');
  sh.className = 'section-head';
  sh.textContent = 'Your IT department — automatic fixes';
  staffPage.appendChild(sh);
  for (const def of STAFF) {
    const refs = shopItemEl(def);
    refs.btn.addEventListener('click', () => { if (buyStaff(def.id)) flashBought(refs.root); });
    staffPage.appendChild(refs.root);
    itemRefs.staff[def.id] = refs;
  }

  // --- Perks ---
  const perksPage = $('page-perks');
  const ph = document.createElement('div');
  ph.className = 'section-head';
  ph.textContent = 'One-time research — unlocked by floor';
  perksPage.appendChild(ph);
  for (const def of PERKS) {
    const refs = shopItemEl({ icon: def.icon, name: `${def.name} ${romanize(def.tier)}`, desc: def.desc });
    refs.btn.addEventListener('click', () => { if (buyPerk(def.id)) flashBought(refs.root); });
    perksPage.appendChild(refs.root);
    itemRefs.perks[def.id] = refs;
  }

  // --- Awards ---
  const awardsPage = $('page-awards');
  const ah = document.createElement('div');
  ah.className = 'section-head';
  ah.innerHTML = 'Achievements — each gives <b style="color:var(--gold)">+2%</b> to everything';
  awardsPage.appendChild(ah);
  const grid = document.createElement('div');
  grid.className = 'awards-grid';
  for (const a of ACHIEVEMENTS) {
    const el = document.createElement('div');
    el.className = 'award';
    el.innerHTML = `<div class="award-icon">${a.icon}</div><div class="award-name">${a.name}</div><div class="award-desc">${a.desc}</div>`;
    grid.appendChild(el);
    awardRefs[a.id] = el;
  }
  awardsPage.appendChild(grid);

  // --- Prestige ---
  buildPrestigePage();
}

function buildPrestigePage() {
  const page = $('page-prestige');
  page.innerHTML = '';

  const hero = document.createElement('div');
  hero.className = 'prestige-hero';
  hero.innerHTML = `
    <h3>🚀 Quit & Go Consulting</h3>
    <p>Rage-quit this job and start over with industry <b>Certifications</b>.
    Each cert permanently boosts damage &amp; income by <b>+2%</b>.
    Earn certs by making money this run (first at <b>$1B</b> earned).</p>
    <div class="prestige-gain" id="prestige-gain">+0 📜</div>
    <button class="prestige-btn" id="prestige-btn">I QUIT!</button>`;
  page.appendChild(hero);

  hero.querySelector('#prestige-btn').addEventListener('click', confirmPrestige);

  const head = document.createElement('div');
  head.className = 'section-head';
  head.textContent = 'Spend certs — permanent upgrades';
  page.appendChild(head);

  for (const def of PRESTIGE_UPGRADES) {
    const refs = shopItemEl({ icon: def.icon, name: def.name, desc: def.desc(1) });
    refs.btn.addEventListener('click', () => { if (buyPrestigeUpgrade(def.id)) flashBought(refs.root); });
    page.appendChild(refs.root);
    itemRefs.prestige[def.id] = refs;
  }
}

function romanize(n) {
  return ['', 'I', 'II', 'III', 'IV', 'V', 'VI'][n] || n;
}

function flashBought(root) {
  root.classList.remove('just-bought');
  void root.offsetWidth; // restart animation
  root.classList.add('just-bought');
  refreshShopNumbers();
}

// ============ Shop refresh (numbers / affordability) ============

export function refreshShopNumbers() {
  // gear & staff
  for (const [list, store, refs, valueLabel] of [
    [GEAR, G.gear, itemRefs.gear, (d, lvl) => `+${fmt(d.baseDmg * Math.max(1, lvl) * milestoneMult(Math.max(1, lvl)) / Math.max(1, lvl))} dmg/level`],
    [STAFF, G.staff, itemRefs.staff, null],
  ]) {
    let prevOwnedOrFirst = true;
    for (let i = 0; i < list.length; i++) {
      const def = list[i];
      const r = refs[def.id];
      const owned = store[def.id] || 0;
      const { count, cost } = buyInfo(def, owned);
      const affordable = G.cash >= cost;
      // visibility gate: show if owned, affordable ever (cash >= 30% base), or previous owned
      const revealed = owned > 0 || G.cash >= def.baseCost * 0.35 || (i > 0 && (store[list[i - 1].id] || 0) > 0);
      r.root.classList.toggle('locked', !revealed);
      r.levelEl.textContent = owned > 0 ? `Lv ${owned}` : '';
      const ms = nextMilestone(owned);
      const mult = milestoneMult(owned);
      if (owned > 0) {
        const per = (def.baseDmg ?? def.baseDps) * mult;
        const total = per * owned;
        r.milestoneEl.textContent =
          `${def.baseDmg ? '👆' : '🤖'} ${fmt(total)} total${mult > 1 ? ` (×${mult})` : ''}${ms ? ` · ×2 at Lv ${ms}` : ''}`;
      } else {
        r.milestoneEl.textContent = revealed ? `${def.baseDmg ? '👆 +' + fmt(def.baseDmg) + ' per click' : '🤖 +' + fmt(def.baseDps) + '/sec'} per level` : '???';
      }
      r.btn.disabled = !affordable || !revealed;
      r.btn.innerHTML = `${fmtMoney(cost)}<span class="buy-count">buy ×${count}</span>`;
      r.root.classList.toggle('affordable', affordable && revealed);
      prevOwnedOrFirst = owned > 0;
    }
  }

  // perks
  for (const def of PERKS) {
    const r = itemRefs.perks[def.id];
    const owned = !!G.perks[def.id];
    const unlocked = G.highestLevel >= def.unlock;
    r.root.classList.toggle('locked', !unlocked && !owned);
    r.levelEl.textContent = unlocked || owned ? '' : `🔒 Floor ${def.unlock}`;
    if (owned) {
      r.btn.disabled = true;
      r.btn.classList.add('owned');
      r.btn.textContent = '✓ OWNED';
      r.root.classList.remove('affordable');
    } else {
      r.btn.classList.remove('owned');
      r.btn.disabled = !unlocked || G.cash < def.cost;
      r.btn.innerHTML = `${fmtMoney(def.cost)}<span class="buy-count">one-time</span>`;
      r.root.classList.toggle('affordable', unlocked && G.cash >= def.cost);
    }
  }

  // prestige upgrades
  for (const def of PRESTIGE_UPGRADES) {
    const r = itemRefs.prestige[def.id];
    const tier = G.prestigeUp[def.id] || 0;
    const maxed = tier >= def.maxTier;
    r.levelEl.textContent = tier > 0 ? `Tier ${tier}/${def.maxTier}` : '';
    r.descEl.textContent = def.desc(Math.min(tier + 1, def.maxTier));
    if (maxed) {
      r.btn.disabled = true;
      r.btn.classList.add('owned');
      r.btn.textContent = '✓ MAX';
    } else {
      const cost = def.costs[tier];
      r.btn.classList.remove('owned');
      r.btn.disabled = G.certs < cost;
      r.btn.innerHTML = `${cost} 📜<span class="buy-count">certs</span>`;
      r.root.classList.toggle('affordable', G.certs >= cost);
    }
  }

  // prestige hero numbers
  const gain = pendingCerts();
  $('prestige-gain').textContent = `+${fmt(gain)} 📜`;
  const pBtn = document.querySelector('#page-prestige .prestige-btn');
  if (pBtn) {
    pBtn.disabled = gain < 1;
    pBtn.textContent = gain < 1 ? `EARN ${fmtMoney(1e9)} TO QUIT` : 'I QUIT! 🚀';
  }

  // achievements grid
  for (const a of ACHIEVEMENTS) {
    awardRefs[a.id].classList.toggle('earned', !!G.achievements[a.id]);
  }
}

// ============ Per-frame HUD update (throttled by caller) ============

let lastCash = -1;

export function updateHUD() {
  if (G.cash !== lastCash) {
    $('cash-value').textContent = fmtMoney(G.cash);
    lastCash = G.cash;
  }
  $('click-value').textContent = fmt(C.clickDmg);
  $('dps-value').textContent = fmt(C.dps);
  $('income-value').textContent = fmt(C.dps / 7 * C.goldMult);
  $('cert-value').textContent = fmt(G.certs);
  $('cert-bonus').textContent = `+${Math.round(G.totalCerts * 2)}%`;

  // level bar
  const boss = isBossLevel(G.level);
  $('level-label').innerHTML = `Floor ${G.level}${boss ? ' <span class="boss-tag">⚠ BOSS</span>' : ''}${G.farmMode ? ' 🌾' : ''}`;
  $('level-down').disabled = G.level <= 1;
  $('level-up').disabled = G.level >= G.highestLevel;

  const pips = $('level-pips').children;
  $('level-pips').style.display = boss ? 'none' : 'flex';
  if (!boss) {
    for (let i = 0; i < pips.length; i++) pips[i].classList.toggle('done', i < G.kills);
  }

  // boss timer
  const e = G.enemy;
  const timerEl = $('boss-timer');
  if (e && e.isBoss && e.timer !== null) {
    timerEl.classList.remove('hidden');
    const frac = Math.max(0, e.timer / e.maxTimer);
    $('boss-timer-fill').style.width = `${frac * 100}%`;
    $('boss-timer-text').textContent = `${Math.ceil(e.timer)}s`;
  } else {
    timerEl.classList.add('hidden');
  }

  // enemy plate follows the 3D head
  const plate = $('enemy-plate');
  const pos = getEnemyScreenPos();
  if (e && pos.visible) {
    plate.classList.remove('hidden');
    plate.style.left = `${pos.x}px`;
    plate.style.top = `${pos.y - 46}px`;
    $('enemy-name').textContent = e.def.name;
    $('enemy-name').classList.toggle('boss', e.isBoss);
    const frac = Math.max(0, e.hp / e.maxHp);
    const fill = $('enemy-hpfill');
    fill.style.width = `${frac * 100}%`;
    fill.classList.toggle('low', frac < 0.3);
    $('enemy-hptext').textContent = `${fmt(Math.ceil(e.hp))} / ${fmt(e.maxHp)}`;
    // bubble follows too
    const bubble = $('speech-bubble');
    if (!bubble.classList.contains('hidden')) {
      bubble.style.left = `${pos.x + 60}px`;
      bubble.style.top = `${pos.y - 60}px`;
    }
  } else {
    plate.classList.add('hidden');
  }

  refreshShopNumbers();
}

// ============ Speech bubbles ============

export function tickBubbles(dt) {
  const bubble = $('speech-bubble');
  if (bubbleTimer > 0) {
    bubbleTimer -= dt;
    if (bubbleTimer <= 1 && !bubble.classList.contains('fading')) bubble.classList.add('fading');
    if (bubbleTimer <= 0) { bubble.classList.add('hidden'); bubble.classList.remove('fading'); }
  }
  nagTimer -= dt;
  if (nagTimer <= 0 && G.enemy && G.enemy.hp > 0) {
    nagTimer = 7 + Math.random() * 6;
    showBubble(NAG_LINES[Math.floor(Math.random() * NAG_LINES.length)]);
  }
}

function showBubble(text) {
  const bubble = $('speech-bubble');
  bubble.textContent = text;
  const pos = getEnemyScreenPos();
  bubble.style.left = `${pos.x + 60}px`;
  bubble.style.top = `${pos.y - 60}px`;
  bubble.classList.remove('hidden', 'fading');
  bubbleTimer = 3.5;
}

// ============ FX: damage numbers, coins, ripples, stamp ============

export function spawnDamageNumber(text, x, y, crit, dpsTick = false) {
  if (fxLayer.children.length > 60) fxLayer.firstChild.remove();
  const el = document.createElement('div');
  el.className = `dmg-num${crit ? ' crit' : ''}${dpsTick ? ' dps' : ''}`;
  el.textContent = text;
  el.style.left = `${x + (Math.random() - 0.5) * 70}px`;
  el.style.top = `${y + (Math.random() - 0.5) * 30 + 40}px`;
  fxLayer.appendChild(el);
  setTimeout(() => el.remove(), 1200);
}

export function spawnRipple(x, y) {
  const el = document.createElement('div');
  el.className = 'ripple';
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  fxLayer.appendChild(el);
  setTimeout(() => el.remove(), 500);
}

function spawnCoins(x, y, n) {
  const target = $('cash-card').getBoundingClientRect();
  const tx = target.left + target.width / 2;
  const ty = target.top + target.height / 2;
  for (let i = 0; i < n; i++) {
    const el = document.createElement('div');
    el.className = 'coin';
    el.textContent = '💵';
    el.style.left = `${x + (Math.random() - 0.5) * 90}px`;
    el.style.top = `${y + (Math.random() - 0.5) * 60}px`;
    fxLayer.appendChild(el);
    setTimeout(() => {
      el.style.left = `${tx}px`;
      el.style.top = `${ty}px`;
      el.style.opacity = '0.1';
      el.style.transform = 'translate(-50%,-50%) scale(0.4)';
    }, 30 + i * 60);
    setTimeout(() => {
      el.remove();
      const card = $('cash-card');
      card.classList.remove('pop');
      void card.offsetWidth;
      card.classList.add('pop');
    }, 760 + i * 60);
  }
}

function showStamp(x, y) {
  const stamp = $('resolved-stamp');
  stamp.classList.remove('hidden');
  stamp.style.left = `${x}px`;
  stamp.style.top = `${y + 40}px`;
  clearTimeout(showStamp._t);
  showStamp._t = setTimeout(() => stamp.classList.add('hidden'), 800);
}

// ============ Toasts ============

export function toast(icon, title, sub, color = '') {
  const wrap = $('toasts');
  const el = document.createElement('div');
  el.className = `toast ${color}`;
  el.innerHTML = `<span class="t-icon">${icon}</span><div><b>${title}</b><small>${sub}</small></div>`;
  wrap.appendChild(el);
  while (wrap.children.length > 4) wrap.firstChild.remove();
  setTimeout(() => el.classList.add('out'), 3600);
  setTimeout(() => el.remove(), 4100);
}

// ============ Modal / settings ============

function openModal(html) {
  $('modal-content').innerHTML = html;
  $('modal-backdrop').classList.remove('hidden');
}
function closeModal() { $('modal-backdrop').classList.add('hidden'); }

function buildSettings() {
  $('modal-close').addEventListener('click', closeModal);
  $('modal-backdrop').addEventListener('click', (e) => { if (e.target === $('modal-backdrop')) closeModal(); });
  $('settings-btn').addEventListener('click', openSettings);
}

function openSettings() {
  const s = G.stats;
  openModal(`
    <h2>⚙️ Settings & Stats</h2>
    <div class="setting-row"><span>🔊 Sound</span><button class="modal-btn" style="width:auto;margin:0;padding:6px 18px" id="mute-btn">${G.muted ? 'OFF' : 'ON'}</button></div>
    <table class="stats-table">
      <tr><td>Total earned</td><td>${fmtMoney(G.totalEarned)}</td></tr>
      <tr><td>Manual fixes (clicks)</td><td>${fmt(s.clicks)}</td></tr>
      <tr><td>Users resolved</td><td>${fmt(s.killsTotal)}</td></tr>
      <tr><td>Bosses defeated</td><td>${fmt(s.bossKills)}</td></tr>
      <tr><td>Critical fixes</td><td>${fmt(s.critCount)}</td></tr>
      <tr><td>Highest floor</td><td>${G.highestLevel}</td></tr>
      <tr><td>Times quit (prestige)</td><td>${G.prestiges}</td></tr>
      <tr><td>Crit chance / mult</td><td>${Math.round(C.critChance * 100)}% / ×${C.critMult}</td></tr>
      <tr><td>Time played</td><td>${Math.floor(s.playTime / 3600)}h ${Math.floor(s.playTime / 60) % 60}m</td></tr>
    </table>
    <button class="modal-btn" id="export-btn">📤 Export save</button>
    <button class="modal-btn" id="import-btn">📥 Import save</button>
    <button class="modal-btn danger" id="reset-btn">🗑️ Hard reset</button>
  `);
  $('mute-btn').addEventListener('click', () => {
    G.muted = !G.muted;
    $('mute-btn').textContent = G.muted ? 'OFF' : 'ON';
    save();
  });
  $('export-btn').addEventListener('click', () => {
    const code = exportSave();
    navigator.clipboard?.writeText(code).catch(() => {});
    openModal(`<h2>📤 Export</h2><p>Copied to clipboard (also shown below):</p>
      <textarea style="width:100%;height:120px;background:#0a0e1d;color:#9fd8ff;border:1px solid var(--border);border-radius:8px;padding:8px;font-size:10px">${code}</textarea>`);
  });
  $('import-btn').addEventListener('click', () => {
    openModal(`<h2>📥 Import</h2><p>Paste your save code:</p>
      <textarea id="import-area" style="width:100%;height:120px;background:#0a0e1d;color:#9fd8ff;border:1px solid var(--border);border-radius:8px;padding:8px;font-size:10px"></textarea>
      <button class="modal-btn primary" id="import-go">Load</button>`);
    $('import-go').addEventListener('click', () => {
      if (!importSave($('import-area').value)) toast('❌', 'Invalid save code', 'Check the code and try again', 'red');
    });
  });
  $('reset-btn').addEventListener('click', () => {
    openModal(`<h2>🗑️ Hard Reset</h2><p>This wipes EVERYTHING — progress, certs, achievements. There is no undo.</p>
      <button class="modal-btn danger" id="reset-confirm">Yes, format my career</button>
      <button class="modal-btn" id="reset-cancel">Cancel</button>`);
    $('reset-confirm').addEventListener('click', hardReset);
    $('reset-cancel').addEventListener('click', closeModal);
  });
}

function confirmPrestige() {
  const gain = pendingCerts();
  if (gain < 1) return;
  openModal(`
    <h2>🚀 Quit & Go Consulting?</h2>
    <p>You'll hand in your badge, flip your desk (gently), and restart with:</p>
    <div class="big-num">+${fmt(gain)} 📜 certs</div>
    <p>You keep: certifications, prestige upgrades, achievements.<br>
    You lose: cash, gear, staff, perks, current floor.</p>
    <button class="modal-btn primary" id="prestige-go">DO IT. I QUIT! 🎉</button>
    <button class="modal-btn" id="prestige-stay">Actually, I love my job</button>
  `);
  $('prestige-go').addEventListener('click', () => { closeModal(); doPrestige(); });
  $('prestige-stay').addEventListener('click', closeModal);
}

export function showOfflineModal(away, gain) {
  const hrs = Math.floor(away / 3600), mins = Math.floor(away / 60) % 60;
  openModal(`
    <h2>☕ Welcome back!</h2>
    <p>While you were gone (${hrs}h ${mins}m), your team kept grinding the queue:</p>
    <div class="big-num">+${fmtMoney(gain)}</div>
    <button class="modal-btn primary" id="offline-ok">Nice. Back to work!</button>
  `);
  $('offline-ok').addEventListener('click', closeModal);
}

// ============ Event wiring ============

function wireEvents() {
  bus.on('enemyHit', ({ dmg, crit, click }) => {
    if (!click) return;
    const pos = getEnemyScreenPos();
    spawnDamageNumber(fmt(dmg), pos.x, pos.y, crit);
  });

  bus.on('enemyKilled', ({ enemy, gold }) => {
    const pos = getEnemyScreenPos();
    showStamp(pos.x, pos.y);
    spawnDamageNumber(`+${fmtMoney(gold)}`, pos.x, pos.y - 40, true);
    spawnCoins(pos.x, pos.y, enemy.isBoss ? 7 : 3);
    if (enemy.isBoss) toast('👑', `${enemy.def.name} defeated!`, `Floor ${G.level + 1} unlocked`, 'gold');
  });

  bus.on('enemySpawn', (e) => {
    const lines = e.def.lines;
    showBubble(lines[Math.floor(Math.random() * lines.length)]);
    nagTimer = 6 + Math.random() * 4;
    if (e.isBoss) toast('⚠️', `BOSS: ${e.def.name}`, `Resolve before the timer runs out!`, 'red');
  });

  bus.on('bossFailed', () => {
    toast('⏰', 'SLA breached!', 'The boss filed a complaint. Try again or farm a lower floor.', 'red');
  });

  bus.on('achievement', (a) => {
    toast(a.icon, `Achievement: ${a.name}`, `${a.desc} · +2% to everything`, 'gold');
  });

  bus.on('prestige', ({ gain }) => {
    toast('🎓', `You quit in style!`, `+${fmt(gain)} certs earned. New job, who dis?`, 'purple');
    buildPrestigePage(); // rebind hero button refs
    refreshShopNumbers();
  });

  bus.on('levelChange', () => {
    nagTimer = 5;
  });

  // DPS tick numbers (cosmetic, every ~0.4s)
  setInterval(() => {
    if (C.dps > 0 && G.enemy && G.enemy.hp > 0 && !document.hidden) {
      const pos = getEnemyScreenPos();
      if (pos.visible) spawnDamageNumber(fmt(C.dps * 0.4), pos.x, pos.y + 30, false, true);
    }
  }, 400);
}
