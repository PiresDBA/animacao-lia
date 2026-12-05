import * as THREE from "three";
import {
  loadHdrOrFallback,
  loadGrassOrFallback,
  resolveLiaClipBaseUrl,
  getLiaFallbackTexture,
  setupViewportFit,
} from "./fallbackAssets.js";
import {
  EffectComposer, RenderPass, EffectPass, DepthOfFieldEffect, BloomEffect,
  ToneMappingEffect, ToneMappingMode, VignetteEffect, NoiseEffect, Effect, BlendFunction,
} from "postprocessing";

const WIDTH = 1080, HEIGHT = 1920, FPS = 30, ASPECT = WIDTH / HEIGHT;
const FOV = 42;
const LIA_H = 1.82;
const BASE_WPP = LIA_H / 740; // Full-res PNGs (stand bboxH = 740px)
const CLIP_FPS = 24;

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const easeIO = (t) => { t = clamp01(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
const easeOut = (t) => 1 - Math.pow(1 - clamp01(t), 3);
const lerp = THREE.MathUtils.lerp;

function mulberry32(seed) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Custom Directional + Radial Motion Blur for Zack D. Films whip-pans/zooms
const motionBlurFrag = /* glsl */ `
uniform float uRadial;
uniform vec2 uLinear;
void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  float mag = uRadial + length(uLinear);
  if (mag < 0.0005) { outputColor = inputColor; return; }
  vec2 vel = (uv - vec2(0.5)) * uRadial + uLinear;
  vec4 acc = vec4(0.0);
  const int SAMPLES = 12;
  for (int i = 0; i < SAMPLES; i++) {
    float t = (float(i) / float(SAMPLES - 1)) - 0.5;
    acc += texture2D(inputBuffer, clamp(uv + vel * t, vec2(0.001), vec2(0.999)));
  }
  outputColor = acc / float(SAMPLES);
}`;
class WhipBlurEffect extends Effect {
  constructor() {
    super("WhipBlurEffect", motionBlurFrag, {
      blendFunction: BlendFunction.NORMAL,
      uniforms: new Map([
        ["uRadial", new THREE.Uniform(0.0)],
        ["uLinear", new THREE.Uniform(new THREE.Vector2(0, 0))],
      ]),
    });
  }
  set(rad, lx = 0, ly = 0) {
    this.uniforms.get("uRadial").value = rad;
    this.uniforms.get("uLinear").value.set(lx, ly);
  }
}

function createWorldSign(w, h, cw = 1280, ch = 400) {
  const canvas = document.createElement("canvas");
  canvas.width = cw; canvas.height = ch;
  const ctx = canvas.getContext("2d");
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const mat = new THREE.MeshBasicMaterial({
    map: tex, transparent: true, opacity: 0, depthWrite: false,
    side: THREE.DoubleSide, toneMapped: false, fog: false,
  });
  return { mesh: new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat), ctx, tex, mat, cw, ch };
}

function drawSignCard(sign, title, subtitle, borderHex = "#5de9ff", glowRgba = "rgba(80,210,255,0.85)", subHex = "#B8EEFF") {
  const { ctx, cw, ch, tex } = sign;
  ctx.clearRect(0, 0, cw, ch);
  ctx.shadowBlur = 0;
  ctx.fillStyle = "rgba(8, 18, 32, 0.70)";
  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.roundRect(28, 28, cw - 56, ch - 56, 46);
  ctx.fill();
  ctx.stroke();

  ctx.shadowColor = glowRgba;
  ctx.shadowBlur = 20;
  ctx.fillStyle = "#FFFFFF";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "800 136px Inter, Segoe UI, Arial, sans-serif";
  ctx.fillText(title, cw / 2, ch * 0.40, cw - 140);

  ctx.shadowBlur = 8;
  ctx.fillStyle = subHex;
  ctx.font = "700 56px Inter, Segoe UI, Arial, sans-serif";
  ctx.fillText(subtitle, cw / 2, ch * 0.74, cw - 140);
  tex.needsUpdate = true;
}

function createBrushedMetalTex() {
  const c = document.createElement("canvas"); c.width = 512; c.height = 512;
  const ctx = c.getContext("2d"); const rand = mulberry32(101);
  for (let y = 0; y < 512; y++) {
    const v = Math.floor(112 + rand() * 44);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(0, y, 512, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(3, 3);
  return tex;
}

// ============================================================================
// ZONE 1A: OPEN-WEIGHTS CRYSTAL VAULT (x = -3.3, z = 0.2)
// ============================================================================
function buildOpenWeightsVault(brushed) {
  const g = new THREE.Group();
  const ti = new THREE.MeshStandardMaterial({ color: 0xd4dce6, metalness: 0.9, roughness: 0.24, roughnessMap: brushed });
  const dk = new THREE.MeshStandardMaterial({ color: 0x19202a, metalness: 0.85, roughness: 0.32 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xffb833, emissive: 0xff8c00, emissiveIntensity: 2.0, metalness: 0.6, roughness: 0.2 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xeaf8ff, roughness: 0.06, transmission: 0.84, thickness: 0.25, ior: 1.5, clearcoat: 1, transparent: true });
  const sh = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };

  g.add(sh(new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.86, 0.14, 6), dk)).translateY(0.07));
  g.add(sh(new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.66, 0.52, 6), ti)).translateY(0.40));

  // Open floating glass prism panels (unlocked open-weights metaphor!)
  const panels = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.78, 0.03), glass);
    p.position.set(Math.cos(a) * 0.56, 1.18, Math.sin(a) * 0.56);
    p.rotation.y = -a + Math.PI / 2;
    p.rotation.x = -0.18; // splayed open!
    g.add(p);
    panels.push({ mesh: p, a });
  }

  // Floating golden weight cubes rising out of the open vault
  const cubes = [];
  for (let i = 0; i < 9; i++) {
    const cb = sh(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), gold));
    const a = (i / 9) * Math.PI * 2;
    const r = (i % 3) * 0.14;
    cb.position.set(Math.cos(a) * r, 0.95 + i * 0.13, Math.sin(a) * r);
    g.add(cb);
    cubes.push({ mesh: cb, baseY: 0.95 + i * 0.13, phase: i * 0.8 });
  }

  return { group: g, cubes, panels };
}

