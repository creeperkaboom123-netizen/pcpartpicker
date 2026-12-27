(function () {
'use strict';

if (!window.THREE) {
  alert('Three.js yüklenemedi. İnternet bağlantınızı kontrol edin.');
  return;
}

var DEG = Math.PI / 180;
function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
function lerp(a, b, t) { return a + (b - a) * t; }
function rand(a, b) { return a + Math.random() * (b - a); }
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function $(id) { return document.getElementById(id); }
function wrapAngle(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }
function gauss() { return (Math.random() + Math.random() + Math.random() - 1.5) / 1.5; }

// ==================== SİLAH TABLOSU ====================
// Yayılma değerleri tan(açı) cinsindendir, tepme değerleri derecedir.
//   sp: [eğilerek, ayakta, koşarken eklenen, havada eklenen], heat: seri ateşte eklenen yayılma, spMax: tavan
//   kick: [dikey, dikey artış, yatay, yatay artış, dikey tavan, yatay tavan]
//   flips: serinin kaçıncı mermisinde yatay yön değişir -> sprey öğrenilebilir
//   fall: her 10 metrede kalan hasar oranı, ap: zırha rağmen geçen oran, pen: delme gücü (metre taş)
var WEAPONS = {
  ak47: { id: 'ak47', cat: 'rifles', slot: 1, name: 'AK-47 Neon Rider', kf: 'AK-47', desc: 'Sert teper · Yakın ve orta mesafede kafaya tek atar', price: 2700, auto: true, rate: 0.100, mag: 30, res: 90, reload: 2.35, dmg: 36, fall: 0.985, ap: 0.78, pen: 0.55, speed: 5.65, sp: [0.0032, 0.0046, 0.050, 0.23], heat: 0.0017, spMax: 0.036, kick: [1.02, 0.115, 0.13, 0.085, 7.4, 3.1], flips: [8, 15, 21, 26], draw: 0.85, reward: 300 },
  m4a1: { id: 'm4a1', cat: 'rifles', slot: 1, name: 'M4A1-S Printstream', kf: 'M4A1-S', desc: 'Susturuculu · Kontrolü kolay', price: 3100, auto: true, rate: 0.092, mag: 30, res: 90, reload: 2.7, dmg: 32, fall: 0.982, ap: 0.72, pen: 0.45, speed: 5.80, sp: [0.0028, 0.0040, 0.046, 0.22], heat: 0.0014, spMax: 0.031, kick: [0.80, 0.090, 0.11, 0.070, 6.2, 2.6], flips: [7, 13, 20, 25], draw: 0.85, silenced: true, reward: 300 },
  famas: { id: 'famas', cat: 'rifles', slot: 1, name: 'Clarion 5.56 (FAMAS)', kf: 'FAMAS', desc: 'Ucuz tüfek · Yüksek atış hızı', price: 2150, auto: true, rate: 0.088, mag: 25, res: 90, reload: 2.9, dmg: 29, fall: 0.978, ap: 0.70, pen: 0.40, speed: 5.95, sp: [0.0042, 0.0058, 0.045, 0.22], heat: 0.0016, spMax: 0.034, kick: [0.76, 0.085, 0.15, 0.085, 5.6, 2.9], flips: [5, 11, 17, 22], draw: 0.85, reward: 300 },
  awp: { id: 'awp', cat: 'rifles', slot: 1, name: 'Magnum Sniper (AWP)', kf: 'AWP', desc: 'Tek vuruş · İki kademe dürbün', price: 4750, auto: false, rate: 1.42, mag: 10, res: 30, reload: 3.3, dmg: 114, fall: 0.995, ap: 0.97, pen: 0.95, speed: 5.25, scopeSpeed: 3.7, sp: [0.0004, 0.0008, 0.10, 0.40], noScope: 0.075, heat: 0, spMax: 0.1, kick: [2.4, 0, 0.35, 0, 4, 1], flips: [], draw: 1.05, scope: [40, 15], bolt: true, reward: 100 },
  scout: { id: 'scout', cat: 'rifles', slot: 1, name: 'Schmidt Scout', kf: 'Scout', desc: 'Hafif sniper · Koşmayı yavaşlatmaz', price: 2000, auto: false, rate: 1.18, mag: 10, res: 60, reload: 2.2, dmg: 76, fall: 0.992, ap: 0.85, pen: 0.55, speed: 6.55, scopeSpeed: 5.6, sp: [0.0006, 0.0012, 0.040, 0.10], noScope: 0.045, heat: 0, spMax: 0.1, kick: [1.7, 0, 0.25, 0, 3, 1], flips: [], draw: 0.9, scope: [40, 15], bolt: true, reward: 300 },
  mp5: { id: 'mp5', cat: 'smg', slot: 1, name: 'K&M Sub-Machine (MP5)', kf: 'MP5', desc: 'Hareketliyken isabetli', price: 1500, auto: true, rate: 0.080, mag: 30, res: 120, reload: 2.45, dmg: 26, fall: 0.935, ap: 0.52, pen: 0.18, speed: 6.25, sp: [0.0068, 0.0088, 0.020, 0.12], heat: 0.0012, spMax: 0.036, kick: [0.52, 0.050, 0.10, 0.055, 4.0, 2.0], flips: [6, 13, 20, 26], draw: 0.75, reward: 600 },
  p90: { id: 'p90', cat: 'smg', slot: 1, name: 'ES C90 (P90)', kf: 'P90', desc: '50 mermi · Çok seri', price: 2350, auto: true, rate: 0.068, mag: 50, res: 100, reload: 3.2, dmg: 23, fall: 0.94, ap: 0.66, pen: 0.20, speed: 6.10, sp: [0.0078, 0.0100, 0.022, 0.13], heat: 0.0011, spMax: 0.040, kick: [0.44, 0.038, 0.12, 0.050, 3.9, 2.3], flips: [8, 17, 27, 38], draw: 0.8, reward: 300 },
  deagle: { id: 'deagle', cat: 'pistols', slot: 2, name: 'Desert Eagle Printstream', kf: 'Deagle', desc: 'Kafaya tek atar · Ağır teper', price: 700, auto: false, rate: 0.235, mag: 7, res: 35, reload: 2.15, dmg: 53, fall: 0.955, ap: 0.80, pen: 0.45, speed: 6.15, sp: [0.0034, 0.0048, 0.060, 0.26], heat: 0.0150, spMax: 0.085, kick: [2.3, 0.35, 0.30, 0.15, 7, 2], flips: [3, 5], draw: 0.8, reward: 300 },
  usps: { id: 'usps', cat: 'pistols', slot: 2, name: 'K&M .45 Tactical (USP)', kf: 'USP', desc: 'Susturuculu CT tabancası', price: 200, auto: false, rate: 0.155, mag: 12, res: 48, reload: 2.15, dmg: 33, fall: 0.94, ap: 0.52, pen: 0.15, speed: 6.30, sp: [0.0036, 0.0048, 0.030, 0.18], heat: 0.0060, spMax: 0.050, kick: [0.95, 0.10, 0.15, 0.06, 4, 1.4], flips: [4, 8], draw: 0.6, silenced: true, reward: 300 },
  glock: { id: 'glock', cat: 'pistols', slot: 2, name: '9x19mm Sidearm (Glock)', kf: 'Glock', desc: '20 mermili T tabancası', price: 200, auto: false, rate: 0.140, mag: 20, res: 80, reload: 2.05, dmg: 26, fall: 0.93, ap: 0.48, pen: 0.13, speed: 6.30, sp: [0.0046, 0.0060, 0.022, 0.15], heat: 0.0050, spMax: 0.048, kick: [0.72, 0.08, 0.15, 0.06, 3.5, 1.4], flips: [5, 10, 15], draw: 0.6, reward: 300 },
  classic_knife: { id: 'classic_knife', cat: 'knives', slot: 3, name: 'Çelik Bıçak', kf: 'Bıçak', desc: 'Sol tık hızlı · Sağ tık ağır', price: 0 },
  karambit: { id: 'karambit', cat: 'knives', slot: 3, name: 'Karambit', kf: 'Karambit', desc: 'Kavisli pençe bıçak', price: 0 },
  bayonet: { id: 'bayonet', cat: 'knives', slot: 3, name: 'M9 Bayonet Emerald', kf: 'Bayonet', desc: 'Zümrüt süngü', price: 0 },
  butterfly: { id: 'butterfly', cat: 'knives', slot: 3, name: 'Butterfly Knife', kf: 'Butterfly', desc: 'Dönen kelebek bıçak', price: 0 },
  he: { id: 'he', cat: 'gear', slot: 4, name: 'El Bombası', kf: 'Bomba', desc: '1.6 sn sonra patlar', price: 300, nade: true },
  flash: { id: 'flash', cat: 'gear', slot: 4, name: 'Flaş Bombası', kf: 'Flaş', desc: 'Bakanı kör eder', price: 200, nade: true },
  smoke: { id: 'smoke', cat: 'gear', slot: 4, name: 'Sis Bombası', kf: 'Sis', desc: 'Görüşü 14 sn kapatır', price: 300, nade: true },
  armor: { id: 'armor', cat: 'gear', slot: 0, name: 'Yelek + Kask', kf: '', desc: 'Zırh 100 · Kafa hasarını azaltır', price: 1000 },
  kit: { id: 'kit', cat: 'gear', slot: 0, name: 'İmha Kiti', kf: '', desc: 'İmha süresi 10 yerine 5 sn (yalnız CT)', price: 200 },
  bomb: { id: 'bomb', cat: '', slot: 5, name: 'C4', kf: 'C4', desc: '', price: 0 }
};
Object.keys(WEAPONS).forEach(function (k) {
  var w = WEAPONS[k];
  if (w.cat === 'knives') { w.knife = true; w.speed = 6.35; w.draw = 0.55; w.rate = 0.42; w.reward = 1500; }
  if (w.nade) { w.speed = 6.35; w.draw = 0.5; w.rate = 0.8; w.reward = 300; }
  if (k === 'bomb') { w.speed = 6.35; w.draw = 0.6; }
});
var HIT_MULT = { head: 4.0, chest: 1.0, stomach: 1.25, arm: 1.0, leg: 0.75 };

var BOT_NAMES = ['Maverick', 'Phoenix', 'Steel', 'Wolf', 'Crusher', 'Viper', 'Ripper', 'Phantom', 'Rock', 'Stone', 'Razor', 'Ace', 'Hawk', 'Titan', 'Kaya', 'Poyraz'];

// react: ilk tepki (sn), err: nişan hatası (derece), track: hata düzelme hızı, turn: rad/sn, hsBias: kafaya nişan oranı
var SKILLS = {
  easy:   { react: 0.62, err: 7.0, track: 1.3, turn: 4.0, hsBias: 0.10, burst: [2, 3], pause: [0.45, 0.85], view: 34, recoil: 0.75 },
  normal: { react: 0.38, err: 4.6, track: 2.4, turn: 6.5, hsBias: 0.28, burst: [3, 5], pause: [0.28, 0.55], view: 50, recoil: 0.50 },
  hard:   { react: 0.23, err: 2.9, track: 4.2, turn: 10.0, hsBias: 0.50, burst: [3, 7], pause: [0.18, 0.36], view: 75, recoil: 0.28 }
};

// ==================== AYARLAR ====================
var cfg = {
  dmMode: 'bomb', team: 'ct', botCount: 10, botSkill: 'normal', duration: 300,
  sens: 1.50, fov: 90, vol: 70, chMode: 'dynamic', chColor: '#4ade80',
  wallhack: false, hitmark: false, mapStyle: 'hq', resMode: '1080x1080_stretch'
};
var CFG_DEF = JSON.parse(JSON.stringify(cfg));
var CFG_KEY = 'dust_fps_cfg_v2';
try {
  var savedCfg = JSON.parse(localStorage.getItem(CFG_KEY) || '{}');
  Object.keys(cfg).forEach(function (k) { if (typeof savedCfg[k] === typeof cfg[k]) cfg[k] = savedCfg[k]; });
  var OK = { dmMode: ['bomb', 'ffa', 'tdm'], team: ['ct', 't'], botCount: [6, 10, 14], botSkill: Object.keys(SKILLS), duration: [180, 300, 600], chMode: ['static', 'dynamic'], mapStyle: ['hq', 'real_glb', 'classic', 'fps'], resMode: ['1080x1080_stretch', '1440x1080_stretch', '1280x960_stretch', '1440x1080_bars', '1080x1080_bars', 'native'] };
  Object.keys(OK).forEach(function (k) { if (OK[k].indexOf(cfg[k]) < 0) cfg[k] = CFG_DEF[k]; });
  cfg.sens = clamp(cfg.sens || 1.5, 0.3, 5); cfg.fov = clamp(cfg.fov || 90, 70, 110); cfg.vol = clamp(cfg.vol || 0, 0, 100); if (!/^#[0-9a-f]{6}$/i.test(cfg.chColor)) cfg.chColor = CFG_DEF.chColor;
  if (WEAPONS[savedCfg.primary] && WEAPONS[savedCfg.primary].slot === 1) cfg.primary = savedCfg.primary;
  if (WEAPONS[savedCfg.pistol] && WEAPONS[savedCfg.pistol].slot === 2) cfg.pistol = savedCfg.pistol;
  if (typeof savedCfg.knife === 'string' && WEAPONS[savedCfg.knife] && WEAPONS[savedCfg.knife].knife) cfg.knife = savedCfg.knife;
} catch (e) {}
function saveCfg() {
  try {
    var o = {}; Object.keys(cfg).forEach(function (k) { o[k] = cfg[k]; });
    o.knife = loadout.knife; o.primary = loadout.primary; o.pistol = loadout.pistol;
    localStorage.setItem(CFG_KEY, JSON.stringify(o));
  } catch (e) {}
}

var loadout = { primary: cfg.primary || 'ak47', pistol: cfg.pistol || 'deagle', knife: cfg.knife || 'bayonet' };
var isScoped = 0; // 0 | 1 | 2 (dürbün kademesi)
var gameState = 'menu'; // 'menu' | 'playing' | 'buy' | 'paused' | 'summary'

// Ses modülü yüklenemezse oyun yine çalışsın
var Snd = {};
['init', 'setVolume', 'setListener', 'shot', 'dryFire', 'reload', 'bolt', 'draw', 'knife', 'hit', 'hurt', 'kill', 'impact', 'whiz', 'shellDrop', 'step', 'land', 'jump', 'bomb', 'round', 'ui'].forEach(function (n) {
  Snd[n] = function () { var A = window.GameAudio; if (A && A[n]) { try { A[n].apply(A, arguments); } catch (e) {} } };
});

// ==================== THREE.JS SCENE & VIEWMODEL ====================
var canvas = document.getElementById('game-canvas');
var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x9ec5df, 1); // Classic bright Dust 2 desert sky
renderer.autoClear = false;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

var scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xd8c39e, 34, 98);

var camera = new THREE.PerspectiveCamera(73.74, window.innerWidth / window.innerHeight, 0.1, 280);
camera.rotation.order = 'YXZ';

var vmScene = new THREE.Scene();
var vmCamera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.02, 10);
vmScene.add(new THREE.HemisphereLight(0xfffbeb, 0x3f372b, 0.95));
var vmLight = new THREE.DirectionalLight(0xffffff, 0.85);
vmLight.position.set(1.5, 2.6, 2.2);
vmScene.add(vmLight);
var vmFill = new THREE.DirectionalLight(0xfff2d6, 0.45);
vmFill.position.set(-1.8, 0.9, 1.4);
vmScene.add(vmFill);
var vmRoot = new THREE.Group();
vmScene.add(vmRoot);

var RES_PRESETS = {
  '1080x1080_stretch': { w: 1080, h: 1080, aspect: 1.0, stretch: true },
  '1440x1080_stretch': { w: 1440, h: 1080, aspect: 4 / 3, stretch: true },
  '1280x960_stretch':  { w: 1280, h: 960,  aspect: 4 / 3, stretch: true },
  '1440x1080_bars':    { w: 1440, h: 1080, aspect: 4 / 3, stretch: false },
  '1080x1080_bars':    { w: 1080, h: 1080, aspect: 1.0, stretch: false },
  'native':            { w: 0, h: 0, aspect: 0, stretch: true }
};

function getViewportRect() {
  var winW = window.innerWidth, winH = window.innerHeight;
  var p = RES_PRESETS[cfg.resMode] || RES_PRESETS['1080x1080_stretch'];
  if (!p.stretch && p.aspect > 0) {
    var bh = winH;
    var bw = Math.round(bh * p.aspect);
    if (bw > winW) { bw = winW; bh = Math.round(bw / p.aspect); }
    return {
      renderW: p.w, renderH: p.h,
      aspect: p.aspect,
      left: Math.round((winW - bw) / 2),
      top: Math.round((winH - bh) / 2),
      cssW: bw, cssH: bh
    };
  }
  var rw = p.w > 0 ? p.w : winW;
  var rh = p.h > 0 ? p.h : winH;
  var asp = p.aspect > 0 ? p.aspect : (winW / Math.max(1, winH));
  return {
    renderW: rw, renderH: rh,
    aspect: asp,
    left: 0, top: 0,
    cssW: winW, cssH: winH
  };
}

function applyFov() {
  var vp = getViewportRect();
  renderer.setSize(vp.renderW, vp.renderH, false);

  ['game-canvas', 'esp-canvas', 'hud', 'scope-overlay', 'flash-overlay'].forEach(function (id) {
    var el = document.getElementById(id);
    if (!el) return;
    el.style.left = vp.left + 'px';
    el.style.top = vp.top + 'px';
    el.style.width = vp.cssW + 'px';
    el.style.height = vp.cssH + 'px';
  });

  var wsc = isScoped ? (curWeapon() || {}).scope : null;
  var f = wsc ? wsc[isScoped - 1] : cfg.fov;
  var rad43 = (f * Math.PI) / 180;
  var vFovRad = 2 * Math.atan(Math.tan(rad43 / 2) * 0.75);
  camera.fov = (vFovRad * 180) / Math.PI;
  camera.aspect = vp.aspect;
  camera.updateProjectionMatrix();
  vmCamera.aspect = vp.aspect;
  vmCamera.updateProjectionMatrix();
}
window.addEventListener('resize', applyFov);

// Lighting (Sunlit Dust 2 desert warmth + soft shadows in HQ mode)
scene.add(new THREE.HemisphereLight(0xfff4d6, 0x7a6544, 0.66));
var sun = new THREE.DirectionalLight(0xfff1c9, 0.80);
sun.position.set(32, 52, 24);
sun.castShadow = true;
sun.shadow.mapSize.width = 2048;
sun.shadow.mapSize.height = 2048;
sun.shadow.camera.near = 6;
sun.shadow.camera.far = 145;
sun.shadow.camera.left = -58;
sun.shadow.camera.right = 58;
sun.shadow.camera.top = 58;
sun.shadow.camera.bottom = -58;
sun.shadow.bias = -0.0006;
scene.add(sun);

