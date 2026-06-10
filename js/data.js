// ============ Ctrl+Alt+Defeat — Game Content ============

// ---- Gear: boosts click ("manual fix") damage ----
export const GEAR = [
  { id: 'screwdriver', name: 'Trusty Screwdriver', icon: '🪛', desc: 'The universal IT problem solver.', baseCost: 10, growth: 1.26, baseDmg: 1 },
  { id: 'keyboard', name: 'Mechanical Keyboard', icon: '⌨️', desc: 'Loud enough to intimidate users into compliance.', baseCost: 120, growth: 1.26, baseDmg: 6 },
  { id: 'cabletester', name: 'Cable Tester', icon: '🔌', desc: '"Have you checked if it\'s plugged in?" — now with proof.', baseCost: 1.4e3, growth: 1.27, baseDmg: 42 },
  { id: 'bootusb', name: 'Bootable USB', icon: '💾', desc: 'Every distro known to mankind on one stick.', baseCost: 1.8e4, growth: 1.27, baseDmg: 300 },
  { id: 'adminrights', name: 'Admin Rights', icon: '🔑', desc: 'With great power comes great ticket-closing speed.', baseCost: 2.5e5, growth: 1.28, baseDmg: 2.3e3 },
  { id: 'rootaccess', name: 'Root Access', icon: '🐚', desc: 'sudo make_problem_go_away', baseCost: 4e6, growth: 1.28, baseDmg: 1.9e4 },
  { id: 'quantumdebug', name: 'Quantum Debugger', icon: '⚛️', desc: 'The bug exists and doesn\'t exist until you observe it.', baseCost: 8e7, growth: 1.29, baseDmg: 1.7e5 },
  { id: 'forbiddensudo', name: 'The Forbidden Sudo', icon: '☠️', desc: 'rm -rf problems/ --no-preserve-sanity', baseCost: 1.6e9, growth: 1.30, baseDmg: 1.6e6 },
];

// ---- Staff: passive DPS (auto ticket resolution) ----
export const STAFF = [
  { id: 'intern', name: 'Unpaid Intern', icon: '🧑‍🎓', desc: 'Works for "experience" and leftover pizza.', baseCost: 25, growth: 1.15, baseDps: 1 },
  { id: 'newbie', name: 'Helpdesk Harry', icon: '🎧', desc: 'Reads the script. Sometimes the right one.', baseCost: 300, growth: 1.15, baseDps: 9 },
  { id: 'ticketbot', name: 'Ticket Bot 3000', icon: '🤖', desc: 'Closes tickets as "duplicate". All of them.', baseCost: 3.5e3, growth: 1.15, baseDps: 65 },
  { id: 'sysadmin', name: 'Sysadmin Sandra', icon: '👩‍💻', desc: 'Hasn\'t rebooted her own machine since 2019.', baseCost: 4e4, growth: 1.15, baseDps: 430 },
  { id: 'netninja', name: 'Network Ninja', icon: '🥷', desc: 'You never see him. Packets simply... arrive.', baseCost: 5e5, growth: 1.15, baseDps: 2.9e3 },
  { id: 'printwhisper', name: 'Printer Whisperer', icon: '🖨️', desc: 'Speaks fluent PCL, PostScript and Ancient Rage.', baseCost: 6.5e6, growth: 1.15, baseDps: 2e4 },
  { id: 'secguru', name: 'Security Guru', icon: '🛡️', desc: 'Their password is 64 characters of pure contempt.', baseCost: 8e7, growth: 1.15, baseDps: 1.4e5 },
  { id: 'cloudteam', name: 'Cloud Migration Team', icon: '☁️', desc: 'It\'s just someone else\'s computer, but billable.', baseCost: 1e9, growth: 1.15, baseDps: 1e6 },
  { id: 'aicopilot', name: 'AI Copilot', icon: '✨', desc: 'Hallucinates solutions that somehow work.', baseCost: 1.3e10, growth: 1.15, baseDps: 7.5e6 },
  { id: 'servercluster', name: 'Server Cluster', icon: '🗄️', desc: 'Distributed problem-solving. Distributed blame.', baseCost: 1.8e11, growth: 1.15, baseDps: 5.5e7 },
  { id: 'architect', name: 'The Architect', icon: '🧙', desc: 'Designed the system. Only one who fears it properly.', baseCost: 2.5e12, growth: 1.15, baseDps: 4e8 },
  { id: 'quantumdesk', name: 'Quantum Help Desk', icon: '🌌', desc: 'Resolves tickets before they are submitted.', baseCost: 4e13, growth: 1.15, baseDps: 3.2e9 },
];

