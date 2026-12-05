import * as THREE from "three";
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader.js";
import {
  EffectComposer, RenderPass, EffectPass, DepthOfFieldEffect, BloomEffect,
  ToneMappingEffect, ToneMappingMode, VignetteEffect, Effect, BlendFunction,
} from "postprocessing";

const WIDTH = 270, HEIGHT = 480, FPS = 30, ASPECT = WIDTH / HEIGHT;
const FOV = 42;
const LIA_H = 1.82;                 // world height of a full-body standing LIA
const BASE_WPP = LIA_H / 370;       // world metres per half-res pixel (ratio 1 clips)
const CLIP_RATIO = { thumbs_right: 0.82, dance: 0.80 }; // pixel-scale of clips cropped tighter at the source
const CLIP_FPS = 24;

// ---------------------------------------------------------------- helpers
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
const pad3 = (n) => String(n).padStart(3, "0");

const radialFrag = /* glsl */ `
uniform float uRadialStrength;
void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  if (uRadialStrength < 0.0005) { outputColor = inputColor; return; }
  vec2 vel = (uv - vec2(0.5)) * uRadialStrength;
  vec4 acc = vec4(0.0);
  const int SAMPLES = 10;
  for (int i = 0; i < SAMPLES; i++) {
    float t = (float(i) / float(SAMPLES - 1)) - 0.5;
    acc += texture2D(inputBuffer, clamp(uv + vel * t, vec2(0.001), vec2(0.999)));
  }
  outputColor = acc / float(SAMPLES);
}`;
class RadialBlurEffect extends Effect {
  constructor() {
    super("RadialBlurEffect", radialFrag, {
      blendFunction: BlendFunction.NORMAL,
      uniforms: new Map([["uRadialStrength", new THREE.Uniform(0.0)]]),
    });
  }
  setStrength(v) { this.uniforms.get("uRadialStrength").value = v; }
}

// 2-4 word captions locked to the narration word timings
const CAPTIONS = [
  [0.00, 0.97, "Ei, olha só"], [0.97, 2.03, "o Ergo da Amazon"],
  [2.03, 2.94, "Por fora parece"], [2.94, 4.51, "uma IA comum"],
  [4.51, 5.69, "Mas aqui dentro"], [5.69, 6.72, "são 1,1 trilhão"],
  [6.72, 7.56, "de parâmetros"], [7.56, 8.53, "Gigante, né?"],
  [8.53, 9.99, "O segredo é genial"], [9.99, 11.16, "Em vez de"],
  [11.16, 11.79, "ligar tudo"], [11.79, 12.48, "ativa só 5%"],
  [12.48, 13.28, "por palavra"], [13.28, 13.83, "É por isso que"],
  [13.83, 15.05, "pensa tão rápido!"],
];
const captionEl = document.getElementById("caption-text");

function createWorldTextPlane(w, h, cw, ch) {
  const canvas = document.createElement("canvas");
  canvas.width = cw; canvas.height = ch;
  const ctx = canvas.getContext("2d");
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false });
  return { mesh: new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat), ctx, tex, mat };
}

function createBrushedMetalTex() {
  const c = document.createElement("canvas"); c.width = 256; c.height = 256;
  const ctx = c.getContext("2d"); const rand = mulberry32(101);
  for (let y = 0; y < 256; y++) { const v = Math.floor(110 + rand() * 45); ctx.fillStyle = `rgb(${v},${v},${v})`; ctx.fillRect(0, y, 256, 1); }
  const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(3, 3);
  return tex;
}

