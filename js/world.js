// ============ three.js world: office, characters, animation, FX ============
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { G, bus } from './state.js';

let renderer, scene, camera, composer;
let clock = new THREE.Clock();
let elapsed = 0;

// camera rig
const CAM_BASE = new THREE.Vector3(0, 2.1, 6.8);
const CAM_LOOK = new THREE.Vector3(0.4, 1.35, 0);
let mouseNX = 0, mouseNY = 0;
let shakeAmt = 0;

// enemy actor
const ENEMY_X = 1.55, ENEMY_Z = 0.6, ENTER_X = 8;
let actor = null; // { group, parts, state, t, hitTimer, baseScale, dead }

// dynamic scenery
let serverLeds = [];
let termCanvas, termCtx, termTexture, termTimer = 0;
let monitorGlow;
let dust;
let ceilingLamps = [];

// particles
const MAX_PARTICLES = 280;
const particles = [];
const freeParticles = [];

// ============ Init ============

export function initWorld(canvas) {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0d1124);
  scene.fog = new THREE.Fog(0x0d1124, 14, 30);

  camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.copy(CAM_BASE);
  camera.lookAt(CAM_LOOK);

  buildLights();
  buildOffice();
  buildParticlePool();

  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.45, 0.6, 0.82);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  window.addEventListener('resize', onResize);
  window.addEventListener('pointermove', (e) => {
    mouseNX = (e.clientX / window.innerWidth) * 2 - 1;
    mouseNY = (e.clientY / window.innerHeight) * 2 - 1;
  });

  // game events → visuals
  bus.on('enemySpawn', (e) => spawnActor(e));
  bus.on('enemyHit', ({ dmg, crit, click }) => { if (click) hitActor(crit); });
  bus.on('enemyKilled', ({ enemy }) => killActor(enemy.isBoss));
  bus.on('bossFailed', () => { shakeAmt = Math.max(shakeAmt, 0.25); });
  bus.on('prestige', () => { shakeAmt = 0.4; confettiBurst(new THREE.Vector3(0, 2, 1), 120, true); });
}

function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
}

// ============ Lights ============

function buildLights() {
  scene.add(new THREE.HemisphereLight(0x8899ff, 0x223344, 0.55));

  const sun = new THREE.DirectionalLight(0xbfd4ff, 1.4);
  sun.position.set(-6, 9, 5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -8; sun.shadow.camera.right = 8;
  sun.shadow.camera.top = 8; sun.shadow.camera.bottom = -8;
  sun.shadow.camera.far = 30;
  scene.add(sun);

  const warm = new THREE.PointLight(0xffc98a, 18, 14);
  warm.position.set(2.2, 3.4, 2.2);
  scene.add(warm);

  monitorGlow = new THREE.PointLight(0x55ffaa, 6, 6);
  monitorGlow.position.set(-2.4, 1.4, 1.2);
  scene.add(monitorGlow);
}

// ============ Office environment ============

const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0.05, ...opts });

function box(w, h, d, material, x = 0, y = 0, z = 0, shadow = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  m.receiveShadow = true;
  return m;
}