// Seamless 360 Spherical Desert Mountain Skybox (GoldSrc Dust 2 style — zero seams, zero rim)
var skyGroup = new THREE.Group();
function makeSkySphereTex() {
  var W = 2048, H = 512;
  var c = document.createElement('canvas'); c.width = W; c.height = H;
  var ctx = c.getContext('2d');

  // Smooth overhead zenith -> horizon gradient
  var skyG = ctx.createLinearGradient(0, 0, 0, H);
  skyG.addColorStop(0.00, '#7292b0');
  skyG.addColorStop(0.24, '#92adc4');
  skyG.addColorStop(0.44, '#c4cfd6');
  skyG.addColorStop(0.56, '#dcd0bc');
  skyG.addColorStop(0.75, '#bfa57f');
  skyG.addColorStop(1.00, '#967e5e');
  ctx.fillStyle = skyG; ctx.fillRect(0, 0, W, H);

  // Wrapping soft feathered desert clouds (zero hard oval edges, zero seam)
  for (var cl = 0; cl < 28; cl++) {
    var cx = (cl * 173) % W;
    var cy = 110 + (cl * 29) % 100;
    var rx = 110 + (cl % 4) * 45;
    var ry = 26 + (cl % 3) * 10;
    [-W, 0, W].forEach(function (ox) {
      ctx.save();
      ctx.translate(cx + ox, cy);
      ctx.scale(1, ry / rx);
      var cg = ctx.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx);
      cg.addColorStop(0, 'rgba(255,248,236,0.28)');
      cg.addColorStop(0.55, 'rgba(255,246,232,0.12)');
      cg.addColorStop(1, 'rgba(255,246,232,0)');
      ctx.fillStyle = cg;
      ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });
  }

  // Helper for 100% 2*PI-periodic jagged desert ridge (guarantees zero seam at x=0/W)
  function drawRidge(baseY, amp1, amp2, amp3, topCol, botCol, step) {
    var rg = ctx.createLinearGradient(0, baseY - amp1 - amp2, 0, 380);
    rg.addColorStop(0, topCol);
    rg.addColorStop(1, botCol);
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (var x = 0; x <= W; x += step) {
      var a = (x / W) * Math.PI * 2;
      var ridgeY = baseY
        + Math.sin(a * 2 + 0.5) * amp1
        + Math.cos(a * 5 + 1.2) * amp2
        + Math.sin(a * 11 + 2.7) * amp3
        + Math.cos(a * 19 + 0.3) * (amp3 * 0.45);
      ctx.lineTo(x, ridgeY);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
  }

  // Far misty mountain peaks -> Mid ochre cliffs -> Near rocky ridge
  drawRidge(206, 22, 14, 7, '#a89b8d', '#cabca9', 6);
  drawRidge(226, 18, 12, 7, '#94826d', '#c3af92', 6);
  drawRidge(246, 14, 10, 5, '#826f58', '#b69c77', 6);

  // Soft horizon haze blend covering mountain bases into desert sand
  var hazeG = ctx.createLinearGradient(0, 245, 0, 345);
  hazeG.addColorStop(0, 'rgba(220,204,178,0)');
  hazeG.addColorStop(0.5, 'rgba(218,200,172,0.38)');
  hazeG.addColorStop(1, 'rgba(186,160,124,0.92)');
  ctx.fillStyle = hazeG;
  ctx.fillRect(0, 245, W, 100);

  var t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

var skyDome = new THREE.Mesh(
  new THREE.SphereGeometry(170, 48, 28),
  new THREE.MeshBasicMaterial({ map: makeSkySphereTex(), side: THREE.BackSide, depthWrite: false, fog: false })
);
skyDome.renderOrder = -10;
skyGroup.add(skyDome);

var sunDir = sun.position.clone().normalize().multiplyScalar(152);
var sunHalo = new THREE.Mesh(
  new THREE.CircleGeometry(14, 28),
  new THREE.MeshBasicMaterial({ color: 0xfff3c4, transparent: true, opacity: 0.32, depthWrite: false, fog: false })
);
sunHalo.position.copy(sunDir);
sunHalo.lookAt(0, 0, 0);
skyGroup.add(sunHalo);

var sunDisc = new THREE.Mesh(
  new THREE.CircleGeometry(4.8, 24),
  new THREE.MeshBasicMaterial({ color: 0xfffbe6, depthWrite: false, fog: false })
);
sunDisc.position.copy(sunDir).multiplyScalar(0.99);
sunDisc.lookAt(0, 0, 0);
skyGroup.add(sunDisc);
scene.add(skyGroup);

// ==================== PROCEDURAL DUST 2 TEXTURES ====================
function makeTex(w, h, fn, repX, repY) {
  var c = document.createElement('canvas'); c.width = w; c.height = h;
  fn(c.getContext('2d'), w, h);
  var tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
  if (repX || repY) tex.repeat.set(repX || 1, repY || 1);
  return tex;
}

function paintCobbleGround(ctx, w, h) {
  ctx.fillStyle = '#8b7454'; ctx.fillRect(0, 0, w, h);
  var tones = ['#b59c77', '#a38b69', '#8f7b5e', '#bca27b', '#988365', '#ad9470'];
  var rows = 14, cols = 12;
  var rh = h / rows, cw = w / cols;
  for (var r = -1; r <= rows; r++) {
    var off = (r % 2 === 0) ? 0 : cw * 0.44;
    for (var c = -1; c <= cols; c++) {
      var seed = (r * 37 + c * 73 + 999);
      var bx = c * cw + off + ((seed % 7) - 3);
      var by = r * rh + (((seed * 3) % 7) - 3);
      var sw = cw - 5, sh = rh - 5;
      ctx.beginPath();
      ctx.moveTo(bx + 4 + (seed % 4), by + 2);
      ctx.lineTo(bx + sw * 0.6, by + ((seed * 5) % 4));
      ctx.lineTo(bx + sw - ((seed * 2) % 4), by + 5);
      ctx.lineTo(bx + sw - 2, by + sh - 5 - (seed % 3));
      ctx.lineTo(bx + sw * 0.4, by + sh - ((seed * 7) % 4));
      ctx.lineTo(bx + 2, by + sh - 6);
      ctx.closePath();
      ctx.fillStyle = tones[Math.abs(seed) % tones.length];
      ctx.fill();
      ctx.strokeStyle = 'rgba(54,42,28,0.48)';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
  }
  for (var sd = 0; sd < 22; sd++) {
    var gx = (sd * 113) % w, gy = (sd * 179) % h;
    var grd = ctx.createRadialGradient(gx, gy, 8, gx, gy, 95);
    grd.addColorStop(0, 'rgba(214,182,134,0.46)');
    grd.addColorStop(1, 'rgba(214,182,134,0)');
    ctx.fillStyle = grd; ctx.fillRect(0, 0, w, h);
  }
  for (var g = 0; g < 2600; g++) {
    ctx.fillStyle = (g % 2 === 0) ? 'rgba(62,48,32,0.14)' : 'rgba(242,226,194,0.14)';
    ctx.fillRect((g * 79) % w, (g * 163) % h, 2, 2);
  }
}
var sandGroundTex = makeTex(512, 512, paintCobbleGround, 18, 18);
var sandRampTex = makeTex(512, 512, paintCobbleGround, 2.2, 2.2);

// Detailed Sandstone Masonry + Carved CS 1.6 Cornice Border ONLY at top (repeatY = 1)
var sandstoneWallTex = makeTex(512, 512, function (ctx, w, h) {
  ctx.fillStyle = '#cbb082'; ctx.fillRect(0, 0, w, h);
  var stoneTones = ['#d5bc90', '#c7ab7e', '#bda072', '#cfb486', '#c2a577'];
  var rowH = 42, colW = 85;
  for (var r = 1; r < 12; r++) {
    var y = r * rowH;
    var off = (r % 2 === 0) ? 0 : 42;
    for (var c = -1; c <= 7; c++) {
      var x = c * colW + off;
      ctx.fillStyle = stoneTones[(r * 3 + c * 5 + 14) % stoneTones.length];
      ctx.fillRect(x + 2, y + 2, colW - 4, rowH - 4);
      ctx.fillStyle = 'rgba(255,244,218,0.16)';
      ctx.fillRect(x + 3, y + 3, colW - 6, 3);
      ctx.fillStyle = 'rgba(84,64,40,0.22)';
      ctx.fillRect(x + 2, y + rowH - 4, colW - 4, 2);
    }
  }
  for (var i = 0; i < 2400; i++) {
    ctx.fillStyle = (i % 2 === 0) ? 'rgba(90,70,44,0.13)' : 'rgba(245,232,204,0.13)';
    ctx.fillRect((i * 89) % w, (i * 149) % h, 3, 3);
  }
  // Carved cornice frieze ONLY at top of walls
  ctx.fillStyle = '#9b8159'; ctx.fillRect(0, 0, w, 24);
  ctx.fillStyle = '#e0caa0'; ctx.fillRect(0, 24, w, 5);
  ctx.fillStyle = '#70593b'; ctx.fillRect(0, 29, w, 3);
  for (var fx = 6; fx < w; fx += 24) {
    ctx.fillStyle = '#735c3e'; ctx.fillRect(fx, 5, 11, 14);
  }
  // Weathered dusty base gradient
  var baseGrd = ctx.createLinearGradient(0, h - 75, 0, h);
  baseGrd.addColorStop(0, 'rgba(92,72,46,0)');
  baseGrd.addColorStop(1, 'rgba(92,72,46,0.38)');
  ctx.fillStyle = baseGrd; ctx.fillRect(0, h - 75, w, 75);
}, 4, 1);

// Classic Arched Wooden Double Door Texture
var woodDoorTex = makeTex(256, 256, function (ctx, w, h) {
  ctx.fillStyle = '#674428'; ctx.fillRect(0, 0, w, h);
  for (var x = 0; x < w; x += 28) {
    ctx.fillStyle = (x % 56 === 0) ? '#734d2e' : '#5e3c22';
    ctx.fillRect(x, 0, 25, h);
    ctx.fillStyle = '#331f10';
    ctx.fillRect(x + 25, 0, 3, h);
  }
  ctx.fillStyle = '#2b3036';
  ctx.fillRect(0, 48, w, 16); ctx.fillRect(0, h - 68, w, 16);
  // Brass pull ring
  ctx.strokeStyle = '#c89b3c'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(w * 0.5, h * 0.55, 13, 0, Math.PI * 2); ctx.stroke();
}, 1, 1);

// Iconic CS 1.6 Olive Steel Crate with Yellow-Black Hazard Stripe!
var crateGreenTex = makeTex(256, 256, function (ctx, w, h) {
  ctx.fillStyle = '#5c6c4d'; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#323c28'; ctx.lineWidth = 10; ctx.strokeRect(5, 5, w - 10, h - 10);
  // Vertical ribs & latch plate
  ctx.fillStyle = '#47563a';
  ctx.fillRect(36, 12, 16, h - 58); ctx.fillRect(w - 52, 12, 16, h - 58);
  ctx.fillRect(w * 0.5 - 12, 18, 24, 34);
  ctx.fillStyle = '#738562';
  ctx.fillRect(38, 14, 4, h - 62); ctx.fillRect(w - 50, 14, 4, h - 62);
  // Rivet dots
  ctx.fillStyle = '#252c1d';
  for (var ry = 24; ry < h - 58; ry += 32) {
    ctx.fillRect(16, ry, 5, 5); ctx.fillRect(w - 21, ry, 5, 5);
  }
  // Signature CS 1.6 diagonal yellow-and-black hazard stripe along bottom!
  ctx.save();
  ctx.beginPath(); ctx.rect(8, h - 40, w - 16, 30); ctx.clip();
  ctx.fillStyle = '#d4a017'; ctx.fillRect(8, h - 40, w - 16, 30);
  ctx.fillStyle = '#18181b';
  for (var hx = -40; hx < w + 40; hx += 28) {
    ctx.beginPath();
    ctx.moveTo(hx, h - 10); ctx.lineTo(hx + 14, h - 10);
    ctx.lineTo(hx + 30, h - 40); ctx.lineTo(hx + 16, h - 40);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = '#242b1c'; ctx.lineWidth = 3; ctx.strokeRect(8, h - 40, w - 16, 30);
}, 1, 1);

// Detailed Timber Crate with Cross Braces
var crateWoodTex = makeTex(256, 256, function (ctx, w, h) {
  ctx.fillStyle = '#997042'; ctx.fillRect(0, 0, w, h);
  for (var py = 0; py < h; py += 32) {
    ctx.fillStyle = (py % 64 === 0) ? '#a37848' : '#8d663b';
    ctx.fillRect(0, py, w, 30);
    ctx.fillStyle = '#583c1f'; ctx.fillRect(0, py + 30, w, 2);
  }
  ctx.strokeStyle = '#624322'; ctx.lineWidth = 18; ctx.strokeRect(9, 9, w - 18, h - 18);
  ctx.lineWidth = 14;
  ctx.beginPath(); ctx.moveTo(14, 14); ctx.lineTo(w - 14, h - 14); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(w - 14, 14); ctx.lineTo(14, h - 14); ctx.stroke();
  ctx.strokeStyle = '#b48956'; ctx.lineWidth = 2; ctx.strokeRect(18, 18, w - 36, h - 36);
}, 1, 1);

var gooseGraffitiTex = makeTex(256, 256, function (ctx, w, h) {
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(38, 30, 22, 0.72)';
  ctx.font = 'bold 46px Impact, sans-serif';
  ctx.fillText('L33T', 46, 78);
  ctx.fillText('KR3W', 62, 128);
  ctx.fillStyle = 'rgba(22, 138, 52, 0.85)';
  ctx.font = 'italic bold 52px Georgia, serif';
  ctx.fillText('Goose', 34, 186);
}, 1, 1);

var archWinTex = makeTex(128, 128, function (ctx, w, h) {
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#5c4b39';
  ctx.beginPath(); ctx.arc(w / 2, 52, 46, Math.PI, 0); ctx.lineTo(w - 18, h - 6); ctx.lineTo(18, h - 6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#6e5c48';
  ctx.beginPath(); ctx.arc(w / 2, 54, 38, Math.PI, 0); ctx.lineTo(w - 26, h - 12); ctx.lineTo(26, h - 12); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#3f3225'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(w / 2, 18); ctx.lineTo(w / 2, h - 12); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(26, 68); ctx.lineTo(w - 26, 68); ctx.stroke();
  ctx.fillStyle = '#47392b'; ctx.fillRect(10, h - 14, w - 20, 10);
}, 1, 1);

var redBombXTex = makeTex(128, 128, function (ctx, w, h) {
  ctx.clearRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(185, 22, 22, 0.9)';
  ctx.lineWidth = 18; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(22, 22); ctx.lineTo(w - 22, h - 22); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(w - 22, 22); ctx.lineTo(22, h - 22); ctx.stroke();
}, 1, 1);

function makeSiteStencilTex(letter) {
  return makeTex(256, 256, function (ctx, w, h) {
    ctx.fillStyle = '#bfa678'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#991b1b'; ctx.lineWidth = 10; ctx.strokeRect(18, 18, w - 36, h - 36);
    ctx.fillStyle = '#991b1b'; ctx.font = '900 140px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(letter, w / 2, h / 2 + 8);
  }, 1, 1);
}

// ==================== BUILD DE_DUST2 MAP & COLLIDERS ====================
var mapGroup = new THREE.Group();
scene.add(mapGroup);
var worldColliders = []; // { minX, maxX, minZ, maxZ, minY, maxY, isWall }


var groundMatTex = new THREE.MeshStandardMaterial({ map: sandGroundTex, bumpMap: sandGroundTex, bumpScale: 0.055, roughness: 0.90 });
var rampMatTex = new THREE.MeshStandardMaterial({ map: sandRampTex, bumpMap: sandRampTex, bumpScale: 0.055, roughness: 0.90 });
var wallMatTex = new THREE.MeshStandardMaterial({ map: sandstoneWallTex, bumpMap: sandstoneWallTex, bumpScale: 0.035, roughness: 0.87 });
var doorMatTex = new THREE.MeshStandardMaterial({ map: woodDoorTex, roughness: 0.80 });
var cGreenMatTex = new THREE.MeshStandardMaterial({ map: crateGreenTex, bumpMap: crateGreenTex, bumpScale: 0.025, roughness: 0.72, metalness: 0.12 });
var cWoodMatTex = new THREE.MeshStandardMaterial({ map: crateWoodTex, bumpMap: crateWoodTex, bumpScale: 0.03, roughness: 0.82 });
var darkStoneMatTex = new THREE.MeshStandardMaterial({ map: sandstoneWallTex, color: 0x8f7a58, roughness: 0.90 });

// FPS Boost (Textureless Flat/Lambert Dust 2 Materials — max visibility + max FPS)
var groundMatFps = new THREE.MeshLambertMaterial({ color: 0xc9b38b });
var wallMatFps = new THREE.MeshLambertMaterial({ color: 0xddd0b0 });
var doorMatFps = new THREE.MeshLambertMaterial({ color: 0x674325 });
var cGreenMatFps = new THREE.MeshLambertMaterial({ color: 0x526442 });
var cWoodMatFps = new THREE.MeshLambertMaterial({ color: 0xa2794b });
var darkStoneMatFps = new THREE.MeshLambertMaterial({ color: 0x917c5a });

var mapTypedMeshes = [];
var decorGroup = new THREE.Group();
mapGroup.add(decorGroup);
var ramps = [];
var dust2GlbGroup = new THREE.Group();
dust2GlbGroup.visible = false;
scene.add(dust2GlbGroup);
var dust2GlbLoaded = false;
var dust2GlbLoading = false;

var floor = new THREE.Mesh(new THREE.PlaneGeometry(104, 114), groundMatFps);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
mapGroup.add(floor);
mapTypedMeshes.push({ mesh: floor, kind: 'ground' });

function addRamp(x0, x1, zBack, zFront, yBack, yFront, kind) {
  ramps.push({ minX: x0, maxX: x1, minZ: zBack, maxZ: zFront, yBack: yBack, yFront: yFront });
  var w = x1 - x0;
  var dz = zFront - zBack;
  var dy = yBack - yFront;
  var len = Math.hypot(dz, dy);
  var slopeAng = Math.atan2(dy, dz);
  var mesh = new THREE.Mesh(new THREE.BoxGeometry(w, 0.22, len), groundMatFps);
  mesh.position.set((x0 + x1) * 0.5, (yBack + yFront) * 0.5 - 0.10, (zBack + zFront) * 0.5);
  mesh.rotation.x = slopeAng;
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  mapGroup.add(mesh);
  mapTypedMeshes.push({ mesh: mesh, kind: kind || 'ramp' });
  // Solid stone support curbs along ramp edges so ramps look anchored to desert stone
  [x0 + 0.22, x1 - 0.22].forEach(function (cx) {
    var curb = new THREE.Mesh(new THREE.BoxGeometry(0.45, yBack * 0.52, dz * 0.52), wallMatFps);
    curb.position.set(cx, yBack * 0.26, zBack + dz * 0.26);
    curb.castShadow = true; curb.receiveShadow = true;
    mapGroup.add(curb);
    mapTypedMeshes.push({ mesh: curb, kind: 'wall' });
  });
  return mesh;
}

function addBlock(x, z, w, h, d, kind, yBottom) {
  var yb = yBottom || 0;
  var k = kind || 'wall';
  var mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMatFps);
  mesh.position.set(x, yb + h / 2, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mapGroup.add(mesh);
  
  mapTypedMeshes.push({ mesh: mesh, kind: k });
  worldColliders.push({
    minX: x - w / 2, maxX: x + w / 2,
    minZ: z - d / 2, maxZ: z + d / 2,
    minY: yb, maxY: yb + h,
    w: w, d: d, h: h,
    kind: (k === 'door' || k === 'cWood') ? 'wood' : (k === 'cGreen' ? 'metal' : 'stone')
  });
  return mesh;
}

var wallMat = 'wall', doorMat = 'door', cGreenMat = 'cGreen', cWoodMat = 'cWood', darkStoneMat = 'dark';

// ==================== HARİTA MODU + ÇARPIŞMA DÜNYASI ====================
// Her harita modu: { world, nav, bounds, tSpawn, ctSpawn, sites }
var MAPS = {
  box: {
    bounds: { minX: -46, maxX: 46, minZ: -52, maxZ: 52 },
    tSpawn: { x: 0, z: 44, rx: 13, rz: 5, yaw: 0 }, ctSpawn: { x: 1, z: -44, rx: 14, rz: 4.5, yaw: Math.PI },
    sites: { A: { x: 30, y: 1.15, z: -41, r: 6.5 }, B: { x: -34, y: 0, z: -39, r: 6.5 } }, world: null, nav: null
  },
  glb: {
    bounds: { minX: -56, maxX: 56, minZ: -66.4, maxZ: 66.4 }, scale: 1.4539786, pos: [8, 0, 28],
    tSpawn: { x: -28.1, y: 3.2, z: 41.9, rx: 4, rz: 4, yaw: 0 }, ctSpawn: { x: -8.9, y: -3.06, z: -30.7, rx: 4, rz: 4, yaw: Math.PI },
    sites: { A: { x: 37.3, y: 2.4, z: -33.7, r: 6 }, B: { x: -32.9, y: 0, z: -37.9, r: 6 } }, world: null, nav: null
  }
};
// Etkin harita yalnızca maç dışındayken değişir; maç sürerken yapılan seçim sonraki maça kalır
var activeMap = 'box', pendingStart = false;
function wantedMap() { return (cfg.mapStyle === 'real_glb' && dust2GlbLoaded) ? 'glb' : 'box'; }
function inMatch() { return gameState === 'playing' || gameState === 'paused' || gameState === 'buy' && !!player && buyFrom !== 'menu'; }
function mapKey() { return activeMap; }
function curMap() { return MAPS[mapKey()]; }
var world = null, nav = null;
var navWaiters = [];

function collectTriangles(root) {
  var out = [], v = new THREE.Vector3();
  root.updateMatrixWorld(true);
  root.traverse(function (n) {
    if (!n.isMesh) return;
    var p = n.geometry.attributes.position, ix = n.geometry.index, c = ix ? ix.count : p.count;
    for (var i = 0; i < c; i++) {
      v.fromBufferAttribute(p, ix ? ix.getX(i) : i).applyMatrix4(n.matrixWorld);
      out.push(v.x, v.y, v.z);
    }
  });
  return new Float32Array(out);
}

function ensureMapReady(cb) {
  var k = mapKey(), m = MAPS[k];
  if (!m.world) {
    m.world = k === 'box'
      ? window.GameWorld.createBoxWorld(worldColliders, ramps, m.bounds)
      : window.GameWorld.createMeshWorld(collectTriangles(dust2GlbGroup));
  }
  world = m.world; nav = m.nav;
  if (m.nav) { if (cb) cb(); return; }
  if (cb) navWaiters.push({ k: k, cb: cb });
  if (m.navBuilding) return;
  m.navBuilding = true;
  var t = m.tSpawn;
  window.BotNav.buildAsync(m.world, m.bounds, { seed: { x: t.x, y: t.y || 0, z: t.z } }, function (n) {
    m.nav = n; m.navBuilding = false;
    if (mapKey() === k) nav = n;
    navWaiters = navWaiters.filter(function (w) { if (w.k !== k) return true; w.cb(); return false; });
  });
}

function applyMapStyle() {
  var isFps = (cfg.mapStyle === 'fps');
  var isHq = (cfg.mapStyle === 'hq');
  var isRealGlb = (cfg.mapStyle === 'real_glb');
  if (isRealGlb && !dust2GlbLoaded) {
    if (!dust2GlbLoading) {
      dust2GlbLoading = true;
      loadGlbAsset('map', function (gltf) {
        placeGlbMap(gltf.scene);
        dust2GlbGroup.add(gltf.scene);
        dust2GlbLoaded = true; dust2GlbLoading = false;
        applyMapStyle();
        if (pendingStart && gameState === 'menu') startMatch();
      }, function () { dust2GlbLoading = false; cfg.mapStyle = 'hq'; syncSettingsUi(); applyMapStyle(); if (pendingStart && gameState === 'menu') startMatch(); });
    }
    isHq = true; // model inene kadar yerleşik harita gösterilir
  }
  if (!inMatch()) activeMap = wantedMap();
  var useGlb = activeMap === 'glb';
  mapGroup.visible = !useGlb;
  dust2GlbGroup.visible = useGlb;
  renderer.shadowMap.enabled = isHq || useGlb;
  sun.castShadow = isHq;
  skyGroup.visible = !isFps;
  decorGroup.visible = !isFps && !useGlb;
  scene.fog = isFps ? null : (isHq || useGlb ? new THREE.Fog(0xdcc6a0, 46, 150) : new THREE.Fog(0xd8c39e, 34, 110));
  var set = isFps
    ? { ground: groundMatFps, ramp: groundMatFps, wall: wallMatFps, door: doorMatFps, cGreen: cGreenMatFps, cWood: cWoodMatFps, dark: darkStoneMatFps }
    : { ground: groundMatTex, ramp: rampMatTex, wall: wallMatTex, door: doorMatTex, cGreen: cGreenMatTex, cWood: cWoodMatTex, dark: darkStoneMatTex };
  for (var i = 0; i < mapTypedMeshes.length; i++) mapTypedMeshes[i].mesh.material = set[mapTypedMeshes[i].kind] || set.wall;
  scene.traverse(function (n) { if (n.isMesh && n.material && n.material.needsUpdate !== undefined && !Array.isArray(n.material)) n.material.needsUpdate = true; });
  updateSiteMarkers();
  ensureMapReady();
}
function placeGlbMap(m) {
  m.scale.setScalar(MAPS.glb.scale); m.position.set(MAPS.glb.pos[0], MAPS.glb.pos[1], MAPS.glb.pos[2]); m.updateMatrixWorld(true);
}
// Kurulum bölgelerini yerde gösteren işaretler (her haritada)
var siteMarkers = new THREE.Group(); scene.add(siteMarkers);
function updateSiteMarkers() {
  while (siteMarkers.children.length) { var o = siteMarkers.children[0]; siteMarkers.remove(o); o.geometry.dispose(); o.material.dispose(); }
  if (cfg.dmMode !== 'bomb') return;
  var m = curMap(); if (!m) return;
  Object.keys(m.sites).forEach(function (k) {
    var s = m.sites[k];
    var ring = new THREE.Mesh(new THREE.RingGeometry(s.r - 0.10, s.r, 48), new THREE.MeshBasicMaterial({ color: 0xb03022, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(s.x, s.y + 0.04, s.z);
    siteMarkers.add(ring);
  });
}

// Site Floor Stencils & Red Bomb X (Elevated A Site at y=1.15, B Site at y=0)
var aPad = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), new THREE.MeshStandardMaterial({ map: makeSiteStencilTex('A'), roughness: 0.9 }));
aPad.rotation.x = -Math.PI / 2; aPad.position.set(29, 1.17, -41); decorGroup.add(aPad);
var aRedX = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), new THREE.MeshBasicMaterial({ map: redBombXTex, transparent: true, depthWrite: false }));
aRedX.rotation.x = -Math.PI / 2; aRedX.position.set(31.2, 1.175, -38.4); decorGroup.add(aRedX);
var bPad = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), new THREE.MeshStandardMaterial({ map: makeSiteStencilTex('B'), roughness: 0.9 }));
bPad.rotation.x = -Math.PI / 2; bPad.position.set(-34, 0.02, -38); decorGroup.add(bPad);

// L33T KR3W / Goose Graffiti & Recessed Arched Dust 2 Windows
var gooseDecal = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 3.8), new THREE.MeshBasicMaterial({ map: gooseGraffitiTex, transparent: true, depthWrite: false }));
gooseDecal.position.set(36.5, 3.7, -51.68);
decorGroup.add(gooseDecal);

var winMat = new THREE.MeshBasicMaterial({ map: archWinTex, transparent: true, depthWrite: false });
[
  [27.5, 4.7, -51.68, 0], [31.5, 4.7, -51.68, 0], [41.5, 4.7, -51.68, 0],
  [-28, 4.7, -51.68, 0], [-34, 4.7, -51.68, 0],
  [-11.18, 4.2, 4, Math.PI / 2], [-11.18, 4.2, 15, Math.PI / 2],
  [12.18, 4.2, 3, -Math.PI / 2], [12.18, 4.2, 14, -Math.PI / 2],
  [45.68, 4.7, -38, -Math.PI / 2], [45.68, 4.7, -44, -Math.PI / 2]
].forEach(function (w) {
  var wm = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 2.0), winMat);
  wm.position.set(w[0], w[1], w[2]);
  wm.rotation.y = w[3];
  decorGroup.add(wm);
});

// Outer Perimeter Walls (de_dust2 bounds: x in [-46,46], z in [-52,52])
addBlock(0, -52.5, 94, 7.5, 1.5, wallMat);
addBlock(0, 52.5, 94, 7.5, 1.5, wallMat);
addBlock(-46.5, 0, 1.5, 7.5, 106, wallMat);
addBlock(46.5, 0, 1.5, 7.5, 106, wallMat);

// --- T SPAWN & SUICIDE / MID ENTRY (South: z = +34..+50) ---
addBlock(-16, 34, 14, 5.0, 2.2, wallMat); // T-spawn left barrier
addBlock(14, 34, 12, 5.0, 2.2, wallMat);  // T-spawn right barrier
addBlock(0, 41, 2.6, 1.2, 1.8, cWoodMat); // T-spawn crate

// --- MID CORRIDOR, XBOX & MID DOUBLE DOORS (x ~ 0, z = +26..-28) ---
// West mid building (separates Mid from B Tunnels)
addBlock(-14, 12, 5.5, 6.0, 30, wallMat);
addBlock(-14, -18, 5.5, 6.0, 16, wallMat); // Leaves Lower B Tunnel -> Mid gap at z = -3..-10!
// East mid building (separates Mid from Long A)
addBlock(15, 10, 5.5, 6.0, 34, wallMat);
addBlock(15, -22, 5.5, 6.0, 14, wallMat); // Catwalk / Short A opening around z = -7..-15
// Iconic Xbox Crate at Mid
addBlock(-2.5, -2, 2.4, 1.35, 2.4, cWoodMat);
// Mid Double Doors (with classic center peek gap!)
addBlock(-7.5, -13, 8.0, 4.2, 0.5, wallMat);
addBlock(-2.1, -13, 2.4, 3.8, 0.35, doorMat); // Left door
addBlock(2.2, -13, 2.4, 3.8, 0.35, doorMat);  // Right door (gap at x = -0.9..+1.0!)
addBlock(7.8, -13, 8.4, 4.2, 0.5, wallMat);

// --- LONG A & LONG DOORS (East: x = +18..+45, z = +30..-34) ---
// Long House walls with Long Doors entry at z = +20
addBlock(23, 20, 11, 5.5, 1.6, wallMat);
addBlock(39, 20, 12, 5.5, 1.6, wallMat);
addBlock(29.8, 20, 2.0, 3.8, 0.35, doorMat); // Long door left
addBlock(33.4, 20, 2.0, 3.8, 0.35, doorMat); // Long door right
// Blue dumpster / Long A Pit crates & Corner (Blue)
addBlock(39, 6, 3.0, 1.25, 2.2, cGreenMat);
addBlock(23, 4, 2.6, 1.2, 2.6, cWoodMat);
addBlock(26, -12, 3.4, 2.8, 3.2, darkStoneMat); // Short/A-Car divider corner

// --- ELEVATED BOMBSITE A, A RAMP, SHORT CATWALK & CRATES (Northeast: x = +18..+45, z = -21..-51) ---
addBlock(34.5, -41.5, 21, 1.15, 19, wallMat, 0);          // Elevated Bombsite A platform (y = 1.15m)
addRamp(27.0, 39.0, -32.0, -21.0, 1.15, 0.0, 'ramp');     // Smooth sloped Cobblestone A Ramp
addRamp(19.0, 24.5, -32.0, -23.0, 1.15, 0.0, 'ramp');     // Short / Catwalk climb onto A Site
addBlock(24.3, -43.0, 0.65, 0.36, 11.5, wallMat, 1.15);   // A Site low sandstone ledge parapet
// Classic 3-crate green hazard stack + A Site & Goose boxes
addBlock(29.8, -35.6, 2.3, 1.35, 2.3, cGreenMat, 1.15);
addBlock(32.2, -35.6, 2.3, 1.35, 2.3, cGreenMat, 1.15);
addBlock(31.0, -35.6, 2.2, 1.30, 2.2, cGreenMat, 2.50);
addBlock(36.2, -38.8, 2.3, 1.30, 2.3, cGreenMat, 1.15);
addBlock(39.8, -48.2, 2.2, 1.25, 2.2, cWoodMat, 1.15);    // Goose corner wooden crate
addBlock(26.2, -26.5, 2.2, 1.30, 2.2, cGreenMat, 0.25);   // A Ramp edge crate
addBlock(16.8, -31.0, 3.0, 4.20, 1.8, wallMat, 0);        // Catwalk / Short corner wall

// --- CT SPAWN (North center: x = -16..+16, z = -34..-50) ---
addBlock(0, -40, 3.0, 1.25, 2.2, cGreenMat);  // CT Spawn mid boxes
addBlock(-10, -42, 2.4, 1.3, 2.4, cWoodMat);
addBlock(12, -39, 2.4, 1.25, 2.4, cWoodMat);

// --- B TUNNELS & B SITE (West: x = -18..-45, z = +24..-50) ---
addBlock(-29, 14, 14, 5.5, 2.0, wallMat);   // Tunnel South wall
addBlock(-41, 14, 9, 5.5, 2.0, wallMat);
addBlock(-28, -14, 12, 5.5, 2.0, wallMat);  // B Tunnels exit wall (opening at x = -34..-42!)
// B Doors & Window separating B Site from Mid/CT
addBlock(-19, -30, 0.8, 4.5, 12, wallMat);
addBlock(-19, -45, 0.8, 4.5, 9, wallMat);
addBlock(-19, -37.8, 0.35, 3.8, 2.2, doorMat); // B Double Door leaf
// B Site iconic crates (Car / Platform / Window boxes)
addBlock(-34, -32, 2.4, 1.3, 2.4, cGreenMat);
addBlock(-34, -34.5, 2.4, 2.2, 2.4, cGreenMat);
addBlock(-27, -42, 2.5, 1.3, 2.5, cWoodMat);
addBlock(-40, -40, 2.8, 1.25, 2.8, cWoodMat);

// --- GOLDSRC CS 1.6 ARCHITECTURAL DETAILS (Arch Lintels, B Tunnel Ceiling, Site Barrels) ---
addBlock(31, 20, 8.2, 1.7, 1.6, wallMat, 3.8);       // Long Doors overhead archway lintel
addBlock(0, -13, 8.2, 1.3, 0.65, wallMat, 3.8);      // Mid Double Doors overhead beam
addBlock(0, 34, 19.0, 1.4, 2.2, wallMat, 3.8);       // T-Spawn / Suicide archway beam
addBlock(-19, -37.8, 0.9, 1.3, 6.2, wallMat, 3.8);   // B Doors overhead lintel
addBlock(-30.5, 0, 27.5, 1.3, 28, darkStoneMat, 4.1);// Upper/Lower B Tunnels roof slab
addBlock(41, -4, 1.4, 1.25, 1.4, cGreenMat);         // Long A blue-side oil barrel box
addBlock(-21, -22, 1.3, 1.2, 1.3, cWoodMat);         // Mid-to-B cover pallet
addBlock(19, -46, 2.2, 1.25, 1.8, cWoodMat);         // CT/A-Ramp corner cover box


// ==================== KARAKTER MATERYALLERİ ====================
var ctSuitMat = new THREE.MeshStandardMaterial({ color: 0x2b3b52, roughness: 0.72 });
var ctRigMat = new THREE.MeshStandardMaterial({ color: 0x1d242e, roughness: 0.78 });
var ctTanPouchMat = new THREE.MeshStandardMaterial({ color: 0x8f7a56, roughness: 0.74 });
var ctStrapOliveMat = new THREE.MeshStandardMaterial({ color: 0x455236, roughness: 0.76 });
var ctKneeMat = new THREE.MeshStandardMaterial({ color: 0x252a30, roughness: 0.55 });
var ctPatchMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.65 });
var ctGloveMat = new THREE.MeshStandardMaterial({ color: 0x3b424a, roughness: 0.78 });
var ctHolsterMat = new THREE.MeshStandardMaterial({ color: 0x161a1f, roughness: 0.65 });
var ctMaskMat = new THREE.MeshStandardMaterial({ color: 0x1e2226, roughness: 0.55 });
var ctLensMat = new THREE.MeshStandardMaterial({ color: 0x99bfd6, emissive: 0x213a52, emissiveIntensity: 0.25, metalness: 0.75, roughness: 0.18 });
var ctFilterMat = new THREE.MeshStandardMaterial({ color: 0x276ba3, roughness: 0.35 });

var tOliveTex = makeTex(64, 64, function (ctx, w, h) {
  ctx.fillStyle = '#5c6c32'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(38,46,18,0.28)';
  ctx.fillRect(w * 0.45, 0, 5, h);
  ctx.fillRect(0, 12, w, 3);
}, 1, 1);
var tHairMat = new THREE.MeshStandardMaterial({ color: 0x1a1714, roughness: 0.85 });
var tShadesMat = new THREE.MeshStandardMaterial({ color: 0x0e1014, roughness: 0.18, metalness: 0.65 });
var tSkinMat = new THREE.MeshStandardMaterial({ color: 0xd09e78, roughness: 0.72 });
var tShirtMat = new THREE.MeshStandardMaterial({ map: tOliveTex, roughness: 0.82 });
var tVestMat = new THREE.MeshStandardMaterial({ color: 0x4b5828, roughness: 0.72 });
var tPantsMat = new THREE.MeshStandardMaterial({ color: 0x7c6a43, roughness: 0.82 });
var tBootMat = new THREE.MeshStandardMaterial({ color: 0x3b3123, roughness: 0.8 });
var tBuckleMat = new THREE.MeshStandardMaterial({ color: 0xb59852, roughness: 0.32, metalness: 0.7 });
var propGunMat = new THREE.MeshStandardMaterial({ color: 0x1b2027, roughness: 0.4, metalness: 0.55 });
var propWoodMat = new THREE.MeshStandardMaterial({ color: 0x7c4a26, roughness: 0.72 });

var gLeg = new THREE.BoxGeometry(0.165, 0.70, 0.185);
var gBoot = new THREE.BoxGeometry(0.15, 0.14, 0.25);
var gTorso = new THREE.BoxGeometry(0.45, 0.60, 0.25);
var gVest = new THREE.BoxGeometry(0.49, 0.50, 0.29);
var gUpperArm = new THREE.BoxGeometry(0.13, 0.28, 0.14);
var gForeArm = new THREE.BoxGeometry(0.11, 0.27, 0.12);
var gNeck = new THREE.CylinderGeometry(0.075, 0.09, 0.11, 10);
var gHead = new THREE.SphereGeometry(0.155, 16, 16);

var contactShadowGeo = new THREE.CircleGeometry(0.46, 16);
var contactShadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.34, depthWrite: false });