// Milestone levels where a gear/staff unit's output doubles
export const MILESTONES = [10, 25, 50, 75, 100, 150, 200, 250, 300, 400, 500, 650, 800, 1000];

export function milestoneMult(level) {
  let m = 1;
  for (const t of MILESTONES) { if (level >= t) m *= 2; else break; }
  return m;
}
export function nextMilestone(level) {
  for (const t of MILESTONES) if (level < t) return t;
  return null;
}

// ---- Perks: one-time research upgrades, unlocked by floor ----
// effect types: critChance(+), critMult(+), clickSynergy(+ % of DPS per click),
//               gold(×), clickMult(×), dpsMult(×), bossTime(+s), global(×)
function tiers(base, list) {
  return list.map((t, i) => ({ ...base, ...t, id: `${base.id}${i + 1}`, tier: i + 1 }));
}
export const PERKS = [
  ...tiers({ id: 'crit', name: 'Crit Protocol', icon: '🎯', effect: 'critChance', desc: '+3% chance a fix is a Critical Fix.' }, [
    { cost: 4e3, unlock: 5, value: 0.03 },
    { cost: 4e5, unlock: 15, value: 0.03 },
    { cost: 4e7, unlock: 30, value: 0.03 },
    { cost: 4e9, unlock: 50, value: 0.03 },
    { cost: 4e11, unlock: 75, value: 0.03 },
  ]),
  ...tiers({ id: 'overclock', name: 'Overclock', icon: '🔥', effect: 'critMult', desc: 'Critical Fixes hit +1× harder.' }, [
    { cost: 2e4, unlock: 8, value: 1 },
    { cost: 2e6, unlock: 20, value: 1 },
    { cost: 2e8, unlock: 38, value: 1 },
    { cost: 2e10, unlock: 60, value: 1 },
    { cost: 2e12, unlock: 90, value: 1 },
  ]),
  ...tiers({ id: 'macro', name: 'Click Macro', icon: '🖱️', effect: 'clickSynergy', desc: 'Each click also deals 1% of your auto fixes/sec.' }, [
    { cost: 5e4, unlock: 10, value: 0.01 },
    { cost: 5e6, unlock: 25, value: 0.01 },
    { cost: 5e8, unlock: 45, value: 0.01 },
    { cost: 5e10, unlock: 70, value: 0.01 },
    { cost: 5e12, unlock: 100, value: 0.01 },
  ]),
  ...tiers({ id: 'invoice', name: 'Invoice Padding', icon: '🧾', effect: 'gold', desc: '+25% budget from resolved users.' }, [
    { cost: 1e4, unlock: 7, value: 0.25 },
    { cost: 1e6, unlock: 18, value: 0.25 },
    { cost: 1e8, unlock: 35, value: 0.25 },
    { cost: 1e10, unlock: 55, value: 0.25 },
  ]),
  ...tiers({ id: 'deadline', name: 'Extended Deadline', icon: '⏳', effect: 'bossTime', desc: '+10 seconds on boss timers.' }, [
    { cost: 8e4, unlock: 12, value: 10 },
    { cost: 8e6, unlock: 28, value: 10 },
    { cost: 8e8, unlock: 48, value: 10 },
  ]),
  ...tiers({ id: 'stickynotes', name: 'Sticky Note Wisdom', icon: '🗒️', effect: 'clickMult', desc: '+50% click damage. The password was under the keyboard all along.' }, [
    { cost: 3e4, unlock: 9, value: 0.5 },
    { cost: 3e6, unlock: 22, value: 0.5 },
    { cost: 3e8, unlock: 42, value: 0.5 },
    { cost: 3e10, unlock: 65, value: 0.5 },
  ]),
  ...tiers({ id: 'standup', name: 'Daily Standup', icon: '🧍', effect: 'dpsMult', desc: '+50% auto fixes/sec. Meetings that are actually 15 minutes.' }, [
    { cost: 6e4, unlock: 11, value: 0.5 },
    { cost: 6e6, unlock: 26, value: 0.5 },
    { cost: 6e8, unlock: 46, value: 0.5 },
    { cost: 6e10, unlock: 68, value: 0.5 },
  ]),
  ...tiers({ id: 'monster', name: 'Energy Drink Fridge', icon: '🥤', effect: 'global', desc: '+25% to EVERYTHING. Your heart rate is a server metric now.' }, [
    { cost: 5e5, unlock: 16, value: 0.25 },
    { cost: 5e7, unlock: 33, value: 0.25 },
    { cost: 5e9, unlock: 58, value: 0.25 },
    { cost: 5e11, unlock: 85, value: 0.25 },
  ]),
];