function textCanvasTexture(lines, { w = 512, h = 384, bg = '#1b2138', fg = '#dfe6ff', font = 'bold 44px sans-serif', pad = 40 } = {}) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const c = cv.getContext('2d');
  c.fillStyle = bg;
  c.fillRect(0, 0, w, h);
  c.strokeStyle = 'rgba(255,255,255,0.25)';
  c.lineWidth = 10;
  c.strokeRect(8, 8, w - 16, h - 16);
  c.fillStyle = fg;
  c.font = font;
  c.textAlign = 'center';
  const lh = (h - pad * 2) / lines.length;
  lines.forEach((ln, i) => c.fillText(ln, w / 2, pad + lh * (i + 0.7)));
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildOffice() {
  // Floor
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(50, 50), mat(0x232842, { roughness: 0.9 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // Floor grid lines for depth
  const grid = new THREE.GridHelper(50, 50, 0x32395c, 0x2a3052);
  grid.position.y = 0.002;
  scene.add(grid);

  // Rug where the user stands
  const rug = new THREE.Mesh(new THREE.CircleGeometry(1.5, 40), mat(0x32395f, { roughness: 1 }));
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(ENEMY_X, 0.005, ENEMY_Z);
  rug.receiveShadow = true;
  scene.add(rug);
  const rugRing = new THREE.Mesh(new THREE.RingGeometry(1.42, 1.5, 40), new THREE.MeshBasicMaterial({ color: 0x6ee7ff, transparent: true, opacity: 0.5 }));
  rugRing.rotation.x = -Math.PI / 2;
  rugRing.position.set(ENEMY_X, 0.01, ENEMY_Z);
  scene.add(rugRing);

  // Back wall
  const wall = box(26, 8, 0.4, mat(0x2b3052), 0, 4, -6, false);
  scene.add(wall);

  // Windows with "city night" glow
  const winMat = new THREE.MeshStandardMaterial({
    color: 0x0a1230, emissive: 0x3a5fd9, emissiveIntensity: 0.55, roughness: 0.4,
  });
  for (let i = -2; i <= 2; i++) {
    const win = box(2.4, 3.2, 0.1, winMat, i * 3.4, 3.4, -5.78, false);
    scene.add(win);
    const frame = box(2.6, 3.4, 0.06, mat(0x1a1f38), i * 3.4, 3.4, -5.82, false);
    scene.add(frame);
  }

  // Posters
  const poster1 = new THREE.Mesh(
    new THREE.PlaneGeometry(2.1, 1.55),
    new THREE.MeshBasicMaterial({ map: textCanvasTexture(['HAVE YOU TRIED', 'TURNING IT', 'OFF AND ON', 'AGAIN?'], { bg: '#27355e', fg: '#9fd8ff' }) })
  );
  poster1.position.set(-5.2, 2.4, -5.74);
  scene.add(poster1);

  const poster2 = new THREE.Mesh(
    new THREE.PlaneGeometry(2.1, 1.55),
    new THREE.MeshBasicMaterial({ map: textCanvasTexture(['KEEP CALM', 'AND', 'CLEAR CACHE'], { bg: '#3a2b58', fg: '#e2c7ff' }) })
  );
  poster2.position.set(5.6, 2.4, -5.74);
  scene.add(poster2);

  buildDesk();
  buildServerRack();
  buildPlants();
  buildCeiling();
  buildDust();
}

function buildDesk() {
  const g = new THREE.Group();
  // desk top + legs
  g.add(box(3.0, 0.12, 1.5, mat(0x8a6a4f, { roughness: 0.6 }), 0, 0.95, 0));
  g.add(box(0.12, 0.95, 0.12, mat(0x3c3f52), -1.35, 0.47, 0.6));
  g.add(box(0.12, 0.95, 0.12, mat(0x3c3f52), 1.35, 0.47, 0.6));
  g.add(box(0.12, 0.95, 0.12, mat(0x3c3f52), -1.35, 0.47, -0.6));
  g.add(box(0.12, 0.95, 0.12, mat(0x3c3f52), 1.35, 0.47, -0.6));

  // monitor with live terminal texture
  termCanvas = document.createElement('canvas');
  termCanvas.width = 256; termCanvas.height = 160;
  termCtx = termCanvas.getContext('2d');
  termTexture = new THREE.CanvasTexture(termCanvas);
  termTexture.colorSpace = THREE.SRGBColorSpace;
  drawTerminal();

  g.add(box(1.5, 0.9, 0.07, mat(0x14161f), 0, 1.65, -0.25)); // monitor body
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(1.38, 0.78),
    new THREE.MeshBasicMaterial({ map: termTexture })
  );
  screen.position.set(0, 1.65, -0.21);
  g.add(screen);
  g.add(box(0.12, 0.35, 0.12, mat(0x14161f), 0, 1.15, -0.3)); // stand
  g.add(box(0.5, 0.04, 0.3, mat(0x14161f), 0, 1.03, -0.3));

  // keyboard + mug + papers
  g.add(box(0.9, 0.04, 0.32, mat(0x474b66), 0, 1.04, 0.3));
  const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.18, 14), mat(0xe85d75));
  mug.position.set(0.95, 1.1, 0.35);
  mug.castShadow = true;
  g.add(mug);
  g.add(box(0.4, 0.05, 0.55, mat(0xd9dbe8, { roughness: 1 }), -0.95, 1.04, 0.3));

  // office chair
  const chair = new THREE.Group();
  chair.add(box(0.65, 0.1, 0.65, mat(0x222639), 0, 0.55, 0));
  chair.add(box(0.65, 0.85, 0.12, mat(0x222639), 0, 1.05, -0.32));
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 8), mat(0x555a75, { metalness: 0.6, roughness: 0.3 }));
  pole.position.y = 0.3;
  chair.add(pole);
  chair.position.set(0.2, 0, 1.1);
  chair.rotation.y = -0.4;
  g.add(chair);

  g.position.set(-2.9, 0, 0.6);
  g.rotation.y = 0.5;
  scene.add(g);
}