// ==================== MODEL YÜKLEME ====================
// Küçültülmüş modeller assest/opt altında. file:// ile açılınca aynı adlı .glb.js yedeği kullanılır.
var ASSET_DIR = '../assest/opt/';
var assetsTotal = 0, assetsDone = 0;
function decodeB64ToBuffer(b64) {
  var bin = atob(b64), len = bin.length, u8 = new Uint8Array(len);
  for (var i = 0; i < len; i++) u8[i] = bin.charCodeAt(i);
  return u8.buffer;
}
function loadGlbAsset(name, onReady, onFail) {
  if (!THREE.GLTFLoader) { if (onFail) onFail(); return; }
  var loader = new THREE.GLTFLoader(), tries = 0;
  assetsTotal++; updateLoadBar();
  function done(ok, g) {
    assetsDone++; updateLoadBar();
    if (ok) { try { fixColors(g.scene); onReady(g); } catch (e) { console.error('Model işlenemedi: ' + name, e); if (onFail) onFail(); } }
    else { console.warn('Model yüklenemedi: ' + name); if (onFail) onFail(); }
  }
  function viaScript() {
    var s = document.createElement('script');
    s.src = ASSET_DIR + name + '.glb.js';
    s.onload = function () {
      var b = window.GLB_B64 && window.GLB_B64[name];
      if (!b) { done(false); return; }
      delete window.GLB_B64[name];
      loader.parse(decodeB64ToBuffer(b), '', function (g) { done(true, g); }, function () { done(false); });
    };
    s.onerror = function () { done(false); };
    document.head.appendChild(s);
  }
  function viaHttp() {
    loader.load(ASSET_DIR + name + '.glb', function (g) { done(true, g); }, undefined, function () {
      if (++tries < 3) setTimeout(viaHttp, 600 * tries); else viaScript();
    });
  }
  if (window.location.protocol === 'file:') viaScript(); else viaHttp();
}
// Sahne gama düzeltmesiz çiziliyor; GLTF renkleri de aynı uzaya alınır, yoksa modeller karanlık kalır
function fixColors(root) {
  var seen = [];
  root.traverse(function (n) {
    if (!n.isMesh) return;
    (Array.isArray(n.material) ? n.material : [n.material]).forEach(function (m) {
      if (seen.indexOf(m) >= 0) return; seen.push(m);
      if (m.map) m.map.encoding = THREE.LinearEncoding; if (m.emissiveMap) m.emissiveMap.encoding = THREE.LinearEncoding;
      if (m.color) m.color.convertLinearToSRGB(); if (typeof m.metalness === 'number') m.metalness = Math.min(m.metalness, 0.25);
      m.needsUpdate = true;
    });
  });
}
function updateLoadBar() {
  var el = $('load-status'); if (!el) return;
  el.textContent = assetsDone < assetsTotal ? 'Modeller yükleniyor… ' + assetsDone + '/' + assetsTotal : 'Hazır';
  el.classList.toggle('ready', assetsDone >= assetsTotal);
}
function sanitizeGlbMaterials(root) {
  root.traverse(function (node) {
    if (node.isMesh && node.material) {
      var mats = Array.isArray(node.material) ? node.material : [node.material];
      mats.forEach(function (m) {
        if (typeof m.metalness === 'number') m.metalness = Math.min(m.metalness, 0.35);
        if (typeof m.roughness === 'number') m.roughness = Math.max(m.roughness, 0.35);
        m.needsUpdate = true;
      });
    }
  });
}

// Automatic 12-Bone Humanoid Skeletal Rigger for unrigged character GLBs (Meshy_AI_tactical_character)
function rigHumanoidGlb(gltfScene) {
  var srcMesh = null;
  gltfScene.traverse(function (n) { if (!srcMesh && n.isMesh) srcMesh = n; });
  if (!srcMesh) return gltfScene;

  srcMesh.updateWorldMatrix(true, false);
  var geo = srcMesh.geometry.clone();
  geo.applyMatrix4(srcMesh.matrixWorld);
  geo.computeBoundingBox();
  var bb = geo.boundingBox;
  var H = Math.max(0.5, bb.max.y - bb.min.y);
  var pos = geo.attributes.position;
  var vCount = pos.count;
  for (var i = 0; i < vCount; i++) {
    pos.setY(i, pos.getY(i) - bb.min.y);
  }
  pos.needsUpdate = true;
  geo.computeBoundingBox();

  // 12-bone humanoid hierarchy:
  // 0:pelvis, 1:spine, 2:chest, 3:head, 4:armL, 5:foreL, 6:armR, 7:foreR, 8:legL, 9:shinL, 10:legR, 11:shinR
  var bPelvis = new THREE.Bone(); bPelvis.name = 'pelvis'; bPelvis.position.set(0, 0.51 * H, 0);
  var bSpine = new THREE.Bone();  bSpine.name = 'spine';   bSpine.position.set(0, 0.12 * H, 0);
  var bChest = new THREE.Bone();  bChest.name = 'chest';   bChest.position.set(0, 0.12 * H, 0);
  var bHead = new THREE.Bone();   bHead.name = 'head';     bHead.position.set(0, 0.12 * H, 0);
  var bArmL = new THREE.Bone();   bArmL.name = 'armL';     bArmL.position.set(-0.18, 0.01 * H, 0);
  var bForeL = new THREE.Bone();  bForeL.name = 'foreL';   bForeL.position.set(-0.20, -0.12, 0);
  var bArmR = new THREE.Bone();   bArmR.name = 'armR';     bArmR.position.set(0.18, 0.01 * H, 0);
  var bForeR = new THREE.Bone();  bForeR.name = 'foreR';   bForeR.position.set(0.20, -0.12, 0);
  var bLegL = new THREE.Bone();   bLegL.name = 'legL';     bLegL.position.set(-0.105, -0.02 * H, 0);
  var bShinL = new THREE.Bone();  bShinL.name = 'shinL';   bShinL.position.set(0, -0.24 * H, 0);
  var bLegR = new THREE.Bone();   bLegR.name = 'legR';     bLegR.position.set(0.105, -0.02 * H, 0);
  var bShinR = new THREE.Bone();  bShinR.name = 'shinR';   bShinR.position.set(0, -0.24 * H, 0);

  bPelvis.add(bSpine); bSpine.add(bChest);
  bChest.add(bHead, bArmL, bArmR);
  bArmL.add(bForeL); bArmR.add(bForeR);
  bPelvis.add(bLegL, bLegR);
  bLegL.add(bShinL); bLegR.add(bShinR);
  var bones = [bPelvis, bSpine, bChest, bHead, bArmL, bForeL, bArmR, bForeR, bLegL, bShinL, bLegR, bShinR];

  var skinIdx = new Uint16Array(vCount * 4);
  var skinWgt = new Float32Array(vCount * 4);
  function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }

  for (var v = 0; v < vCount; v++) {
    var vx = pos.getX(v), vy = pos.getY(v);
    var ny = vy / H;
    var ax = Math.abs(vx);
    var o = v * 4;
    var b0 = 0, w0 = 1, b1 = 0, w1 = 0, b2 = 0, w2 = 0;

    if (ny >= 0.81) {
      var th = clamp01((ny - 0.81) / 0.05);
      b0 = 3; w0 = th; b1 = 2; w1 = 1 - th;
    } else if (ny >= 0.44 && ax > 0.17) {
      var isL = (vx < 0);
      var bArm = isL ? 4 : 6, bFore = isL ? 5 : 7;
      var ts = clamp01((ax - 0.17) / 0.06);
      var te = clamp01((ax - 0.35) / 0.06);
      b0 = 2; w0 = 1 - ts;
      b1 = bArm; w1 = ts * (1 - te);
      b2 = bFore; w2 = ts * te;
    } else if (ny < 0.50) {
      var tp = clamp01((ny - 0.43) / 0.07);
      var lr = clamp01((vx + 0.03) / 0.06); // 0=left, 1=right
      var tk = clamp01((0.27 - ny) / 0.05); // 1=shin, 0=thigh
      var legBoneL = tk > 0.5 ? 9 : 8;
      var legBoneR = tk > 0.5 ? 11 : 10;
      b0 = 0; w0 = tp;
      b1 = legBoneL; w1 = (1 - tp) * (1 - lr);
      b2 = legBoneR; w2 = (1 - tp) * lr;
    } else {
      if (ny < 0.63) {
        var ts1 = clamp01((ny - 0.50) / 0.13);
        b0 = 0; w0 = 1 - ts1; b1 = 1; w1 = ts1;
      } else {
        var ts2 = clamp01((ny - 0.63) / 0.12);
        b0 = 1; w0 = 1 - ts2; b1 = 2; w1 = ts2;
      }
    }
    var sum = w0 + w1 + w2 || 1;
    skinIdx[o] = b0; skinIdx[o + 1] = b1; skinIdx[o + 2] = b2; skinIdx[o + 3] = 0;
    skinWgt[o] = w0 / sum; skinWgt[o + 1] = w1 / sum; skinWgt[o + 2] = w2 / sum; skinWgt[o + 3] = 0;
  }
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIdx, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWgt, 4));

  var srcMat = Array.isArray(srcMesh.material) ? srcMesh.material[0] : srcMesh.material;
  var mat = srcMat.clone();
  mat.skinning = true;
  if (typeof mat.metalness === 'number') mat.metalness = Math.min(mat.metalness, 0.35);
  if (typeof mat.roughness === 'number') mat.roughness = Math.max(mat.roughness, 0.40);
  mat.needsUpdate = true;

  var skMesh = new THREE.SkinnedMesh(geo, mat);
  skMesh.add(bPelvis);
  var skeleton = new THREE.Skeleton(bones);
  skMesh.bind(skeleton);

  var root = new THREE.Group();
  root.add(skMesh);
  root.scale.setScalar(1.80 / H);
  return root;
}

// ==================== KARAKTER İSKELETİ ====================
// Ayaklar ters kinematikle yere basar: adım, katedilen mesafeye bağlı olduğu için ayak kaymaz.
// Vuruş kutuları aynı kemiklerden okunur: ekranda gördüğün yer, vurduğun yerdir.
var X_AXIS = new THREE.Vector3(1, 0, 0), Y_AXIS = new THREE.Vector3(0, 1, 0), Z_AXIS = new THREE.Vector3(0, 0, 1);
var charTemplates = { ct: null, t: null };
var gunTemplates = {}; // id -> { root, muzzle, ... } (birinci şahıs + yerdeki + bot elindeki)

function findBone(map, names) { for (var i = 0; i < names.length; i++) if (map[names[i]]) return map[names[i]]; return null; }

function Rig(side) {
  this.side = side;
  this.group = new THREE.Group();       // ayak noktası, yön
  this.tilt = new THREE.Group();        // ölürken devrilme
  this.group.add(this.tilt);
  this.phase = Math.random();
  this.crouchT = 0; this.flinch = 0; this.flinchDir = 0; this.recoil = 0; this.pitch = 0; this.dead = 0; this.deathDir = 1; this.deathRoll = 0; this.reloadT = 0;
  this.gun = new THREE.Group(); this.gunId = null;
  this.ready = false;
  var shad = new THREE.Mesh(contactShadowGeo, contactShadowMat);
  shad.rotation.x = -Math.PI / 2; shad.position.y = 0.03;
  this.shadow = shad; this.group.add(shad);
  this.build();
}
Rig.prototype.build = function () {
  var tpl = charTemplates[this.side];
  while (this.tilt.children.length) this.tilt.remove(this.tilt.children[0]);
  this.ready = false; this.b = null;
  if (!tpl || !THREE.SkeletonUtils) { this.buildFallback(); return; }
  var model = THREE.SkeletonUtils.clone(tpl);
  this.tilt.add(model); this.model = model;
  var map = {};
  model.traverse(function (n) {
    if (n.isBone && n.name) map[n.name] = n;
    if (n.isMesh) { n.frustumCulled = false; n.castShadow = true; n.receiveShadow = false; }
  });
  var self = this;
  this.group.updateMatrixWorld(true);
  var inv = this.tilt.matrixWorld.clone().invert(), giq = new THREE.Quaternion().setFromRotationMatrix(inv);
  function info(b) {
    if (!b) return null;
    var p = b.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv);
    var pq = b.parent.getWorldQuaternion(new THREE.Quaternion()).premultiply(giq);
    return { b: b, p: p, pq: pq, pqi: pq.clone().invert(), rest: b.quaternion.clone(), restPos: b.position.clone() };
  }
  var hips = info(findBone(map, ['pelvis'])), spine = info(findBone(map, ['spine_1', 'spine'])), head = info(findBone(map, ['head_0', 'head'])), chest = info(findBone(map, ['spine_3', 'chest']));
  function limb(a, b, c, tip) {
    var A = info(a), B = info(b), C = c ? info(c) : null;
    var end = C ? C.p.clone() : tip(A.p, B.p);
    return { A: A, B: B, end: end, l1: A.p.distanceTo(B.p), l2: B.p.distanceTo(end), d1: B.p.clone().sub(A.p).normalize(), d2: end.clone().sub(B.p).normalize() };
  }
  var legL, legR, armL, armR;
  if (map.leg_upper_l) {
    legL = limb(map.leg_upper_l, map.leg_lower_l, map.ankle_l); legR = limb(map.leg_upper_r, map.leg_lower_r, map.ankle_r);
    armL = limb(map.arm_upper_l, map.arm_lower_l, map.hand_l); armR = limb(map.arm_upper_r, map.arm_lower_r, map.hand_r);
  } else {
    var footTip = function (a, b) { return new THREE.Vector3(b.x, 0.09, b.z); };
    var handTip = function (a, b) { return b.clone().add(b.clone().sub(a).normalize().multiplyScalar(0.27)); };
    legL = limb(map.legL, map.shinL, null, footTip); legR = limb(map.legR, map.shinR, null, footTip);
    armL = limb(map.armL, map.foreL, null, handTip); armR = limb(map.armR, map.foreR, null, handTip);
  }
  if (!hips || !spine || !head || !legL || !armL) { this.buildFallback(); return; }
  // Modeller +Z'ye bakar: sağ el x < 0 tarafındadır
  if (armR.A.p.x > armL.A.p.x) { var t = armL; armL = armR; armR = t; }
  if (legR.A.p.x > legL.A.p.x) { var t2 = legL; legL = legR; legR = t2; }
  this.b = { hips: hips, spine: spine, chest: chest, head: head, legL: legL, legR: legR, armL: armL, armR: armR };
  this.gunPivot = new THREE.Group(); this.gunPivot.position.copy(spine.p);
  this.tilt.add(this.gunPivot); this.gunPivot.add(this.gun);
  this.poseArms();
  this.ready = true;
};
Rig.prototype.buildFallback = function () {
  var side = this.side, g = new THREE.Group(), self = this;
  function m(geo, mat, x, y, z) { var q = new THREE.Mesh(geo, mat); q.position.set(x, y, z); q.castShadow = true; g.add(q); return q; }
  var suit = side === 'ct' ? ctSuitMat : tPantsMat, top = side === 'ct' ? ctSuitMat : tShirtMat;
  this.fl = m(gLeg, suit, -0.125, 0.46, 0); this.fr = m(gLeg, suit, 0.125, 0.46, 0);
  m(gTorso, top, 0, 1.13, 0); m(gVest, side === 'ct' ? ctRigMat : tVestMat, 0, 1.15, 0);
  m(gHead, side === 'ct' ? ctMaskMat : tSkinMat, 0, 1.62, 0);
  this.gunPivot = new THREE.Group(); this.gunPivot.position.set(0, 1.0, 0); this.gunPivot.add(this.gun); g.add(this.gunPivot);
  this.tilt.add(g); this.fallback = g;
};
Rig.prototype.setGun = function (id) {
  if (this.gunId === id && this.gun.children.length) return;
  this.gunId = id;
  while (this.gun.children.length) this.gun.remove(this.gun.children[0]);
  var g = makeGunMesh(id);
  if (g) { g.rotation.y = Math.PI; this.gun.add(g); } // silah -Z'ye bakar, karakter +Z'ye
  if (this.ready) this.poseArms();
};
// a kemiğini grup uzayında R döndürmesiyle duruş pozuna göre döndür
var _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion();
function applyGroupRot(info, R) { info.b.quaternion.copy(info.pqi).multiply(R).multiply(info.pq).multiply(info.rest); }
var _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _v4 = new THREE.Vector3(), _v5 = new THREE.Vector3();
function solveLimb(L, start, target, pole) {
  _v1.copy(target).sub(start);
  var d = clamp(_v1.length(), 0.05, (L.l1 + L.l2) * 0.999); _v1.normalize();
  var ca = clamp((L.l1 * L.l1 + d * d - L.l2 * L.l2) / (2 * L.l1 * d), -1, 1), sa = Math.sqrt(1 - ca * ca);
  _v2.copy(pole).addScaledVector(_v1, -pole.dot(_v1)).normalize();
  _v3.copy(_v1).multiplyScalar(ca).addScaledVector(_v2, sa);              // üst kemik yönü
  _v4.copy(_v1).multiplyScalar(d).addScaledVector(_v3, -L.l1).normalize(); // alt kemik yönü
  _q1.setFromUnitVectors(L.d1, _v3);
  _q2.setFromUnitVectors(L.d2, _v4);
  applyGroupRot(L.A, _q1);
  _q3.copy(_q1).invert().multiply(_q2);
  applyGroupRot(L.B, _q3);
}
var POLE_KNEE = new THREE.Vector3(0, 0.1, 1), POLE_ELR = new THREE.Vector3(-0.7, -1, -0.1), POLE_ELL = new THREE.Vector3(0.5, -1, 0);
Rig.prototype.poseArms = function () {
  var b = this.b; if (!b) return;
  var w = WEAPONS[this.gunId] || WEAPONS.ak47, short = w.slot !== 1;
  var sh = b.armR.A.p, sp = b.spine.p;
  var gx = short ? -0.05 : -0.10, gy = sh.y - (short ? 0.05 : 0.13), gz = short ? 0.42 : 0.24;
  this.gunBase = new THREE.Vector3(gx - sp.x, gy - sp.y, gz - sp.z);
  this.gun.position.copy(this.gunBase);
  var offL = short ? _v5.set(gx + 0.02, gy - 0.05, gz + 0.02) : _v5.set(gx + 0.02, gy - 0.02, gz + (w.id === 'p90' || w.id === 'mp5' ? 0.22 : 0.33));
  if (w.knife) offL.set(0.20, gy - 0.15, 0.22);
  if (w.nade || w.id === 'bomb') offL.set(gx + 0.1, gy - 0.05, gz);
  var tL = offL.clone(), tR = new THREE.Vector3(gx, gy - 0.05, gz - 0.02);
  solveLimb(b.armR, b.armR.A.p, tR, POLE_ELR);
  solveLimb(b.armL, b.armL.A.p, tL, POLE_ELL);
};
var _hip = new THREE.Vector3(), _foot = new THREE.Vector3(), _sq = new THREE.Quaternion(), _e = new THREE.Euler();
// vf: ileri hız, vs: sola (+x) hız
Rig.prototype.update = function (dt, vf, vs, onGround, crouch) {
  this.crouchT += (((crouch ? 1 : 0)) - this.crouchT) * Math.min(1, dt * 11);
  this.flinch = Math.max(0, this.flinch - dt * 5);
  this.recoil = Math.max(0, this.recoil - dt * 12);
  var spd = Math.hypot(vf, vs);
  if (this.dead > 0) { this.updateDeath(dt); return; }
  var cyc = clamp(0.74 - spd * 0.035, 0.46, 0.74), stride = spd * cyc * 0.5;
  if (spd > 0.15 && onGround) this.phase = (this.phase + dt / cyc) % 1;
  if (!this.ready) {
    if (this.fl) { var a = Math.sin(this.phase * Math.PI * 2) * Math.min(0.6, spd * 0.12); this.fl.rotation.x = a; this.fr.rotation.x = -a; }
    this.gunPivot.rotation.x = -this.pitch;
    return;
  }
  var b = this.b, bob = spd > 0.15 ? Math.abs(Math.sin(this.phase * Math.PI * 2)) * 0.028 : 0;
  var drop = this.crouchT * 0.42 + (spd > 0.15 ? 0.045 : 0.02) - bob;
  _hip.set(0, -drop, -this.crouchT * 0.10);
  this.offsetHips(_hip);
  this.leg(b.legL, this.phase, vf, vs, spd, stride, onGround, _hip);
  this.leg(b.legR, (this.phase + 0.5) % 1, vf, vs, spd, stride, onGround, _hip);
  _e.set(-this.pitch * 0.85 + this.crouchT * 0.12 + spd * 0.012 - this.flinch * 0.22 - this.recoil * 0.05, this.flinch * 0.25 * this.flinchDir, 0);
  _sq.setFromEuler(_e);
  applyGroupRot(b.spine, _sq);
  this.gunPivot.position.copy(b.spine.p).add(_hip);
  this.gunPivot.quaternion.copy(_sq);
  this.gun.position.set(this.gunBase.x, this.gunBase.y, this.gunBase.z - this.recoil * 0.05);
  this.gun.rotation.x = this.reloadT > 0 ? 0.55 : 0;
};
Rig.prototype.offsetHips = function (off) {
  var h = this.b.hips;
  if (!h.toLocal) { // grup uzayı -> pelvis ebeveyni uzayı
    this.group.updateMatrixWorld(true);
    var a = new THREE.Vector3(0, 0, 0), m = h.b.parent.matrixWorld.clone().invert().multiply(this.tilt.matrixWorld);
    var o = a.clone().applyMatrix4(m);
    h.toLocal = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)].map(function (v) { return v.applyMatrix4(m).sub(o); });
  }
  h.b.position.copy(h.restPos).addScaledVector(h.toLocal[0], off.x).addScaledVector(h.toLocal[1], off.y).addScaledVector(h.toLocal[2], off.z);
};
Rig.prototype.leg = function (L, ph, vf, vs, spd, stride, onGround, hip) {
  var lift = 0, s = 0, inv = spd > 0.15 ? 1 / spd : 0;
  if (!onGround) { s = ph < 0.5 ? 0.18 : -0.12; lift = 0.24; inv = inv || 0; }
  else if (inv) {
    if (ph < 0.5) s = lerp(stride, -stride, ph * 2) * 0.5;
    else { var k = (ph - 0.5) * 2; s = lerp(-stride, stride, k * k * (3 - 2 * k)) * 0.5; lift = Math.sin(k * Math.PI) * Math.min(0.20, 0.05 + spd * 0.026); }
  }
  _foot.set(L.end.x * 1.12 + vs * inv * s, L.end.y + lift, L.end.z * 0.5 + vf * inv * s);
  _v5.copy(L.A.p).add(hip);
  solveLimb(L, _v5, _foot, POLE_KNEE);
};
Rig.prototype.die = function (dir, roll) { this.dead = 0.0001; this.deathDir = dir; this.deathRoll = roll; this.shadow.visible = false; };
Rig.prototype.updateDeath = function (dt) {
  this.dead += dt;
  var t = clamp(this.dead / 0.62, 0, 1), e = t * t * (2.4 - 1.4 * t);
  if (t >= 1) e = 1 + Math.exp(-(this.dead - 0.62) * 9) * Math.sin((this.dead - 0.62) * 26) * 0.025;
  this.tilt.rotation.set(this.deathDir * e * 1.52, 0, this.deathRoll * e * 0.35);
  this.tilt.position.y = 0.13 * Math.min(1, e);
  if (!this.ready) return;
  var b = this.b, k = Math.sin(Math.min(1, t) * Math.PI) * 0.8 + t * 0.22;
  _hip.set(0, -k * 0.28, 0); this.offsetHips(_hip);
  _sq.setFromEuler(_e.set(k * 0.35 * this.deathDir, this.deathRoll * t * 0.4, 0)); applyGroupRot(b.spine, _sq);
  _foot.set(b.legL.end.x * 1.7, b.legL.end.y + k * 0.06, 0.1 * t); _v5.copy(b.legL.A.p).add(_hip); solveLimb(b.legL, _v5, _foot, POLE_KNEE);
  _foot.set(b.legR.end.x * 1.2, b.legR.end.y + 0.10 * t, -0.05 * t); _v5.copy(b.legR.A.p).add(_hip); solveLimb(b.legR, _v5, _foot, POLE_KNEE);
  if (t > 0.2) {
    _foot.copy(b.armL.A.p).add(_v3.set(0.38 * t, -0.18 - 0.1 * (1 - t), 0.12)); solveLimb(b.armL, b.armL.A.p, _foot, POLE_ELL);
    _foot.copy(b.armR.A.p).add(_v3.set(-0.42 * t, 0.02, 0.10)); solveLimb(b.armR, b.armR.A.p, _foot, POLE_ELR);
  }
  this.gun.visible = false;
};
Rig.prototype.reset = function () {
  this.dead = 0; this.flinch = 0; this.recoil = 0; this.crouchT = 0; this.pitch = 0; this.reloadT = 0;
  this.tilt.rotation.set(0, 0, 0); this.tilt.position.set(0, 0, 0); this.gun.visible = true; this.shadow.visible = true;
  if (this.ready) this.poseArms();
};
// Dünya uzayında kapsüller: [bölge, ax,ay,az, bx,by,bz, yarıçap]
var _caps = [];
Rig.prototype.capsules = function () {
  this.group.updateMatrixWorld(true);
  var c = _caps; c.length = 0;
  function wp(b) { return b.getWorldPosition(new THREE.Vector3()); }
  function add(z, a, b, r) { c.push({ zone: z, a: a, b: b, r: r }); }
  var M = this.group.matrixWorld;
  function gp(x, y, z) { return new THREE.Vector3(x, y, z).applyMatrix4(M); }
  if (!this.ready) {
    add('head', gp(0, 1.60, 0), gp(0, 1.68, 0), 0.13);
    add('chest', gp(0, 1.20, 0), gp(0, 1.38, 0), 0.22); add('stomach', gp(0, 0.95, 0), gp(0, 1.08, 0), 0.20);
    add('leg', gp(-0.12, 0.1, 0), gp(-0.12, 0.85, 0), 0.10); add('leg', gp(0.12, 0.1, 0), gp(0.12, 0.85, 0), 0.10);
    return c;
  }
  var b = this.b, up = new THREE.Vector3(0, 1, 0).applyQuaternion(this.gunPivot.getWorldQuaternion(new THREE.Quaternion()));
  var h = wp(b.head.b), hips = wp(b.hips.b), sp = wp(b.spine.b);
  add('head', h.clone().addScaledVector(up, 0.055), h.clone().addScaledVector(up, 0.115), 0.118);
  var top = h.clone().addScaledVector(up, -0.24);
  add('chest', sp.clone().lerp(top, 0.45), top, 0.185);
  add('stomach', hips.clone().addScaledVector(Y_AXIS, 0.02), sp.clone().lerp(top, 0.25), 0.175);
  [b.legL, b.legR].forEach(function (L) {
    var a = wp(L.A.b), k = wp(L.B.b), f = k.clone().add(L.d2.clone().multiplyScalar(L.l2).applyQuaternion(limbRot(L)));
    add('leg', a, k, 0.092); add('leg', k, f, 0.075);
  });
  [b.armL, b.armR].forEach(function (L) {
    var a = wp(L.A.b), k = wp(L.B.b), f = k.clone().add(L.d2.clone().multiplyScalar(L.l2).applyQuaternion(limbRot(L)));
    add('arm', a, k, 0.062); add('arm', k, f, 0.055);
  });
  return c;
};
// alt uzvun duruş pozuna göre toplam dünya dönmesi
function limbRot(L) {
  var q = L.B.b.getWorldQuaternion(new THREE.Quaternion());
  return q.multiply(L.B.pq.clone().multiply(L.B.rest).invert());
}
// ışın - kapsül: en yakın giriş mesafesi ya da -1
function rayCapsule(o, d, c, r) {
  var bax = c.b.x - c.a.x, bay = c.b.y - c.a.y, baz = c.b.z - c.a.z, oax = o.x - c.a.x, oay = o.y - c.a.y, oaz = o.z - c.a.z;
  var baba = bax * bax + bay * bay + baz * baz, bard = bax * d.x + bay * d.y + baz * d.z, baoa = bax * oax + bay * oay + baz * oaz;
  var rdoa = d.x * oax + d.y * oay + d.z * oaz, oaoa = oax * oax + oay * oay + oaz * oaz;
  var a = baba - bard * bard, b = baba * rdoa - baoa * bard, cc = baba * oaoa - baoa * baoa - r * r * baba, h = b * b - a * cc;
  if (h >= 0 && a > 1e-9) {
    var t = (-b - Math.sqrt(h)) / a, y = baoa + t * bard;
    if (y > 0 && y < baba) return t;
  }
  var best = -1;
  for (var i = 0; i < 2; i++) {
    var p = i ? c.b : c.a, x = o.x - p.x, yy = o.y - p.y, z = o.z - p.z;
    var bb = d.x * x + d.y * yy + d.z * z, q = x * x + yy * yy + z * z - r * r, hh = bb * bb - q;
    if (hh >= 0) { var tt = -bb - Math.sqrt(hh); if (tt >= 0 && (best < 0 || tt < best)) best = tt; }
  }
  return best;
}
// capsules listesinde en yakın isabet; kafa hafif öncelikli
function hitCapsules(o, d, caps, maxD) {
  var best = null, bt = maxD;
  for (var i = 0; i < caps.length; i++) {
    var t = rayCapsule(o, d, caps[i], caps[i].r);
    if (t < 0) continue;
    if (caps[i].zone === 'arm') t += 0.04; // kol, arkasındaki gövdeyi/kafayı yutmasın
    if (t < bt) { bt = t; best = caps[i]; }
  }
  return best ? { zone: best.zone, dist: bt } : null;
}

