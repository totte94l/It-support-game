// ============ Bootstrap & main loop ============
import { G, update, clickAttack, load, save, checkAchievements, recalc, bus } from './state.js';
import { initWorld, updateWorld } from './world.js';
import { initUI, updateHUD, tickBubbles, spawnRipple, showOfflineModal, toast } from './ui.js';
import { initAudio } from './audio.js';

const canvas = document.getElementById('game-canvas');

initWorld(canvas);
initUI();
initAudio();

// Load save (returns offline gains if any)
const offline = load();
recalc();
if (offline && offline.gain > 1) {
  showOfflineModal(offline.away, offline.gain);
} else if (!offline) {
  setTimeout(() => {
    toast('🛠️', 'Welcome to the Help Desk', 'Click the users to fix their "problems". Survive. Get rich.', '');
  }, 800);
}

// Restore buy-amount button state from save
document.querySelectorAll('.buy-amt').forEach(b => {
  const amt = b.dataset.amt === 'max' ? 'max' : parseInt(b.dataset.amt, 10);
  b.classList.toggle('active', amt === G.buyAmount);
});

// ---- Input: clicking the 3D view attacks ----
canvas.addEventListener('pointerdown', (e) => {
  clickAttack();
  spawnRipple(e.clientX, e.clientY);
});
// keyboard support: space / enter to fix
window.addEventListener('keydown', (e) => {
  if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat && e.target === document.body) {
    e.preventDefault();
    clickAttack();
  }
});

// ---- Loops ----
let hudAccum = 0;

function frame() {
  const dt = updateWorld();      // renders + returns clamped dt
  update(dt);                    // game logic (dps, timers, spawns)
  tickBubbles(dt);

  hudAccum += dt;
  if (hudAccum >= 0.1) {         // HUD at ~10fps is plenty
    hudAccum = 0;
    updateHUD();
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// achievements check + autosave
setInterval(checkAchievements, 1500);
setInterval(save, 10000);
window.addEventListener('beforeunload', save);
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