const TERM_LINES = [
  '> ping 10.0.0.1 .. OK',
  '> systemctl restart anger',
  '> tail -f /var/log/users',
  'ERROR: user not found',
  'WARN: coffee level low',
  '> sudo fix --everything',
  'rebooting printer [####  ]',
  '> rm -rf node_modules',
  'tickets in queue: 9999+',
  '> apt install patience',
  'kernel: PEBKAC detected',
  '> git blame intern',
];
let termScroll = [];

function drawTerminal() {
  const c = termCtx;
  c.fillStyle = '#04140a';
  c.fillRect(0, 0, 256, 160);
  if (Math.random() < 0.6 || termScroll.length === 0) {
    termScroll.push(TERM_LINES[Math.floor(Math.random() * TERM_LINES.length)]);
    if (termScroll.length > 9) termScroll.shift();
  }
  c.font = '11px monospace';
  termScroll.forEach((ln, i) => {
    c.fillStyle = ln.startsWith('ERROR') ? '#ff6b6b' : ln.startsWith('WARN') ? '#ffd166' : '#54fa9b';
    c.fillText(ln, 8, 20 + i * 15);
  });
  // blinking cursor
  if (Math.floor(elapsed * 2) % 2 === 0) {
    c.fillStyle = '#54fa9b';
    c.fillRect(8, 20 + termScroll.length * 15 - 9, 7, 11);
  }
  termTexture.needsUpdate = true;
}

function buildServerRack() {
  const g = new THREE.Group();
  g.add(box(1.5, 3.4, 1.1, mat(0x191d30, { roughness: 0.5, metalness: 0.3 }), 0, 1.7, 0));
  // unit slots
  for (let i = 0; i < 6; i++) {
    g.add(box(1.3, 0.38, 0.06, mat(0x232a45, { metalness: 0.4, roughness: 0.4 }), 0, 0.5 + i * 0.5, 0.56, false));
    // blinking LEDs
    for (let j = 0; j < 4; j++) {
      const ledMat = new THREE.MeshStandardMaterial({
        color: 0x111111,
        emissive: j % 2 ? 0x22ff88 : 0x33aaff,
        emissiveIntensity: 1.5,
      });
      const led = box(0.05, 0.05, 0.03, ledMat, -0.5 + j * 0.16, 0.5 + i * 0.5, 0.6, false);
      g.add(led);
      serverLeds.push({ mat: ledMat, seed: i * 4 + j });
    }
  }
  g.position.set(4.6, 0, -3.4);
  g.rotation.y = -0.5;
  scene.add(g);

  // a second rack further back
  const g2 = g.clone();
  g2.position.set(6.4, 0, -1.2);
  g2.rotation.y = -0.85;
  scene.add(g2);
}