// ==================== SİLAH MODELLERİ ====================
// Tek parça modeller: s ölçek (gerçek boy), o tutma noktası (model uzayı)
var GUN_FILES = {
  ak47: { f: 'ak47', s: 0.463, o: [0.34, 0.06, 0], muzzle: [-0.953, 0.153, 0], eject: [0, 0.17, -0.05], handR: [0.385, -0.02, 0], handL: [-0.32, 0.10, 0] },
  m4a1: { f: 'm4a1', s: 0.470, o: [0.39, 0.0, 0], muzzle: [-0.951, 0.10, 0], eject: [0.24, 0.08, -0.05], handR: [0.425, -0.085, 0], handL: [-0.10, 0.09, 0] },
  deagle: { f: 'deagle', s: 0.142, o: [0.42, 0.05, 0], muzzle: [-0.952, 0.36, 0], eject: [-0.05, 0.4, -0.08], handR: [0.47, -0.16, 0], handL: [0.47, -0.16, 0] },
  bayonet: { f: 'bayonet', s: 0.175, o: [0.52, 0, 0], handR: [0.56, 0, 0] },
  awp: { f: 'w_awp' }, scout: { f: 'w_scout' }, mp5: { f: 'w_mp5' }, p90: { f: 'w_p90' }, famas: { f: 'w_famas' }, usps: { f: 'w_usp' }, glock: { f: 'w_glock' }
};
var VM_POSE = {
  rifle: { p: [0.135, -0.150, -0.30], r: [0.012, 0.045, 0] }, pistol: { p: [0.105, -0.125, -0.40], r: [0.01, 0.05, 0] },
  awp: { p: [0.135, -0.165, -0.28], r: [0.012, 0.045, 0] }, scout: { p: [0.135, -0.160, -0.28], r: [0.012, 0.045, 0] }, p90: { p: [0.135, -0.145, -0.33], r: [0.012, 0.05, 0] }, famas: { p: [0.135, -0.165, -0.34], r: [0.012, 0.045, 0] },
  knife: { p: [0.17, -0.135, -0.36], r: [0.35, 0.35, 0.15] }, nade: { p: [0.14, -0.13, -0.36], r: [0, 0, 0] }, bomb: { p: [0.05, -0.22, -0.52], r: [0.6, -0.1, 0], s: 0.8 }
};
function adoptGun(id, root) {
  var c = GUN_FILES[id], holder = new THREE.Group();
  if (c.s) {
    sanitizeGlbMaterials(root);
    root.rotation.y = -Math.PI / 2; root.scale.setScalar(c.s); root.position.set(c.o[2] * c.s, -c.o[1] * c.s, -c.o[0] * c.s); holder.add(root);
    ['muzzle', 'eject', 'handL', 'handR'].forEach(function (n) { var q = c[n]; if (!q) return; var e = new THREE.Object3D(); e.name = n; e.position.set(-(q[2] - c.o[2]) * c.s, (q[1] - c.o[1]) * c.s, (q[0] - c.o[0]) * c.s); if (n === 'handR' || id === 'deagle') e.rotation.x = -0.2; holder.add(e); });
  } else holder.add(root);
  gunTemplates[id] = holder;
  if (player && curWeaponId() === id) rebuildViewmodel();
  bots.forEach(function (b) { if (b.rig.gunId === id) { b.rig.gunId = null; b.rig.setGun(id); } });
}
function adoptChar(side, root) { charTemplates[side] = root; bots.forEach(function (b) { if (b.side === side) { b.rig.build(); var g = b.rig.gunId; b.rig.gunId = null; if (g) b.rig.setGun(g); } }); }
function loadAllAssets() {
  Object.keys(GUN_FILES).forEach(function (id) { loadGlbAsset(GUN_FILES[id].f, function (g) { adoptGun(id, g.scene); }); });
  function hands(key) { return function (g) { handTemplates = handTemplates || {}; handTemplates[key] = { L: g.scene.getObjectByName('armL'), R: g.scene.getObjectByName('armR') }; if (player) rebuildViewmodel(); }; }
  loadGlbAsset('hands', hands('long')); loadGlbAsset('hands_pistol', hands('pistol'));
  loadGlbAsset('bomb', function (g) { bombTemplate = g.scene; });
  loadGlbAsset('tactical', function (g) { adoptChar('t', rigHumanoidGlb(g.scene)); });
  loadGlbAsset('sas', function (g) {
    var root = g.scene, hb = null, an = null; sanitizeGlbMaterials(root); root.updateMatrixWorld(true);
    root.traverse(function (b) { if (b.isBone && b.name === 'head_0') hb = b; if (b.isBone && b.name === 'ankle_l') an = b; });
    var hp = hb.getWorldPosition(new THREE.Vector3()), ap = an.getWorldPosition(new THREE.Vector3()), s = 1.80 / Math.max(0.4, hp.y - ap.y + 0.22), h = new THREE.Group();
    root.scale.multiplyScalar(s); root.position.y -= (ap.y - 0.08) * s; h.add(root); adoptChar('ct', h);
  });
}

var handTemplates = null, bombTemplate = null;
var vmDark = new THREE.MeshStandardMaterial({ color: 0x1c2129, roughness: 0.48, metalness: 0.20 });
var vmSteel = new THREE.MeshStandardMaterial({ color: 0x8a97a8, roughness: 0.36, metalness: 0.25 });
var vmBlade = new THREE.MeshStandardMaterial({ color: 0xc4d0dc, roughness: 0.22, metalness: 0.5 });
var vmGlove = new THREE.MeshStandardMaterial({ color: 0x262d24, roughness: 0.82 });

var geoCache = {};
function cached(k, make) { return geoCache[k] || (geoCache[k] = make()); }
function boxMesh(w, h, d, mat, x, y, z) { var m = new THREE.Mesh(cached('b' + w + ',' + h + ',' + d, function () { return new THREE.BoxGeometry(w, h, d); }), mat); m.position.set(x || 0, y || 0, z || 0); return m; }
function buildKnife(id) { return cached('k' + id, function () { return makeKnife(id); }).clone(true); }
function buildNade(id) { return cached('n' + id, function () { return makeNade(id); }).clone(true); }
function makeKnife(id) {
  var g = new THREE.Group();
  g.add(boxMesh(0.026, 0.034, 0.12, vmDark, 0, 0, 0.02), boxMesh(0.036, 0.056, 0.012, vmSteel, 0, 0.004, -0.045));
  var s = new THREE.Shape(), L = id === 'karambit' ? 0.13 : 0.19;
  if (id === 'karambit') { s.moveTo(0, 0.016); s.quadraticCurveTo(L * 0.7, 0.02, L, -0.055); s.quadraticCurveTo(L * 0.6, -0.018, 0, -0.016); }
  else if (id === 'butterfly') { s.moveTo(0, 0.013); s.lineTo(L * 0.8, 0.013); s.lineTo(L, 0); s.lineTo(L * 0.8, -0.013); s.lineTo(0, -0.013); }
  else { s.moveTo(0, 0.017); s.lineTo(L * 0.72, 0.017); s.quadraticCurveTo(L * 0.9, 0.012, L, -0.004); s.quadraticCurveTo(L * 0.8, -0.018, 0, -0.018); }
  var geo = new THREE.ExtrudeGeometry(s, { depth: 0.003, bevelEnabled: true, bevelSize: 0.0015, bevelThickness: 0.002, bevelSegments: 1 });
  var b = new THREE.Mesh(geo, vmBlade); b.rotation.y = Math.PI / 2; b.position.set(-0.0015, 0.004, -0.05); g.add(b);
  if (id === 'karambit') { var r = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.005, 6, 16), vmDark); r.rotation.y = Math.PI / 2; r.position.z = 0.095; g.add(r); }
  if (id === 'butterfly') g.add(boxMesh(0.012, 0.015, 0.13, vmSteel, 0, -0.022, 0.022));
  return g;
}
function makeNade(id) {
  var g = new THREE.Group(), col = id === 'he' ? 0x4a5a34 : (id === 'flash' ? 0x9aa4ad : 0x5f6b72);
  var mat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.6, metalness: 0.2 });
  var body = id === 'he' ? new THREE.Mesh(new THREE.SphereGeometry(0.034, 14, 10), mat) : new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.10, 14), mat);
  g.add(body, boxMesh(0.018, 0.026, 0.018, vmSteel, 0, id === 'he' ? 0.042 : 0.062, 0), boxMesh(0.008, 0.055, 0.014, vmSteel, 0.02, id === 'he' ? 0.02 : 0.035, 0));
  return g;
}
function buildPlainGun(w) { // model inmeden önce kısa süre görünen yedek
  var g = new THREE.Group(), L = w.slot === 2 ? 0.2 : 0.62;
  g.add(boxMesh(0.035, 0.06, L, vmDark, 0, 0.03, -L * 0.32), boxMesh(0.03, 0.1, 0.04, vmDark, 0, -0.04, 0.02));
  if (w.slot === 1) g.add(boxMesh(0.03, 0.13, 0.05, vmDark, 0, -0.06, -0.14), boxMesh(0.035, 0.08, 0.2, vmDark, 0, 0, 0.2));
  return g;
}
function makeGunMesh(id) {
  var w = WEAPONS[id]; if (!w) return null;
  if (id === 'bomb') return bombTemplate ? bombTemplate.clone(true) : boxMesh(0.3, 0.12, 0.2, vmDark);
  if (w.nade) return buildNade(id);
  if (gunTemplates[id]) return gunTemplates[id].clone(true);
  if (w.knife) return buildKnife(id);
  return buildPlainGun(w);
}
function copyRot(gun, name, hand) { var n = gun.getObjectByName(name); if (n) hand.quaternion.copy(n.quaternion); else hand.rotation.set(0, 0, 0); }
function gunPoint(root, name, def) { // silah kökünün uzayında düğüm konumu
  var n = root.getObjectByName(name); if (!n) return def.clone();
  root.updateMatrixWorld(true);
  return n.getWorldPosition(new THREE.Vector3()).applyMatrix4(root.matrixWorld.clone().invert());
}

// ==================== BİRİNCİ ŞAHIS SİLAH GÖRÜNÜMÜ ====================
var vm = {
  root: null, gun: null, mag: null, magBase: null, bolt: null, boltBase: null, handL: null, handR: null, hL: new THREE.Vector3(), hR: new THREE.Vector3(),
  flash: null, muzzle: new THREE.Vector3(), id: null, proxyMag: null,
  kickZ: 0, kickZv: 0, kickR: 0, kickRv: 0, kickY: 0, flashT: 0, boltT: 1, swing: 0, swingHeavy: false, drawT: 1, inspect: 0, lagX: 0, lagY: 0, bob: 0, bobAmt: 0, landDip: 0, throwT: 0, plantT: 0
};
var vmMuzzleLight = new THREE.PointLight(0xffb04a, 0, 3); vmScene.add(vmMuzzleLight);
var worldMuzzleLight = new THREE.PointLight(0xffb866, 0, 11, 2); scene.add(worldMuzzleLight);
var worldFlashT = 0;

function makeFlashTex() {
  var c = document.createElement('canvas'); c.width = c.height = 128;
  var x = c.getContext('2d'); x.translate(64, 64); x.globalCompositeOperation = 'lighter';
  var g = x.createRadialGradient(0, 0, 2, 0, 0, 40);
  g.addColorStop(0, 'rgba(255,255,235,1)'); g.addColorStop(0.3, 'rgba(255,214,120,0.85)'); g.addColorStop(1, 'rgba(255,130,20,0)');
  x.fillStyle = g; x.beginPath(); x.arc(0, 0, 40, 0, 7); x.fill();
  for (var i = 0; i < 7; i++) {
    x.rotate(Math.PI * 2 / 7 + (i % 2) * 0.13);
    var L = 38 + (i * 37) % 24, gg = x.createLinearGradient(0, 0, 0, -L);
    gg.addColorStop(0, 'rgba(255,240,190,0.95)'); gg.addColorStop(1, 'rgba(255,120,10,0)');
    x.fillStyle = gg; x.beginPath(); x.moveTo(-7, 0); x.quadraticCurveTo(-4, -L * 0.6, 0, -L); x.quadraticCurveTo(4, -L * 0.6, 7, 0); x.fill();
  }
  return new THREE.CanvasTexture(c);
}
function makeSoftTex(r, g, b) {
  var c = document.createElement('canvas'); c.width = c.height = 64;
  var x = c.getContext('2d'), q = x.createRadialGradient(32, 32, 1, 32, 32, 32);
  q.addColorStop(0, 'rgba(' + r + ',' + g + ',' + b + ',0.95)'); q.addColorStop(0.5, 'rgba(' + r + ',' + g + ',' + b + ',0.45)'); q.addColorStop(1, 'rgba(' + r + ',' + g + ',' + b + ',0)');
  x.fillStyle = q; x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
var flashTex = makeFlashTex();
var flashMat = new THREE.MeshBasicMaterial({ map: flashTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });

function rebuildViewmodel() {
  while (vmRoot.children.length) vmRoot.remove(vmRoot.children[0]);
  var id = curWeaponId(); vm.id = id;
  vm.mag = vm.bolt = vm.handL = vm.handR = vm.flash = vm.proxyMag = null;
  if (!id) return;
  var w = WEAPONS[id], c = VM_POSE[id] || VM_POSE[w.knife ? 'knife' : (w.nade ? 'nade' : (id === 'bomb' ? 'bomb' : (w.slot === 2 ? 'pistol' : 'rifle')))];
  var root = new THREE.Group(), gun = makeGunMesh(id);
  root.add(gun); vm.gun = gun; vm.root = root; vm.pose = c;
  root.position.set(c.p[0], c.p[1], c.p[2]); root.rotation.set(c.r[0], c.r[1], c.r[2]); root.scale.setScalar(c.s || 1);
  vm.mag = gun.getObjectByName('mag') || null; if (vm.mag) vm.magBase = vm.mag.position.clone();
  vm.bolt = gun.getObjectByName('bolt') || gun.getObjectByName('slide') || null; if (vm.bolt) vm.boltBase = vm.bolt.position.clone();
  vm.muzzle.copy(gunPoint(gun, 'muzzle', new THREE.Vector3(0, 0.05, -0.6)));
  vm.eject = gunPoint(gun, 'eject', new THREE.Vector3(0.03, 0.05, -0.05));
  var HT = id !== 'bomb' && handTemplates && (handTemplates[w.slot === 2 ? 'pistol' : 'long'] || handTemplates.long || handTemplates.pistol);
  if (HT) {
    vm.handR = HT.R.clone(true); vm.hR.copy(gunPoint(gun, 'handR', new THREE.Vector3(0, -0.04, 0.02)));
    vm.handR.position.copy(vm.hR); copyRot(gun, 'handR', vm.handR); root.add(vm.handR);
    if (!w.knife && !w.nade) {
      vm.handL = HT.L.clone(true); vm.hL.copy(gunPoint(gun, 'handL', new THREE.Vector3(0, 0, -0.25)));
      vm.handL.position.copy(vm.hL); copyRot(gun, 'handL', vm.handL); root.add(vm.handL);
    }
  }
  if (!w.knife && !w.nade && id !== 'bomb') {
    if (!vm.mag && w.mag) { vm.proxyMag = boxMesh(0.026, w.slot === 2 ? 0.10 : 0.16, w.slot === 2 ? 0.032 : 0.055, vmDark); vm.proxyMag.visible = false; root.add(vm.proxyMag); }
    var f = new THREE.Group(), s = w.silenced ? 0.07 : (w.slot === 2 ? 0.17 : (w.bolt ? 0.34 : 0.26));
    var p1 = new THREE.Mesh(cached('unit', function () { return new THREE.PlaneGeometry(1, 1); }), flashMat), p2 = new THREE.Mesh(p1.geometry, flashMat); p1.scale.set(s, s, 1); p2.scale.set(s * 1.3, s * 0.7, 1);
    p2.rotation.y = Math.PI / 2; p2.position.z = -s * 0.4; f.add(p1, p2);
    f.position.copy(vm.muzzle); f.visible = false; root.add(f); vm.flash = f;
  }
  vmRoot.add(root);
}

function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
function seg(p, a, b) { return smooth((p - a) / (b - a)); }
var _vA = new THREE.Vector3();
function updateViewmodel(dt, now) {
  var w = curWeapon(); if (!w || !vm.root) return;
  var pl = player, spd = Math.hypot(pl.st.vx, pl.st.vz), c = vm.pose;
  // Geri tepme yayı: ani itme, sönümlü dönüş
  var steps = Math.max(1, Math.ceil(dt / 0.006)), h = dt / steps;
  for (var i = 0; i < steps; i++) {
    vm.kickZv += (-vm.kickZ * 420 - vm.kickZv * 30) * h; vm.kickZ += vm.kickZv * h;
    vm.kickRv += (-vm.kickR * 330 - vm.kickRv * 26) * h; vm.kickR += vm.kickRv * h;
  }
  vm.kickY *= Math.exp(-dt * 14);
  vm.lagX *= Math.exp(-dt * 11); vm.lagY *= Math.exp(-dt * 11);
  vm.landDip *= Math.exp(-dt * 9);
  vm.swing = Math.max(0, vm.swing - dt / (vm.swingHeavy ? 0.85 : 0.38));
  vm.drawT = Math.min(1, vm.drawT + dt / Math.max(0.2, (w.draw || 0.6) * 0.75));
  vm.boltT = Math.min(1, vm.boltT + dt / (w.bolt ? w.rate * 0.82 : 0.075));
  vm.inspect = Math.max(0, vm.inspect - dt / 2.6);
  vm.throwT = Math.max(0, vm.throwT - dt / 0.35);
  var target = pl.st.onGround ? Math.min(1, spd / 5.5) * (pl.crouching ? 0.5 : 1) : 0;
  vm.bobAmt += (target - vm.bobAmt) * Math.min(1, dt * 8);
  if (pl.st.onGround) vm.bob += dt * spd * 1.75;
  var bx = Math.sin(vm.bob) * 0.0075 * vm.bobAmt, by = -Math.abs(Math.cos(vm.bob)) * 0.0085 * vm.bobAmt, bz = Math.cos(vm.bob * 2) * 0.004 * vm.bobAmt;
  var dr = 1 - smooth(vm.drawT), idle = Math.sin(now * 0.0013) * 0.0012;
  var px = bx + vm.lagX, py = by + vm.lagY + idle - dr * 0.24 - vm.landDip * 0.05, pz = vm.kickZ + bz;
  var rx = vm.kickR + dr * -0.75, ry = vm.kickY - vm.lagX * 1.5 + dr * 0.35, rz = vm.lagX * 1.8 + bx * 1.5;

  // Şarjör değiştirme evreleri
  var hx = 0, hy = 0, hz = 0, magY = 0, magVis = true, proxy = false;
  if (pl.reloadUntil > simTime) {
    var p = 1 - (pl.reloadUntil - simTime) / w.reload;
    var tiltIn = seg(p, 0, 0.14) * (1 - seg(p, 0.80, 0.97));
    rx += tiltIn * (w.slot === 2 ? 0.30 : 0.20); rz += tiltIn * (w.slot === 2 ? -0.35 : -0.42); py += tiltIn * 0.018; ry += tiltIn * 0.12;
    var magPos = _vA.copy(vm.mag ? vm.magBase : new THREE.Vector3(0, w.slot === 2 ? -0.06 : -0.06, w.slot === 2 ? 0.03 : -0.13));
    var grab = seg(p, 0.05, 0.18), away = seg(p, 0.22, 0.36), back = seg(p, 0.42, 0.60), rel = seg(p, 0.66, 0.80);
    var g = grab * (1 - rel), low = away * (1 - back);
    hx = (magPos.x - vm.hL.x) * g; hy = (magPos.y - 0.05 - vm.hL.y) * g - low * 0.34; hz = (magPos.z - vm.hL.z) * g + low * 0.10;
    magY = -low * 0.34; magVis = !(p > 0.33 && p < 0.42);
    proxy = p > 0.20 && p < 0.61;
    if (p > 0.58 && p < 0.66) py += Math.sin((p - 0.58) / 0.08 * Math.PI) * 0.012; // şarjör oturur
    if (p > 0.80 && p < 0.93) { vm.boltT = Math.min(vm.boltT, Math.abs((p - 0.865) / 0.065)); pz += 0.012 * (1 - vm.boltT); }
  }
  if (w.bolt && vm.boltT < 1 && pl.reloadUntil <= simTime) { // sürgülü tüfek: kolu çek
    var bt = Math.sin(seg(vm.boltT, 0.22, 0.92) * Math.PI);
    rz += bt * 0.20; rx += bt * -0.05; py -= bt * 0.025;
  }
  if (w.knife && vm.swing > 0) {
    var s = 1 - vm.swing;
    if (vm.swingHeavy) { var pull = seg(s, 0, 0.22) * (1 - seg(s, 0.22, 0.34)), th = seg(s, 0.22, 0.34) * (1 - seg(s, 0.45, 1)); pz += pull * 0.10 - th * 0.30; px -= th * 0.14; py += th * 0.05; rx += th * 0.2; }
    else { var sl = seg(s, 0, 0.35), rt = seg(s, 0.4, 1), k = sl * (1 - rt); px += (0.10 - sl * 0.42) * (1 - rt) * (s < 0.02 ? 0 : 1); pz -= k * 0.17; ry += k * 0.9; rz += k * 0.7; }
  }
  if (w.nade) { if (pl.nadeHeld) { pz += 0.08; py += 0.03; } if (vm.throwT > 0) { pz -= Math.sin(vm.throwT * Math.PI) * 0.3; py += Math.sin(vm.throwT * Math.PI) * 0.1; } }
  if (vm.inspect > 0) { var q = Math.sin(vm.inspect * Math.PI); rz += q * 0.55; ry += q * 0.85; px -= q * 0.05; py += q * 0.02; }

  vm.root.position.set(c.p[0] + px, c.p[1] + py, c.p[2] + pz);
  vm.root.rotation.set(c.r[0] + rx, c.r[1] + ry, c.r[2] + rz);
  if (vm.mag) { vm.mag.position.y = vm.magBase.y + magY; vm.mag.visible = magVis; }
  if (vm.proxyMag) { vm.proxyMag.visible = proxy && magVis; vm.proxyMag.position.set(vm.hL.x + hx, vm.hL.y + hy + 0.07, vm.hL.z + hz); }
  if (vm.handL) vm.handL.position.set(vm.hL.x + hx, vm.hL.y + hy, vm.hL.z + hz);
  if (vm.bolt) { var bk = w.bolt ? Math.sin(seg(vm.boltT, 0.25, 0.9) * Math.PI) * 0.085 : (1 - vm.boltT) * (w.slot === 2 ? 0.038 : 0.05); vm.bolt.position.z = vm.boltBase.z + bk; }
  if (vm.handR && w.bolt) { var bh = Math.sin(seg(vm.boltT, 0.12, 0.98) * Math.PI); vm.handR.position.set(vm.hR.x + bh * 0.05, vm.hR.y + bh * 0.07, vm.hR.z - bh * 0.03 + (vm.bolt ? (vm.bolt.position.z - vm.boltBase.z) * bh : 0)); }
  vm.flashT -= dt;
  if (vm.flash) vm.flash.visible = vm.flashT > 0;
  vmMuzzleLight.intensity = vm.flashT > 0 && !w.silenced ? 3.2 : 0;
  if (vm.flashT > 0) vmMuzzleLight.position.set(c.p[0], c.p[1] + 0.05, c.p[2] - 0.5);
}
function vmFire(w) {
  var k = w.kick, heavy = w.bolt ? 2.1 : (w.id === 'deagle' ? 1.7 : (w.slot === 2 ? 0.95 : (w.cat === 'smg' ? 0.72 : 1)));
  vm.kickZv += 1.15 * heavy; vm.kickRv += 1.15 * heavy * (w.slot === 2 ? 1.9 : 0.75); vm.kickY += rand(-0.010, 0.010) * heavy;
  vm.boltT = 0; vm.inspect = 0; vm.flashT = 0.032;
  if (vm.flash) { vm.flash.rotation.z = Math.random() * 6.28; vm.flash.scale.setScalar(rand(0.8, 1.2)); }
}

// ==================== EFEKTLER (havuzlu, bellek sızdırmaz) ====================
var fxGroup = new THREE.Group(); scene.add(fxGroup);
var dustTex = makeSoftTex(214, 192, 150), bloodTex = makeSoftTex(140, 12, 10), sparkTex = makeSoftTex(255, 205, 110), smokeTex = makeSoftTex(168, 172, 172), greyTex = makeSoftTex(110, 105, 98);
function Pool(n, make) { this.a = []; this.i = 0; for (var k = 0; k < n; k++) { var o = make(); o.obj.visible = false; o.life = 0; fxGroup.add(o.obj); this.a.push(o); } }
Pool.prototype.next = function () { var o = this.a[this.i]; this.i = (this.i + 1) % this.a.length; o.obj.visible = true; return o; };
function sprPool(n, tex, blend) { return new Pool(n, function () { return { obj: new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, blending: blend || THREE.NormalBlending })), vx: 0, vy: 0, vz: 0 }; }); }
var puffs = { dust: sprPool(36, dustTex), blood: sprPool(48, bloodTex), spark: sprPool(40, sparkTex, THREE.AdditiveBlending), smoke: sprPool(140, smokeTex), grey: sprPool(40, greyTex) };
function puff(kind, x, y, z, vx, vy, vz, life, s0, s1, grav, op) {
  var o = puffs[kind].next();
  o.obj.position.set(x, y, z); o.vx = vx; o.vy = vy; o.vz = vz; o.life = o.max = life; o.s0 = s0; o.s1 = s1; o.g = grav || 0; o.op = op == null ? 0.9 : op;
  o.obj.material.rotation = Math.random() * 6.28; o.obj.material.opacity = o.op; o.obj.scale.setScalar(s0);
}
var tracerGeo = new THREE.CylinderGeometry(0.012, 0.012, 1, 5, 1, true); tracerGeo.rotateX(Math.PI / 2);
var tracers = new Pool(28, function () { return { obj: new THREE.Mesh(tracerGeo, new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })), d: new THREE.Vector3() }; });
function spawnTracer(ax, ay, az, bx, by, bz) {
  var L = Math.hypot(bx - ax, by - ay, bz - az); if (L < 3) return;
  var o = tracers.next(); o.d.set((bx - ax) / L, (by - ay) / L, (bz - az) / L); o.len = L; o.t = 0; o.ax = ax; o.ay = ay; o.az = az; o.life = 1;
  o.obj.position.set(ax, ay, az); o.obj.lookAt(bx, by, bz); o.obj.scale.set(1, 1, Math.min(2.2, L * 0.3));
}
function holeTex() {
  var c = document.createElement('canvas'); c.width = c.height = 64; var x = c.getContext('2d');
  var g = x.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(12,9,6,1)'); g.addColorStop(0.24, 'rgba(20,15,10,0.95)'); g.addColorStop(0.36, 'rgba(110,94,68,0.75)'); g.addColorStop(0.7, 'rgba(120,102,76,0.25)'); g.addColorStop(1, 'rgba(120,102,76,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
}
function splatTex() {
  var c = document.createElement('canvas'); c.width = c.height = 128; var x = c.getContext('2d');
  for (var i = 0; i < 46; i++) { var a = Math.random() * 6.28, d = Math.pow(Math.random(), 1.6) * 54, r = (1 - d / 62) * 13 * Math.random() + 1.5; x.fillStyle = 'rgba(' + (92 + i % 5 * 8) + ',6,6,' + rand(0.5, 0.9) + ')'; x.beginPath(); x.arc(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, r, 0, 7); x.fill(); }
  return new THREE.CanvasTexture(c);
}
var decGeo = new THREE.PlaneGeometry(1, 1);
function decMat(t) { return new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }); }
var holeMat = decMat(holeTex()), splatMat = decMat(splatTex()), scorchMat = decMat(makeSoftTex(18, 15, 12));
var holes = new Pool(90, function () { return { obj: new THREE.Mesh(decGeo, holeMat) }; });
var splats = new Pool(26, function () { return { obj: new THREE.Mesh(decGeo, splatMat) }; });
var scorches = new Pool(8, function () { return { obj: new THREE.Mesh(decGeo, scorchMat) }; });
var _n = new THREE.Vector3();
function placeDecal(pool, h, size) {
  var o = pool.next(); o.obj.position.set(h.x + h.nx * 0.012, h.y + h.ny * 0.012, h.z + h.nz * 0.012);
  o.obj.lookAt(_n.set(h.x + h.nx, h.y + h.ny, h.z + h.nz)); o.obj.rotateZ(Math.random() * 6.28); o.obj.scale.setScalar(size); return o;
}
function clearFx() {
  [holes, splats, scorches, tracers, puffs.dust, puffs.blood, puffs.spark, puffs.smoke, puffs.grey, shells].forEach(function (p) { p.a.forEach(function (o) { o.obj.visible = false; o.life = 0; }); });
}
var shellGeo = new THREE.CylinderGeometry(0.0055, 0.0055, 0.034, 6), shellMat = new THREE.MeshStandardMaterial({ color: 0xd9a838, roughness: 0.3, metalness: 0.7 });
var shells = new Pool(24, function () { return { obj: new THREE.Mesh(shellGeo, shellMat), vx: 0, vy: 0, vz: 0 }; });
function spawnShell(x, y, z, vx, vy, vz) { var o = shells.next(); o.obj.position.set(x, y, z); o.vx = vx; o.vy = vy; o.vz = vz; o.life = 3.5; o.hit = 0; Snd.shellDrop(); }
function impactFx(h, d) {
  placeDecal(holes, h, rand(0.09, 0.13));
  var k = h.kind === 'metal' ? 'spark' : 'dust';
  for (var i = 0; i < 4; i++) puff('dust', h.x + h.nx * 0.05, h.y + h.ny * 0.05, h.z + h.nz * 0.05, h.nx * rand(0.6, 2.2) + rand(-0.5, 0.5), h.ny * rand(0.6, 2) + rand(0, 0.7), h.nz * rand(0.6, 2.2) + rand(-0.5, 0.5), rand(0.3, 0.6), 0.07, rand(0.28, 0.5), -0.6, 0.6);
  if (k === 'spark' || Math.random() < 0.35) for (i = 0; i < 3; i++) puff('spark', h.x, h.y, h.z, h.nx * 3 + rand(-2, 2), h.ny * 3 + rand(0, 2.4), h.nz * 3 + rand(-2, 2), rand(0.1, 0.22), 0.05, 0.02, -9, 1);
}
function bloodFx(x, y, z, d, head) {
  var n = head ? 9 : 5;
  for (var i = 0; i < n; i++) { var s = rand(0.8, head ? 4.4 : 3); puff('blood', x, y, z, d.x * s + rand(-0.8, 0.8), d.y * s + rand(-0.2, 1.3), d.z * s + rand(-0.8, 0.8), rand(0.22, 0.48), head ? 0.13 : 0.09, rand(0.22, head ? 0.5 : 0.34), -5, 0.85); }
  var h = _hitTmp; // arkadaki duvara sıçrama
  if (world && world.raycast(x, y, z, d.x, d.y, d.z, 3.2, h)) placeDecal(splats, h, rand(0.45, head ? 1.1 : 0.75));
}
var _hitTmp = { dist: 0, x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, kind: '' };
function updateFx(dt) {
  var k, i, o;
  for (k in puffs) for (i = 0; i < puffs[k].a.length; i++) {
    o = puffs[k].a[i]; if (o.life <= 0) continue;
    o.life -= dt; if (o.life <= 0) { o.obj.visible = false; continue; }
    var t = 1 - o.life / o.max; o.vy += o.g * dt;
    o.obj.position.x += o.vx * dt; o.obj.position.y += o.vy * dt; o.obj.position.z += o.vz * dt;
    if (k === 'smoke') { o.vx *= 1 - dt * 1.5; o.vy *= 1 - dt * 1.5; o.vz *= 1 - dt * 1.5; o.obj.scale.setScalar(lerp(o.s0, o.s1, Math.min(1, t * 9))); o.obj.material.opacity = o.op * Math.min(1, (1 - t) * 5) * Math.min(1, t * 30); }
    else { o.obj.scale.setScalar(lerp(o.s0, o.s1, Math.sqrt(t))); o.obj.material.opacity = o.op * (1 - t); }
  }
  for (i = 0; i < tracers.a.length; i++) {
    o = tracers.a[i]; if (o.life <= 0) continue;
    o.t += dt * 190; if (o.t >= o.len) { o.life = 0; o.obj.visible = false; continue; }
    o.obj.position.set(o.ax + o.d.x * o.t, o.ay + o.d.y * o.t, o.az + o.d.z * o.t);
  }
  for (i = 0; i < shells.a.length; i++) {
    o = shells.a[i]; if (o.life <= 0) continue;
    o.life -= dt; if (o.life <= 0) { o.obj.visible = false; continue; }
    if (o.hit > 2) continue;
    o.vy -= 14 * dt; var p = o.obj.position; p.x += o.vx * dt; p.y += o.vy * dt; p.z += o.vz * dt; o.obj.rotation.x += 21 * dt; o.obj.rotation.z += 13 * dt;
    if (o.vy < 0) { var gy = world ? world.supportY(p.x, p.z, p.y + 0.1) : 0; if (gy != null && p.y < gy + 0.012) { p.y = gy + 0.012; o.vy = -o.vy * 0.35; o.vx *= 0.5; o.vz *= 0.5; if (++o.hit > 2) o.obj.rotation.x = Math.PI / 2; } }
  }
  if (worldFlashT > 0) { worldFlashT -= dt; if (worldFlashT <= 0) worldMuzzleLight.intensity = 0; }
}
function worldFlash(x, y, z, i) { worldMuzzleLight.position.set(x, y, z); worldMuzzleLight.intensity = i; worldFlashT = 0.045; }