// ============================================================================
// ZONE 1B: MACHINED AMAZON ERGO ROUTER CORE (x = 0.62, z = 0.0)
// ============================================================================
function buildRouter(brushed) {
  const g = new THREE.Group();
  const ti = new THREE.MeshStandardMaterial({ color: 0xd0d8e2, metalness: 0.9, roughness: 0.24, roughnessMap: brushed, bumpMap: brushed, bumpScale: 0.006 });
  const dk = new THREE.MeshStandardMaterial({ color: 0x1b212b, metalness: 0.84, roughness: 0.32 });
  const cu = new THREE.MeshStandardMaterial({ color: 0xd98a36, metalness: 0.92, roughness: 0.22 });
  const gl = new THREE.MeshPhysicalMaterial({ color: 0xeaf7ff, roughness: 0.04, transmission: 0.88, thickness: 0.35, ior: 1.52, clearcoat: 1, transparent: true });
  const am = new THREE.MeshStandardMaterial({ color: 0xffaa33, emissive: 0xff8c00, emissiveIntensity: 2.5 });
  const cy = new THREE.MeshStandardMaterial({ color: 0x38e8ff, emissive: 0x22d3ee, emissiveIntensity: 2.2 });
  const sh = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };

  g.add(sh(new THREE.Mesh(new THREE.CylinderGeometry(0.90, 1.02, 0.08, 48), dk)).translateY(0.04));
  g.add(sh(new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.82, 0.07, 48), ti)).translateY(0.115));
  const br = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.013, 12, 64), cy); br.rotation.x = Math.PI / 2; br.position.y = 0.155; g.add(br);
  const bg = new THREE.CylinderGeometry(0.024, 0.024, 0.026, 6);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.add(sh(new THREE.Mesh(bg, cu)).translateX(Math.cos(a) * 0.85).translateY(0.09).translateZ(Math.sin(a) * 0.85)); }
  g.add(sh(new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.39, 0.78, 36), dk)).translateY(0.54));
  const fg = new THREE.BoxGeometry(0.022, 0.66, 0.11);
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; const f = sh(new THREE.Mesh(fg, ti)); f.position.set(Math.cos(a) * 0.36, 0.54, Math.sin(a) * 0.36); f.rotation.y = -a + Math.PI / 2; g.add(f); }
  g.add(sh(new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.37, 0.11, 48), ti)).translateY(0.98));
  const cl = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.014, 12, 48), am); cl.rotation.x = Math.PI / 2; cl.position.y = 1.04; g.add(cl);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + Math.PI / 4; g.add(sh(new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.74, 12), ti)).translateX(Math.cos(a) * 0.42).translateY(1.40).translateZ(Math.sin(a) * 0.42)); }
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.39, 0.70, 40), gl).translateY(1.40));
  g.add(sh(new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.44, 0.08, 48), ti)).translateY(1.80));

  const core = new THREE.Group(); core.position.y = 1.40; g.add(core);
  const crystal = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 1), am); core.add(crystal);
  const cage = new THREE.Mesh(new THREE.IcosahedronGeometry(0.21, 0), new THREE.MeshStandardMaterial({ color: 0xe6f6ff, metalness: 0.95, roughness: 0.15, wireframe: true })); core.add(cage);
  const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.013, 14, 48), cy); core.add(r1);
  const r2 = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.010, 14, 48), am); core.add(r2);
  return { group: g, crystal, cage, r1, r2 };
}

// ============================================================================
// ZONE 2 & 3: 20 EXPERT MONOLITHS
// ============================================================================
function buildMonolith(brushed) {
  const pod = new THREE.Group();
  const frame = new THREE.MeshStandardMaterial({ color: 0xd0d8e2, metalness: 0.88, roughness: 0.26, roughnessMap: brushed });
  const dk = new THREE.MeshStandardMaterial({ color: 0x161b22, metalness: 0.82, roughness: 0.36 });
  const sh = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };
  pod.add(sh(new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.20, 0.78), dk)).translateY(0.10));
  pod.add(sh(new THREE.Mesh(new THREE.BoxGeometry(0.10, 4.05, 0.60), frame)).translateX(-0.42).translateY(2.22));
  pod.add(sh(new THREE.Mesh(new THREE.BoxGeometry(0.10, 4.05, 0.60), frame)).translateX(0.42).translateY(2.22));
  pod.add(sh(new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.16, 0.64), frame)).translateY(4.32));
  pod.add(sh(new THREE.Mesh(new THREE.BoxGeometry(0.72, 3.95, 0.30), dk)).translateZ(-0.12).translateY(2.20));
  const blade = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 0.75, metalness: 0.45, roughness: 0.22 });
  for (let b = 0; b < 8; b++) {
    const by = 0.58 + b * 0.44;
    pod.add(new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.20, 0.32), dk).translateY(by).translateZ(0.05));
    pod.add(new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.09, 0.04), blade).translateY(by).translateZ(0.22));
  }
  return { pod, frame, blade };
}

// ============================================================================
// ZONE 4: 1M-TOKEN HOLOGRAPHIC CODE HELIX TOWER + AWS TRAINIUM3 SILICON CHIP
// ============================================================================
function buildZone4Engineering(brushed) {
  const g = new THREE.Group();
  const ti = new THREE.MeshStandardMaterial({ color: 0xd0d8e2, metalness: 0.9, roughness: 0.24, roughnessMap: brushed });
  const dk = new THREE.MeshStandardMaterial({ color: 0x151a22, metalness: 0.88, roughness: 0.22 });
  const silicon = new THREE.MeshPhysicalMaterial({ color: 0x0d131d, metalness: 0.95, roughness: 0.08, clearcoat: 1.0 });
  const copper = new THREE.MeshStandardMaterial({ color: 0xe08234, metalness: 0.94, roughness: 0.18 });
  const holoCyan = new THREE.MeshStandardMaterial({ color: 0x38e8ff, emissive: 0x18b8e8, emissiveIntensity: 1.9, transparent: true, opacity: 0.85 });
  const holoMint = new THREE.MeshStandardMaterial({ color: 0x3feba8, emissive: 0x22cc88, emissiveIntensity: 2.0 });
  const sh = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };

  // A. 1-Million-Token Context Helix Tower at local (0, 0, -1.8)
  const tower = new THREE.Group();
  tower.position.set(0.0, 0, -1.8);
  g.add(tower);

  tower.add(sh(new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.18, 0.16, 48), dk)).translateY(0.08));
  tower.add(sh(new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.92, 0.10, 48), ti)).translateY(0.20));
  const centralBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.22, 5.2, 24, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x38e8ff, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
  );
  centralBeam.position.y = 2.8;
  tower.add(centralBeam);

  // 24 spiraling holographic code tablets
  const slabs = [];
  for (let i = 0; i < 24; i++) {
    const a = i * 0.52;
    const y = 0.55 + i * 0.19;
    const r = 0.72;
    const slab = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.28), i % 3 === 0 ? holoMint : holoCyan);
    slab.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
    slab.rotation.y = -a;
    tower.add(slab);
    slabs.push({ slab, baseA: a, baseY: y, r });
  }

  // B. AWS Trainium3 Accelerator Module Pedestal at local (2.55, 0, -0.4)
  const trn = new THREE.Group();
  trn.position.set(2.55, 0, -0.4);
  trn.rotation.y = -0.35;
  g.add(trn);

  trn.add(sh(new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.22, 1.55), dk)).translateY(0.11));
  trn.add(sh(new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.55, 1.28), ti)).translateY(0.49));
  // Tilted showcase substrate board so camera sees the chip die clearly!
  const board = new THREE.Group();
  board.position.set(0, 1.18, 0);
  board.rotation.x = 0.52;
  trn.add(board);

  board.add(sh(new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.08, 1.26), new THREE.MeshStandardMaterial({ color: 0x0f3d2e, metalness: 0.6, roughness: 0.35 }))));
  // Central mirror-black Trainium3 compute die + 4 golden HBM stacks + copper heatpipes
  board.add(sh(new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.10, 0.54), silicon)).translateY(0.08));
  for (const [hx, hz] of [[-0.38, -0.24], [-0.38, 0.24], [0.38, -0.24], [0.38, 0.24]]) {
    board.add(sh(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.09, 0.34), copper)).translateX(hx).translateY(0.075).translateZ(hz));
  }
  const traceRing = new THREE.Mesh(new THREE.RingGeometry(0.36, 0.40, 4), new THREE.MeshBasicMaterial({ color: 0xffaa33, side: THREE.DoubleSide, toneMapped: false }));
  traceRing.rotation.x = -Math.PI / 2; traceRing.rotation.z = Math.PI / 4; traceRing.position.y = 0.05;
  board.add(traceRing);

  // Orbiting autonomous agent orbs
  const orbs = [];
  for (let i = 0; i < 4; i++) {
    const o = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 16), holoMint);
    trn.add(o);
    orbs.push({ mesh: o, phase: (i / 4) * Math.PI * 2 });
  }

  return { group: g, slabs, orbs, board };
}