// ---- Prestige upgrades (bought with Certifications) ----
export const PRESTIGE_UPGRADES = [
  { id: 'retainer', name: 'Retainer Contracts', icon: '🤝', maxTier: 5, effect: 'gold', value: 0.2, costs: [1, 3, 8, 20, 50], desc: t => `+${t * 20}% budget from all sources.` },
  { id: 'musclemem', name: 'Muscle Memory', icon: '💪', maxTier: 5, effect: 'clickMult', value: 0.25, costs: [1, 3, 8, 20, 50], desc: t => `+${t * 25}% click damage, permanently.` },
  { id: 'outsourcing', name: 'Outsourcing Deal', icon: '🌍', maxTier: 5, effect: 'dpsMult', value: 0.25, costs: [2, 5, 12, 30, 75], desc: t => `+${t * 25}% auto fixes/sec, permanently.` },
  { id: 'critins', name: 'Crit Insurance', icon: '🎰', maxTier: 3, effect: 'critChance', value: 0.02, costs: [5, 15, 40], desc: t => `+${t * 2}% crit chance, permanently.` },
  { id: 'headstart', name: 'Reputation Precedes You', icon: '🏃', maxTier: 5, effect: 'startLevel', value: 5, costs: [3, 8, 18, 40, 90], desc: t => `Start each new job at floor ${1 + t * 5}.` },
  { id: 'oldintern', name: 'Intern Loyalty Program', icon: '🍕', maxTier: 4, effect: 'startIntern', value: 15, costs: [2, 6, 15, 35], desc: t => `Unpaid Intern starts at level ${t * 15} after prestige.` },
  { id: 'stapler', name: 'The Golden Stapler', icon: '✨', maxTier: 1, effect: 'global', value: 1.0, costs: [200], desc: () => 'Legendary artifact: ×2 to EVERYTHING. Forever.' },
];

// ---- Enemies (regular IT-support users) ----
// item: prop the character carries; tint: shirt hue preference
export const ENEMIES = [
  {
    name: 'Password Amnesiac', item: 'phone', tint: 0x6c8cff,
    lines: ['I forgot my password again!', 'Is the password "password"?', 'It says caps lock is on... what\'s caps lock?', 'I wrote it on a sticky note but lost the note!'],
  },
  {
    name: 'Printer Rage Pam', item: 'printer', tint: 0xff7b6c,
    lines: ['THE PRINTER IS POSSESSED!', 'It says PC LOAD LETTER?!', 'It only prints blank pages of despair!', 'I hit it. It printed MORE wrong pages!'],
  },
  {
    name: 'Reply-All Randy', item: 'laptop', tint: 0x7bd88f,
    lines: ['I replied-all to the whole company...', 'Can you unsend 4,000 emails?', 'My outbox is... very full.', 'The CEO saw my lunch memes!'],
  },
  {
    name: 'Caps Lock Carl', item: 'keyboard', tint: 0xffd166,
    lines: ['WHY IS EVERYTHING SHOUTING', 'MY KEYBOARD IS BROKEN', 'I AM NOT YELLING. THE COMPUTER IS.', 'HELP. PLEASE. LOUDLY.'],
  },
  {
    name: 'Coffee Spill Kevin', item: 'coffee', tint: 0xb08968,
    lines: ['My keyboard is... moist.', 'It was decaf, if that helps?', 'The laptop made a sizzle sound.', 'Rice will fix it, right? RIGHT?'],
  },
  {
    name: '"Worked Yesterday" Yvonne', item: 'laptop', tint: 0xc77dff,
    lines: ['It worked YESTERDAY!', 'I changed nothing! NOTHING!', 'It just... stopped. By itself.', 'Did YOU change something?'],
  },
  {
    name: 'Update Postponer Pete', item: 'laptop', tint: 0x90e0ef,
    lines: ['I\'ve postponed updates since 2021.', '"Restart later" IS a lifestyle.', 'Why is everything red and blinking?', '247 pending updates is fine, right?'],
  },
  {
    name: 'Mystery Cable Mia', item: 'cable', tint: 0xf48fb1,
    lines: ['I found this cable. What does it do?', 'I unplugged the loud beepy box.', 'There were too many cables, so I removed some.', 'Is "server room" the one with the fans?'],
  },
  {
    name: 'Two Monitors Tom', item: 'monitor', tint: 0x8d99ae,
    lines: ['My mouse escaped to the other screen!', 'The screens are in the wrong order!', 'One monitor is upside down. Don\'t ask.', 'I need a third monitor for my email.'],
  },
  {
    name: 'WiFi Conspiracy Wanda', item: 'phone', tint: 0x80ed99,
    lines: ['The WiFi is slow ON PURPOSE.', 'Full bars but NO INTERNET?!', 'Is the cloud spying on my spreadsheets?', 'I put my router in the fridge to cool down.'],
  },
];