// ==================== OYUNCULAR ====================
var EYE_STAND = 1.64, EYE_CROUCH = 1.16, H_STAND = 1.80, H_CROUCH = 1.30, RADIUS = 0.40;
var GRAV = 20.0, JUMP_V = 6.75, TICK = 1 / 64;
var simTime = 0;   // oyun saati (sn) — duraklatınca durur, bütün zamanlayıcılar buna bağlı
var actors = [], bots = [], player = null;
var botsGroup = new THREE.Group(); scene.add(botsGroup);
var keysDown = {}, mouseDown = false, mouse2Down = false;
var aim = { yaw: 0, pitch: 0 };

function newActor(name, side, isPlayer) {
  return {
    name: name, side: side, isPlayer: !!isPlayer, alive: false,
    st: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, height: H_STAND, radius: RADIUS, onGround: true, landedSpeed: 0 },
    px: 0, py: 0, pz: 0, rx: 0, ry: 0, rz: 0, eye: EYE_STAND, eyePrev: EYE_STAND, stepOff: 0,
    yaw: 0, pitch: 0, crouching: false, walking: false, hp: 100, armor: 0, kit: false, hasBomb: false, money: 800,
    inv: { 1: null, 2: null, 3: 'bayonet' }, nades: { he: 0, flash: 0, smoke: 0 }, nadeSel: 'he', slot: 2, prevSlot: 3,
    nextFire: 0, reloadUntil: 0, drawUntil: 0, heat: 0, shots: 0, lastShot: -9, punchP: 0, punchY: 0, kickDir: 1,
    slowUntil: 0, blindUntil: 0, protUntil: 0, respawnAt: 0, stepDist: 0, kills: 0, deaths: 0, hs: 0, streak: 0, lastKill: -9, ping: 0,
    spottedUntil: 0, dmgLog: null
  };
}
function isEnemy(a, b) { return a !== b && (cfg.dmMode === 'ffa' || a.side !== b.side); }
function gunOf(a) { var s = a.inv[a.slot]; return a.slot === 3 ? WEAPONS[a.inv[3]] : (a.slot === 4 ? WEAPONS[a.nadeSel] : (a.slot === 5 ? WEAPONS.bomb : (s ? WEAPONS[s.id] : null))); }
function curWeapon() { return player ? gunOf(player) : null; }
function curWeaponId() { var w = curWeapon(); return w ? w.id : null; }
function giveGun(a, id) { var w = WEAPONS[id]; a.inv[w.slot] = { id: id, mag: w.mag, res: w.res }; }
function bestSlot(a) { return a.inv[1] ? 1 : (a.inv[2] ? 2 : 3); }
function eyePos(a, out) { return out.set(a.rx, a.ry + a.eye, a.rz); }

function spawnActor(a, x, y, z, yaw) {
  var s = a.st; s.x = x; s.y = y; s.z = z; s.vx = s.vy = s.vz = 0; s.height = H_STAND; s.onGround = true; s.landedSpeed = 0;
  a.px = a.rx = x; a.py = a.ry = y; a.pz = a.rz = z; a.eye = a.eyePrev = EYE_STAND; a.stepOff = 0;
  a.yaw = yaw; a.pitch = 0; a.hp = 100; a.alive = true; a.crouching = false; a.heat = a.shots = 0; a.punchP = a.punchY = 0;
  a.reloadUntil = 0; a.nextFire = simTime + 0.2; a.drawUntil = simTime + 0.4; a.slowUntil = a.blindUntil = 0; a.dmgLog = {}; a.nadeHeld = false;
  if (a.isPlayer) { rescope = 0; startReloadSoon = 0; aim.yaw = yaw; aim.pitch = 0; setScope(0); $('death-banner').classList.remove('visible'); $('flash-overlay').style.opacity = 0; rebuildViewmodel(); vm.drawT = 0; }
  else { a.rig.reset(); a.rig.group.visible = true; a.ai = newAi(); syncBotGun(a); }
}

// ==================== HAREKET ====================
// Zeminde sürtünme + ivme, havada sınırlı yönlendirme (zıplarken fareyle dönerek hız korunur).
function moveActor(a, wx, wz, wishSpeed, jump, dt) {
  var s = a.st;
  if (simTime < a.slowUntil) wishSpeed *= 0.55;
  if (s.onGround) {
    if (jump) { s.vy = JUMP_V; s.onGround = false; if (a.isPlayer) Snd.jump(); else Snd.step({ x: s.x, y: s.y, z: s.z }, 0.7, 'stone'); }
    else {
      var sp = Math.hypot(s.vx, s.vz);
      if (sp > 0.001) { var drop = Math.max(sp, 1.9) * 5.2 * dt, k = Math.max(0, sp - drop) / sp; s.vx *= k; s.vz *= k; }
      accel(s, wx, wz, wishSpeed, wishSpeed, 7.0, dt);
      s.vy = Math.min(0, s.vy);
    }
  }
  if (!s.onGround) { accel(s, wx, wz, Math.min(wishSpeed, 0.80), wishSpeed, 11, dt); s.vy -= GRAV * dt; }
  var y0 = s.y, wasG = s.onGround;
  world.move(s, dt);
  if (s.y < -20) { var p = nav && nav.nearest({ x: s.x, y: 0, z: s.z }, 60); if (p) { s.x = p.x; s.y = p.y + 0.1; s.z = p.z; s.vy = 0; } }
  if (wasG && s.onGround) { var dy = s.y - y0; if (Math.abs(dy) > 0.06) a.stepOff = clamp(a.stepOff - dy, -0.5, 0.5); }
  a.stepOff *= Math.exp(-dt * 13);
  if (s.landedSpeed > 3) {
    var pos = a.isPlayer ? null : { x: s.x, y: s.y, z: s.z };
    if (a.isPlayer) { Snd.land(clamp(s.landedSpeed / 14, 0.2, 1)); vm.landDip = clamp(s.landedSpeed / 9, 0, 1.3); } else Snd.step(pos, 0.9, 'stone');
    s.vx *= 0.82; s.vz *= 0.82;
    if (s.landedSpeed > 13.5) damage(a, (s.landedSpeed - 13.5) * 11, 'leg', null, null, null, 1);
  }
  s.landedSpeed = 0;
  // Adım sesi: süreye değil, gidilen yola bağlı
  if (s.onGround) {
    var v = Math.hypot(s.vx, s.vz); a.stepDist += v * dt;
    if (a.stepDist > 2.15) { a.stepDist = 0; if (v > 3.9 && !a.crouching && !a.walking) { a.noiseAt = simTime; Snd.step(a.isPlayer ? null : { x: s.x, y: s.y, z: s.z }, a.isPlayer ? 0.5 : 1, 'stone'); } }
  }
}
function accel(s, wx, wz, cap, wish, rate, dt) {
  var cur = s.vx * wx + s.vz * wz, add = cap - cur; if (add <= 0) return;
  var ac = Math.min(add, rate * wish * dt); s.vx += wx * ac; s.vz += wz * ac;
}
function setCrouch(a, want, dt) {
  var s = a.st;
  if (want && !a.crouching) { a.crouching = true; if (!s.onGround) { s.y += H_STAND - H_CROUCH; a.py += H_STAND - H_CROUCH; a.eye = EYE_CROUCH; a.eyePrev = EYE_CROUCH; } s.height = H_CROUCH; }
  else if (!want && a.crouching) {
    if (s.onGround) { if (world.canStand(s.x, s.y, s.z, H_STAND)) { a.crouching = false; s.height = H_STAND; } }
    else if (world.canStand(s.x, s.y - (H_STAND - H_CROUCH), s.z, H_STAND)) { s.y -= H_STAND - H_CROUCH; a.py -= H_STAND - H_CROUCH; a.eye = a.eyePrev = EYE_STAND; a.crouching = false; s.height = H_STAND; }
  }
  var t = a.crouching ? EYE_CROUCH : EYE_STAND; a.eyePrev = a.eye;
  a.eye += clamp(t - a.eye, -3.4 * dt, 3.4 * dt);
}
function separate(a) { // oyuncular iç içe geçmesin
  for (var i = 0; i < actors.length; i++) {
    var b = actors[i]; if (b === a || !b.alive) continue;
    var dx = a.st.x - b.st.x, dz = a.st.z - b.st.z, d2 = dx * dx + dz * dz;
    if (d2 < 0.62 && d2 > 1e-5 && Math.abs(a.st.y - b.st.y) < 1.5) { var d = Math.sqrt(d2), f = (0.79 - d) * 5; a.st.vx += dx / d * f; a.st.vz += dz / d * f; }
  }
}

// ==================== ATEŞ ====================
var _o = new THREE.Vector3(), _d = new THREE.Vector3(), _hw = { dist: 0, x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, kind: '' }, _tmpV = new THREE.Vector3();
function dirFrom(yaw, pitch, out) { var c = Math.cos(pitch); return out.set(-Math.sin(yaw) * c, Math.sin(pitch), -Math.cos(yaw) * c); }
function spreadOf(a, w) {
  if (!w.sp) return 0.002;
  var v = Math.hypot(a.st.vx, a.st.vz), s = (a.crouching && a.st.onGround) ? w.sp[0] : w.sp[1];
  s += w.sp[2] * clamp((v - 1.4) / 4.4, 0, 1);
  if (!a.st.onGround) s += w.sp[3];
  if (w.scope && a.isPlayer && !isScoped) s += w.noScope;
  if (w.scope && a.isPlayer && isScoped) s += Math.max(0, 0.03 * (1 - (simTime - scopeAt) / 0.18));
  return s + Math.min(w.spMax, w.heat * Math.pow(a.heat, 1.35));
}
function decayRecoil(a, dt) {
  var w = gunOf(a), idle = simTime - a.lastShot;
  if (idle > (w && w.rate ? w.rate * 1.35 : 0.2)) a.heat = Math.max(0, a.heat - dt * (w && w.slot === 2 ? 6.5 : 15));
  if (a.heat <= 0.01) a.shots = 0;
  var len = Math.hypot(a.punchP, a.punchY); if (len < 0.001) { a.punchP = a.punchY = 0; return; }
  var nl = Math.max(0, len - (8.0 + len * (idle > 0.16 ? 5.5 : 1.3)) * dt); a.punchP *= nl / len; a.punchY *= nl / len;
}
function applyKick(a, w) {
  var k = w.kick, n = a.heat, mv = a.st.onGround ? (a.crouching ? 0.82 : 1 + 0.35 * clamp(Math.hypot(a.st.vx, a.st.vz) / 5, 0, 1)) : 1.7;
  if (w.flips.indexOf(a.shots) >= 0) a.kickDir = -a.kickDir;
  a.punchP = Math.min(k[4] * mv, a.punchP + (k[0] + k[1] * n) * mv);
  a.punchY = clamp(a.punchY + a.kickDir * (k[2] + k[3] * n) * mv * rand(0.8, 1.15), -k[5] * mv, k[5] * mv);
}
function tryAttack(a, heavy) {
  if (!a.alive || simTime < a.nextFire || simTime < a.drawUntil || roundFrozen()) return false;
  var w = gunOf(a); if (!w) return false;
  if (w.knife) { knifeAttack(a, w, heavy); return true; }
  if (w.nade || w.id === 'bomb') return false;
  if (a.reloadUntil > simTime) return false;
  var g = a.inv[a.slot];
  if (g.mag <= 0) { if (a.isPlayer) { Snd.dryFire(); a.nextFire = simTime + 0.25; } startReload(a); return false; }
  a.nextFire = Math.max(a.nextFire + w.rate, simTime + w.rate - TICK); // sabit atış hızı, FPS'e bağlı değil
  g.mag--; a.protUntil = 0; a.lastShotLoud = w.silenced ? 0.35 : 1;
  if (a.shots === 0) a.kickDir = 1;
  // Yön: o an ekranda gördüğün bakış (nişan + tepme). Bot için de aynı kural.
  eyePos(a, _o);
  if (a.isPlayer) _o.copy(camera.position);
  var yaw = a.isPlayer ? aim.yaw + a.punchY * DEG : a.yaw + a.punchY * DEG * a.ai.rc, pit = a.isPlayer ? aim.pitch + a.punchP * DEG : a.pitch + a.punchP * DEG * a.ai.rc;
  var sp = spreadOf(a, w), ang = Math.random() * 6.2832, r = Math.sqrt(Math.random()) * sp;
  dirFrom(yaw, pit, _d);
  var rx = Math.cos(yaw), rz = -Math.sin(yaw), ux = Math.sin(yaw) * Math.sin(pit), uy = Math.cos(pit), uz = Math.cos(yaw) * Math.sin(pit), sx = Math.cos(ang) * r, sy = Math.sin(ang) * r;
  _d.x += rx * sx + ux * sy; _d.y += uy * sy; _d.z += rz * sx + uz * sy; _d.normalize();
  a.heat++; a.shots++; a.lastShot = simTime; a.spottedUntil = simTime + (w.silenced ? 0 : 1.2);
  fireBullet(a, w, _o.clone(), _d.clone());
  applyKick(a, w);
  if (a.isPlayer) {
    Snd.shot(w.id, null); vmFire(w);
    if (!isScoped) {
      if (!w.silenced) worldFlash(_o.x + _d.x * 0.9, _o.y - 0.1, _o.z + _d.z * 0.9, 1.6);
    }
    if (!w.bolt) ejectPlayerShell(); else { setTimeout(function () { if (gameState === 'playing' && player.alive && curWeapon() === w) { Snd.bolt(w.id); ejectPlayerShell(); } }, 380); if (isScoped) { rescope = isScoped; setScope(0); } }
    if (g.mag === 0) startReloadSoon = simTime + 0.18;
    updateWeaponHud();
  } else {
    a.rig.recoil = 1;
    var mz = botMuzzle(a);
    Snd.shot(w.id, { x: mz.x, y: mz.y, z: mz.z }, world.blocked(mz.x, mz.y, mz.z, camera.position.x, camera.position.y, camera.position.z));
    if (!w.silenced) { puff('spark', mz.x, mz.y, mz.z, 0, 0, 0, 0.045, 0.42, 0.55, 0, 1); worldFlash(mz.x, mz.y, mz.z, 1.8); }
    if (g.mag === 0) startReload(a);
  }
  if (!w.silenced || Math.random() < 0.25) alertBots(a, w.silenced ? 9 : 42);
  return true;
}
var startReloadSoon = 0, scopeAt = 0, rescope = 0;
function ejectPlayerShell() {
  var cy = Math.cos(aim.yaw), sy = Math.sin(aim.yaw), p = camera.position;
  spawnShell(p.x - sy * 0.42 + cy * 0.17, p.y - 0.13, p.z - cy * 0.42 - sy * 0.17, player.st.vx + cy * rand(1.8, 2.8), rand(1.4, 2.4), player.st.vz - sy * rand(1.8, 2.8));
}
function botMuzzle(a) { return _tmpV.set(a.rx - Math.sin(a.yaw) * 0.75, a.ry + a.eye - 0.17, a.rz - Math.cos(a.yaw) * 0.75); }
var _pc = [];
function capsOf(a) {
  if (!a.isPlayer) return a.rig.capsules();
  var e = a.ry + a.eye, x = a.rx, z = a.rz, y = a.ry; _pc.length = 0;
  _pc.push({ zone: 'head', a: { x: x, y: e - 0.03, z: z }, b: { x: x, y: e + 0.05, z: z }, r: 0.125 }, { zone: 'chest', a: { x: x, y: e - 0.52, z: z }, b: { x: x, y: e - 0.33, z: z }, r: 0.2 },
    { zone: 'stomach', a: { x: x, y: e - 0.74, z: z }, b: { x: x, y: e - 0.60, z: z }, r: 0.19 }, { zone: 'leg', a: { x: x, y: y + 0.1, z: z }, b: { x: x, y: e - 0.82, z: z }, r: 0.15 });
  return _pc;
}
function traceActors(shooter, o, d, maxD) {
  var best = null;
  for (var i = 0; i < actors.length; i++) {
    var t = actors[i]; if (t === shooter || !t.alive) continue;
    var cx = t.rx - o.x, cy = t.ry + 0.95 - o.y, cz = t.rz - o.z, pr = cx * d.x + cy * d.y + cz * d.z;
    if (pr < -1 || pr > maxD + 1) continue;
    if (cx * cx + cy * cy + cz * cz - pr * pr > 1.7) continue; // kaba küre eleme
    if (!isEnemy(shooter, t)) continue;                         // dost ateşi kapalı
    var h = hitCapsules(o, d, capsOf(t), best ? best.dist : maxD);
    if (h) best = { dist: h.dist, zone: h.zone, actor: t };
  }
  return best;
}
function fireBullet(a, w, o, d) {
  var mult = 1, pen = w.pen, gone = 0, first = true;
  var end = _tmpV.set(0, 0, 0);
  for (var pass = 0; pass < 3; pass++) {
    var hitW = world.raycast(o.x, o.y, o.z, d.x, d.y, d.z, 200, _hw), wd = hitW ? _hw.dist : 200;
    var ha = traceActors(a, o, d, wd), stop = ha ? ha.dist : wd;
    if (first) {
      first = false;
      if (!a.isPlayer || a.shots % 3 === 1 || w.bolt) {
        var m = a.isPlayer ? new THREE.Vector3(o.x + d.x * 0.9 + Math.cos(aim.yaw) * 0.12, o.y + d.y * 0.9 - 0.10, o.z + d.z * 0.9 - Math.sin(aim.yaw) * 0.12) : botMuzzle(a).clone();
        if (!w.silenced || a.isPlayer) spawnTracer(m.x, m.y, m.z, o.x + d.x * stop, o.y + d.y * stop, o.z + d.z * stop);
      }
      if (!a.isPlayer && player.alive) { // yanından geçen mermi
        var qx = camera.position.x - o.x, qy = camera.position.y - o.y, qz = camera.position.z - o.z, q = qx * d.x + qy * d.y + qz * d.z;
        if (q > 2 && q < stop) { var mx = o.x + d.x * q, my = o.y + d.y * q, mz = o.z + d.z * q; if (Math.hypot(mx - camera.position.x, my - camera.position.y, mz - camera.position.z) < 1.6 && !(ha && ha.actor === player)) Snd.whiz({ x: mx, y: my, z: mz }); }
      }
    }
    if (ha) {
      var dist = gone + ha.dist, dm = w.dmg * mult * Math.pow(w.fall, dist / 10) * HIT_MULT[ha.zone];
      var x = o.x + d.x * ha.dist, y = o.y + d.y * ha.dist, z = o.z + d.z * ha.dist;
      hitActor(ha.actor, dm, ha.zone, a, w, d, x, y, z, pass > 0);
      return;
    }
    if (!hitW) return;
    impactFx(_hw, d);
    if (_hw.dist < 45 || !a.isPlayer) Snd.impact({ x: _hw.x, y: _hw.y, z: _hw.z }, _hw.kind || 'stone');
    if (pen <= 0.02 || pass === 2) return;
    var iv = world.raycastAll(_hw.x - d.x * 0.02, _hw.y - d.y * 0.02, _hw.z - d.z * 0.02, d.x, d.y, d.z, 2.5);
    if (!iv.length) return;
    var th = iv[0].exit - Math.max(0, iv[0].enter), cost = th * (_hw.kind === 'wood' ? 0.42 : (_hw.kind === 'metal' ? 0.75 : 1));
    if (!(cost < pen)) return;
    mult *= clamp(1 - 0.25 - 0.55 * cost / w.pen, 0.15, 0.8); pen -= cost + 0.05;
    var adv = _hw.dist - 0.02 + iv[0].exit + 0.01; gone += adv;
    o.set(o.x + d.x * adv, o.y + d.y * adv, o.z + d.z * adv);
    puff('dust', o.x, o.y, o.z, d.x * 2, d.y * 2 + 0.4, d.z * 2, 0.4, 0.06, 0.35, -0.5, 0.6);
  }
}
function knifeAttack(a, w, heavy) {
  a.nextFire = simTime + (heavy ? 1.0 : 0.46); a.protUntil = 0;
  if (a.isPlayer) { vm.swing = 1; vm.swingHeavy = !!heavy; vm.inspect = 0; }
  Snd.knife('swing');
  var target = a;
  after(heavy ? 0.13 : 0.05, function () {
    if (!a.alive) return;
    eyePos(a, _o); if (a.isPlayer) _o.copy(camera.position);
    var reach = heavy ? 1.35 : 1.75, best = null, offs = heavy ? [0, 0.12, -0.12] : [0, 0.14, -0.14, 0.28, -0.28];
    for (var i = 0; i < offs.length && !best; i++) {
      dirFrom((a.isPlayer ? aim.yaw : a.yaw) + offs[i], a.isPlayer ? aim.pitch : a.pitch, _d);
      var hw = world.raycast(_o.x, _o.y, _o.z, _d.x, _d.y, _d.z, reach, _hw), h = traceActors(a, _o, _d, hw ? _hw.dist : reach);
      if (h) best = h;
      else if (hw && i === offs.length - 1) { Snd.knife('hitWall'); placeDecal(holes, _hw, 0.07); puff('spark', _hw.x, _hw.y, _hw.z, 0, 0.5, 0, 0.12, 0.05, 0.12, -3, 1); }
    }
    if (!best) return;
    var t = best.actor, back = Math.cos(wrapAngle(t.isPlayer ? aim.yaw - a.yaw : t.yaw - (a.isPlayer ? aim.yaw : a.yaw))) > 0.55;
    Snd.knife('hitBody');
    hitActor(t, heavy ? (back ? 190 : 62) : (back ? 45 : 22), 'chest', a, w, _d.clone(), _o.x + _d.x * best.dist, _o.y + _d.y * best.dist, _o.z + _d.z * best.dist, false);
  });
}

// Simülasyon saatine bağlı gecikmeler (duraklatınca bekler)
var timers = [];
function after(sec, fn) { timers.push({ t: simTime + sec, fn: fn }); }
function runTimers() { for (var i = timers.length - 1; i >= 0; i--) if (timers[i].t <= simTime) { var f = timers[i].fn; timers.splice(i, 1); f(); } }

// ==================== HASAR ====================
function hitActor(t, dmg, zone, by, w, d, x, y, z, wall) {
  if (simTime < t.protUntil) return;
  var hs = zone === 'head', armored = t.armor > 0 && zone !== 'leg';
  bloodFx(x, y, z, d, hs);
  if (hs && armored) { for (var i = 0; i < 5; i++) puff('spark', x, y, z, rand(-2, 2) - d.x * 2, rand(0, 3), rand(-2, 2) - d.z * 2, 0.16, 0.05, 0.02, -8, 1); }
  if (by.isPlayer) { Snd.hit(hs ? (armored ? 'helmet' : 'head') : 'body'); if (cfg.hitmark) flashHitmark(hs); }
  if (!t.isPlayer) { t.rig.flinch = 1; t.rig.flinchDir = Math.random() < 0.5 ? -1 : 1; }
  t.slowUntil = simTime + (w.slot === 1 ? 0.30 : 0.18);
  damage(t, dmg, zone, by, w, d, armored ? w.ap || 0.85 : 1, wall);
}
function damage(t, dmg, zone, by, w, d, ap, wall) {
  if (!t.alive) return;
  var hpD = dmg * ap; if (ap < 1) { t.armor = Math.max(0, t.armor - (dmg - hpD) * 0.6); }
  hpD = Math.max(1, Math.round(hpD));
  if (by) { var k = by.name; if (!t.dmgLog) t.dmgLog = {}; t.dmgLog[k] = t.dmgLog[k] || { d: 0, n: 0 }; t.dmgLog[k].d += Math.min(hpD, t.hp); t.dmgLog[k].n++; }
  t.hp -= hpD;
  if (t.isPlayer) {
    Snd.hurt();
    if (t.armor <= 0 || zone === 'head') { t.punchP = clamp(t.punchP + (zone === 'head' ? 3.2 : 1.5), 0, 8); t.punchY += rand(-1.2, 1.2); }
    showDamageDir(by, hpD); updateHud(true);
  } else if (by && t.ai) { t.ai.hurtBy = by; t.ai.hurtAt = simTime; }
  if (t.hp <= 0) killActor(t, by, w, zone === 'head', d, wall);
}
function killActor(t, by, w, hs, d, wall) {
  t.hp = 0; t.alive = false; t.deaths++; t.streak = 0; t.respawnAt = simTime + (cfg.dmMode === 'bomb' ? 1e9 : 2.2);
  dropOnDeath(t);
  if (by && by !== t) {
    if (isEnemy(by, t)) { by.kills++; if (hs) by.hs++; by.money = Math.min(16000, by.money + (w && w.reward || 300)); } else by.kills--;
    by.streak = simTime - by.lastKill < 4.5 ? by.streak + 1 : 1; by.lastKill = simTime;
    if (by.isPlayer) {
      Snd.kill();
      if (cfg.dmMode !== 'bomb') { by.hp = Math.min(100, by.hp + (hs ? 35 : 20)); var g = by.inv[by.slot]; if (g && g.id) g.res = WEAPONS[g.id].res; }
      if (by.streak >= 2) showAnnouncer(by.streak >= 5 ? 'DURDURULAMIYOR!' : by.streak + ' SERİ', (hs ? 'Kafadan · ' : '') + t.name, hs ? '#facc15' : '#ffb000');
      updateWeaponHud();
    }
  }
  addKillfeed(by, w, t, hs, wall);
  if (t.isPlayer) {
    setScope(0); mouseDown = false; t.nadeHeld = false; plant.who = plant.who === t ? null : plant.who;
    $('death-title').textContent = by && by !== t ? by.name + ' seni vurdu' : 'Öldün';
    var dl = by && t.dmgLog[by.name], ml = by && by.dmgLog && by.dmgLog[t.name];
    $('death-sub').textContent = (by && by !== t ? (w ? w.kf : '') + (hs ? ' · kafadan' : '') + (dl ? ' · Yediğin: ' + Math.round(dl.d) + ' (' + dl.n + ' isabet)' : '') + (ml ? ' · Verdiğin: ' + Math.round(ml.d) + ' (' + ml.n + ' isabet)' : '') + ' · Kalan canı: ' + Math.max(0, Math.round(by.hp)) : '');
    $('death-banner').classList.add('visible'); after(3.2, function () { if (cfg.dmMode === 'bomb') $('death-banner').classList.remove('visible'); });
    spec.target = by && by !== t ? by : null; spec.until = simTime + 2.6; vmRoot.visible = false;
  } else {
    var fx = -Math.sin(t.yaw), fz = -Math.cos(t.yaw), dot = d ? d.x * fx + d.z * fz : -1;
    t.rig.die(dot > 0.1 ? 1 : -1, rand(-1, 1)); t.corpseUntil = simTime + (cfg.dmMode === 'bomb' ? 1e9 : 2.1);
    t.st.height = 0.4;
  }
  if (cfg.dmMode === 'bomb') checkRoundEnd();
}