function buildPlants() {
  const makePlant = (x, z, s = 1) => {
    const g = new THREE.Group();
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.25 * s, 0.18 * s, 0.35 * s, 10), mat(0xb5651d));
    pot.position.y = 0.18 * s;
    pot.castShadow = true;
    g.add(pot);
    for (let i = 0; i < 5; i++) {
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.16 * s, 8, 6), mat(0x3f9e58, { roughness: 1 }));
      leaf.position.set(Math.sin(i * 2.4) * 0.14 * s, 0.5 * s + (i % 3) * 0.14 * s, Math.cos(i * 2.4) * 0.14 * s);
      leaf.scale.y = 1.7;
      leaf.castShadow = true;
      g.add(leaf);
    }
    g.position.set(x, 0, z);
    scene.add(g);
    return g;
  };
  makePlant(-5.4, -4.4, 1.4);
  makePlant(3.1, -4.8, 1.2);
  makePlant(-6.5, 0.5, 1.1);
}

function buildCeiling() {
  for (let i = -1; i <= 1; i++) {
    const lampMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2d8, emissiveIntensity: 1.6 });
    const lamp = box(1.8, 0.08, 0.5, lampMat, i * 4, 5.6, -1.5, false);
    scene.add(lamp);
    // hanging wires
    const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.4, 4), mat(0x11131f));
    wire.position.set(i * 4, 6.3, -1.5);
    scene.add(wire);
    ceilingLamps.push(lampMat);
  }
}

function buildDust() {
  const count = 90;
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 16;
    pos[i * 3 + 1] = Math.random() * 5;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 10;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  dust = new THREE.Points(geo, new THREE.PointsMaterial({
    color: 0x8fa3ff, size: 0.035, transparent: true, opacity: 0.5, sizeAttenuation: true,
  }));
  scene.add(dust);
}

// ============ Character builder ============

const SKIN_TONES = [0xffd5b3, 0xf2b285, 0xc98e62, 0x9c6b43, 0x71492c];
const HAIR_COLORS = [0x2c1e12, 0x4a2f1d, 0x8a5a2b, 0xd9b380, 0x444a55, 0xb8412f, 0x222222];
const PANTS_COLORS = [0x2f3650, 0x3d4466, 0x4f3d2e, 0x333941];

function makeCharacter(def, isBoss) {
  const g = new THREE.Group();
  const parts = {};
  const skin = SKIN_TONES[Math.floor(Math.random() * SKIN_TONES.length)];
  const hair = HAIR_COLORS[Math.floor(Math.random() * HAIR_COLORS.length)];
  const shirt = def.tint ?? 0x6c8cff;
  const pants = PANTS_COLORS[Math.floor(Math.random() * PANTS_COLORS.length)];

  const shirtMat = mat(shirt, { roughness: 0.8 });
  const skinMat = mat(skin, { roughness: 0.7 });
  const pantsMat = mat(pants);

  // legs
  parts.legL = box(0.18, 0.55, 0.2, pantsMat, -0.14, 0.28, 0);
  parts.legR = box(0.18, 0.55, 0.2, pantsMat, 0.14, 0.28, 0);
  g.add(parts.legL, parts.legR);

  // torso
  parts.torso = new THREE.Group();
  const body = box(0.62, 0.78, 0.4, shirtMat, 0, 0, 0);
  body.position.y = 0.39;
  parts.torso.add(body);
  parts.torso.position.y = 0.55;
  g.add(parts.torso);

  // arms (pivots at shoulder)
  const mkArm = (side) => {
    const pivot = new THREE.Group();
    const arm = box(0.16, 0.6, 0.18, shirtMat, 0, -0.26, 0);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), skinMat);
    hand.position.y = -0.56;
    hand.castShadow = true;
    pivot.add(arm, hand);
    pivot.position.set(0.40 * side, 0.72, 0);
    return pivot;
  };
  parts.armL = mkArm(-1);
  parts.armR = mkArm(1);
  parts.torso.add(parts.armL, parts.armR);

  // head
  parts.head = new THREE.Group();
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.30, 16, 12), skinMat);
  skull.castShadow = true;
  parts.head.add(skull);
  // hair cap
  const hairMesh = new THREE.Mesh(new THREE.SphereGeometry(0.31, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2.4), mat(hair, { roughness: 1 }));
  hairMesh.position.y = 0.045;
  if (Math.random() < 0.18) hairMesh.visible = false; // bald is a hairstyle
  parts.head.add(hairMesh);
  // eyes
  const mkEye = (side) => {
    const eg = new THREE.Group();
    const white = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 5), new THREE.MeshBasicMaterial({ color: 0x14161f }));
    pupil.position.z = 0.05;
    eg.add(white, pupil);
    eg.position.set(0.11 * side, 0.05, 0.255);
    return eg;
  };
  parts.head.add(mkEye(-1), mkEye(1));
  // angry eyebrows
  const browMat = new THREE.MeshBasicMaterial({ color: 0x1c1410 });
  const mkBrow = (side) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.025, 0.02), browMat);
    b.position.set(0.11 * side, 0.135, 0.27);
    b.rotation.z = side * 0.35;
    return b;
  };
  parts.browL = mkBrow(-1);
  parts.browR = mkBrow(1);
  parts.head.add(parts.browL, parts.browR);
  parts.head.position.y = 1.72;
  g.add(parts.head);

  // glasses, sometimes
  if (Math.random() < 0.35) {
    const glassMat = new THREE.MeshBasicMaterial({ color: 0x222222 });
    const mkLens = (side) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.012, 6, 14), glassMat);
      ring.position.set(0.11 * side, 0.05, 0.29);
      return ring;
    };
    parts.head.add(mkLens(-1), mkLens(1));
  }

  // boss crown
  if (isBoss) {
    const crown = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.24, 0.18, 8, 1, true),
      new THREE.MeshStandardMaterial({ color: 0xffd700, emissive: 0xaa7700, emissiveIntensity: 0.6, metalness: 0.8, roughness: 0.3, side: THREE.DoubleSide })
    );
    crown.position.y = 0.33;
    parts.head.add(crown);
  }

  // held item
  parts.item = makeItem(def.item);
  if (parts.item) {
    parts.item.position.set(0, 0.45, 0.42);
    parts.torso.add(parts.item);
    // pose arms to hold it
    parts.armL.rotation.x = -1.1;
    parts.armR.rotation.x = -1.1;
  }

  // collect flashable materials
  parts.flashMats = [shirtMat, skinMat, pantsMat];
  return { group: g, parts };
}