function buildRouter(brushed) {
  const g = new THREE.Group();
  const ti = new THREE.MeshStandardMaterial({ color: 0xd0d8e2, metalness: 0.9, roughness: 0.24, roughnessMap: brushed });
  const dk = new THREE.MeshStandardMaterial({ color: 0x1b212b, metalness: 0.84, roughness: 0.32 });
  const cu = new THREE.MeshStandardMaterial({ color: 0xd98a36, metalness: 0.92, roughness: 0.22 });
  const gl = new THREE.MeshPhysicalMaterial({ color: 0xeaf7ff, roughness: 0.05, transmission: 0.86, thickness: 0.3, ior: 1.5, clearcoat: 1, transparent: true });
  const am = new THREE.MeshStandardMaterial({ color: 0xffaa33, emissive: 0xff8c00, emissiveIntensity: 2.5 });
  const cy = new THREE.MeshStandardMaterial({ color: 0x38e8ff, emissive: 0x22d3ee, emissiveIntensity: 2.1 });
  const sh = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };
  g.add(sh(new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.98, 0.08, 36), dk)).translateY(0.04));
  g.add(sh(new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.80, 0.07, 36), ti)).translateY(0.115));
  const br = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.012, 10, 48), cy); br.rotation.x = Math.PI / 2; br.position.y = 0.152; g.add(br);
  const bg = new THREE.CylinderGeometry(0.022, 0.022, 0.025, 6);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.add(sh(new THREE.Mesh(bg, cu)).translateX(Math.cos(a) * 0.82).translateY(0.09).translateZ(Math.sin(a) * 0.82)); }
  g.add(sh(new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.38, 0.76, 32), dk)).translateY(0.53));
  const fg = new THREE.BoxGeometry(0.022, 0.64, 0.10);
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; const f = sh(new THREE.Mesh(fg, ti)); f.position.set(Math.cos(a) * 0.35, 0.53, Math.sin(a) * 0.35); f.rotation.y = -a + Math.PI / 2; g.add(f); }
  g.add(sh(new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.36, 0.11, 36), ti)).translateY(0.96));
  const cl = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.014, 10, 36), am); cl.rotation.x = Math.PI / 2; cl.position.y = 1.02; g.add(cl);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + Math.PI / 4; g.add(sh(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.72, 10), ti)).translateX(Math.cos(a) * 0.41).translateY(1.38).translateZ(Math.sin(a) * 0.41)); }
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.68, 32), gl).translateY(1.38));
  g.add(sh(new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.43, 0.08, 36), ti)).translateY(1.76));
  const core = new THREE.Group(); core.position.y = 1.38; g.add(core);
  const crystal = new THREE.Mesh(new THREE.IcosahedronGeometry(0.15, 1), am); core.add(crystal);
  const cage = new THREE.Mesh(new THREE.IcosahedronGeometry(0.20, 0), new THREE.MeshStandardMaterial({ color: 0xe6f6ff, metalness: 0.95, roughness: 0.15, wireframe: true })); core.add(cage);
  const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.012, 12, 36), cy); core.add(r1);
  const r2 = new THREE.Mesh(new THREE.TorusGeometry(0.30, 0.010, 12, 36), am); core.add(r2);
  return { group: g, crystal, cage, r1, r2 };
}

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

// Short, dark, dense blades; the walking lane stays clear so the paws are never hidden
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
    const r = Math.sqrt(rnd()) * 13, th = rnd() * Math.PI * 2;
    const x = Math.cos(th) * r, z = Math.sin(th) * r;
    if (Math.hypot(x - 0.62, z) < 1.1) continue;
    if (x > -5.5 && x < 3.5 && z > -0.3 && z < 16) continue;   // whole stage + camera corridor stays clean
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