// ==================== SİLAH İŞLEMLERİ ====================
function switchSlot(a, slot, quiet) {
  if (!(slot >= 1 && slot <= 5)) return;
  if (slot === 4) {
    var order = ['he', 'flash', 'smoke'], start = a.slot === 4 ? order.indexOf(a.nadeSel) + 1 : 0, f = null;
    for (var i = 0; i < 3; i++) { var id = order[(start + i) % 3]; if (a.nades[id] > 0) { f = id; break; } }
    if (!f || (a.slot === 4 && f === a.nadeSel)) return; a.nadeSel = f;
  } else {
    if (slot === a.slot) return;
    if (slot === 5 && !a.hasBomb) return;
    if ((slot === 1 || slot === 2) && !a.inv[slot]) return;
  }
  if (slot !== a.slot && a.slot) a.prevSlot = a.slot;
  a.slot = slot; a.reloadUntil = 0; a.heat = 0; a.shots = 0; a.nadeHeld = false;
  var w = gunOf(a); a.drawUntil = simTime + (w.draw || 0.6); a.nextFire = Math.max(a.nextFire, a.drawUntil);
  if (a.isPlayer) { setScope(0); rescope = 0; startReloadSoon = 0; rebuildViewmodel(); vm.drawT = 0; vm.swing = 0; vm.boltT = 1; vm.inspect = 0; if (!quiet) Snd.draw(w.id); updateWeaponHud(); }
  else syncBotGun(a);
}
function setScope(lv) {
  var w = curWeapon(); if (lv && !(w && w.scope)) lv = 0;
  if (lv && !isScoped) scopeAt = simTime;
  if (lv !== isScoped && gameState === 'playing') Snd.ui('click');
  isScoped = lv;
  $('scope-overlay').classList.toggle('visible', !!lv);
  vmRoot.visible = !lv; applyFov();
}
function startReload(a) {
  var g = a.inv[a.slot]; if (!g || !g.id || a.reloadUntil > simTime) return;
  var w = WEAPONS[g.id]; if (g.mag >= w.mag || g.res <= 0) return;
  a.reloadUntil = simTime + w.reload; a.reloadSlot = a.slot; a.heat = 0;
  if (a.isPlayer) {
    setScope(0); rescope = 0; vm.inspect = 0;
    [['out', 0.22], ['in', 0.60], ['rack', 0.82]].forEach(function (s) { after(w.reload * s[1], function () { if (a.reloadUntil > simTime && a.inv[a.slot] === g) Snd.reload(w.id, s[0]); }); });
    updateWeaponHud();
  }
}
function finishReload(a) {
  if (a.reloadUntil > 0 && simTime >= a.reloadUntil) {
    a.reloadUntil = 0; var g = a.inv[a.slot]; if (!g || !g.id || a.reloadSlot !== a.slot) return;
    var w = WEAPONS[g.id], n = Math.min(w.mag - g.mag, g.res); g.mag += n; if (cfg.dmMode === 'bomb') g.res -= n; a.shots = 0;
    if (a.isPlayer) updateWeaponHud();
  }
}

// ==================== YERDEKİ SİLAHLAR ====================
var drops = [];
function dropItem(id, data, x, y, z, vx, vz) {
  var m = makeGunMesh(id); if (!m) return;
  var g = new THREE.Group(); if (id !== 'bomb') { m.rotation.z = Math.PI / 2; m.position.y = 0.03; } g.add(m); g.position.set(x, y, z); g.rotation.y = Math.random() * 6.28;
  m.traverse(function (n) { if (n.isMesh) n.castShadow = true; });
  scene.add(g); drops.push({ id: id, data: data, g: g, vx: vx, vy: 1.5, vz: vz, rest: false, at: simTime });
  if (drops.length > 22) for (var i = 0; i < drops.length; i++) if (drops[i].id !== 'bomb') { scene.remove(drops[i].g); drops.splice(i, 1); break; }
}
function dropOnDeath(t) {
  var s = t.st, g = t.inv[1] || t.inv[2];
  if (cfg.dmMode === 'bomb') { if (g) dropItem(g.id, g, s.x, s.y + 0.9, s.z, s.vx * 0.3 + rand(-1, 1), s.vz * 0.3 + rand(-1, 1)); t.inv[1] = null; t.inv[2] = null; t.nades = { he: 0, flash: 0, smoke: 0 }; t.armor = 0; t.kit = false; }
  if (t.hasBomb) dropBomb(t);
}
function dropBomb(t) { t.hasBomb = false; dropItem('bomb', null, t.st.x, t.st.y + 0.8, t.st.z, -Math.sin(t.yaw) * 2, -Math.cos(t.yaw) * 2); if (t.side === player.side) showAnnouncer('BOMBA DÜŞTÜ', t.name, '#ff8f5a'); }
function dropCurrent() {
  var a = player; if (!a.alive || cfg.dmMode !== 'bomb') return;
  var fx = -Math.sin(aim.yaw) * 4.2, fz = -Math.cos(aim.yaw) * 4.2;
  if (a.slot === 5) { a.hasBomb = false; dropItem('bomb', null, a.st.x, a.st.y + 1.2, a.st.z, fx, fz); }
  else { var g = a.inv[a.slot]; if (a.slot > 2 || !g) return; dropItem(g.id, g, a.st.x, a.st.y + 1.3, a.st.z, fx, fz); a.inv[a.slot] = null; }
  a.slot = 0; switchSlot(a, bestSlot(a));
}
function updateDrops(dt) {
  for (var i = drops.length - 1; i >= 0; i--) {
    var p = drops[i], q = p.g.position;
    if (!p.rest) {
      p.vy -= 15 * dt; var L = Math.hypot(p.vx, p.vz) * dt + 0.1;
      if (L > 0.1 && world.raycast(q.x, q.y + 0.1, q.z, p.vx * dt / (L - 0.1 || 1), 0, p.vz * dt / (L - 0.1 || 1), L + 0.12, _hitTmp)) { p.vx = p.vz = 0; }
      q.x += p.vx * dt; q.z += p.vz * dt; q.y += p.vy * dt; var gy = world.supportY(q.x, q.z, q.y + 0.2); if (gy == null) gy = 0;
      if (q.y <= gy + 0.02) { q.y = gy + 0.02; p.rest = true; }
    }
    if (simTime - p.at < 0.9) continue;
    for (var k = 0; k < actors.length; k++) {
      var a = actors[k]; if (!a.alive || Math.abs(a.st.y - q.y) > 1.2 || Math.hypot(a.st.x - q.x, a.st.z - q.z) > 0.95) continue;
      if (p.id === 'bomb') { if (a.side !== 't') continue; a.hasBomb = true; if (a.side === player.side) showAnnouncer('BOMBA ALINDI', a.isPlayer ? 'Bölgeye git, 5 ile seç, sol tıkla kur' : a.name, '#ffb000'); }
      else { var sl = WEAPONS[p.id].slot; if (a.inv[sl]) continue; a.inv[sl] = p.data; if (sl === 1 || !a.inv[1]) { a.slot = 0; switchSlot(a, sl); } }
      scene.remove(p.g); drops.splice(i, 1); if (a.isPlayer) updateWeaponHud(); break;
    }
  }
}
function swapNearbyGun() { // E: yerdeki silahla değiştir
  var bi = -1, bd = 1.6, P = player.st;
  for (var i = 0; i < drops.length; i++) {
    var q = drops[i].g.position, dd = Math.hypot(P.x - q.x, P.z - q.z);
    if (drops[i].id === 'bomb' || dd > bd || Math.abs(P.y - q.y) > 1.2 || world.blocked(P.x, P.y + 1.2, P.z, q.x, q.y + 0.15, q.z)) continue; bi = i; bd = dd;
  }
  if (bi >= 0) {
    i = bi; var p = drops[i], sl = WEAPONS[p.id].slot, old = player.inv[sl]; scene.remove(p.g); drops.splice(i, 1); player.inv[sl] = p.data;
    if (old) dropItem(old.id, old, player.st.x, player.st.y + 1.1, player.st.z, -Math.sin(aim.yaw) * 2, -Math.cos(aim.yaw) * 2);
    player.slot = 0; switchSlot(player, sl); return true;
  }
  return false;
}

// ==================== EL BOMBALARI ====================
var nadesLive = [], smokes = [];
function throwNade(a, yaw, pitch, power) {
  var id = a.nadeSel; if (a.nades[id] <= 0) return; a.nades[id]--; a.nadeHeld = false;
  dirFrom(yaw, clamp(pitch + 0.16, -1.4, 1.4), _d); var v = 15.5 * (power || 1), m = buildNade(id); scene.add(m);
  var ex = a.st.x, ey = a.st.y + a.eye - 0.05, ez = a.st.z;
  m.position.set(ex + _d.x * 0.35, ey, ez + _d.z * 0.35);
  if (world.blocked(ex, ey, ez, m.position.x, m.position.y, m.position.z)) m.position.set(ex, ey, ez);
  nadesLive.push({ id: id, m: m, vx: _d.x * v + a.st.vx * 0.7, vy: _d.y * v, vz: _d.z * v + a.st.vz * 0.7, t: id === 'smoke' ? 1.9 : 1.6, by: a });
  a.nextFire = simTime + 0.7;
  if (a.isPlayer) { vm.throwT = 1; Snd.knife('swing'); after(0.42, function () { if (a.alive && a.slot === 4) { if (a.nades[id] <= 0) { a.slot = 0; switchSlot(a, bestSlot(a)); } else rebuildViewmodel(); } }); updateWeaponHud(); }
  else after(0.4, function () { if (a.alive) { a.slot = 0; switchSlot(a, bestSlot(a)); } });
}
function updateNades(dt) {
  for (var i = nadesLive.length - 1; i >= 0; i--) {
    var n = nadesLive[i], p = n.m.position; n.t -= dt; n.vy -= 13 * dt;
    var v = Math.hypot(n.vx, n.vy, n.vz), step = v * dt;
    if (step > 1e-4 && world.raycast(p.x, p.y, p.z, n.vx / v, n.vy / v, n.vz / v, step + 0.05, _hitTmp)) {
      var h = _hitTmp, dt2 = n.vx * h.nx + n.vy * h.ny + n.vz * h.nz;
      n.vx = (n.vx - 2 * dt2 * h.nx) * 0.48; n.vy = (n.vy - 2 * dt2 * h.ny) * 0.42; n.vz = (n.vz - 2 * dt2 * h.nz) * 0.48;
      p.set(h.x + h.nx * 0.06, h.y + h.ny * 0.06, h.z + h.nz * 0.06);
      if (v > 2) Snd.impact({ x: p.x, y: p.y, z: p.z }, 'metal');
      if (h.ny > 0.7 && Math.abs(n.vy) < 0.8) n.vy = 0;
    } else { p.x += n.vx * dt; p.y += n.vy * dt; p.z += n.vz * dt; }
    n.m.rotation.x += dt * Math.min(12, v * 2);
    if (n.t > 0) continue;
    scene.remove(n.m); nadesLive.splice(i, 1);
    if (n.id === 'he') explode(p.x, p.y + 0.1, p.z, 98, 8.5, n.by, WEAPONS.he);
    else if (n.id === 'flash') flashbang(p.x, p.y + 0.15, p.z);
    else {
      smokes.push({ x: p.x, y: p.y + 1.1, z: p.z, r: 3.3, until: simTime + 14, from: simTime + 0.6 }); Snd.impact({ x: p.x, y: p.y, z: p.z }, 'stone');
      for (var s = 0; s < 46; s++) { var an = Math.random() * 6.28, rr = Math.sqrt(Math.random()) * 2.7; puff('smoke', p.x + Math.cos(an) * rr * 0.4, p.y + rand(0.2, 1.4), p.z + Math.sin(an) * rr * 0.4, Math.cos(an) * rr * 0.9, rand(0, 0.7), Math.sin(an) * rr * 0.9, 14.5, 0.6, rand(3.0, 4.2), 0, 1); }
    }
  }
  for (i = smokes.length - 1; i >= 0; i--) if (simTime > smokes[i].until) smokes.splice(i, 1);
}
function smokeBlocks(ax, ay, az, bx, by, bz) {
  for (var i = 0; i < smokes.length; i++) {
    var s = smokes[i]; if (simTime < s.from) continue;
    var dx = bx - ax, dy = by - ay, dz = bz - az, t = clamp(((s.x - ax) * dx + (s.y - ay) * dy + (s.z - az) * dz) / (dx * dx + dy * dy + dz * dz + 1e-6), 0, 1);
    var x = ax + dx * t - s.x, y = ay + dy * t - s.y, z = az + dz * t - s.z; if (x * x + y * y * 1.6 + z * z < s.r * s.r * 0.72) return true;
  }
  return false;
}
function explode(x, y, z, dmg, rad, by, w) {
  Snd.bomb('explode', { x: x, y: y, z: z }); worldFlash(x, y + 0.5, z, 6); worldFlashT = 0.12;
  var k = rad / 8.5, i;
  for (i = 0; i < 12; i++) puff('spark', x, y, z, rand(-6, 6) * k, rand(0, 6) * k, rand(-6, 6) * k, rand(0.12, 0.32), 0.9 * k, 0.2, -4, 1);
  for (i = 0; i < 14; i++) puff('grey', x + rand(-0.6, 0.6), y + rand(0, 0.8), z + rand(-0.6, 0.6), rand(-3, 3) * k, rand(0.6, 3.4) * k, rand(-3, 3) * k, rand(0.9, 1.9), 0.8 * k, rand(2.2, 3.4) * k, -0.4, 0.7);
  if (world.raycast(x, y + 0.3, z, 0, -1, 0, 2, _hitTmp)) placeDecal(scorches, _hitTmp, 2.6 * k);
  actors.forEach(function (a) {
    if (!a.alive) return; var ty = a.st.y + 0.9, d = Math.hypot(a.st.x - x, ty - y, a.st.z - z); if (d > rad) return;
    if (by && a !== by && !isEnemy(by, a)) return;
    if (w.id !== 'bomb' && world.blocked(x, y + 0.15, z, a.st.x, ty, a.st.z) && world.blocked(x, y + 0.15, z, a.st.x, ty + 0.6, a.st.z)) return;
    var dv = new THREE.Vector3(a.st.x - x, ty - y, a.st.z - z).normalize();
    a.st.vx += dv.x * 4 * (1 - d / rad); a.st.vz += dv.z * 4 * (1 - d / rad);
    if (simTime < a.protUntil) return;
    damage(a, dmg * Math.pow(1 - d / rad, 0.85), 'chest', by, w, dv, a.armor > 0 ? 0.62 : 1);
  });
  var cd = camera.position.distanceTo(_tmpV.set(x, y, z)); shake = Math.max(shake, clamp((1 - cd / (rad * 3)) * 1.2, 0, 1.2));
}
var shake = 0;
function flashbang(x, y, z) {
  Snd.shot('scout', { x: x, y: y, z: z }); worldFlash(x, y + 0.4, z, 9); worldFlashT = 0.1; puff('spark', x, y, z, 0, 0, 0, 0.12, 3, 5, 0, 1);
  actors.forEach(function (a) {
    if (!a.alive) return; var ey = a.st.y + a.eye, d = Math.hypot(a.st.x - x, ey - y, a.st.z - z); if (d > 26 || world.blocked(x, y, z, a.st.x, ey, a.st.z)) return;
    var yaw = a.isPlayer ? aim.yaw : a.yaw, dot = (-Math.sin(yaw) * (x - a.st.x) - Math.cos(yaw) * (z - a.st.z)) / (d + 0.01);
    var s = (1 - d / 30) * (dot > 0.35 ? 1 : (dot > -0.2 ? 0.5 : 0.18)), dur = s * 3.6;
    a.blindUntil = Math.max(a.blindUntil, simTime + dur); if (a.isPlayer) a.blindLen = dur;
  });
}

// ==================== BOT ZEKASI ====================
function newAi() {
  return { path: null, pi: 0, goal: null, goalType: '', target: null, seenAt: 0, lastSeen: -9, lk: null, react: 0, errY: 0, errP: 0, burst: 0, pauseUntil: 0, strafe: 1, strafeUntil: 0, think: Math.random() * 0.1, stuckT: 0, sx: 0, sz: 0, holdUntil: 0, lookYaw: null, lookAt: 0, hurtBy: null, hurtAt: -9, rc: 1 - SKILLS[cfg.botSkill].recoil * 0 - 0.5, headAim: false, nadeAt: simTime + rand(6, 25), prevTY: 0, wantJump: false, visN: 0 };
}
function canSee(b, t) {
  var ex = b.st.x, ey = b.st.y + b.eye, ez = b.st.z, x = t.st.x, y = t.st.y, z = t.st.z;
  var h = y + t.eye;
  if (smokes.length && smokeBlocks(ex, ey, ez, x, h - 0.2, z)) return 0;
  if (!world.blocked(ex, ey, ez, x, h, z)) return 2;
  if (!world.blocked(ex, ey, ez, x, h - 0.5, z)) return 1;
  return 0;
}
function alertBots(src, range) {
  for (var i = 0; i < bots.length; i++) {
    var b = bots[i]; if (!b.alive || !isEnemy(b, src) || b.ai.target) continue;
    var d = Math.hypot(b.st.x - src.st.x, b.st.z - src.st.z); if (d > range) continue;
    if (!b.ai.lk || simTime - b.ai.lk.t > 1.5) { var e = 1 + d * 0.09; b.ai.lk = { x: src.st.x + rand(-e, e), y: src.st.y, z: src.st.z + rand(-e, e), t: simTime, heard: true }; }
  }
}
function setGoal(b, p, type) { if (!p || !nav) return false; var path = nav.findPath({ x: b.st.x, y: b.st.y, z: b.st.z }, p, { randomness: type === 'roam' || type === 'site' ? 0.7 : 0.15 }); if (!path || !path.length) return false; b.ai.path = path; b.ai.pi = 0; b.ai.goal = p; b.ai.goalType = type; b.ai.stuckT = simTime; return true; }
var pathAt = -1; // karede en fazla bir yol araması: raunt başında takılma olmaz
function canPath() { if (simTime - pathAt < TICK * 1.5) return false; pathAt = simTime; return true; }
function nearPoint(c, r) { for (var i = 0; i < 8; i++) { var a = Math.random() * 6.28, q = Math.sqrt(Math.random()) * r, p = nav.nearest({ x: c.x + Math.cos(a) * q, y: c.y || 0, z: c.z + Math.sin(a) * q }, 2.5); if (p) return p; } return nav.nearest(c, 8); }
function chooseGoal(b) {
  var ai = b.ai, S = curMap().sites;
  if (cfg.dmMode !== 'bomb') { ai.holdUntil = Math.random() < 0.25 ? simTime + rand(0.5, 2.5) : 0; setGoal(b, nav.randomPoint(Math.random), 'roam'); return; }
  var db = null; drops.forEach(function (d) { if (d.id === 'bomb') db = d.g.position; });
  if (b.side === 't') {
    if (bomb.planted) { setGoal(b, nearPoint(bomb, rand(4, 11)), 'guard'); ai.holdUntil = simTime + rand(4, 9); return; }
    if (db && (!round.fetcher || !round.fetcher.alive || round.fetcher === b)) { round.fetcher = b; setGoal(b, nav.nearest(db, 4), 'fetch'); return; }
    var s = S[round.tSite];
    if (b.hasBomb) { setGoal(b, nearPoint(s, s.r * 0.45), 'plant'); return; }
    if (simTime < round.goAt && Math.random() < 0.55) { setGoal(b, nav.randomPoint(Math.random), 'roam'); return; }
    setGoal(b, nearPoint(s, s.r + 4), 'site'); ai.holdUntil = simTime + rand(2, 7);
  } else {
    if (bomb.planted) {
      if (!round.defuser || !round.defuser.alive || round.defuser === b) { round.defuser = b; setGoal(b, nav.nearest(bomb, 3), 'defuse'); }
      else { setGoal(b, nearPoint(bomb, 7), 'retake'); ai.holdUntil = simTime + rand(1, 3); }
      return;
    }
    var k = ai.site || (ai.site = bots.indexOf(b) % 2 ? 'A' : 'B');
    if (round.alertSite && simTime - round.alertAt < 14 && Math.random() < 0.7) k = round.alertSite;
    setGoal(b, nearPoint(S[k], S[k].r + 5), 'hold'); ai.holdUntil = simTime + rand(6, 16);
  }
}
function thinkBot(b, sk) {
  var ai = b.ai, best = null, bs = 1e9, i;
  if (simTime < b.blindUntil) { ai.target = null; return; }
  for (i = 0; i < actors.length; i++) {
    var t = actors[i]; if (!t.alive || !isEnemy(b, t) || simTime < t.protUntil - 0.3) continue;
    var dx = t.st.x - b.st.x, dz = t.st.z - b.st.z, d = Math.hypot(dx, dz); if (d > sk.view * (ai.target === t ? 1.3 : 1)) continue;
    var off = Math.abs(wrapAngle(Math.atan2(-dx, -dz) - b.yaw));
    if (ai.target !== t && off > 1.05 && d > 3 && !(ai.hurtBy === t && simTime - ai.hurtAt < 1)) continue;
    var sc = d * (ai.target === t ? 0.55 : 1) * (1 + off * 0.5); if (sc >= bs) continue;
    var v = canSee(b, t); if (!v) continue; best = t; bs = sc; ai.vis = v; ai.dist = d; ai.off = off;
  }
  if (best) {
    if (ai.target !== best) {
      var known = ai.lk && simTime - ai.lk.t < 3;
      ai.react = simTime + sk.react * (known ? 0.6 : 1) * rand(0.8, 1.35) * (1 + ai.off * 0.35) + ai.dist * 0.0022;
      var e = sk.err * rand(0.7, 1.3); ai.errY = (Math.random() < 0.5 ? -1 : 1) * e; ai.errP = rand(-0.5, 0.5) * e; ai.headAim = Math.random() < sk.hsBias; ai.burst = 0;
      if (b.side === 'ct' && cfg.dmMode === 'bomb') { var S = curMap().sites; round.alertSite = Math.hypot(best.st.x - S.A.x, best.st.z - S.A.z) < Math.hypot(best.st.x - S.B.x, best.st.z - S.B.z) ? 'A' : 'B'; round.alertAt = simTime; }
    }
    ai.target = best; ai.lastSeen = simTime; ai.lk = { x: best.st.x, y: best.st.y, z: best.st.z, t: simTime };
    if (b.side === player.side && cfg.dmMode !== 'ffa') best.spottedUntil = simTime + 1.5;
    if (nadeChance(b, best)) return;
  } else if (ai.target) {
    ai.target = null;
    if (ai.lk && ai.goalType !== 'plant' && ai.goalType !== 'defuse' && Math.random() < 0.65 && canPath()) { ai.holdUntil = simTime + rand(0.3, 1.2); setGoal(b, nav.nearest(ai.lk, 3), 'hunt'); }
  } else if (ai.hurtBy && ai.hurtBy.alive && simTime - ai.hurtAt < 0.25) ai.lk = { x: ai.hurtBy.st.x, y: ai.hurtBy.st.y, z: ai.hurtBy.st.z, t: simTime };
  else if (ai.lk && ai.lk.heard && simTime - ai.lk.t < 0.4 && (ai.goalType === 'roam' || ai.goalType === 'hold') && Math.random() < 0.12 && canPath()) { setGoal(b, nav.nearest(ai.lk, 4), 'hunt'); }
}
function nadeChance(b, t) {
  var ai = b.ai, d = ai.dist; if (simTime < ai.nadeAt || d < 9 || d > 24) return false;
  ai.nadeAt = simTime + rand(9, 20); if (Math.random() > 0.35) return false;
  var id = b.nades.he > 0 ? 'he' : (b.nades.flash > 0 ? 'flash' : null); if (!id) return false;
  b.nadeSel = id; b.slot = 4; b.reloadUntil = 0; throwNade(b, Math.atan2(-(t.st.x - b.st.x), -(t.st.z - b.st.z)), 0.08 + d * 0.011, clamp(d / 20, 0.55, 1)); return true;
}
function tickBot(b, dt) {
  var ai = b.ai, s = b.st, sk = SKILLS[cfg.botSkill], w = gunOf(b);
  ai.think -= dt; if (ai.think <= 0) { ai.think = 0.09 + Math.random() * 0.04; thinkBot(b, sk); }
  finishReload(b); decayRecoil(b, dt);
  ai.rc = 1 - (1 - sk.recoil) * 0.9;
  var g = b.inv[b.slot], t = ai.target, wx = 0, wz = 0, spd = (w && w.speed || 6) * 0.94, crouch = false, jump = false, walk = false;
  var wantYaw = b.yaw, wantPitch = 0, turn = sk.turn, frozen = roundFrozen();
  if (b.slot > 2 && simTime > b.nextFire + 0.5) { b.slot = 0; switchSlot(b, bestSlot(b)); }

  if (t && t.alive) {
    var dx = t.st.x - s.x, dz = t.st.z - s.z, d = Math.hypot(dx, dz), ty = t.st.y + t.eye - (ai.headAim && ai.vis === 2 ? 0.0 : (ai.vis === 1 ? 0.5 : 0.36)), dy = ty - (s.y + b.eye);
    // Nişan hatası zamanla azalır; hedefin yanal hareketi hatayı büyütür
    var ang = Math.atan2(-dx, -dz), lat = Math.abs(wrapAngle(ang - ai.prevTY)) / dt; ai.prevTY = ang; if (lat > 20) lat = 0;
    var dec = Math.exp(-dt * sk.track); ai.errY *= dec; ai.errP *= dec;
    var fl = sk.err * 0.10 + Math.min(2.2, lat * sk.err * 0.16);
    var wobY = Math.sin(simTime * 3.1 + b.ping) * fl + Math.sin(simTime * 7.3 + b.ping * 2) * fl * 0.5, wobP = Math.sin(simTime * 4.3 + b.ping * 3) * fl * 0.6;
    wantYaw = ang + (ai.errY + wobY) * DEG; wantPitch = Math.atan2(dy, d) + (ai.errP + wobP) * DEG; turn = sk.turn * 1.4;
    var aimOff = Math.abs(wrapAngle(wantYaw - b.yaw)), far = d > 17;
    if (g && g.mag <= 0 && b.slot === 1 && b.inv[2] && b.inv[2].mag > 0 && (d < 14 || g.res <= 0)) switchSlot(b, 2); else if (g && g.mag <= 0 && g.res <= 0 && b.slot < 3) switchSlot(b, b.slot === 1 && b.inv[2] && b.inv[2].mag > 0 ? 2 : 3);
    var firing = simTime > ai.react && !frozen && aimOff < 0.09 && simTime > ai.pauseUntil && w && !w.knife && !w.nade && b.reloadUntil <= simTime;
    if (w && w.knife) { if (d < 1.6 && simTime > ai.react) tryAttack(b, false); wx = dx / d; wz = dz / d; }
    else {
      // Uzaktan dur-ateş et, yakından yana kay
      if (simTime > ai.strafeUntil) { ai.strafe = Math.random() < 0.72 ? -ai.strafe : ai.strafe; ai.strafeUntil = simTime + rand(0.28, 0.85); ai.still = far && Math.random() < 0.7; if (Math.random() < 0.10 && sk.react < 0.5) crouch = true; ai.duck = far && Math.random() < 0.28; }
      var mv = b.reloadUntil > simTime ? 1 : (firing && !ai.still ? (far ? 0.25 : 0.62) : (ai.still ? 0 : 0.85));
      if (firing && far) mv = 0;
      wx = Math.cos(b.yaw) * ai.strafe * mv; wz = -Math.sin(b.yaw) * ai.strafe * mv; crouch = ai.duck && firing;
      if (b.reloadUntil > simTime) { wx += dx / d * -0.5; wz += dz / d * -0.5; }
      if (ai.goalType === 'plant' && d > 12 && !firing) { /* taşıyıcı ilerlemeye devam eder */ var c = followPath(b); if (c) { wx = c.x; wz = c.z; } }
    }
    if (firing) {
      if (ai.burst <= 0) ai.burst = Math.round(rand(sk.burst[0], sk.burst[1]) * (d < 9 ? 2.2 : (far ? 0.7 : 1)));
      if (Math.hypot(s.vx, s.vz) < (far ? 1.7 : 5) || d < 7) {
        if (tryAttack(b, false)) { ai.burst--; if (!w.auto) ai.pauseUntil = simTime + (w.bolt ? 0.2 : rand(0.05, 0.22)); if (ai.burst <= 0) ai.pauseUntil = simTime + rand(sk.pause[0], sk.pause[1]) * (d < 9 ? 0.45 : 1); }
      }
    }
  } else {
    if (g && g.id && g.mag < WEAPONS[g.id].mag * 0.45 && simTime - ai.lastSeen > 1.4) startReload(b);
    if (b.slot === 2 && b.inv[1] && simTime - ai.lastSeen > 1) switchSlot(b, 1);
    if (cfg.dmMode === 'bomb' && botObjective(b, dt)) { crouch = true; b.goalBusy = true; }
    else {
      b.goalBusy = false;
      if (!ai.path) { if ((simTime > ai.holdUntil || (cfg.dmMode === 'bomb' && round.replan > (ai.planned || 0))) && canPath()) { ai.planned = simTime + 0.02; chooseGoal(b); } }
      else if (cfg.dmMode === 'bomb' && round.replan > (ai.planned || 0) && canPath()) { ai.planned = simTime + 0.02; chooseGoal(b); }
      var f = followPath(b);
      if (f) { wx = f.x; wz = f.z; jump = f.jump; wantYaw = Math.atan2(-f.lx, -f.lz); if (ai.goalType === 'hunt' && Math.hypot(ai.goal.x - s.x, ai.goal.z - s.z) < 9) walk = true; }
      else { if (simTime > ai.lookAt) { ai.lookAt = simTime + rand(0.8, 2.6); ai.lookYaw = holdLook(b); } if (ai.lookYaw != null) wantYaw = ai.lookYaw; }
      if (ai.lk && simTime - ai.lk.t < 2.6) { var lx = ai.lk.x - s.x, lz = ai.lk.z - s.z; if (Math.hypot(lx, lz) > 1.5) wantYaw = Math.atan2(-lx, -lz); }
      turn = sk.turn * 0.75;
    }
  }
  var dyw = wrapAngle(wantYaw - b.yaw); b.yaw = wrapAngle(b.yaw + clamp(dyw * Math.min(1, dt * turn * 2.2), -turn * dt, turn * dt));
  b.pitch += (wantPitch - b.pitch) * Math.min(1, dt * turn * 1.6);
  if (frozen) { wx = wz = 0; jump = false; }
  var L = Math.hypot(wx, wz); if (L > 1) { wx /= L; wz /= L; L = 1; }
  b.walking = walk; if (walk) spd *= 0.5; if (b.crouching) spd *= 0.36;
  setCrouch(b, crouch || (jump && !s.onGround) || (!s.onGround && ai.wantJump), dt);
  separate(b);
  moveActor(b, L ? wx / L : 0, L ? wz / L : 0, spd * L, jump && s.onGround, dt);
}
function holdLook(b) { // en açık yöne bak: rastgele birkaç yönden en uzunu
  var bestY = b.yaw, bd = 0; for (var i = 0; i < 6; i++) { var y = Math.random() * 6.28; if (world.raycast(b.st.x, b.st.y + 1.5, b.st.z, -Math.sin(y), 0, -Math.cos(y), 40, _hitTmp)) { if (_hitTmp.dist > bd) { bd = _hitTmp.dist; bestY = y; } } else return y; } return bestY;
}
var _fp = { x: 0, z: 0, lx: 0, lz: 0, jump: false };
function followPath(b) {
  var ai = b.ai, s = b.st, P = ai.path; if (!P) return null;
  while (ai.pi < P.length) { var n = P[ai.pi], dd = Math.hypot(n.x - s.x, n.z - s.z); if (dd < (ai.pi === P.length - 1 ? 0.45 : 0.55) && Math.abs(n.y - s.y) < 1.1) ai.pi++; else break; }
  if (ai.pi >= P.length) { ai.path = null; return null; }
  var q = P[ai.pi], dx = q.x - s.x, dz = q.z - s.z, d = Math.hypot(dx, dz) || 1;
  _fp.x = dx / d; _fp.z = dz / d; _fp.jump = !!q.jump && d < 1.25 && s.onGround; ai.wantJump = !!q.jump;
  var la = P[Math.min(P.length - 1, ai.pi + (d < 2.5 ? 1 : 0))]; _fp.lx = la.x - s.x; _fp.lz = la.z - s.z;
  if (simTime - ai.stuckT > 0.7) { // sıkışma: önce zıpla, sonra yeni yol
    var m = Math.hypot(s.x - ai.sx, s.z - ai.sz); ai.sx = s.x; ai.sz = s.z; ai.stuckT = simTime;
    if (m < 0.45) { ai.stuckN = (ai.stuckN || 0) + 1; if (ai.stuckN === 1) _fp.jump = true; else if (ai.stuckN >= 2) { ai.stuckN = 0; var g = ai.goal, ty = ai.goalType; ai.path = null; if (ty === 'roam' || !setGoal(b, g, ty)) chooseGoal(b); } } else ai.stuckN = 0;
  }
  return _fp;
}
function syncBotGun(b) { var w = gunOf(b); if (w) b.rig.setGun(w.id); }