// ---- Bosses (every 5th floor) ----
export const BOSSES = [
  {
    name: 'Karen From Accounting', item: 'phone', tint: 0xe63946, scale: 1.35,
    lines: ['I demand to speak to IT\'s manager!', 'This is going in your performance review!', 'My spreadsheet ate Q3!'],
  },
  {
    name: "The CFO's Windows XP Laptop", item: 'laptop', tint: 0x457b9d, scale: 1.35,
    lines: ['It has 14 toolbars and a virus named Steve.', 'Do NOT migrate my Excel 2003!', 'The startup sound plays backwards now.'],
  },
  {
    name: 'Demo-In-5-Minutes Manager', item: 'monitor', tint: 0xf77f00, scale: 1.35,
    lines: ['The projector shows ONLY blue!', 'The investors are ALREADY HERE!', 'Why is my desktop on the big screen?! DELETE IT!'],
  },
  {
    name: 'Server Room Meltdown', item: 'cable', tint: 0xd62828, scale: 1.5,
    lines: ['Everything is beeping. EVERYTHING.', 'The AC died and so will we all.', 'RAID means it\'s fine, right? ...right?'],
  },
  {
    name: "The CEO's Quick Question", item: 'phone', tint: 0x9d4edd, scale: 1.5,
    lines: ['Quick question: what is a computer?', 'Make my emails... blockchain?', 'I clicked the link. All the links.'],
  },
  {
    name: 'Legacy System Lich', item: 'monitor', tint: 0x2a9d8f, scale: 1.6,
    lines: ['I run on COBOL and spite.', 'My documentation died in 1987.', 'Replace me and payroll dies with me.'],
  },
  {
    name: 'The Printer Overlord', item: 'printer', tint: 0x14213d, scale: 1.6,
    lines: ['I have jammed for 1,000 years.', 'TONER IS A SOCIAL CONSTRUCT.', 'Feed me one (1) virgin ream of A4.'],
  },
];

// Generic nag lines any enemy may say while waiting
export const NAG_LINES = [
  'Is it fixed yet?',
  'Have you tried turning ME off and on?',
  'My nephew is good with computers...',
  'It should just work!',
  'I have a meeting in 5 minutes!',
  'Can you just... make it go?',
  'While you\'re here, my phone also...',
  'I didn\'t click anything! (I clicked everything)',
];