function makeItem(type) {
  const g = new THREE.Group();
  switch (type) {
    case 'printer': {
      g.add(box(0.55, 0.3, 0.4, mat(0xd8dce8, { roughness: 0.5 })));
      g.add(box(0.4, 0.05, 0.28, mat(0xffffff), 0, 0.18, 0));
      const jam = box(0.3, 0.02, 0.2, mat(0xffffff), 0, 0.21, 0.12);
      jam.rotation.x = 0.5;
      g.add(jam);
      const light = box(0.05, 0.05, 0.02, new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xff2200, emissiveIntensity: 2 }), 0.2, 0.08, 0.21);
      g.add(light);
      break;
    }
    case 'laptop': {
      g.add(box(0.5, 0.03, 0.35, mat(0x8d93a8, { metalness: 0.5, roughness: 0.4 })));
      const lid = box(0.5, 0.33, 0.03, mat(0x8d93a8, { metalness: 0.5, roughness: 0.4 }), 0, 0.15, -0.17);
      lid.rotation.x = -0.35;
      g.add(lid);
      const bsod = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.27), new THREE.MeshStandardMaterial({ color: 0x1133dd, emissive: 0x1133dd, emissiveIntensity: 0.9 }));
      bsod.position.set(0, 0.15, -0.15);
      bsod.rotation.x = -0.35;
      g.add(bsod);
      break;
    }
    case 'phone': {
      g.add(box(0.16, 0.3, 0.03, mat(0x14161f, { roughness: 0.3 })));
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.26), new THREE.MeshStandardMaterial({ color: 0xff4444, emissive: 0xff3333, emissiveIntensity: 0.8 }));
      scr.position.z = 0.018;
      g.add(scr);
      g.rotation.x = -0.5;
      break;
    }
    case 'keyboard': {
      g.add(box(0.6, 0.04, 0.22, mat(0x474b66)));
      for (let i = 0; i < 4; i++) g.add(box(0.05, 0.03, 0.05, mat(0xa6abc8), -0.2 + i * 0.13, 0.035, 0));
      g.rotation.x = -0.4;
      break;
    }
    case 'coffee': {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.075, 0.22, 12), mat(0xfafafa));
      g.add(cup);
      const splash = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 5), mat(0x6b4226));
      splash.position.set(0.1, 0.14, 0);
      g.add(splash);
      break;
    }
    case 'cable': {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.25, 0, 0), new THREE.Vector3(-0.1, 0.12, 0.05),
        new THREE.Vector3(0.1, -0.05, -0.04), new THREE.Vector3(0.25, 0.1, 0),
      ]);
      const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.025, 6), mat(0xffd166));
      g.add(tube);
      g.add(box(0.08, 0.06, 0.06, mat(0xd8dce8), 0.28, 0.1, 0));
      break;
    }
    case 'monitor': {
      g.add(box(0.55, 0.38, 0.04, mat(0x14161f)));
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.49, 0.32), new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0x555555, emissiveIntensity: 0.4 }));
      scr.position.z = 0.025;
      g.add(scr);
      break;
    }
    default: return null;
  }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}