// ==================== RAUNT + BOMBA ====================
var round = { n: 0, phase: 'live', until: 0, score: { ct: 0, t: 0 }, loss: { ct: 0, t: 0 }, tSite: 'A', goAt: 0, replan: 0, startAt: 0 };
var bomb = { planted: false, x: 0, y: 0, z: 0, at: 0, nextBeep: 0, mesh: null, light: null };
var plant = { who: null, t: 0 }, defuse = { who: null, t: 0 };
var PLANT_T = 3.0, BOMB_T = 40, FREEZE_T = 5, ROUND_T = 115, BUY_T = 20, WIN_ROUNDS = 8;
var timeLeft = 0, matchOver = false;
function roundFrozen() { return cfg.dmMode === 'bomb' && round.phase === 'freeze'; }
function inSite(x, z) { var S = curMap().sites; for (var k in S) if (Math.hypot(x - S[k].x, z - S[k].z) < S[k].r) return k; return null; }

function spawnTeams() {
  ['t', 'ct'].forEach(function (side) {
    var m = curMap(), c = side === 't' ? m.tSpawn : m.ctSpawn, list = actors.filter(function (a) { return a.side === side; }), used = [];
    list.forEach(function (a) {
      var p = null;
      for (var i = 0; i < 60; i++) {
        var q = nav.nearest({ x: c.x + rand(-c.rx, c.rx), y: c.y || 0, z: c.z + rand(-c.rz, c.rz) }, 2.5); if (!q) continue;
        if (used.every(function (u) { return Math.hypot(u.x - q.x, u.z - q.z) > (i < 30 ? 1.7 : 1.0); })) { p = q; break; } p = p || q;
      }
      p = p || nav.nearest(c, 20); used.push(p); spawnActor(a, p.x, p.y + 0.02, p.z, c.yaw + rand(-0.15, 0.15));
    });
  });
}
function startRound() {
  round.n++; clearWorldItems(); clearFx(); timers = [];
  if (round.n === WIN_ROUNDS) { // devre arası: taraf değişimi
    actors.forEach(function (a) { a.side = a.side === 'ct' ? 't' : 'ct'; a.money = 800; a.inv[1] = null; a.inv[2] = null; a.armor = 0; a.kit = false; a.nades = { he: 0, flash: 0, smoke: 0 }; if (!a.isPlayer) { a.rig.side = a.side; a.rig.build(); a.rig.gunId = null; } });
    var c = round.score.ct; round.score.ct = round.score.t; round.score.t = c; round.loss = { ct: 0, t: 0 };
  }
  actors.forEach(function (a) { a.hasBomb = false; if (!a.inv[2]) giveGun(a, a.side === 'ct' ? 'usps' : 'glock'); [1, 2].forEach(function (s) { var g = a.inv[s]; if (g) { g.mag = WEAPONS[g.id].mag; g.res = WEAPONS[g.id].res; } }); a.slot = bestSlot(a); });
  round.phase = 'freeze'; round.until = simTime + FREEZE_T; round.startAt = simTime; round.tSite = Math.random() < 0.5 ? 'A' : 'B'; round.goAt = simTime + FREEZE_T + rand(4, 26); round.replan = simTime + 0.01; round.alertSite = null; round.defuser = round.fetcher = null;
  bomb.planted = false; plant.who = defuse.who = null; matchOver = false;
  spawnTeams();
  bots.forEach(function (b) { botBuy(b); b.slot = bestSlot(b); syncBotGun(b); });
  var ts = actors.filter(function (a) { return a.side === 't'; }); if (ts.length) { var c2 = (player.side === 't' && Math.random() < 0.34) ? player : pick(ts); c2.hasBomb = true; if (c2.isPlayer) showAnnouncer('BOMBA SENDE', 'Bölgeye git, 5 ile seç, sol tıkla kur', '#ffb000'); }
  else showAnnouncer('RAUNT ' + round.n, 'Silah al: B', '#ffb000');
  vmRoot.visible = true; Snd.round('start'); updateWeaponHud(); updateHud(true);
}
function endRound(winner, why) {
  if (round.phase === 'over') return;
  round.phase = 'over'; round.until = simTime + 5; round.score[winner]++;
  var loser = winner === 'ct' ? 't' : 'ct'; round.loss[winner] = 0; round.loss[loser] = Math.min(4, round.loss[loser] + 1);
  actors.forEach(function (a) { a.money = Math.min(16000, a.money + (a.side === winner ? 3250 : 1400 + (round.loss[loser] - 1) * 500 + (a.side === 't' && bomb.planted ? 800 : 0))); });
  plant.who = defuse.who = null;
  showAnnouncer(winner === player.side ? 'RAUNT SENİN' : 'RAUNT KAYBEDİLDİ', why, winner === 'ct' ? '#7bb7ff' : '#ff8f5a', 4);
  Snd.round(winner === player.side ? 'win' : 'lose');
  if (round.score[winner] >= WIN_ROUNDS || round.n >= WIN_ROUNDS * 2 - 1) matchOver = true;
}
function checkRoundEnd() {
  if (round.phase === 'over' || cfg.dmMode !== 'bomb') return;
  var n = { ct: 0, t: 0 }; actors.forEach(function (a) { if (a.alive) n[a.side]++; });
  if (n.ct === 0) endRound('t', 'Savunma takımı elendi'); else if (n.t === 0 && !bomb.planted) endRound('ct', 'Saldıran takım elendi');
}
function clearWorldItems() {
  drops.forEach(function (d) { scene.remove(d.g); }); drops = []; nadesLive.forEach(function (n) { scene.remove(n.m); }); nadesLive = []; smokes = [];
  if (bomb.mesh) { scene.remove(bomb.mesh); bomb.mesh = null; } bomb.planted = false;
}
function doPlant(a) {
  a.hasBomb = false; bomb.planted = true; bomb.x = a.st.x; bomb.y = a.st.y; bomb.z = a.st.z; bomb.at = simTime + BOMB_T; bomb.nextBeep = simTime + 1; a.money = Math.min(16000, a.money + 300);
  bomb.mesh = makeGunMesh('bomb'); bomb.mesh.position.set(bomb.x, bomb.y + 0.01, bomb.z); bomb.mesh.rotation.y = Math.random() * 6; scene.add(bomb.mesh);
  showAnnouncer('BOMBA KURULDU', inSite(bomb.x, bomb.z) + ' bölgesi · 40 saniye', '#ff5a4a'); round.replan = simTime + 0.01; round.defuser = null; bomb.by = a;
  if (a.slot === 5) { a.slot = 0; switchSlot(a, bestSlot(a)); }
}
function canPlant(a) { return a.alive && a.hasBomb && !bomb.planted && round.phase === 'live' && a.st.onGround && inSite(a.st.x, a.st.z); }
function canDefuse(a) { return a.alive && a.side === 'ct' && bomb.planted && round.phase === 'live' && a.st.onGround && Math.hypot(a.st.x - bomb.x, a.st.z - bomb.z) < 1.5 && Math.abs(a.st.y - bomb.y) < 1; }
function botObjective(b, dt) {
  if (roundFrozen()) return false;
  if (b.hasBomb && canPlant(b) && b.ai.goalType === 'plant' && !b.ai.path) { progress(plant, b, dt, PLANT_T, doPlant, 'plant'); return true; }
  if (canDefuse(b) && round.defuser === b) { progress(defuse, b, dt, b.kit ? 5 : 10, doDefuse, 'defuse'); return true; }
  if (plant.who === b) plant.who = null; if (defuse.who === b) defuse.who = null;
  return false;
}
function progress(p, a, dt, need, done, snd) {
  if (p.who !== a) { if (p.who && p.who.alive) return; p.who = a; p.t = 0; Snd.bomb(snd, { x: a.st.x, y: a.st.y, z: a.st.z }); }
  p.t += dt; p.need = need; p.tick = simTime; if (p.t >= need) { p.who = null; done(a); }
}
function doDefuse(a) { bomb.planted = false; bomb.defused = true; Snd.bomb('defused', { x: bomb.x, y: bomb.y, z: bomb.z }); a.money = Math.min(16000, a.money + 300); endRound('ct', 'Bomba imha edildi · ' + a.name); }
function updateRound(dt) {
  if (cfg.dmMode !== 'bomb') { timeLeft -= dt; if (timeLeft <= 0) finishMatch(); return; }
  if (round.phase === 'freeze') { timeLeft = round.until - simTime; if (timeLeft <= 0) { round.phase = 'live'; round.until = simTime + ROUND_T; } }
  else if (round.phase === 'live') {
    if (bomb.planted) {
      timeLeft = bomb.at - simTime;
      if (simTime >= bomb.nextBeep) { bomb.nextBeep = simTime + clamp(timeLeft / 34, 0.12, 1.1); Snd.bomb('beep', { x: bomb.x, y: bomb.y, z: bomb.z }); puff('spark', bomb.x, bomb.y + 0.22, bomb.z, 0, 0, 0, 0.09, 0.25, 0.1, 0, 1); }
      if (timeLeft <= 0) { var by = bomb.by; bomb.planted = true; if (bomb.mesh) { scene.remove(bomb.mesh); bomb.mesh = null; } endRound('t', 'Hedef patlatıldı'); explode(bomb.x, bomb.y + 0.3, bomb.z, 480, 21, null, WEAPONS.bomb); bomb.planted = false; }
    } else { timeLeft = round.until - simTime; if (timeLeft <= 0) endRound('ct', 'Süre doldu'); }
    [plant, defuse].forEach(function (p) { if (p.who && (!p.who.alive || simTime - p.tick > 0.1)) p.who = null; });
  } else if (simTime >= round.until) { if (matchOver) finishMatch(); else startRound(); }
}
function botBuy(b) {
  function buy(id) { var w = WEAPONS[id]; if (b.money < w.price) return false; b.money -= w.price; giveGun(b, id); return true; }
  var smg = Math.random() < 0.25;
  if (!b.inv[1]) {
    var opts = b.side === 'ct' ? ['m4a1', 'famas', 'mp5'] : ['ak47', 'famas', 'mp5'];
    if (b.money > 6200 && Math.random() < 0.22) opts.unshift('awp'); if (smg) opts = ['p90', 'mp5'];
    for (var i = 0; i < opts.length; i++) if (b.money >= WEAPONS[opts[i]].price + (opts[i] === 'mp5' ? 400 : 700)) { buy(opts[i]); break; }
  }
  if (b.armor < 60 && b.money >= 1000) { b.money -= 1000; b.armor = 100; }
  if (b.money > 900 && !b.inv[1] && Math.random() < 0.4) buy('deagle');
  if (b.side === 'ct' && !b.kit && b.money > 500 && Math.random() < 0.6) { b.kit = true; b.money -= 200; }
  if (b.money > 700 && Math.random() < 0.6) { b.nades.he = 1; b.money -= 300; } if (b.money > 700 && Math.random() < 0.4) { b.nades.flash = 1; b.money -= 200; }
}

// ==================== DM DOĞUŞ ====================
function dmSpawnPoint(a) {
  var best = null, bs = -1;
  for (var i = 0; i < 14; i++) {
    var p = nav.randomPoint(Math.random); if (!p) continue; var md = 99, seen = 0;
    for (var k = 0; k < actors.length; k++) { var o = actors[k]; if (o === a || !o.alive || !isEnemy(a, o)) continue; var d = Math.hypot(o.st.x - p.x, o.st.z - p.z); if (d < md) md = d; if (d < 45 && !world.blocked(p.x, p.y + 1.6, p.z, o.st.x, o.st.y + 1.6, o.st.z)) seen++; }
    var sc = Math.min(md, 26) - seen * 15; if (sc > bs || !best) { bs = sc; best = p; }
  }
  return best;
}
function dmSpawn(a) {
  if (a.isPlayer) { giveGun(a, loadout.primary); giveGun(a, loadout.pistol); a.nades = { he: 1, flash: 1, smoke: 0 }; }
  else { giveGun(a, pick(['ak47', 'm4a1', 'mp5', 'famas', 'ak47', 'p90'])); giveGun(a, pick(['deagle', 'usps', 'glock'])); a.nades = { he: Math.random() < 0.3 ? 1 : 0, flash: 0, smoke: 0 }; }
  a.armor = 100; a.slot = 1;
  var p = dmSpawnPoint(a); if (!p) return; spawnActor(a, p.x, p.y + 0.02, p.z, Math.atan2(p.x, p.z)); a.protUntil = simTime + 1.5;
  if (a.isPlayer) { vmRoot.visible = true; updateWeaponHud(); }
}

// ==================== HUD ====================
var _txt = {};
function setText(id, v) { v = String(v); if (_txt[id] !== v) { _txt[id] = v; $(id).textContent = v; } }
function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
var annT = null;
function showAnnouncer(title, sub, col, sec) {
  var t = $('announcer-title'); t.textContent = title; t.style.color = col || '#ffb000'; $('announcer-sub').textContent = sub || '';
  $('announcer-banner').classList.add('visible'); clearTimeout(annT); annT = setTimeout(function () { $('announcer-banner').classList.remove('visible'); }, (sec || 2) * 1000);
}
var killfeed = [];
function addKillfeed(by, w, t, hs, wall) {
  killfeed.unshift({ by: by, bs: by ? by.side : '', w: w ? w.kf : 'düşme', t: t, ts: t.side, hs: hs, wall: wall, at: performance.now() }); if (killfeed.length > 6) killfeed.length = 6; drawKillfeed();
}
function drawKillfeed() {
  $('killfeed').innerHTML = killfeed.map(function (k) {
    var mine = k.by === player || k.t === player;
    return '<div class="kf-row' + (mine ? ' mine' : '') + '">' + (k.by && k.by !== k.t ? '<span class="kf-' + k.bs + '">' + esc(k.by.name) + '</span>' : '') + '<span class="kf-gun">' + (k.wall ? '▮ ' : '') + esc(k.w) + (k.hs ? ' <b class="kf-hs">◎</b>' : '') + '</span><span class="kf-' + k.ts + '">' + esc(k.t.name) + '</span></div>';
  }).join('');
}
setInterval(function () { var n = killfeed.length; killfeed = killfeed.filter(function (k) { return performance.now() - k.at < 6500; }); if (n !== killfeed.length) drawKillfeed(); }, 500);

function updateWeaponHud() {
  if (!player) return; var w = curWeapon(); if (!w) return; var g = player.inv[player.slot];
  setText('wh-name', w.name);
  if (g && g.id && player.slot < 3) { setText('wh-mag', g.mag); setText('wh-res', ' | ' + (cfg.dmMode === 'bomb' ? g.res : '∞')); $('wh-mag').classList.toggle('low', g.mag <= WEAPONS[g.id].mag * 0.2); }
  else { setText('wh-mag', player.slot === 4 ? player.nades[player.nadeSel] : '—'); setText('wh-res', ''); }
  [1, 2, 3, 4, 5].forEach(function (s) { var el = $('slot-' + s); el.classList.toggle('active', s === player.slot); el.style.display = (s < 3 ? player.inv[s] : (s === 3 || (s === 4 && (player.nades.he + player.nades.flash + player.nades.smoke > 0)) || (s === 5 && player.hasBomb))) ? '' : 'none'; });
}
function fmt(t) { t = Math.max(0, Math.ceil(t)); return Math.floor(t / 60) + ':' + (t % 60 < 10 ? '0' : '') + t % 60; }
function updateHud() {
  if (!player) return; var B = cfg.dmMode === 'bomb', el = $('hud-time');
  if (B && bomb.planted) { setText('hud-time', '● BOMBA'); el.classList.add('hot'); } else { setText('hud-time', fmt(timeLeft)); el.classList.toggle('hot', timeLeft < 11); }
  if (B) { var al = { ct: 0, t: 0 }; actors.forEach(function (a) { if (a.alive) al[a.side]++; }); setText('hud-score', 'CT ' + round.score.ct + ' : ' + round.score.t + ' T'); setText('hud-alive', 'Hayatta ' + al.ct + ' - ' + al.t); }
  else { setText('hud-score', player.kills + ' leş · ' + player.deaths + ' ölüm'); setText('hud-alive', 'Kafadan ' + player.hs); }
  setText('hud-hp', Math.max(0, Math.round(player.hp))); $('hud-hp').classList.toggle('low', player.hp < 30);
  setText('hud-armor', Math.round(player.armor)); setText('hud-money', B ? '$' + player.money : '');
  $('hud-kit').style.display = player.kit && B ? '' : 'none';
  var hint = '';
  if (B && player.alive) {
    if (round.phase === 'freeze') hint = 'Silah almak için B · Raunt ' + fmt(timeLeft) + ' sonra başlıyor';
    else if (canPlant(player)) hint = player.slot === 5 ? 'Kurmak için sol tıkı basılı tut' : 'Bomba bölgesindesin · 5 ile bombayı seç';
    else if (canDefuse(player)) hint = 'İmha için E tuşunu basılı tut';
  } else if (!player.alive) hint = B ? 'İzleyici · Sol tık ile oyuncu değiştir' : 'Yeniden doğuyorsun…';
  setText('hud-hint', hint); $('hud-hint').style.display = hint ? '' : 'none';
  var p = plant.who === player ? plant : (defuse.who === player ? defuse : null);
  $('progress').style.display = p ? '' : 'none'; if (p) { $('progress-fill').style.width = (100 * p.t / p.need) + '%'; setText('progress-lbl', p === plant ? 'Bomba kuruluyor' : 'İmha ediliyor'); }
}
var hitT = null;
function flashHitmark(hs) { var h = $('hitmark'); h.className = hs ? 'on hs' : 'on'; clearTimeout(hitT); hitT = setTimeout(function () { h.className = ''; }, 90); }
var dmgT = null;
function showDamageDir(by, amt) {
  var f = $('damage-flash'); f.style.opacity = clamp(0.35 + amt / 70, 0, 1); clearTimeout(dmgT); dmgT = setTimeout(function () { f.style.opacity = 0; }, 130);
  if (!by || by === player) return;
  var a = Math.atan2(-(by.st.x - player.st.x), -(by.st.z - player.st.z)) - aim.yaw, d = document.createElement('div');
  d.className = 'dmg-dir'; d.style.transform = 'translate(-50%,-50%) rotate(' + (-a / DEG) + 'deg)'; $('dmg-dirs').appendChild(d); setTimeout(function () { d.remove(); }, 900);
}
// Nişangâh aralığı gerçek mermi yayılmasını gösterir
var chGap = 5;
function updateCrosshair(dt) {
  var el = $('crosshair'), w = curWeapon(), show = gameState === 'playing' && player.alive && !isScoped && w && !w.scope; el.classList.toggle('visible', show); if (!show) return;
  var vp = getViewportRect(), g = 4;
  if (cfg.chMode === 'dynamic' && w.sp) g = 2 + spreadOf(player, w) / Math.tan(camera.fov * DEG / 2) * vp.cssH / 2;
  g = Math.min(g, 90); chGap += (g - chGap) * Math.min(1, dt * (g > chGap ? 40 : 14));
  var s = chGap.toFixed(1) + 'px', key = s + cfg.chColor; if (updateCrosshair.k === key) return; updateCrosshair.k = key;
  [['ch-top', 'bottom'], ['ch-bot', 'top'], ['ch-lft', 'right'], ['ch-rgt', 'left']].forEach(function (q, i) { var e = $(q[0]).style; e.background = cfg.chColor; e.width = i < 2 ? '2px' : '9px'; e.height = i < 2 ? '9px' : '2px'; e[i < 2 ? 'left' : 'top'] = '-1px'; e[q[1]] = s; });
}

// Radar: harita bir kez görüntüye işlenir, her karede yalnızca döndürülür
var radarImg = {};
function buildRadar() {
  var k = mapKey(), m = MAPS[k]; if (radarImg[k] || !world) return; var b = m.bounds, N = 176, c = document.createElement('canvas'); c.width = c.height = N; radarImg[k] = c;
  var x = c.getContext('2d'), row = 0, W = m.world;
  (function step() {
    var t0 = performance.now();
    while (row < N && performance.now() - t0 < 5) {
      for (var i = 0; i < N; i++) { var wx = lerp(b.minX, b.maxX, (i + 0.5) / N), wz = lerp(b.minZ, b.maxZ, (row + 0.5) / N), n = m.nav && m.nav.nearest({ x: wx, y: 0, z: wz }, 0.55); if (n) { x.fillStyle = 'rgb(' + (92 + n.y * 14 | 0) + ',' + (104 + n.y * 12 | 0) + ',84)'; x.fillRect(i, row, 1, 1); } }
      row++;
    }
    if (row < N) setTimeout(step, 8);
  })();
}
function drawRadar() {
  var rc = $('radar-canvas').getContext('2d'), S = 156, h = S / 2, sc = 1.9, yaw = aim.yaw, m = curMap(), f = player.alive ? player : (spec.target || player), cy = Math.cos(yaw), sy = Math.sin(yaw), img = radarImg[mapKey()], b = m.bounds;
  rc.fillStyle = 'rgb(20,26,20)'; rc.fillRect(0, 0, S, S);
  if (img) { rc.save(); rc.translate(h, h); rc.rotate(yaw); rc.scale(sc, sc); rc.translate(-f.rx, -f.rz); rc.imageSmoothingEnabled = true; rc.drawImage(img, b.minX, b.minZ, b.maxX - b.minX, b.maxZ - b.minZ); rc.restore(); }
  function P(x, z) { var dx = x - f.rx, dz = z - f.rz, X = (dx * cy - dz * sy) * sc, Y = (dx * sy + dz * cy) * sc, L = Math.hypot(X, Y); if (L > h - 7) { X *= (h - 7) / L; Y *= (h - 7) / L; } return [h + X, h + Y]; }
  rc.textAlign = 'center'; rc.textBaseline = 'middle'; rc.font = 'bold 12px Tahoma'; var q;
  if (cfg.dmMode === 'bomb') for (var k in m.sites) { q = P(m.sites[k].x, m.sites[k].z); rc.fillStyle = '#ff7b6b'; rc.fillText(k, q[0], q[1]); }
  function dot(x, z, col, r) { q = P(x, z); rc.fillStyle = col; rc.beginPath(); rc.arc(q[0], q[1], r, 0, 7); rc.fill(); }
  actors.forEach(function (a) { if (!a.alive || a === f) return; var en = isEnemy(player, a); if (en && a.spottedUntil < simTime) return; dot(a.rx, a.rz, en ? '#ff4d4d' : (a.hasBomb ? '#ffb000' : '#7bd88f'), 3.4); });
  if (bomb.planted) dot(bomb.x, bomb.z, Math.sin(simTime * 9) > 0 ? '#ff3b30' : '#7a1712', 4.5);
  if (player.side === 't') drops.forEach(function (d) { if (d.id === 'bomb') dot(d.g.position.x, d.g.position.z, '#ffb000', 4); });
  rc.fillStyle = 'rgba(255,255,255,0.14)'; rc.beginPath(); rc.moveTo(h, h); rc.lineTo(h - 34, h - 60); rc.lineTo(h + 34, h - 60); rc.fill(); rc.fillStyle = '#fff'; rc.beginPath(); rc.moveTo(h, h - 5); rc.lineTo(h - 4, h + 4); rc.lineTo(h + 4, h + 4); rc.fill();
}
// Antrenman yardımı (V)
var _p1 = new THREE.Vector3(), _p2 = new THREE.Vector3();
function drawEsp() {
  var c = $('esp-canvas'), on = cfg.wallhack && gameState === 'playing' && !isScoped; c.classList.toggle('visible', on); if (!on) return;
  var W = c.clientWidth, H = c.clientHeight; if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } var x = c.getContext('2d'); x.clearRect(0, 0, W, H); x.lineWidth = 1.5; x.strokeStyle = '#ff3b5c'; x.fillStyle = '#ff3b5c'; x.font = '11px monospace'; x.textAlign = 'center';
  actors.forEach(function (a) { if (!a.alive || !isEnemy(player, a)) return; _p1.set(a.rx, a.ry + a.eye + 0.18, a.rz).project(camera); _p2.set(a.rx, a.ry, a.rz).project(camera); if (_p1.z > 1 || _p2.z > 1) return; var sx = (_p1.x + 1) / 2 * W, t = (1 - _p1.y) / 2 * H, b = (1 - _p2.y) / 2 * H, w = (b - t) * 0.45; x.strokeRect(sx - w / 2, t, w, b - t); x.fillText(a.name + ' ' + Math.round(a.hp), sx, t - 5); });
}
function renderScoreboard() {
  setText('sb-mode-lbl', cfg.dmMode === 'ffa' ? 'Herkes tek' : (cfg.dmMode === 'tdm' ? 'Takım ölüm maçı' : 'Bomba modu · CT ' + round.score.ct + ' : ' + round.score.t + ' T'));
  $('sb-body').innerHTML = ranking().map(function (a) { return '<tr class="' + (a === player ? 'sb-you' : '') + (a.alive ? '' : ' sb-dead') + '"><td class="kf-' + a.side + '">' + esc(a.name) + (a.hasBomb && a.side === player.side ? ' ●' : '') + '</td><td>' + a.side.toUpperCase() + '</td><td>' + a.kills + '</td><td>' + a.deaths + '</td><td>' + (a.kills / Math.max(1, a.deaths)).toFixed(2) + '</td><td>' + (cfg.dmMode === 'bomb' && a.side === player.side ? '$' + a.money : '') + '</td></tr>'; }).join('');
}
function ranking() { return actors.slice().sort(function (a, b) { return (cfg.dmMode === 'ffa' ? 0 : (a.side < b.side ? -1 : a.side > b.side ? 1 : 0)) || b.kills - a.kills || a.deaths - b.deaths; }); }