// ---- Achievements: each gives +2% global damage & income ----
export const ACHIEVEMENTS = [
  { id: 'click1', icon: '👆', name: 'First Contact', desc: '100 manual fixes', check: s => s.stats.clicks >= 100 },
  { id: 'click2', icon: '🖱️', name: 'Carpal Tunnel Speedrun', desc: '1,000 manual fixes', check: s => s.stats.clicks >= 1e3 },
  { id: 'click3', icon: '⚡', name: 'The Clicking', desc: '10,000 manual fixes', check: s => s.stats.clicks >= 1e4 },
  { id: 'click4', icon: '🌩️', name: 'Mouse Destroyer', desc: '100,000 manual fixes', check: s => s.stats.clicks >= 1e5 },
  { id: 'kill1', icon: '🎫', name: 'Ticket Taker', desc: 'Resolve 50 users', check: s => s.stats.killsTotal >= 50 },
  { id: 'kill2', icon: '🗂️', name: 'Queue Crusher', desc: 'Resolve 500 users', check: s => s.stats.killsTotal >= 500 },
  { id: 'kill3', icon: '🏭', name: 'Help Desk Machine', desc: 'Resolve 5,000 users', check: s => s.stats.killsTotal >= 5e3 },
  { id: 'kill4', icon: '🌪️', name: 'Inbox Zero', desc: 'Resolve 50,000 users', check: s => s.stats.killsTotal >= 5e4 },
  { id: 'boss1', icon: '😤', name: 'Manager Managed', desc: 'Defeat 5 bosses', check: s => s.stats.bossKills >= 5 },
  { id: 'boss2', icon: '👑', name: 'Escalation Expert', desc: 'Defeat 50 bosses', check: s => s.stats.bossKills >= 50 },
  { id: 'boss3', icon: '🐉', name: 'Karen Slayer', desc: 'Defeat 250 bosses', check: s => s.stats.bossKills >= 250 },
  { id: 'lvl1', icon: '🏢', name: 'Moving Up', desc: 'Reach floor 10', check: s => s.highestLevel >= 10 },
  { id: 'lvl2', icon: '🏙️', name: 'Corner Office', desc: 'Reach floor 25', check: s => s.highestLevel >= 25 },
  { id: 'lvl3', icon: '🚁', name: 'Penthouse IT', desc: 'Reach floor 50', check: s => s.highestLevel >= 50 },
  { id: 'lvl4', icon: '🚀', name: 'Orbital Help Desk', desc: 'Reach floor 100', check: s => s.highestLevel >= 100 },
  { id: 'lvl5', icon: '🌌', name: 'Interdimensional Support', desc: 'Reach floor 200', check: s => s.highestLevel >= 200 },
  { id: 'cash1', icon: '💰', name: 'Budget Approved', desc: 'Earn $10K total', check: s => s.totalEarned >= 1e4 },
  { id: 'cash2', icon: '🏦', name: 'Department Funding', desc: 'Earn $10M total', check: s => s.totalEarned >= 1e7 },
  { id: 'cash3', icon: '💎', name: 'IT Is Profitable?!', desc: 'Earn $10B total', check: s => s.totalEarned >= 1e10 },
  { id: 'cash4', icon: '🪐', name: 'GDP of a Small Nation', desc: 'Earn $100T total', check: s => s.totalEarned >= 1e14 },
  { id: 'crit1', icon: '🎯', name: 'Lucky Patch', desc: 'Land 100 critical fixes', check: s => s.stats.critCount >= 100 },
  { id: 'crit2', icon: '🃏', name: 'Critical Thinker', desc: 'Land 2,500 critical fixes', check: s => s.stats.critCount >= 2500 },
  { id: 'prest1', icon: '🎓', name: 'Certified!', desc: 'Prestige once', check: s => s.prestiges >= 1 },
  { id: 'prest2', icon: '📚', name: 'Serial Job Hopper', desc: 'Prestige 5 times', check: s => s.prestiges >= 5 },
  { id: 'prest3', icon: '🧠', name: 'Alphabet After Name', desc: 'Earn 100 total certs', check: s => s.totalCerts >= 100 },
  { id: 'staff1', icon: '👥', name: 'Real Department', desc: 'Own 100 total staff levels', check: s => Object.values(s.staff).reduce((a, b) => a + b, 0) >= 100 },
  { id: 'staff2', icon: '🏛️', name: 'IT Empire', desc: 'Own 500 total staff levels', check: s => Object.values(s.staff).reduce((a, b) => a + b, 0) >= 500 },
  { id: 'gear1', icon: '🧰', name: 'Toolbelt Tetris', desc: 'Own 100 total gear levels', check: s => Object.values(s.gear).reduce((a, b) => a + b, 0) >= 100 },
];

export const ACHIEVEMENT_BONUS = 0.02; // +2% global each

// ---- Economy curves ----
export function enemyHp(level) {
  return Math.ceil(10 * Math.pow(1.55, level - 1));
}
export function enemyGold(level) {
  return Math.max(1, enemyHp(level) / 7);
}
export const BOSS_HP_MULT = 10;
export const BOSS_GOLD_MULT = 11;
export const BOSS_BASE_TIME = 30;
export const KILLS_PER_LEVEL = 10;
export const BOSS_EVERY = 5;

// Certs gained: sqrt of run earnings past 1e9
export function certsFromEarnings(earned) {
  if (earned < 1e9) return 0;
  return Math.floor(Math.pow(earned / 1e9, 0.5));
}
export const CERT_BONUS = 0.02; // +2% damage & gold per cert

// ---- Number formatting ----
const SUFFIXES = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc', 'UDc', 'DDc'];
export function fmt(n) {
  if (!isFinite(n)) return '∞';
  if (n < 0) return '-' + fmt(-n);
  if (n < 1000) return n < 10 && n % 1 !== 0 ? n.toFixed(1) : Math.floor(n).toString();
  const tier = Math.floor(Math.log10(n) / 3);
  if (tier >= SUFFIXES.length) return n.toExponential(2).replace('+', '');
  const scaled = n / Math.pow(10, tier * 3);
  return (scaled >= 100 ? scaled.toFixed(0) : scaled >= 10 ? scaled.toFixed(1) : scaled.toFixed(2)) + SUFFIXES[tier];
}
export function fmtMoney(n) { return '$' + fmt(n); }