// ============ Actor lifecycle & animation ============

function disposeActor() {
  if (!actor) return;
  scene.remove(actor.group);
  actor.group.traverse(o => {
    if (o.isMesh) {
      o.geometry.dispose();
      if (Array.isArray(o.material)) o.material.forEach(m => m.dispose());
      else o.material.dispose();
    }
  });
  actor = null;
}

function spawnActor(enemy) {
  disposeActor();
  const { group, parts } = makeCharacter(enemy.def, enemy.isBoss);
  const scale = (enemy.def.scale || 1) * (enemy.isBoss ? 1 : 0.95 + Math.random() * 0.12);
  group.scale.setScalar(scale);
  group.position.set(ENTER_X, 0, ENEMY_Z);
  group.rotation.y = -Math.PI / 2 + 0.35; // face walking direction-ish then turn
  scene.add(group);
  actor = {
    group, parts,
    state: 'enter',
    t: 0,
    hitTimer: 0,
    deathT: 0,
    baseScale: scale,
    walkPhase: Math.random() * 10,
    isBoss: enemy.isBoss,
  };
  if (enemy.isBoss) shakeAmt = Math.max(shakeAmt, 0.2);
}

function hitActor(crit) {
  if (!actor || actor.state === 'die') return;
  actor.hitTimer = crit ? 0.22 : 0.13;
  sparkBurst(headWorldPos().add(new THREE.Vector3(0, -0.5, 0.3)), crit ? 22 : 9, crit);
  if (crit) shakeAmt = Math.max(shakeAmt, 0.12);
}

function killActor(wasBoss) {
  if (!actor) return;
  actor.state = 'die';
  actor.deathT = 0;
  confettiBurst(headWorldPos(), wasBoss ? 80 : 36, wasBoss);
  if (wasBoss) shakeAmt = Math.max(shakeAmt, 0.3);
}

function headWorldPos() {
  if (!actor) return new THREE.Vector3(ENEMY_X, 1.8, ENEMY_Z);
  const v = new THREE.Vector3();
  actor.parts.head.getWorldPosition(v);
  return v;
}

export function getEnemyScreenPos() {
  // head position projected to CSS pixels (for nameplate/bubble/damage numbers)
  const v = headWorldPos();
  v.project(camera);
  return {
    x: (v.x * 0.5 + 0.5) * window.innerWidth,
    y: (-v.y * 0.5 + 0.5) * window.innerHeight,
    visible: !!actor && actor.state !== 'die',
  };
}