// ==================== MAÇ ====================
function overlay(id) { ['overlay-start', 'overlay-buy', 'overlay-pause', 'overlay-summary'].forEach(function (o) { $(o).classList.toggle('visible', o === id); }); }
function startMatch() {
  Snd.init(); Snd.setVolume(cfg.vol / 100); saveCfg();
  gameState = 'menu'; applyMapStyle();
  var b = $('btn-start'), waitGlb = cfg.mapStyle === 'real_glb' && !dust2GlbLoaded;
  if (waitGlb || !curMap().nav) {
    overlay('overlay-start'); b.disabled = true; b.textContent = waitGlb ? 'Harita indiriliyor…' : 'Harita hazırlanıyor…'; pendingStart = true;
    if (!waitGlb) ensureMapReady(function () { if (pendingStart && gameState === 'menu') startMatch(); });
    return;
  }
  pendingStart = false; b.disabled = false; b.textContent = 'Oyunu Başlat';
  world = curMap().world; nav = curMap().nav;
  clearWorldItems(); clearFx(); timers = []; killfeed = []; drawKillfeed();
  bots.forEach(function (o) { o.rig.group.traverse(function (n) { if (n.isSkinnedMesh && n.skeleton) n.skeleton.dispose(); }); });
  while (botsGroup.children.length) botsGroup.remove(botsGroup.children[0]);
  var team = $('set-team').value; cfg.team = team; actors = []; bots = [];
  player = newActor('Sen', team, true); player.inv[3] = loadout.knife; actors.push(player);
  var other = team === 'ct' ? 't' : 'ct', names = BOT_NAMES.slice().sort(function () { return Math.random() - 0.5; });
  for (var i = 0; i < cfg.botCount - (cfg.dmMode === 'ffa' ? 0 : 1); i++) {
    var a = newActor(names[i % names.length], i % 2 ? team : other); a.ping = i + 1; a.rig = new Rig(a.side); a.ai = newAi(); botsGroup.add(a.rig.group); actors.push(a); bots.push(a);
  }
  round.n = 0; round.score = { ct: 0, t: 0 }; round.loss = { ct: 0, t: 0 }; round.phase = 'live'; timeLeft = cfg.duration; spec.target = null;
  if (cfg.dmMode === 'bomb') startRound(); else { actors.forEach(function (q) { dmSpawn(q); }); }
  buildRadar(); gameState = 'playing'; overlay(null); acc = 0; lastFrame = performance.now(); $('hud').classList.add('visible'); applyFov(); updateHud(); updateWeaponHud(); requestLock();
}
function requestLock() {
  if (!canvas.requestPointerLock) return;
  try { var p = canvas.requestPointerLock({ unadjustedMovement: true }); if (p && p.catch) p.catch(function () { try { var q = canvas.requestPointerLock(); if (q && q.catch) q.catch(lockFailed); } catch (e) { lockFailed(); } }); } catch (e) { try { canvas.requestPointerLock(); } catch (e2) {} }
}
// Tarayıcı Esc'ten sonra ~1 sn fareyi vermez: oyun duraklar
function lockFailed() { if (gameState !== 'playing' || document.pointerLockElement === canvas) return; releaseInputs(); gameState = 'paused'; overlay('overlay-pause'); }
function releaseInputs() { keysDown = {}; mouseDown = mouse2Down = false; if (player) player.nadeHeld = false; $('scoreboard').classList.remove('visible'); }
function finishMatch() {
  gameState = 'summary'; releaseInputs(); setScope(0); if (document.pointerLockElement) document.exitPointerLock();
  $('hud').classList.remove('visible'); $('crosshair').classList.remove('visible'); $('death-banner').classList.remove('visible'); $('esp-canvas').classList.remove('visible'); $('flash-overlay').style.opacity = 0;
  var L = ranking(), other = player.side === 'ct' ? 't' : 'ct';
  setText('sum-sub', cfg.dmMode === 'bomb' ? (round.score[player.side] > round.score[other] ? 'Kazandın' : 'Kaybettin') + ' · CT ' + round.score.ct + ' : ' + round.score.t + ' T' : (cfg.dmMode === 'ffa' ? 'Sıralaman: ' + (L.indexOf(player) + 1) + ' / ' + L.length : 'Süre doldu'));
  $('sum-body').innerHTML = '<div style="margin-bottom:8px">' + player.kills + ' leş · ' + player.deaths + ' ölüm · ' + player.hs + ' kafadan</div>' + L.map(function (a) { return '<div class="' + (a === player ? 'sb-you' : '') + '" style="padding:2px 6px"><span class="kf-' + a.side + '">' + esc(a.name) + '</span> — ' + a.kills + ' / ' + a.deaths + '</div>'; }).join('');
  overlay('overlay-summary');
}

// ==================== SATIN ALMA ====================
var buyFrom = 'menu', buyCat = 'rifles';
function canBuyNow() { if (cfg.dmMode !== 'bomb' || buyFrom === 'menu') return true; var m = curMap(), s = player.side === 't' ? m.tSpawn : m.ctSpawn; return player.alive && simTime - round.startAt < FREEZE_T + BUY_T && Math.hypot(player.st.x - s.x, player.st.z - s.z) < Math.max(s.rx, s.rz) + 6; }
function openBuy(from) {
  buyFrom = from; if (from !== 'menu' && !canBuyNow()) { Snd.ui('deny'); showAnnouncer('ŞU AN ALINAMAZ', 'Raunt başında, doğduğun bölgede', '#ff8f5a'); return; }
  gameState = 'buy'; releaseInputs(); setScope(0); overlay('overlay-buy'); if (document.pointerLockElement) document.exitPointerLock(); renderBuy();
}
function closeBuy() {
  saveCfg(); setText('lbl-loadout', WEAPONS[loadout.primary].name + ' · ' + WEAPONS[loadout.pistol].name + ' · ' + WEAPONS[loadout.knife].name);
  if (buyFrom === 'playing') { overlay(null); gameState = 'playing'; lastFrame = performance.now(); requestLock(); } else if (buyFrom === 'paused') { gameState = 'paused'; overlay('overlay-pause'); } else { gameState = 'menu'; overlay('overlay-start'); }
}
function isPaid() { return cfg.dmMode === 'bomb' && buyFrom !== 'menu'; }
function owned(w) { if (buyFrom === 'menu' || cfg.dmMode !== 'bomb') { if (w.slot === 1) return loadout.primary === w.id; if (w.slot === 2) return loadout.pistol === w.id; if (w.slot === 3) return loadout.knife === w.id; if (buyFrom === 'menu') return false; } if (!player) return false; if (w.slot === 3) return loadout.knife === w.id; if (w.slot < 3 && w.slot > 0) return !!(player.inv[w.slot] && player.inv[w.slot].id === w.id); if (w.nade) return player.nades[w.id] >= (w.id === 'flash' ? 2 : 1); if (w.id === 'armor') return player.armor >= 100; return player.kit; }
function renderBuy() {
  setText('buy-money', isPaid() ? 'Paran: $' + player.money : 'Bu modda bütün silahlar ücretsiz');
  document.querySelectorAll('.buy-cat').forEach(function (c) { c.classList.toggle('active', c.getAttribute('data-bcat') === buyCat); });
  var i = 0;
  $('buy-grid').innerHTML = Object.keys(WEAPONS).map(function (k) { return WEAPONS[k]; }).filter(function (w) { return w.cat === buyCat; }).map(function (w) {
    var o = owned(w), poor = isPaid() && w.price > player.money && !o; i++;
    return '<div class="buy-card' + (o ? ' equipped' : '') + (poor ? ' poor' : '') + '" data-wid="' + w.id + '"><div class="buy-card-name">' + i + '. ' + esc(w.name) + '</div><div class="buy-card-meta">' + esc(w.desc) + '</div><div class="buy-card-price">' + (o ? 'Sende' : (isPaid() ? '$' + w.price : 'Al')) + '</div></div>';
  }).join('');
}
function buyItem(id) {
  var w = WEAPONS[id], P = player, paid = isPaid(); if (!w) return;
  if (owned(w) && (paid || w.nade) && w.slot !== 3) return;
  if (paid && (w.price > P.money || !canBuyNow() || (id === 'kit' && P.side !== 'ct'))) { Snd.ui('deny'); return; }
  if (w.slot === 3) loadout.knife = id; else if (!paid && w.slot === 1) loadout.primary = id; else if (!paid && w.slot === 2) loadout.pistol = id;
  if (buyFrom !== 'menu' && P) {
    if (paid) P.money -= w.price;
    if (w.slot === 1 || w.slot === 2) { var old = P.inv[w.slot]; if (paid && old && old.id !== 'usps' && old.id !== 'glock') dropItem(old.id, old, P.st.x, P.st.y + 1, P.st.z, rand(-2, 2), rand(-2, 2)); giveGun(P, id); if (P.alive) { P.slot = 0; switchSlot(P, w.slot); } }
    else if (w.slot === 3) { P.inv[3] = id; if (P.slot === 3) rebuildViewmodel(); }
    else if (w.nade) P.nades[id]++; else if (id === 'armor') P.armor = 100; else if (id === 'kit') P.kit = true;
    updateWeaponHud(); updateHud();
  }
  Snd.ui('buy'); renderBuy();
}

// ==================== ANA DÖNGÜ ====================
// Simülasyon 64 Hz sabit adımla akar; ekran arada kalan süreye göre yumuşatılır. FPS değişse de fizik, atış hızı ve geri tepme aynıdır.
var spec = { target: null, until: 0 }, acc = 0, lastFrame = performance.now(), wasDown = false, jumpHeld = false;
function simStep(dt) {
  simTime += dt; runTimers(); updateRound(dt); if (gameState !== 'playing') return;
  actors.forEach(function (a) { a.px = a.st.x; a.py = a.st.y; a.pz = a.st.z; });
  if (player.alive) tickPlayer(dt); else if (cfg.dmMode !== 'bomb' && simTime >= player.respawnAt) dmSpawn(player);
  for (var i = 0; i < bots.length; i++) { var b = bots[i]; if (b.alive) tickBot(b, dt); else if (cfg.dmMode !== 'bomb' && simTime >= b.respawnAt) dmSpawn(b); }
  updateDrops(dt); updateNades(dt);
}
function tickPlayer(dt) {
  var p = player, k = keysDown, fx = -Math.sin(aim.yaw), fz = -Math.cos(aim.yaw), f = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0), r = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0);
  var wx = fx * f - fz * r, wz = fz * f + fx * r, L = Math.hypot(wx, wz); if (L) { wx /= L; wz /= L; }
  var w = curWeapon(), spd = isScoped && w.scopeSpeed ? w.scopeSpeed : (w ? w.speed : 6.3), busy = false;
  finishReload(p); decayRecoil(p, dt);
  if (startReloadSoon && simTime >= startReloadSoon) { startReloadSoon = 0; startReload(p); }
  if (rescope && simTime >= p.nextFire - 0.05) { if (curWeapon().scope && p.reloadUntil <= simTime) setScope(rescope); rescope = 0; }
  if (mouseDown && p.slot === 5 && canPlant(p)) { progress(plant, p, dt, PLANT_T, doPlant, 'plant'); busy = plant.who === p; } else if (plant.who === p) plant.who = null;
  if (k.KeyE && canDefuse(p)) { progress(defuse, p, dt, p.kit ? 5 : 10, doDefuse, 'defuse'); busy = defuse.who === p; } else if (defuse.who === p) defuse.who = null;
  p.walking = !!(k.ShiftLeft || k.ShiftRight); setCrouch(p, !!(k.ControlLeft || k.KeyC) || busy, dt);
  if (p.walking) spd *= 0.52; if (p.crouching && p.st.onGround) spd *= 0.36; if (busy || roundFrozen()) { L = 0; spd = 0; }
  var jump = k.Space && !jumpHeld && !busy && !roundFrozen(); if (k.Space && p.st.onGround) jumpHeld = true; if (!k.Space) jumpHeld = false;
  separate(p); moveActor(p, L ? wx : 0, L ? wz : 0, spd, jump, dt);
  if (!busy && mouseDown && w) {
    if (w.nade) { if (simTime > p.drawUntil && simTime > p.nextFire && !roundFrozen()) p.nadeHeld = true; }
    else if (w.knife) tryAttack(p, false);
    else if (w.auto) { p.rx = p.st.x; tryAttack(p, false); }
  }
  if (mouse2Down && w && w.knife) tryAttack(p, true);
}
function interpolate(al) {
  for (var i = 0; i < actors.length; i++) {
    var a = actors[i], s = a.st; a.rx = lerp(a.px, s.x, al); a.ry = lerp(a.py, s.y, al) + (a.isPlayer ? 0 : a.stepOff); a.rz = lerp(a.pz, s.z, al);
    if (!a.isPlayer) { a.rig.group.position.set(a.rx, a.ry, a.rz); a.rig.group.rotation.y = a.yaw + Math.PI; }
  }
}
function placeCamera(dt, al) {
  if (player.alive) {
    camera.position.set(player.rx, player.ry + lerp(player.eyePrev, player.eye, al) + player.stepOff - vm.landDip * 0.07, player.rz);
    camera.rotation.set(clamp(aim.pitch + player.punchP * DEG, -1.55, 1.55), aim.yaw + player.punchY * DEG, 0);
  } else {
    var t = spec.target; if (cfg.dmMode === 'bomb' && simTime > spec.until && (!t || !t.alive || t.side !== player.side)) t = spec.target = pick(actors.filter(function (a) { return a.alive && a.side === player.side && a !== player; })) || t;
    if (t) {
      var ex = t.rx, ey = t.ry + 1.7, ez = t.rz, yw = simTime > spec.until ? t.yaw : Math.atan2(player.rx - t.rx, player.rz - t.rz) + Math.PI;
      if (simTime <= spec.until) { ex = player.rx; ey = player.ry + 1.3; ez = player.rz; camera.position.lerp(_tmpV.set(ex, ey, ez), Math.min(1, dt * 8)); camera.lookAt(t.rx, t.ry + 1.2, t.rz); }
      else { var bx = Math.sin(yw), bz = Math.cos(yw), d = 2.8; if (world.raycast(ex, ey, ez, bx, 0, bz, d + 0.3, _hitTmp)) d = Math.max(0.3, _hitTmp.dist - 0.3); camera.position.lerp(_tmpV.set(ex + bx * d, ey + 0.25, ez + bz * d), Math.min(1, dt * 10)); camera.rotation.set(-0.1, yw, 0); aim.yaw = yw; }
    }
  }
  if (shake > 0.01) { camera.rotation.z = rand(-1, 1) * shake * 0.03; camera.position.y += rand(-1, 1) * shake * 0.04; shake *= Math.exp(-dt * 5); } else camera.rotation.z = 0;
  camera.updateMatrixWorld();
}
var hudN = 0;
function frame(now) {
  var dt = Math.min(0.1, Math.max(0, (now - lastFrame) / 1000)); lastFrame = now;
  if (gameState === 'playing') {
    acc += dt; var n = 0; while (acc >= TICK && n++ < 8 && gameState === 'playing') { simStep(TICK); acc -= TICK; } if (acc > TICK) acc = 0;
    if (gameState === 'playing') {
      interpolate(acc / TICK);
      for (var i = 0; i < bots.length; i++) {
        var b = bots[i], g = b.rig; if (!b.alive && simTime > (b.corpseUntil || 0)) { g.group.visible = false; continue; }
        var s = b.st, fx = -Math.sin(b.yaw), fz = -Math.cos(b.yaw); g.pitch = b.pitch; g.reloadT = b.reloadUntil > simTime ? 1 : 0;
        g.update(dt, s.vx * fx + s.vz * fz, s.vx * -fz * -1 + s.vz * -fx, s.onGround, b.crouching);
        if (!b.alive) { var gy = world.supportY(b.rx, b.rz, b.ry); if (gy != null && b.ry > gy) { b.st.y = b.py = Math.max(gy, b.ry - dt * 5); } }
      }
      placeCamera(dt, acc / TICK); updateViewmodel(dt, now); updateFx(dt); updateCrosshair(dt); drawRadar(); drawEsp();
      if (hudN++ % 4 === 0) { updateHud(); if ($('scoreboard').classList.contains('visible')) renderScoreboard(); }
      var bl = player.alive ? clamp((player.blindUntil - simTime) / Math.max(0.6, (player.blindLen || 1) * 0.6), 0, 1) : 0; $('flash-overlay').style.opacity = bl;
      Snd.setListener(camera.position.x, camera.position.y, camera.position.z, camera.rotation.y);
      setText('hud-fps', Math.round(fps = fps * 0.95 + (dt > 0 ? 1 / dt : 60) * 0.05) + ' fps');
    }
  } else if (gameState === 'menu') {
    camera.position.set(17.5 + Math.sin(now * 0.00028) * 3.5, 4.3, -25.5); camera.lookAt(33.5, 2.1, -41.5);
  }
  skyGroup.position.set(camera.position.x, 0, camera.position.z);
  renderer.clear(); renderer.render(scene, camera);
  if (player && player.alive && !isScoped && gameState !== 'menu' && gameState !== 'summary') { renderer.clearDepth(); renderer.render(vmScene, vmCamera); }
}
var fps = 60;
function loop(now) { requestAnimationFrame(loop); try { frame(now); } catch (e) { if (!loop.err) { loop.err = 1; console.error(e); } } }

// ==================== GİRDİ ====================
document.addEventListener('pointerlockchange', function () { if (document.pointerLockElement !== canvas && gameState === 'playing') { releaseInputs(); gameState = 'paused'; overlay('overlay-pause'); } });
window.addEventListener('blur', releaseInputs);
document.addEventListener('mousemove', function (e) {
  if (gameState !== 'playing' || !player.alive || document.pointerLockElement !== canvas) return;
  var mx = e.movementX || 0, my = e.movementY || 0; if (Math.abs(mx) > 700 || Math.abs(my) > 700) return; // tarayıcının ani sıçrama hatası
  var w = curWeapon(), k = cfg.sens * 0.022 * DEG * (isScoped ? w.scope[isScoped - 1] / cfg.fov : 1);
  aim.yaw = wrapAngle(aim.yaw - mx * k); aim.pitch = clamp(aim.pitch - my * k, -1.55, 1.55);
  vm.lagX = clamp(vm.lagX - mx * 0.00010, -0.022, 0.022); vm.lagY = clamp(vm.lagY + my * 0.00010, -0.018, 0.018);
});
window.addEventListener('keydown', function (e) {
  if (gameState === 'playing' && (e.code === 'Tab' || e.code === 'Space' || e.code.indexOf('Arrow') === 0 || e.ctrlKey)) e.preventDefault();
  if (gameState === 'buy') { if (e.repeat) return; if (e.code === 'KeyB' || e.code === 'Escape') { e.preventDefault(); closeBuy(); } else if (/^Digit[1-9]$/.test(e.code)) { var c = document.querySelectorAll('.buy-card')[+e.code[5] - 1]; if (c) buyItem(c.getAttribute('data-wid')); } return; }
  if (gameState !== 'playing' || e.repeat) return; keysDown[e.code] = true;
  if (e.code === 'Tab') { renderScoreboard(); $('scoreboard').classList.add('visible'); }
  if (e.code === 'KeyV') { cfg.wallhack = !cfg.wallhack; syncSettingsUi(); }
  if (!player.alive) return; var P = player;
  if (/^Digit[1-5]$/.test(e.code)) switchSlot(P, +e.code[5]); else if (e.code === 'KeyQ') switchSlot(P, P.prevSlot); else if (e.code === 'KeyR') startReload(P); else if (e.code === 'KeyF') { if (P.reloadUntil <= simTime) vm.inspect = 1; } else if (e.code === 'KeyB') openBuy('playing'); else if (e.code === 'KeyG') dropCurrent(); else if (e.code === 'KeyE' && !canDefuse(P)) swapNearbyGun();
});
window.addEventListener('keyup', function (e) { keysDown[e.code] = false; if (e.code === 'Tab') $('scoreboard').classList.remove('visible'); });
window.addEventListener('beforeunload', function (e) { if (gameState === 'playing') { e.preventDefault(); e.returnValue = ''; } }); // Ctrl+W kazası
canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
canvas.addEventListener('mousedown', function (e) {
  if (gameState !== 'playing') return; if (document.pointerLockElement !== canvas) { requestLock(); return; } e.preventDefault(); onButton(e.button);
});
function onButton(b) {
  if (!player.alive) { if (cfg.dmMode === 'bomb' && b === 0) { var l = actors.filter(function (a) { return a.alive && a.side === player.side && a !== player; }); if (l.length) spec.target = l[(l.indexOf(spec.target) + 1) % l.length]; spec.until = 0; } return; }
  var w = curWeapon(); if (b === 0) { mouseDown = true; if (w && !w.nade && player.slot !== 5) tryAttack(player, false); }
  else if (b === 2) { mouse2Down = true; if (w && w.scope && player.reloadUntil <= simTime && simTime > player.drawUntil) { rescope = 0; setScope((isScoped + 1) % 3); } else if (w && w.nade && player.nadeHeld) throwNade(player, aim.yaw, aim.pitch, 0.5); }
}
window.addEventListener('mouseup', function (e) { if (e.button === 2) mouse2Down = false; if (e.button !== 0) return; mouseDown = false; if (player && player.alive && player.nadeHeld && player.slot === 4 && !roundFrozen() && gameState === 'playing') throwNade(player, aim.yaw, aim.pitch, 1); });
canvas.addEventListener('wheel', function (e) { e.preventDefault(); if (gameState !== 'playing' || !player.alive) return; var o = [1, 2, 3, 4, 5], i = player.slot - 1, d = e.deltaY > 0 ? 1 : 4; for (var n = 0; n < 5; n++) { i = (i + d) % 5; var s = o[i]; if ((s < 3 && player.inv[s]) || s === 3 || (s === 4 && player.nades.he + player.nades.flash + player.nades.smoke > 0) || (s === 5 && player.hasBomb)) { switchSlot(player, s); return; } } }, { passive: false });

// ==================== AYAR BAĞLARI ====================
var BIND = [['sens', ['set-sens', 'set-pause-sens'], 'num'], ['fov', ['set-fov'], 'num'], ['vol', ['set-vol', 'set-pause-vol'], 'num'], ['chMode', ['set-ch-mode', 'set-pause-ch-mode']], ['chColor', ['set-ch-color']], ['wallhack', ['set-wallhack', 'set-pause-wallhack'], 'bool'], ['hitmark', ['set-hitmark'], 'bool'], ['mapStyle', ['set-map-style', 'set-pause-map-style']], ['resMode', ['set-res-mode', 'set-pause-res-mode']], ['dmMode', ['set-dm-mode']], ['team', ['set-team']], ['botCount', ['set-bot-count'], 'num'], ['botSkill', ['set-bot-skill']], ['duration', ['set-duration'], 'num']];
function syncSettingsUi() {
  BIND.forEach(function (b) { b[1].forEach(function (id) { var v = cfg[b[0]]; $(id).value = b[2] === 'bool' ? (v ? 'on' : 'off') : v; }); });
  setText('lbl-sens', cfg.sens.toFixed(2)); setText('lbl-pause-sens', cfg.sens.toFixed(2)); setText('lbl-fov', cfg.fov + '°'); setText('lbl-vol', cfg.vol + '%'); setText('lbl-pause-vol', cfg.vol + '%');
  $('row-duration').style.display = cfg.dmMode === 'bomb' ? 'none' : ''; setText('lbl-loadout', WEAPONS[loadout.primary].name + ' · ' + WEAPONS[loadout.pistol].name + ' · ' + WEAPONS[loadout.knife].name);
}
BIND.forEach(function (b) { b[1].forEach(function (id) { $(id).addEventListener(id.indexOf('sens') > 0 || id.indexOf('fov') > 0 || id.indexOf('vol') > 0 ? 'input' : 'change', function (e) {
  var v = e.target.value; cfg[b[0]] = b[2] === 'num' ? Number(v) : (b[2] === 'bool' ? v === 'on' : v); syncSettingsUi(); saveCfg();
  if (b[0] === 'mapStyle') { applyMapStyle(); $('map-note').style.display = inMatch() && (cfg.mapStyle === 'real_glb') !== (activeMap === 'glb') ? '' : 'none'; } else if (b[0] === 'dmMode') updateSiteMarkers(); else if (b[0] === 'resMode' || b[0] === 'fov') applyFov(); else if (b[0] === 'vol') { Snd.init(); Snd.setVolume(cfg.vol / 100); }
}); }); });
function click(id, fn) { $(id).addEventListener('click', function () { Snd.init(); Snd.ui('click'); fn(); }); }
click('btn-start', startMatch); click('btn-sum-retry', startMatch); click('btn-open-buy-start', function () { openBuy('menu'); }); click('btn-pause-buy', function () { openBuy('paused'); }); click('btn-close-buy', closeBuy);
click('btn-pause-resume', function () { overlay(null); gameState = 'playing'; lastFrame = performance.now(); requestLock(); }); click('btn-pause-end', finishMatch); click('btn-sum-menu', function () { gameState = 'menu'; overlay('overlay-start'); });
document.querySelectorAll('.buy-cat').forEach(function (b) { b.addEventListener('click', function () { buyCat = b.getAttribute('data-bcat'); renderBuy(); }); });
$('buy-grid').addEventListener('click', function (e) { var c = e.target.closest('.buy-card'); if (c) buyItem(c.getAttribute('data-wid')); });

loadAllAssets();
syncSettingsUi(); applyMapStyle(); applyFov();
if (/[?&]debug\b/.test(location.search)) window.__game = { g: function () { return { player: player, bots: bots, actors: actors, round: round, bomb: bomb, simTime: simTime, state: gameState, world: world, nav: nav, aim: aim, camera: camera, vm: vm, cfg: cfg, drops: drops, timeLeft: timeLeft, assets: [assetsDone, assetsTotal] }; }, sim: simStep, frame: frame, start: startMatch, button: onButton, keys: function () { return keysDown; }, up: function () { mouseDown = mouse2Down = false; }, renderer: renderer, scene: scene, caps: capsOf, WEAPONS: WEAPONS, spreadOf: spreadOf, giveGun: giveGun, switchSlot: switchSlot, buy: buyItem, openBuy: openBuy, setScope: setScope, resume: function () { gameState = 'playing'; overlay(null); }, throwNade: throwNade, hit: hitActor, spawn: spawnActor, setLast: function (t) { lastFrame = t; } };
if (!/[?&]noloop\b/.test(location.search)) requestAnimationFrame(loop);
})();