function buildGrass(count) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array([
    -0.020, 0, 0, 0.020, 0, 0, -0.013, 0.05, 0.008,
    0.020, 0, 0, 0.013, 0.05, 0.008, -0.013, 0.05, 0.008,
    -0.013, 0.05, 0.008, 0.013, 0.05, 0.008, 0, 0.11, 0.028]), 3));
  geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array([
    0.08, 0.19, 0.06, 0.08, 0.19, 0.06, 0.13, 0.29, 0.09,
    0.08, 0.19, 0.06, 0.13, 0.29, 0.09, 0.13, 0.29, 0.09,
    0.13, 0.29, 0.09, 0.13, 0.29, 0.09, 0.19, 0.38, 0.12]), 3));
  geo.computeVertexNormals();
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }), count);
  mesh.receiveShadow = true;
  const d = new THREE.Object3D(); const rnd = mulberry32(2026); let n = 0;
  for (let i = 0; i < count; i++) {
    const r = Math.sqrt(rnd()) * 18, th = rnd() * Math.PI * 2;
    const x = Math.cos(th) * r + 1.5, z = Math.sin(th) * r;
    // Keep LIA's full stage & camera corridor clean so paws are 100% unobstructed!
    if (x > -5.5 && x < 9.5 && z > -0.6 && z < 16.5) continue;
    d.position.set(x, 0, z);
    d.rotation.set((rnd() - 0.5) * 0.2, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.2);
    const s = 0.8 + rnd() * 0.7; d.scale.set(s, s * (0.8 + rnd() * 0.5), s);
    d.updateMatrix(); mesh.setMatrixAt(n++, d.matrix);
  }
  mesh.count = n; mesh.instanceMatrix.needsUpdate = true;
  return mesh;
}

function softBlobTexture(inner, outer) {
  const c = document.createElement("canvas"); c.width = 128; c.height = 128;
  const x = c.getContext("2d"); const g = x.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, inner); g.addColorStop(1, outer); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ============================================================================