function updateActor(dt) {
  if (!actor) return;
  const a = actor;
  a.t += dt;
  const p = a.parts;
  const hpFrac = G.enemy ? G.enemy.hp / G.enemy.maxHp : 1;

  if (a.state === 'enter') {
    const speed = 4.2;
    a.group.position.x -= speed * dt;
    const wp = a.t * 11 + a.walkPhase;
    a.group.position.y = Math.abs(Math.sin(wp)) * 0.08;
    p.legL.rotation.x = Math.sin(wp) * 0.7;
    p.legR.rotation.x = -Math.sin(wp) * 0.7;
    a.group.rotation.y = -Math.PI / 2 + 0.35;
    if (a.group.position.x <= ENEMY_X) {
      a.group.position.x = ENEMY_X;
      a.state = 'idle';
    }
  } else if (a.state === 'idle') {
    // face the camera/player desk
    a.group.rotation.y += ((-0.25) - a.group.rotation.y) * Math.min(1, dt * 6);
    // bouncy idle, angrier (faster) as hp drops
    const agitation = 1 + (1 - hpFrac) * 2.2;
    const bob = Math.sin(a.t * 3.2 * agitation) * 0.035 * agitation;
    a.group.position.y = Math.max(0, bob);
    p.torso.rotation.z = Math.sin(a.t * 2.1 * agitation) * 0.05;
    p.head.rotation.z = Math.sin(a.t * 1.7 * agitation + 1) * 0.08;
    p.head.rotation.y = Math.sin(a.t * 0.9) * 0.2;
    p.legL.rotation.x *= 0.85;
    p.legR.rotation.x *= 0.85;
    // arms: wave item around, more frantic when low hp
    const armWave = Math.sin(a.t * 4 * agitation) * 0.18 * agitation;
    p.armL.rotation.x = -1.1 + armWave * 0.4;
    p.armR.rotation.x = -1.1 - armWave * 0.4;
    p.armR.rotation.z = -0.1 + armWave * 0.2;
    // eyebrows angle down with anger
    const anger = (1 - hpFrac) * 0.5;
    p.browL.rotation.z = 0.35 - anger;
    p.browR.rotation.z = -0.35 + anger;
    p.browL.position.y = 0.135 - anger * 0.05;
    p.browR.position.y = 0.135 - anger * 0.05;
    // occasional stomp jump when very angry
    if (hpFrac < 0.35 && Math.sin(a.t * 7) > 0.97) {
      a.group.position.y += 0.06;
    }
  } else if (a.state === 'die') {
    a.deathT += dt;
    const k = a.deathT / 0.85; // 0..1
    a.group.rotation.y += dt * 9;
    a.group.position.y = Math.sin(Math.min(k, 1) * Math.PI) * 1.2;
    const s = a.baseScale * Math.max(0.001, 1 - k * k);
    a.group.scale.setScalar(s);
    if (k >= 1) disposeActor();
    return;
  }

  // hit flash & knockback
  if (a.hitTimer > 0) {
    a.hitTimer -= dt;
    const f = Math.max(0, a.hitTimer) * 6;
    for (const m of p.flashMats) {
      m.emissive.setRGB(f, f * 0.55, f * 0.4);
    }
    a.group.position.x = ENEMY_X + Math.sin(a.hitTimer * 60) * 0.06 * Math.min(1, f);
    a.group.scale.setScalar(a.baseScale * (1 + Math.max(0, a.hitTimer) * 0.35));
  } else if (a.state === 'idle') {
    for (const m of p.flashMats) m.emissive.setRGB(0, 0, 0);
    a.group.position.x += (ENEMY_X - a.group.position.x) * Math.min(1, dt * 10);
    a.group.scale.setScalar(a.baseScale);
  }
}

// ============ Particles ============

function buildParticlePool() {
  const geo = new THREE.BoxGeometry(0.055, 0.055, 0.055);
  for (let i = 0; i < MAX_PARTICLES; i++) {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff }));
    m.visible = false;
    scene.add(m);
    freeParticles.push(m);
  }
}

function emitParticle(pos, vel, color, life, scale = 1, gravity = -9) {
  const mesh = freeParticles.pop();
  if (!mesh) return;
  mesh.visible = true;
  mesh.position.copy(pos);
  mesh.material.color.setHex(color);
  mesh.scale.setScalar(scale);
  mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
  particles.push({ mesh, vel, life, maxLife: life, gravity, spin: (Math.random() - 0.5) * 12, baseScale: scale });
}