// ---------------------------------------------------------------- main
async function init() {
  const metaRes = await fetch("/lia-half/meta.json");
  const META = await metaRes.json();
  const wppOf = (clip) => BASE_WPP / (CLIP_RATIO[clip] ?? 1);

  const container = document.getElementById("app");
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(WIDTH, HEIGHT, false); renderer.setPixelRatio(1);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping;
  container.insertBefore(renderer.domElement, container.firstChild);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2("#9EB6C0", 0.0045);
  const camera = new THREE.PerspectiveCamera(FOV, ASPECT, 0.1, 220);

  const hdr = await new RGBELoader().loadAsync("/assets/sky_4k.hdr");
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  scene.environment = hdr; scene.background = hdr; scene.backgroundIntensity = 0.78; scene.environmentIntensity = 0.88;

  const sunPos = new THREE.Vector3(14, 24, 16);
  const sun = new THREE.DirectionalLight(0xfff4e0, 3.3);
  sun.position.copy(sunPos); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18 });
  sun.shadow.bias = -0.0004; scene.add(sun);
  scene.add(new THREE.HemisphereLight(0x8ec4de, 0x2c6025, 0.35));

  const tl = new THREE.TextureLoader();
  const [gD, gN, gA] = await Promise.all(["diff", "nor", "arm"].map((k) => tl.loadAsync(`/assets/grass_${k}.jpg`)));
  gD.colorSpace = THREE.SRGBColorSpace;
  for (const t of [gD, gN, gA]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(36, 36); }
  const gg = new THREE.PlaneGeometry(160, 160, 64, 64); gg.rotateX(-Math.PI / 2); gg.setAttribute("uv2", gg.attributes.uv);
  const ground = new THREE.Mesh(gg, new THREE.MeshStandardMaterial({ color: 0x6ca254, map: gD, normalMap: gN, aoMap: gA, roughnessMap: gA, roughness: 0.94 }));
  ground.receiveShadow = true; scene.add(ground);
  scene.add(buildGrass(12000));

  const brushed = createBrushedMetalTex();
  const router = buildRouter(brushed); router.group.position.set(0.62, 0, 0); scene.add(router.group);

  // 20 experts + thin optical cables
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
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 20, i === HERO ? 0.02 : 0.011, 6, false), cable));
    experts.push({ ...m, cable, px, pz });
  }
  const hero = experts[HERO];

  // hero light column + hologram data beam (real 3D, keeps parallax)
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 14, 24, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffa23a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false }));
  column.position.set(hero.px, 7, hero.pz); scene.add(column);
  const beamMat = new THREE.MeshBasicMaterial({ color: 0x5de9ff, transparent: true, opacity: 0, fog: false, toneMapped: false });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1, 8), beamMat); beam.visible = false; scene.add(beam);
  const pulse = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 12), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, toneMapped: false })); pulse.visible = false; scene.add(pulse);

  // world-space signs sized to FIT the frame (no more cut-off text)
  const signWide = createWorldTextPlane(5.4, 1.69, 1280, 400); signWide.mesh.position.set(0.75, 5.3, -6.0); scene.add(signWide.mesh);
  const signHero = createWorldTextPlane(6.4, 2.13, 1024, 340); signHero.mesh.position.set(hero.px, 6.4, hero.pz + 0.4); scene.add(signHero.mesh);

  // ---------------------------------------------------------- LIA clips
  const TEX = {};
  const jobs = [];
  for (const [clip, m] of Object.entries(META)) {
    TEX[clip] = new Array(m.n);
    for (let i = 1; i <= m.n; i++) {
      jobs.push(tl.loadAsync(`/lia-half/${clip}/f_${pad3(i)}.png`).then((t) => {
        t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; TEX[clip][i - 1] = t;
      }));
    }
  }
  await Promise.all(jobs);

  const liaGroup = new THREE.Group(); scene.add(liaGroup);
  const liaMat = new THREE.MeshStandardMaterial({
    map: TEX.wave[0], emissiveMap: TEX.wave[0], emissive: new THREE.Color(0xffffff), emissiveIntensity: 0.65,
    roughness: 0.55, metalness: 0.02, alphaTest: 0.42, side: THREE.DoubleSide,
  });
  const card = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), liaMat);
  card.castShadow = false;          // a flat cut-out shadow is what made her look like a sheet of paper
  liaGroup.add(card);

  // fixed-orientation ground shadow (does not rotate with the camera) + contact blob
  const blobTex = softBlobTexture("rgba(8,24,8,0.60)", "rgba(8,24,8,0)");
  const mkShadow = (w, d, op) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, opacity: op, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, fog: false }));
    m.rotation.x = -Math.PI / 2; m.position.y = 0.02; scene.add(m); return m;
  };
  const contactShadow = mkShadow(1.15, 0.62, 0.95);
  const castShadow = mkShadow(2.1, 0.78, 0.55);
  const sunDirXZ = new THREE.Vector2(-sunPos.x, -sunPos.z).normalize();
  castShadow.rotation.z = Math.atan2(sunDirXZ.x, sunDirXZ.y) - Math.PI / 2 + Math.PI;

  // ---------------------------------------------------------- choreography
  const X0 = -1.9, X1 = -0.55, X2 = -2.4, Z0 = 0.9, Z1 = 0.55, Z2 = 0.95;
  function liaState(t) {
    if (t < 1.55) return { clip: "wave", lt: t, x: X0, z: Z0, loop: true };
    if (t < 2.95) { const u = smooth(1.55, 2.95, t); return { clip: "walk_right", lt: t - 1.55, x: lerp(X0, X1, u), z: lerp(Z0, Z1, u), loop: true }; }
    if (t < 4.50) return { clip: "spin", lt: t - 2.95, x: X1, z: Z1, loop: false };
    if (t < 7.55) return { clip: "talk", lt: t - 4.5, x: X1, z: Z1, loop: true };
    if (t < 8.55) return { clip: "glitch_anim", lt: t - 7.55, x: X1, z: Z1, loop: false };
    if (t < 10.0) { const u = smooth(8.55, 10.0, t); return { clip: "walk_left", lt: t - 8.55, x: lerp(X1, X2, u), z: lerp(Z1, Z2, u), loop: true }; }
    if (t < 13.25) return { clip: "talk", lt: t - 10.0, x: X2, z: Z2, loop: true };
    if (t < 14.25) return { clip: "dance", lt: t - 13.25, x: X2, z: Z2, loop: true };
    return { clip: "thumbs_right", lt: t - 14.25, x: X2, z: Z2, loop: false };
  }

  // camera keyframes: framing is *solved* so the whole body stays on screen
  const KEYS = [
    [0.00, 0.30, 0.50, 0.68, 0.46, 0.10], [1.55, 0.12, 0.50, 0.68, 0.46, 0.10],
    [2.95, 0.10, 0.52, 0.68, 0.46, 0.08], [4.45, 1.30, 0.55, 0.69, 0.50, 0.07],
    [4.80, 0.12, 0.21, 0.70, 0.36, 0.14], [7.55, -0.08, 0.22, 0.70, 0.36, 0.14],
    [8.55, 0.00, 0.28, 0.70, 0.42, 0.12], [10.0, 0.05, 0.22, 0.70, 0.36, 0.14],
    [13.25, 0.05, 0.21, 0.70, 0.34, 0.14], [15.0, 0.10, 0.52, 0.68, 0.50, 0.08],
  ];
  const EASED = new Set([2, 3]); // orbit + whip use ease-in-out, the rest smoothstep
  function camParams(t) {
    let i = 0; while (i < KEYS.length - 2 && t >= KEYS[i + 1][0]) i++;
    const k0 = KEYS[i], k1 = KEYS[i + 1];
    const u0 = clamp01((t - k0[0]) / (k1[0] - k0[0]));
    const u = EASED.has(i) ? easeIO(u0) : u0 * u0 * (3 - 2 * u0);
    return { az: lerp(k0[1], k1[1], u), frac: lerp(k0[2], k1[2], u), feetY: lerp(k0[3], k1[3], u), xfrac: lerp(k0[4], k1[4], u), elev: lerp(k0[5], k1[5], u), seg: i, u0 };
  }
  const tmpCam = new THREE.PerspectiveCamera(FOV, ASPECT, 0.1, 220);
  function solveCamera(P, p) {
    const half = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const d = (LIA_H / p.frac) / (2 * half);
    const viewH = 2 * d * half, viewW = viewH * ASPECT;
    const pos = new THREE.Vector3(P.x + Math.sin(p.az) * d * Math.cos(p.elev), 1.0 + Math.sin(p.elev) * d, P.z + Math.cos(p.az) * d * Math.cos(p.elev));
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

  // ---------------------------------------------------------- post
  const composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: 4 });
  composer.addPass(new RenderPass(scene, camera));
  const dof = new DepthOfFieldEffect(camera, { worldFocusDistance: 6, worldFocusRange: 6, bokehScale: 2.4, resolutionScale: 0.75 });
  const radial = new RadialBlurEffect();
  composer.addPass(new EffectPass(camera, dof, radial,
    new BloomEffect({ mipmapBlur: true, luminanceThreshold: 0.94, intensity: 0.34 }),
    new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC }),
    new VignetteEffect({ offset: 0.36, darkness: 0.28 })));

  const tmpV = new THREE.Vector3();
  function projectBox(m, wpp) {
    // bounding rectangle of the character (median bbox) in group space -> screen 0..1 (y from top)
    const hw = (m.bw * wpp) / 2, hh = m.bh * wpp;
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
    for (const [lx, ly] of [[-hw, 0], [hw, 0], [-hw, hh], [hw, hh]]) {
      tmpV.set(lx, ly, 0); liaGroup.localToWorld(tmpV); tmpV.project(camera);
      const sx = (tmpV.x + 1) / 2, sy = (1 - tmpV.y) / 2;
      x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
    }
    return { x0, x1, y0, y1 };
  }

  window.__ERGO_READY__ = false;
  window.renderFrame = (f) => {
    const t = f / FPS;
    let cap = CAPTIONS[CAPTIONS.length - 1][2];
    for (const c of CAPTIONS) if (t >= c[0] && t < c[1]) { cap = c[2]; break; }
    captionEl.textContent = cap;

    const st = liaState(t);
    const P = new THREE.Vector3(st.x, 0, st.z);
    const cp = camParams(t);
    const sol = solveCamera(P, cp);
    camera.position.copy(sol.pos); camera.lookAt(sol.tgt); camera.updateMatrixWorld();
    radial.setStrength(cp.seg === 3 ? Math.sin(cp.u0 * Math.PI) ** 2 * 0.16 : 0);

    // LIA card: real clip size, feet anchored on the grass, always facing the camera
    const m = META[st.clip], wpp = wppOf(st.clip);
    card.scale.set(m.w * wpp, m.h * wpp, 1);
    card.position.set((m.w / 2 - m.cx) * wpp, (m.h * wpp) / 2 - m.gap * wpp, 0);
    liaGroup.position.copy(P);
    liaGroup.rotation.y = Math.atan2(camera.position.x - P.x, camera.position.z - P.z);

    let idx;
    if (st.clip === "spin") {
      // 2.5D turntable: the camera azimuth picks the matching view of the real artwork
      const camAz = Math.atan2(camera.position.x - P.x, camera.position.z - P.z);
      const nA = (((-camAz + 0.35) / (Math.PI * 2)) % 1 + 1) % 1;
      idx = Math.floor(nA * m.n) % m.n;
    } else if (st.loop) idx = Math.floor(st.lt * CLIP_FPS) % m.n;
    else idx = Math.min(m.n - 1, Math.floor(st.lt * CLIP_FPS));
    const tex = TEX[st.clip][idx];
    liaMat.map = tex; liaMat.emissiveMap = tex;

    contactShadow.position.set(P.x, 0.02, P.z);
    castShadow.position.set(P.x + sunDirXZ.x * 0.85, 0.021, P.z + sunDirXZ.y * 0.85);

    // router + experts
    router.crystal.rotation.y = t * 2.1; router.cage.rotation.y = -t * 1.4;
    router.r1.rotation.x = 0.7 + t * 1.8; router.r2.rotation.y = -t * 2.2;
    const sel = smooth(10.0, 11.0, t);
    for (let i = 0; i < N; i++) {
      const e = experts[i];
      if (i === HERO) {
        e.blade.emissive.setRGB(lerp(0.22, 1.0, sel), lerp(0.75, 0.62, sel), lerp(0.98, 0.12, sel));
        e.blade.emissiveIntensity = 0.75 + sel * 3.2;
        e.cable.emissive.setRGB(lerp(0.05, 1.0, sel), lerp(0.23, 0.58, sel), lerp(0.32, 0.08, sel));
        e.cable.emissiveIntensity = 0.35 + sel * 2.6;
      } else {
        const dim = 1 - sel * 0.97;
        e.frame.color.setRGB(lerp(0.07, 0.82, dim), lerp(0.08, 0.85, dim), lerp(0.10, 0.89, dim));
        e.blade.emissiveIntensity = 0.70 * dim;
        e.cable.emissiveIntensity = 0.35 * dim;
      }
    }
    column.material.opacity = sel * 0.20 * (0.85 + 0.15 * Math.sin(t * 9));

    // hologram beam from LIA's hand to the active expert (10.3s - 13.3s)
    const bVis = smooth(10.3, 10.7, t) * (1 - smooth(13.0, 13.3, t));
    beam.visible = bVis > 0.01; pulse.visible = beam.visible;
    if (beam.visible) {
      const mt = META.talk, wt = wppOf("talk");
      const a = new THREE.Vector3(0.30 * mt.bw * wt, 0.46 * mt.bh * wt, 0.05); liaGroup.localToWorld(a);
      const b = new THREE.Vector3(hero.px, 1.4, hero.pz + 0.5);
      const mid = a.clone().lerp(b, 0.5), len = a.distanceTo(b);
      beam.position.copy(mid); beam.scale.set(1, len, 1);
      beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      beamMat.opacity = bVis * 0.9;
      pulse.position.lerpVectors(a, b, (t * 1.6) % 1);
    }

    // signs
    const wVis = smooth(4.95, 5.25, t) * (1 - smooth(7.45, 7.75, t));
    signWide.mat.opacity = wVis; signWide.mesh.lookAt(camera.position);
    if (wVis > 0.01) {
      const val = (1.1 * easeOut((t - 5.2) / 1.4)).toFixed(1).replace(".", ",");
      const c = signWide.ctx; c.clearRect(0, 0, 1280, 400);
      c.shadowBlur = 0; c.fillStyle = "rgba(8,18,32,0.62)"; c.strokeStyle = "rgba(93,233,255,0.9)"; c.lineWidth = 8;
      c.beginPath(); c.roundRect(30, 30, 1220, 340, 48); c.fill(); c.stroke();
      c.shadowColor = "rgba(80,210,255,0.85)"; c.shadowBlur = 18; c.fillStyle = "#fff"; c.textAlign = "center"; c.textBaseline = "middle";
      c.font = "700 176px Inter, Segoe UI, Arial, sans-serif"; c.fillText(`${val} TRILHÃO`, 640, 150);
      c.fillStyle = "#B8EEFF"; c.font = "700 72px Inter, Segoe UI, Arial, sans-serif"; c.fillText("DE PARÂMETROS", 640, 295);
      signWide.tex.needsUpdate = true;
    }
    const hVis = smooth(10.4, 10.8, t) * (1 - smooth(13.1, 13.5, t));
    signHero.mat.opacity = hVis; signHero.mesh.lookAt(camera.position);
    if (hVis > 0.01) {
      const pct = Math.round(5 * easeOut((t - 10.7) / 0.9));
      const c = signHero.ctx; c.clearRect(0, 0, 1024, 340);
      c.shadowBlur = 0; c.fillStyle = "rgba(8,18,32,0.62)"; c.strokeStyle = "rgba(255,170,60,0.95)"; c.lineWidth = 7;
      c.beginPath(); c.roundRect(24, 24, 976, 292, 42); c.fill(); c.stroke();
      c.shadowColor = "rgba(255,165,40,0.9)"; c.shadowBlur = 18; c.fillStyle = "#fff"; c.textAlign = "center"; c.textBaseline = "middle";
      c.font = "700 164px Inter, Segoe UI, Arial, sans-serif"; c.fillText(`${pct}% ATIVO`, 512, 128);
      c.fillStyle = "#FFE0A8"; c.font = "700 58px Inter, Segoe UI, Arial, sans-serif"; c.fillText("55 BILHÕES POR PALAVRA", 512, 255);
      signHero.tex.needsUpdate = true;
    }

    // depth of field locked on LIA, wide enough that the signs stay readable
    const dist = camera.position.distanceTo(P);
    // blur only on the close shots; wide shots stay sharp so LIA and the signs are readable
    dof.bokehScale = 0.2 + 1.1 * smooth(0.25, 0.5, cp.frac);
    dof.cocMaterial.uniforms.focusDistance.value = (dist - camera.near) / (camera.far - camera.near);
    dof.cocMaterial.uniforms.focalLength.value = 3.2 / (camera.far - camera.near);

    composer.render(1 / FPS);
    const box = projectBox(m, wpp);
    return { f, clip: st.clip, idx, ...box };
  };

  window.renderFrame(0);
  window.__ERGO_READY__ = true;
}

init().catch((err) => { window.__ERGO_ERROR__ = String(err && err.stack ? err.stack : err); });