// MAIN DOCUMENTARY INIT
// ============================================================================
async function init() {
  const [META, TIMELINE] = await Promise.all([
    fetch("/lia_full_meta.json").then((r) => r.json()),
    fetch("/doc_lipsync_timeline.json").then((r) => r.json()),
  ]);
  const wppOf = (clip) => BASE_WPP / (META[clip].ratio || 1);

  // Head-stable, open-eye contiguous frame ranges (eliminates head-bobbing & eyes-shut snaps)
  const SEQ_RANGES = {
    talk_right_closed: [1, 2, 3],
    talk_right_mid:    [3, 4, 5, 6],
    talk_right_open:   [4, 5, 6, 7, 8, 9, 10],
    talk_turn_front:   [55, 56, 57, 58],
    talk_front_closed: [69, 70, 71],
    talk_front_blink:  [72, 73, 74, 73],
    talk_front_open:   [75, 76, 77, 78],
    wave_talk_open:    Array.from({ length: 19 }, (_, i) => 18 + i),
    wave_talk_closed:  [18, 19, 20, 21, 22],
  };

  // Temporal smoothing + hysteresis on mouthLevels to eliminate 1-2 frame jitter bursts
  const smoothMouthStates = (() => {
    const raw = TIMELINE.mouthLevels || [];
    const n = raw.length;
    const states = new Uint8Array(n); // 0 = closed, 1 = mid, 2 = open
    let cur = 0;
    let hold = 0;
    const MIN_HOLD = 4; // ~133ms minimum state duration at 30fps
    for (let i = 0; i < n; i++) {
      // 5-frame centered moving average
      let sum = 0, cnt = 0;
      for (let k = -2; k <= 2; k++) {
        const j = i + k;
        if (j >= 0 && j < n) { sum += raw[j]; cnt++; }
      }
      const avg = cnt > 0 ? sum / cnt : 0;
      let target = cur;
      if (cur === 0) {
        if (avg > 0.24) target = 2;
        else if (avg > 0.04) target = 1;
      } else if (cur === 1) {
        if (avg > 0.28) target = 2;
        else if (avg < 0.015) target = 0;
      } else {
        if (avg < 0.015) target = 0;
        else if (avg < 0.16) target = 1;
      }
      if (target !== cur && hold >= MIN_HOLD) {
        cur = target;
        hold = 0;
      } else {
        hold++;
      }
      states[i] = cur;
    }
    return states;
  })();

  function pickPingPong(arr, step) {
    if (arr.length <= 1) return arr[0] ?? 1;
    const period = (arr.length - 1) * 2;
    const m = ((step % period) + period) % period;
    return m < arr.length ? arr[m] : arr[period - m];
  }

  const container = document.getElementById("app");
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance", preserveDrawingBuffer: true });
  renderer.setSize(WIDTH, HEIGHT, false); renderer.setPixelRatio(1);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping;
  container.insertBefore(renderer.domElement, container.firstChild);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2("#9EB6C0", 0.0042);
  const camera = new THREE.PerspectiveCamera(FOV, ASPECT, 0.1, 240);

  const hdr = await loadHdrOrFallback("/assets/sky_4k.hdr");
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  scene.environment = hdr; scene.background = hdr;
  scene.backgroundIntensity = 0.78; scene.environmentIntensity = 0.88;

  const sunPos = new THREE.Vector3(15, 26, 17);
  const sun = new THREE.DirectionalLight(0xfff4e0, 3.35);
  sun.position.copy(sunPos); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 2, far: 95 });
  sun.shadow.bias = -0.00035; sun.shadow.normalBias = 0.02;
  scene.add(sun);
  scene.add(new THREE.HemisphereLight(0x8ec4de, 0x2c6025, 0.35));

  const tl = new THREE.TextureLoader();
  tl.setCrossOrigin("anonymous");
  const [gD, gN, gA] = await loadGrassOrFallback("/assets/grass");
  gD.colorSpace = THREE.SRGBColorSpace;
  for (const t of [gD, gN, gA]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(44, 44); t.anisotropy = 8; }
  const gg = new THREE.PlaneGeometry(200, 200, 96, 96); gg.rotateX(-Math.PI / 2); gg.setAttribute("uv2", gg.attributes.uv);
  const posAttr = gg.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i), z = posAttr.getZ(i);
    const dist = Math.hypot(x - 1.0, z + 2.0);
    const hill = smooth(15, 42, dist) * (Math.sin(x * 0.06) * Math.cos(z * 0.05) * 2.2 + 1.0);
    posAttr.setY(i, hill);
  }
  gg.computeVertexNormals();
  const ground = new THREE.Mesh(gg, new THREE.MeshStandardMaterial({ color: 0x6ca254, map: gD, normalMap: gN, aoMap: gA, roughnessMap: gA, roughness: 0.94 }));
  ground.receiveShadow = true; scene.add(ground);
  scene.add(buildGrass(16000));

  const brushed = createBrushedMetalTex();

  // Zone 1A: Open-Weights Crystal Vault
  const vault = buildOpenWeightsVault(brushed);
  vault.group.position.set(-3.35, 0, -0.35);
  scene.add(vault.group);

  // Zone 1B: Router Core
  const router = buildRouter(brushed);
  router.group.position.set(0.62, 0, 0);
  scene.add(router.group);

  // Zone 2 & 3: 20 Expert Monoliths
  const N = 20, HERO = 9, podR = 10.6, a0 = -Math.PI * 0.9, a1 = -Math.PI * 0.1;
  const experts = [];
  for (let i = 0; i < N; i++) {
    const a = a0 + (i / (N - 1)) * (a1 - a0);
    const px = Math.cos(a) * podR, pz = Math.sin(a) * podR - 1.2;
    const m = buildMonolith(brushed); m.pod.position.set(px, 0, pz); m.pod.lookAt(0.62, 0, 0); scene.add(m.pod);
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.62 + Math.cos(a) * 0.95, 0.05, Math.sin(a) * 0.95),
      new THREE.Vector3(0.62 + Math.cos(a) * 4.0, 0.025, Math.sin(a) * 4.0),
      new THREE.Vector3(px, 0.05, pz)]);
    const cable = new THREE.MeshStandardMaterial({ color: 0x10161d, emissive: 0x0e3a52, emissiveIntensity: 0.35, metalness: 0.6, roughness: 0.3 });
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 20, i === HERO ? 0.022 : 0.011, 6, false), cable));
    experts.push({ ...m, cable, px, pz });
  }
  const hero = experts[HERO];

  // Zone 4: 1M-Token Helix Tower + AWS Trainium3 Accelerator (East Plaza: x = +5.4)
  const zone4 = buildZone4Engineering(brushed);
  zone4.group.position.set(5.4, 0, 0.8);
  scene.add(zone4.group);

  // Hero light column + hologram data beam
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 14, 24, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffa23a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false }));
  column.position.set(hero.px, 7, hero.pz); scene.add(column);
  const beamMat = new THREE.MeshBasicMaterial({ color: 0x5de9ff, transparent: true, opacity: 0, fog: false, toneMapped: false });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 1, 8), beamMat); beam.visible = false; scene.add(beam);
  const pulse = new THREE.Mesh(new THREE.SphereGeometry(0.08, 14, 14), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, toneMapped: false })); pulse.visible = false; scene.add(pulse);

  // Helper: place any active 3D HUD sign in 3D space along camera ray at (screenX=0.50, screenY=0.135)
  // scaled to 78% of screen width at that depth -> 100% guaranteed zero clipping & zero overlap with LIA!
  const _signDir = new THREE.Vector3();
  const _signRight = new THREE.Vector3();
  const _signUp = new THREE.Vector3();
  function placeSignInUpperSky(signObj, depth = 7.0, widthFrac = 0.80, screenY = 0.135) {
    const halfH = depth * Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const halfW = halfH * ASPECT;
    camera.getWorldDirection(_signDir);
    _signRight.setFromMatrixColumn(camera.matrixWorld, 0);
    _signUp.setFromMatrixColumn(camera.matrixWorld, 1);
    const ndcY = 1.0 - 2.0 * screenY; // screenY=0.135 -> ndcY=+0.73
    signObj.mesh.position.copy(camera.position)
      .addScaledVector(_signDir, depth)
      .addScaledVector(_signUp, ndcY * halfH);
    signObj.mesh.quaternion.copy(camera.quaternion);
    const wWorld = (2.0 * halfW) * widthFrac;
    const hWorld = wWorld * (signObj.ch / signObj.cw);
    signObj.mesh.scale.set(wWorld, hWorld, 1);
  }

  // Decluttered World-Space 3D Signs — ONLY the 4 essential numbers + brief finale sign-off!
  const mkUnitSign = () => createWorldSign(1, 1, 1280, 400);
  const signWide = mkUnitSign(); scene.add(signWide.mesh);
  const signOverheat = mkUnitSign(); scene.add(signOverheat.mesh);
  drawSignCard(signOverheat, "SOBRECARGA!", "100% LIGADO = LENTO E CARO", "#ff4d4d", "rgba(255,60,60,0.9)", "#FFC2C2");
  const signHero = mkUnitSign(); scene.add(signHero.mesh);
  const signMem = mkUnitSign(); scene.add(signMem.mesh);
  const signFinale = mkUnitSign(); scene.add(signFinale.mesh);
  drawSignCard(signFinale, "@nucleo-lia", "AMAZON ERGO • 1,1T • 5% ATIVO", "#38e8ff", "rgba(56,232,255,0.9)", "#D4F8FF");

  // ==========================================================================
  // LIA FULL-RES STREAMING CACHE (Fast startup + parallel lookahead prefetch
  // from local /lia-seq or PiresDBA/animacao-lia GitHub raw URLs)
  // ==========================================================================
  const clipBaseCache = new Map();
  const missingFrameKeys = new Set();
  const lruMap = new Map();
  const inFlight = new Map();

  async function getClipBaseUrl(clip) {
    if (clipBaseCache.has(clip)) return clipBaseCache.get(clip);
    const firstFile = META[clip]?.files?.[0];
    const base = await resolveLiaClipBaseUrl(clip, firstFile);
    clipBaseCache.set(clip, base);
    return base;
  }

  function loadClipFrame(clip, idx) {
    const fn = META[clip].files[idx % META[clip].n];
    const key = `${clip}/${fn}`;
    if (lruMap.has(key)) return Promise.resolve(lruMap.get(key));
    if (missingFrameKeys.has(key)) return Promise.resolve(null);
    if (inFlight.has(key)) return inFlight.get(key);

    const p = (async () => {
      const base = await getClipBaseUrl(clip);
      if (!base) return null;
      try {
        const tx = await tl.loadAsync(`${base}/${key}`);
        tx.colorSpace = THREE.SRGBColorSpace;
        tx.anisotropy = 8;
        lruMap.set(key, tx);
        if (lruMap.size > 140) {
          const oldestKey = lruMap.keys().next().value;
          const oldTx = lruMap.get(oldestKey);
          oldTx.dispose();
          lruMap.delete(oldestKey);
        }
        return tx;
      } catch {
        missingFrameKeys.add(key);
        return null;
      } finally {
        inFlight.delete(key);
      }
    })();

    inFlight.set(key, p);
    return p;
  }

  function prefetchUpcoming(clip, idx) {
    const n = META[clip]?.n || 0;
    if (!n) return;
    for (let step = 1; step <= 6; step++) {
      loadClipFrame(clip, (idx + step) % n);
    }
  }

  async function getLiaTex(clip, idx, mouthLevel = 0) {
    prefetchUpcoming(clip, idx);
    const tx = await loadClipFrame(clip, idx);
    return tx || getLiaFallbackTexture(clip, idx, META[clip], mouthLevel);
  }

  const initialLiaTex = (await loadClipFrame("wave", 67)) || getLiaFallbackTexture("wave", 0, META.wave, 0);

  const liaGroup = new THREE.Group(); scene.add(liaGroup);
  const liaMat = new THREE.MeshStandardMaterial({
    map: initialLiaTex, emissiveMap: initialLiaTex, emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.65, roughness: 0.55, metalness: 0.02, alphaTest: 0.42, side: THREE.DoubleSide,
  });
  const card = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), liaMat);
  card.castShadow = false;
  liaGroup.add(card);

  const blobTex = softBlobTexture("rgba(8,24,8,0.62)", "rgba(8,24,8,0)");
  const mkShadow = (w, d, op) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, opacity: op, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, fog: false }));
    m.rotation.x = -Math.PI / 2; m.position.y = 0.02; scene.add(m); return m;
  };
  const contactShadow = mkShadow(1.18, 0.64, 0.95);
  const castShadow = mkShadow(2.15, 0.80, 0.55);
  const sunDirXZ = new THREE.Vector2(-sunPos.x, -sunPos.z).normalize();
  castShadow.rotation.z = Math.atan2(sunDirXZ.x, sunDirXZ.y) - Math.PI / 2 + Math.PI;

  // ==========================================================================
  // 100% SPEECH-GATED LIP-SYNC + SILENT ACTION WINDOWS (81.43s = 2,443 frames)
  // Every spoken syllable uses real open/mid/closed mouth frames!
  // Non-talking action clips ONLY run during silent action pauses!
  // ==========================================================================
  function liaState(t) {
    // 0.00 - 0.75s: Silent opening wave
    if (t < 0.75) return { mode: "action", clip: "wave", lt: t, x: -2.35, z: 0.95, loop: true };
    // 0.75 - 8.07s: s01 SPEAKING (wave_explain -> lipsync_front)
    if (t < 3.40) return { mode: "wave_explain", clip: "wave", lt: t - 0.75, x: -2.35, z: 0.95 };
    if (t < 8.07) return { mode: "lipsync_front", clip: "talk", lt: t - 3.40, x: -2.35, z: 0.95 };
    // 8.07 - 9.42s: SILENT Action 1 -> walk_right to Router Core!
    if (t < 9.42) { const u = smooth(8.07, 9.42, t); return { mode: "action", clip: "walk_right", lt: t - 8.07, x: lerp(-2.35, -0.58, u), z: lerp(0.95, 0.58, u), loop: true }; }
    // 9.42 - 15.30s: s02 SPEAKING -> lipsync_right beside Router Core!
    if (t < 15.30) return { mode: "lipsync_right", clip: "talk", lt: t - 9.42, x: -0.58, z: 0.58 };
    // 15.30 - 17.55s: SILENT Action 2 -> 2.5D Camera-Locked SPIN Turnaround!
    if (t < 17.55) return { mode: "spin", clip: "spin", lt: t - 15.30, x: -0.58, z: 0.58 };
    // 17.55 - 23.66s: s03 SPEAKING (+ 0.35s breath) -> lipsync_front in 20-Monolith Amphitheater!
    if (t < 23.66) return { mode: "lipsync_front", clip: "talk", lt: t - 17.55, x: -0.58, z: 0.58 };
    // 23.66 - 29.74s: s04 SPEAKING -> lipsync_front while monoliths overheat red!
    if (t < 29.74) return { mode: "lipsync_front", clip: "talk", lt: t - 23.66, x: -0.58, z: 0.58 };
    // 29.74 - 31.89s: SILENT Action 3 -> glitch_anim (0.65s) + run_panic (1.50s)!
    if (t < 30.39) return { mode: "action", clip: "glitch_anim", lt: t - 29.74, x: -0.58, z: 0.58, loop: true };
    if (t < 31.89) { const u = smooth(30.39, 31.89, t); return { mode: "action", clip: "run_panic", lt: t - 30.39, x: lerp(-0.58, -2.15, u), z: lerp(0.58, 0.90, u), loop: true }; }
    // 31.89 - 44.21s: s05 + s06 SPEAKING -> lipsync_right firing 3D hologram beam to 5% Hero Monolith!
    if (t < 44.21) return { mode: "lipsync_right", clip: "talk", lt: t - 31.89, x: -2.15, z: 0.90 };
    // 44.21 - 48.66s: s07 SPEAKING -> lipsync_front explaining 95% resting!
    if (t < 48.66) return { mode: "lipsync_front", clip: "talk", lt: t - 44.21, x: -2.15, z: 0.90 };
    // 48.66 - 51.96s: SILENT Action 4 -> sit_idle (1.25s) + whip-pan walk_right (1.05s) + type_keyboard (1.00s)!
    if (t < 49.91) return { mode: "action", clip: "sit_idle", lt: t - 48.66, x: -2.15, z: 0.90, loop: true };
    if (t < 50.96) { const u = smooth(49.91, 50.96, t); return { mode: "action", clip: "walk_right", lt: t - 49.91, x: lerp(-2.15, 4.15, u), z: lerp(0.90, 1.35, u), loop: true }; }
    if (t < 51.96) return { mode: "action", clip: "type_keyboard", lt: t - 50.96, x: 4.15, z: 1.35, loop: true };
    // 51.96 - 60.25s: s08 SPEAKING -> lipsync_front beside 1M-Token Helix Tower!
    if (t < 60.25) return { mode: "lipsync_front", clip: "talk", lt: t - 51.96, x: 4.15, z: 1.35 };
    // 60.25 - 61.40s: SILENT Action 5 -> walk_right to AWS Trainium3 Pedestal!
    if (t < 61.40) { const u = smooth(60.25, 61.40, t); return { mode: "action", clip: "walk_right", lt: t - 60.25, x: lerp(4.15, 6.05, u), z: lerp(1.35, 1.45, u), loop: true }; }
    // 61.40 - 69.07s: s09 SPEAKING -> lipsync_left (mirrored talk_right!) beside AWS Trainium3!
    if (t < 69.07) return { mode: "lipsync_left", clip: "talk", lt: t - 61.40, x: 6.05, z: 1.45, mirror: true };
    // 69.07 - 70.02s: SILENT Action 6 -> walk_left to center finale stage!
    if (t < 70.02) { const u = smooth(69.07, 70.02, t); return { mode: "action", clip: "walk_left", lt: t - 69.07, x: lerp(6.05, 4.55, u), z: lerp(1.45, 1.35, u), loop: true }; }
    // 70.02 - 79.28s: s10 SPEAKING -> lipsync_front big conclusion!
    if (t < 79.28) return { mode: "lipsync_front", clip: "talk", lt: t - 70.02, x: 4.55, z: 1.35 };
    // 79.28 - 81.43s: SILENT Finale -> dance (1.10s) + thumbs_right (1.05s)!
    if (t < 80.38) return { mode: "action", clip: "dance", lt: t - 79.28, x: 4.55, z: 1.35, loop: true };
    return { mode: "action", clip: "thumbs_right", lt: t - 80.38, x: 4.55, z: 1.35, loop: false };
  }

  const KEYS = [
    // Opening & s01 + walk_right + s02
    [0.00,  0.22, 0.42, 0.70, 0.56, 0.09],
    [8.07,  0.14, 0.43, 0.70, 0.52, 0.09],
    [9.42,  0.10, 0.44, 0.70, 0.44, 0.08],
    [15.30, -0.35, 0.44, 0.70, 0.45, 0.08],
    // Silent 2.5D Spin Orbit (15.30 -> 17.20s) + Whip-Zoom Pullback (17.20 -> 17.55s)
    [17.20, 1.55, 0.45, 0.70, 0.48, 0.07],
    [17.55, 0.10, 0.22, 0.70, 0.38, 0.14],
    // Act 2: 1.1T + Overheat + Silent Glitch/Run Panic
    [23.66, -0.06, 0.22, 0.70, 0.38, 0.14],
    [29.74, -0.02, 0.25, 0.70, 0.42, 0.13],
    [30.39, -0.02, 0.30, 0.70, 0.44, 0.12],
    [31.89, 0.06, 0.25, 0.70, 0.36, 0.13],
    // Act 3: 5% Active MoE + 95% Resting + Silent Sit Idle
    [36.22, 0.04, 0.22, 0.70, 0.35, 0.14],
    [44.21, 0.02, 0.24, 0.70, 0.36, 0.13],
    [48.66, 0.08, 0.34, 0.70, 0.42, 0.11],
    [49.91, 0.10, 0.35, 0.70, 0.42, 0.11],
    // Whip-Pan East (49.91 -> 50.35s) + Type Keyboard + s08 1M Context Helix
    [50.35, 0.14, 0.31, 0.70, 0.42, 0.11],
    [51.96, 0.08, 0.31, 0.70, 0.43, 0.12],
    [60.25, -0.05, 0.31, 0.70, 0.43, 0.12],
    // Walk to Trainium3 + s09 + Walk center
    [61.40, -0.16, 0.38, 0.70, 0.42, 0.10],
    [69.07, -0.10, 0.38, 0.70, 0.44, 0.10],
    [70.02, 0.06, 0.39, 0.70, 0.48, 0.09],
    // Finale s10 + Silent Dance & Thumbs Up
    [79.28, 0.08, 0.43, 0.70, 0.50, 0.08],
    [81.50, 0.12, 0.45, 0.70, 0.50, 0.08],
  ];
  const WHIP_SEGS = new Set([4, 13]);

  function camParams(t) {
    let i = 0; while (i < KEYS.length - 2 && t >= KEYS[i + 1][0]) i++;
    const k0 = KEYS[i], k1 = KEYS[i + 1];
    const u0 = clamp01((t - k0[0]) / Math.max(0.001, k1[0] - k0[0]));
    const u = (WHIP_SEGS.has(i) || i === 3) ? easeIO(u0) : u0 * u0 * (3 - 2 * u0);
    return {
      az: lerp(k0[1], k1[1], u),
      frac: lerp(k0[2], k1[2], u),
      feetY: lerp(k0[3], k1[3], u),
      xfrac: lerp(k0[4], k1[4], u),
      elev: lerp(k0[5], k1[5], u),
      seg: i, u0,
    };
  }

  const tmpCam = new THREE.PerspectiveCamera(FOV, ASPECT, 0.1, 240);
  function solveCamera(P, p) {
    const half = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const d = (LIA_H / p.frac) / (2 * half);
    const viewH = 2 * d * half, viewW = viewH * ASPECT;
    const pos = new THREE.Vector3(
      P.x + Math.sin(p.az) * d * Math.cos(p.elev),
      1.0 + Math.sin(p.elev) * d,
      P.z + Math.cos(p.az) * d * Math.cos(p.elev)
    );
    const tgt = new THREE.Vector3(P.x, 1.0, P.z);
    const feet = new THREE.Vector3(P.x, 0, P.z), mid = new THREE.Vector3(P.x, LIA_H * 0.5, P.z);
    tmpCam.position.copy(pos);
    for (let i = 0; i < 5; i++) {
      tmpCam.lookAt(tgt); tmpCam.updateMatrixWorld(); tmpCam.updateProjectionMatrix();
      const f = feet.clone().project(tmpCam), m = mid.clone().project(tmpCam);
      const sy = (1 - f.y) / 2, sx = (m.x + 1) / 2;
      const right = new THREE.Vector3().setFromMatrixColumn(tmpCam.matrixWorld, 0);
      tgt.y += (p.feetY - sy) * viewH;
      tgt.addScaledVector(right, (sx - p.xfrac) * viewW);
    }
    return { pos, tgt, dist: d };
  }

  // Post-processing (HDR HalfFloat + 4x MSAA + DOF + WhipBlur + Bloom + ACES + Vignette + Grain)
  const composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: 4 });
  composer.addPass(new RenderPass(scene, camera));
  const dof = new DepthOfFieldEffect(camera, { worldFocusDistance: 6, worldFocusRange: 6, bokehScale: 2.2, resolutionScale: 0.75 });
  const whipBlur = new WhipBlurEffect();
  const grain = new NoiseEffect({ premultiply: true }); grain.blendMode.opacity.value = 0.026;
  composer.addPass(new EffectPass(camera, dof, whipBlur,
    new BloomEffect({ mipmapBlur: true, luminanceThreshold: 0.94, intensity: 0.34 }),
    new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC }),
    new VignetteEffect({ offset: 0.36, darkness: 0.28 }),
    grain
  ));

  const captionEl = document.getElementById("caption-text");
  const tmpV = new THREE.Vector3();
  function projectBox(m, wpp) {
    const hw = (m.bw * wpp) / 2, hh = m.bh * wpp;
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
    for (const [lx, ly] of [[-hw, 0], [hw, 0], [-hw, hh], [hw, hh]]) {
      tmpV.set(lx, ly, 0); liaGroup.localToWorld(tmpV); tmpV.project(camera);
      const sx = (tmpV.x + 1) / 2, sy = (1 - tmpV.y) / 2;
      x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
    }
    return { x0, x1, y0, y1 };
  }

  window.__TIMELINE_FRAMES__ = TIMELINE.totalFrames;
  window.__ERGO_READY__ = false;

  window.renderFrame = async (f) => {
    const t = f / FPS;

    // 1. Caption — ONLY visible when LIA is actively speaking (clean screen during visual action beats!)
    let capText = "";
    for (const c of TIMELINE.captions) {
      if (t >= c.start && t <= c.end) { capText = c.text; break; }
    }
    captionEl.textContent = capText;

    // 2. Camera & Whip Motion Blur
    const st = liaState(t);
    const P = new THREE.Vector3(st.x, 0, st.z);
    const cp = camParams(t);
    const sol = solveCamera(P, cp);
    camera.position.copy(sol.pos); camera.lookAt(sol.tgt); camera.updateMatrixWorld();

    if (cp.seg === 4) {
      const b = Math.sin(cp.u0 * Math.PI) ** 2;
      whipBlur.set(b * 0.16, 0, b * 0.03);
    } else if (cp.seg === 13) {
      const b = Math.sin(cp.u0 * Math.PI) ** 2;
      whipBlur.set(b * 0.06, b * -0.09, 0);
    } else {
      whipBlur.set(0, 0, 0);
    }

    // 3. LIA Full-Body Card + Real Audio-Driven Lip-Sync!
    const m = META[st.clip], wpp = wppOf(st.clip);
    const mirrorSign = st.mirror ? -1 : 1;
    card.scale.set(mirrorSign * m.w * wpp, m.h * wpp, 1);
    card.position.set(mirrorSign * (m.w / 2 - m.cx) * wpp, (m.h * wpp) / 2 - m.gap * wpp, 0);
    liaGroup.position.copy(P);
    liaGroup.rotation.y = Math.atan2(camera.position.x - P.x, camera.position.z - P.z);

    const mouth = TIMELINE.mouthLevels[f] ?? 0.0;
    const mouthState = smoothMouthStates[f] ?? 0;
    const lf = Math.max(0, Math.round(st.lt * FPS));
    const autoBlink = (f % 108) >= 102 && (f % 108) <= 105;
    let idx; // 0-based index into META[st.clip].files

    if (st.mode === "wave_explain") {
      const oneBased = mouthState > 0
        ? pickPingPong(SEQ_RANGES.wave_talk_open, Math.floor(lf / 2))
        : pickPingPong(SEQ_RANGES.wave_talk_closed, Math.floor(lf / 3));
      idx = oneBased - 1;
    } else if (st.mode === "lipsync_front") {
      let oneBased;
      if (lf < SEQ_RANGES.talk_turn_front.length * 2) {
        oneBased = SEQ_RANGES.talk_turn_front[Math.floor(lf / 2)];
      } else if (autoBlink) {
        oneBased = SEQ_RANGES.talk_front_blink[lf % SEQ_RANGES.talk_front_blink.length];
      } else if (mouthState > 0) {
        oneBased = pickPingPong(SEQ_RANGES.talk_front_open, Math.floor(lf / 3));
      } else {
        oneBased = pickPingPong(SEQ_RANGES.talk_front_closed, Math.floor(lf / 4));
      }
      idx = oneBased - 1;
    } else if (st.mode === "lipsync_right" || st.mode === "lipsync_left") {
      let oneBased;
      if (mouthState === 2) {
        oneBased = pickPingPong(SEQ_RANGES.talk_right_open, Math.floor(lf / 3));
      } else if (mouthState === 1) {
        oneBased = pickPingPong(SEQ_RANGES.talk_right_mid, Math.floor(lf / 3));
      } else {
        oneBased = pickPingPong(SEQ_RANGES.talk_right_closed, Math.floor(lf / 4));
      }
      idx = oneBased - 1;
    } else if (st.mode === "spin") {
      const camAz = Math.atan2(camera.position.x - P.x, camera.position.z - P.z);
      const nA = (((-camAz + 0.35) / (Math.PI * 2)) % 1 + 1) % 1;
      idx = Math.floor(nA * m.n) % m.n;
    } else if (st.mode === "action" && st.clip === "wave") {
      idx = pickPingPong(SEQ_RANGES.wave_talk_closed, Math.floor(lf / 3)) - 1;
    } else if (st.loop) {
      idx = Math.floor(st.lt * CLIP_FPS) % m.n;
    } else {
      idx = Math.min(m.n - 1, Math.floor(st.lt * CLIP_FPS));
    }

    const tex = await getLiaTex(st.clip, idx, mouth);
    liaMat.map = tex; liaMat.emissiveMap = tex;

    contactShadow.position.set(P.x, 0.02, P.z);
    castShadow.position.set(P.x + sunDirXZ.x * 0.85, 0.021, P.z + sunDirXZ.y * 0.85);

    // 4. Animate Zone 1 Vault + Router Core
    for (const cb of vault.cubes) {
      cb.mesh.position.y = cb.baseY + Math.sin(t * 2.6 + cb.phase) * 0.06;
      cb.mesh.rotation.y = t * 1.4 + cb.phase;
      cb.mesh.rotation.x = t * 0.9;
    }
    router.crystal.rotation.y = t * 2.1; router.cage.rotation.y = -t * 1.4;
    router.r1.rotation.x = 0.7 + t * 1.8; router.r2.rotation.y = -t * 2.2;

    // 5. Animate Zone 2 & 3: Normal -> Red Overheat (23.7..31.8s) -> Selective 5% MoE (36.2..49.9s)!
    const overheat = smooth(23.7, 24.4, t) * (1 - smooth(31.4, 32.1, t));
    const sel = smooth(36.2, 37.2, t);

    for (let i = 0; i < N; i++) {
      const e = experts[i];
      if (overheat > 0.01) {
        const pulseRed = 1.6 + 1.2 * Math.abs(Math.sin(t * 12 + i * 0.3));
        e.blade.emissive.setRGB(lerp(0.22, 1.0, overheat), lerp(0.75, 0.16, overheat), lerp(0.98, 0.08, overheat));
        e.blade.emissiveIntensity = lerp(0.75, pulseRed, overheat);
        e.frame.color.setRGB(lerp(0.82, 0.95, overheat), lerp(0.85, 0.45, overheat), lerp(0.89, 0.40, overheat));
      } else if (i === HERO && sel > 0.01) {
        e.blade.emissive.setRGB(lerp(0.22, 1.0, sel), lerp(0.75, 0.62, sel), lerp(0.98, 0.12, sel));
        e.blade.emissiveIntensity = 0.75 + sel * 3.2;
        e.cable.emissive.setRGB(lerp(0.05, 1.0, sel), lerp(0.23, 0.58, sel), lerp(0.32, 0.08, sel));
        e.cable.emissiveIntensity = 0.35 + sel * 2.6;
        e.frame.color.setRGB(0.86, 0.89, 0.92);
      } else {
        const dim = 1 - sel * 0.96;
        e.frame.color.setRGB(lerp(0.08, 0.82, dim), lerp(0.09, 0.85, dim), lerp(0.12, 0.89, dim));
        e.blade.emissive.setRGB(0.22, 0.75, 0.98);
        e.blade.emissiveIntensity = 0.75 * dim;
        e.cable.emissiveIntensity = 0.35 * dim;
      }
    }
    column.material.opacity = sel * (1 - smooth(49.5, 50.2, t)) * 0.22 * (0.85 + 0.15 * Math.sin(t * 9));

    // 3D Hologram Beam from LIA's hand to Hero Monolith (36.4..43.8s)
    const bVis = smooth(36.4, 36.9, t) * (1 - smooth(43.5, 43.9, t));
    beam.visible = bVis > 0.01; pulse.visible = beam.visible;
    if (beam.visible) {
      const mt = META.talk, wt = wppOf("talk");
      const a = new THREE.Vector3(0.30 * mt.bw * wt, 0.46 * mt.bh * wt, 0.05); liaGroup.localToWorld(a);
      const b = new THREE.Vector3(hero.px, 1.5, hero.pz + 0.5);
      const mid = a.clone().lerp(b, 0.5), len = a.distanceTo(b);
      beam.position.copy(mid); beam.scale.set(1, len, 1);
      beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      beamMat.opacity = bVis * 0.92;
      pulse.position.lerpVectors(a, b, (t * 1.6) % 1);
    }

    // 6. Animate Zone 4: 1M Context Helix Slabs + Trainium3 Agent Orbs
    const typingBoost = smooth(50.8, 51.3, t) * (1 - smooth(60.0, 60.6, t));
    for (const s of zone4.slabs) {
      const a = s.baseA + t * (0.55 + typingBoost * 1.4);
      s.slab.position.set(Math.cos(a) * s.r, s.baseY + Math.sin(t * 3 + s.baseA) * 0.04, Math.sin(a) * s.r);
      s.slab.rotation.y = -a;
    }
    for (const o of zone4.orbs) {
      const a = t * 2.4 + o.phase;
      o.mesh.position.set(Math.cos(a) * 0.95, 1.35 + Math.sin(a * 2) * 0.22, Math.sin(a) * 0.95);
    }

    // 7. Decluttered World-Space 3D Signs — ONLY on the 4 key numerical moments + finale!
    const dist = camera.position.distanceTo(P);

    const wVis = smooth(17.8, 18.2, t) * (1 - smooth(22.9, 23.3, t));
    signWide.mat.opacity = wVis;
    if (wVis > 0.005) {
      const val = (1.1 * easeOut((t - 18.0) / 1.8)).toFixed(1).replace(".", ",");
      drawSignCard(signWide, `${val} TRILHÃO`, "DE PARÂMETROS • 20 ESPECIALISTAS");
      placeSignInUpperSky(signWide, dist);
    }

    const ovSignVis = smooth(25.2, 25.7, t) * (1 - smooth(29.3, 29.7, t));
    signOverheat.mat.opacity = ovSignVis;
    if (ovSignVis > 0.005) placeSignInUpperSky(signOverheat, dist);

    const hVis = smooth(36.5, 37.0, t) * (1 - smooth(43.2, 43.7, t));
    signHero.mat.opacity = hVis;
    if (hVis > 0.005) {
      const pct = Math.round(5 * easeOut((t - 36.8) / 1.2));
      const bil = Math.round(55 * easeOut((t - 36.8) / 1.2));
      drawSignCard(signHero, `${pct}% ATIVO`, `${bil} BILHÕES POR PALAVRA`, "#ffaa3c", "rgba(255,165,40,0.9)", "#FFE0A8");
      placeSignInUpperSky(signHero, dist);
    }

    const mVis = smooth(52.2, 52.7, t) * (1 - smooth(58.0, 58.6, t));
    signMem.mat.opacity = mVis;
    if (mVis > 0.005) {
      const tok = Math.round(1000 * easeOut((t - 52.6) / 1.8));
      const label = tok >= 1000 ? "1 MILHÃO" : `${tok} MIL`;
      drawSignCard(signMem, label, "TOKENS DE MEMÓRIA DE CONTEXTO", "#3feba8", "rgba(63,235,168,0.85)", "#C8FFEC");
      placeSignInUpperSky(signMem, dist);
    }

    signFinale.mat.opacity = smooth(76.5, 77.2, t);
    if (signFinale.mat.opacity > 0.005) placeSignInUpperSky(signFinale, dist);

    // 8. Cinematic DOF locked onto LIA
    dof.bokehScale = 0.25 + 1.85 * smooth(0.24, 0.50, cp.frac);
    dof.cocMaterial.uniforms.focusDistance.value = (dist - camera.near) / (camera.far - camera.near);
    dof.cocMaterial.uniforms.focalLength.value = 3.2 / (camera.far - camera.near);

    composer.render(1 / FPS);
    const isLipsyncMode = st.mode === "wave_explain" || st.mode === "lipsync_front" || st.mode === "lipsync_right" || st.mode === "lipsync_left";
    return {
      f, t: Number(t.toFixed(2)), mode: st.mode, clip: st.clip,
      voiceActive: mouth > 0.01, isLipsyncMode,
      ...projectBox(m, wpp),
    };
  };

  setupViewportFit(WIDTH, HEIGHT);
  await window.renderFrame(0);
  window.__ERGO_READY__ = true;

  if (!window.__CAPTURE_MODE__) {
    let f = 0;
    let lastTime = 0;
    let rendering = false;
    function previewLoop(now) {
      if (!rendering && now - lastTime >= 1000 / FPS) {
        lastTime = now;
        rendering = true;
        window.renderFrame(f % TIMELINE.totalFrames).finally(() => {
          f++;
          rendering = false;
        });
      }
      requestAnimationFrame(previewLoop);
    }
    requestAnimationFrame(previewLoop);
  }
}

init().catch((err) => { window.__ERGO_ERROR__ = String(err && err.stack ? err.stack : err); });