const SPARK_COLORS = [0x6ee7ff, 0xffffff, 0xa78bfa, 0xfff3a0];
const CRIT_COLORS = [0xffd166, 0xffb347, 0xfff3a0, 0xff8866];
const CONFETTI_COLORS = [0x6ee7ff, 0xa78bfa, 0x34d399, 0xfbbf24, 0xf472b6, 0xff8866];

function sparkBurst(pos, n, crit) {
  const colors = crit ? CRIT_COLORS : SPARK_COLORS;
  for (let i = 0; i < n; i++) {
    const dir = new THREE.Vector3((Math.random() - 0.5), Math.random() * 0.8 + 0.2, (Math.random() - 0.3)).normalize();
    emitParticle(
      pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.3, 0.2)),
      dir.multiplyScalar(2 + Math.random() * (crit ? 4 : 2.5)),
      colors[Math.floor(Math.random() * colors.length)],
      0.4 + Math.random() * 0.3,
      crit ? 1.4 : 0.9,
      -7
    );
  }
}

function confettiBurst(pos, n, big) {
  for (let i = 0; i < n; i++) {
    const dir = new THREE.Vector3((Math.random() - 0.5) * 1.4, Math.random() * 1.3 + 0.4, (Math.random() - 0.5) * 0.8).normalize();
    emitParticle(
      pos.clone(),
      dir.multiplyScalar(2.5 + Math.random() * (big ? 5 : 3.5)),
      CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
      0.8 + Math.random() * 0.7,
      big ? 1.6 : 1.1,
      -5.5
    );
  }
}

function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const pt = particles[i];
    pt.life -= dt;
    if (pt.life <= 0 || pt.mesh.position.y < 0.02) {
      pt.mesh.visible = false;
      freeParticles.push(pt.mesh);
      particles.splice(i, 1);
      continue;
    }
    pt.vel.y += pt.gravity * dt;
    pt.mesh.position.addScaledVector(pt.vel, dt);
    pt.mesh.rotation.x += pt.spin * dt;
    pt.mesh.rotation.z += pt.spin * 0.7 * dt;
    const lifeFrac = pt.life / pt.maxLife;
    pt.mesh.scale.setScalar(pt.baseScale * (0.3 + lifeFrac * 0.7));
  }
}

// ============ Frame update ============

export function updateWorld() {
  const dt = Math.min(clock.getDelta(), 0.05);
  elapsed += dt;

  updateActor(dt);
  updateParticles(dt);

  // server LEDs blink
  for (const led of serverLeds) {
    const v = Math.sin(elapsed * (2 + (led.seed % 5)) + led.seed * 1.7);
    led.mat.emissiveIntensity = v > 0 ? 1.8 : 0.15;
  }

  // ceiling lamp flicker, subtle
  for (let i = 0; i < ceilingLamps.length; i++) {
    ceilingLamps[i].emissiveIntensity = 1.55 + Math.sin(elapsed * 13 + i * 9) * 0.06 + (Math.random() < 0.002 ? -0.7 : 0);
  }

  // terminal screen refresh
  termTimer += dt;
  if (termTimer > 0.4) {
    termTimer = 0;
    drawTerminal();
  }
  if (monitorGlow) monitorGlow.intensity = 5 + Math.sin(elapsed * 5.3) * 1.2;

  // dust drift
  if (dust) {
    dust.rotation.y = elapsed * 0.01;
    dust.position.y = Math.sin(elapsed * 0.3) * 0.15;
  }

  // camera: parallax + shake
  shakeAmt = Math.max(0, shakeAmt - dt * 1.1);
  const sx = (Math.random() - 0.5) * shakeAmt * 0.5;
  const sy = (Math.random() - 0.5) * shakeAmt * 0.5;
  camera.position.x += (CAM_BASE.x + mouseNX * 0.45 + sx - camera.position.x) * Math.min(1, dt * 5);
  camera.position.y += (CAM_BASE.y - mouseNY * 0.25 + sy - camera.position.y) * Math.min(1, dt * 5);
  camera.lookAt(CAM_LOOK);

  composer.render();
  return dt;
}
