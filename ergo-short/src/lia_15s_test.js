import * as THREE from "three";
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader.js";
import {
  EffectComposer,
  RenderPass,
  EffectPass,
  BloomEffect,
  ToneMappingEffect,
  ToneMappingMode,
  VignetteEffect,
  Effect,
  BlendFunction,
} from "postprocessing";

const WIDTH = 270;
const HEIGHT = 480;
const FPS = 30;
const TOTAL_FRAMES = 450; // exact 15.0s

const radialBlurFrag = /* glsl */ `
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
}
`;
class RadialBlurEffect extends Effect {
  constructor() {
    super("RadialBlurEffect", radialBlurFrag, {
      blendFunction: BlendFunction.NORMAL,
      uniforms: new Map([["uRadialStrength", new THREE.Uniform(0.0)]]),
    });
  }
  setStrength(v) { this.uniforms.get("uRadialStrength").value = v; }
}

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const smoothstep = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const easeInOutCubic = (t) => { t = clamp01(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
const easeOutCubic = (t) => 1 - Math.pow(1 - clamp01(t), 3);

function mulberry32(seed) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function pad2(n) { return String(n).padStart(2, "0"); }

// Exact word-synced captions for 15.0s
const CAPTIONS = [
  { start: 0.00, end: 0.97, text: "Ei, olha só" },
  { start: 0.97, end: 2.03, text: "o Ergo da Amazon" },
  { start: 2.03, end: 2.94, text: "Por fora parece" },
  { start: 2.94, end: 4.51, text: "uma IA comum" },
  { start: 4.51, end: 5.69, text: "Mas aqui dentro" },
  { start: 5.69, end: 6.72, text: "são 1,1 trilhão" },
  { start: 6.72, end: 7.56, text: "de parâmetros" },
  { start: 7.56, end: 8.53, text: "Gigante, né?" },
  { start: 8.53, end: 9.99, text: "O segredo é genial" },
  { start: 9.99, end: 11.16, text: "Em vez de ligar tudo" },
  { start: 11.16, end: 12.48, text: "ativa só 5%" },
  { start: 12.48, end: 13.28, text: "por palavra" },
  { start: 13.28, end: 15.05, text: "Pensa tão rápido!" },
];
const captionEl = document.getElementById("caption-text");

function createWorldTextPlane(w, h, cw = 1024, ch = 360) {
  const canvas = document.createElement("canvas");
  canvas.width = cw; canvas.height = ch;
  const ctx = canvas.getContext("2d");
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  return { mesh: new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat), ctx, tex, mat };
}

function createBrushedMetalTex() {
  const c = document.createElement("canvas");
  c.width = 256; c.height = 256;
  const ctx = c.getContext("2d");
  const rand = mulberry32(101);
  for (let y = 0; y < 256; y++) {
    const v = Math.floor(110 + rand() * 45);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(0, y, 256, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

function buildDetailedRouterCore(brushedTex) {
  const g = new THREE.Group();
  const titanium = new THREE.MeshStandardMaterial({ color: 0xd0d8e2, metalness: 0.9, roughness: 0.24, roughnessMap: brushedTex });
  const darkSlate = new THREE.MeshStandardMaterial({ color: 0x1b212b, metalness: 0.84, roughness: 0.32 });
  const copper = new THREE.MeshStandardMaterial({ color: 0xd98a36, metalness: 0.92, roughness: 0.22 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xeaf7ff, roughness: 0.05, transmission: 0.86, thickness: 0.3, ior: 1.5, clearcoat: 1.0, transparent: true });
  const amber = new THREE.MeshStandardMaterial({ color: 0xffaa33, emissive: 0xff8c00, emissiveIntensity: 2.5 });
  const cyan = new THREE.MeshStandardMaterial({ color: 0x38e8ff, emissive: 0x22d3ee, emissiveIntensity: 2.1 });
  const sh = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };

  g.add(sh(new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.98, 0.08, 36), darkSlate)).translateY(0.04));
  g.add(sh(new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.80, 0.07, 36), titanium)).translateY(0.115));
  const baseRing = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.012, 10, 48), cyan);
  baseRing.rotation.x = Math.PI / 2; baseRing.position.y = 0.152; g.add(baseRing);

  const boltGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.025, 6);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.add(sh(new THREE.Mesh(boltGeo, copper)).translateX(Math.cos(a) * 0.82).translateY(0.09).translateZ(Math.sin(a) * 0.82));
  }

  g.add(sh(new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.38, 0.76, 32), darkSlate)).translateY(0.53));
  const finGeo = new THREE.BoxGeometry(0.022, 0.64, 0.10);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const fin = sh(new THREE.Mesh(finGeo, titanium));
    fin.position.set(Math.cos(a) * 0.35, 0.53, Math.sin(a) * 0.35);
    fin.rotation.y = -a + Math.PI / 2;
    g.add(fin);
  }

  g.add(sh(new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.36, 0.11, 36), titanium)).translateY(0.96));
  const collarLed = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.014, 10, 36), amber);
  collarLed.rotation.x = Math.PI / 2; collarLed.position.y = 1.02; g.add(collarLed);

  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    g.add(sh(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.72, 10), titanium)).translateX(Math.cos(a) * 0.41).translateY(1.38).translateZ(Math.sin(a) * 0.41));
  }
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.68, 32), glass).translateY(1.38));
  g.add(sh(new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.43, 0.08, 36), titanium)).translateY(1.76));

  const corePivot = new THREE.Group();
  corePivot.position.y = 1.38;
  g.add(corePivot);
  const innerCrystal = new THREE.Mesh(new THREE.IcosahedronGeometry(0.15, 1), amber);
  corePivot.add(innerCrystal);
  const cage = new THREE.Mesh(new THREE.IcosahedronGeometry(0.20, 0), new THREE.MeshStandardMaterial({ color: 0xe6f6ff, metalness: 0.95, roughness: 0.15, wireframe: true }));
  corePivot.add(cage);
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.012, 12, 36), cyan);
  corePivot.add(ring1);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.30, 0.010, 12, 36), amber);
  corePivot.add(ring2);

  return { group: g, innerCrystal, cage, ring1, ring2 };
}

function buildDetailedMonolith(brushedTex) {
  const pod = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: 0xd0d8e2, metalness: 0.88, roughness: 0.26, roughnessMap: brushedTex });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x161b22, metalness: 0.82, roughness: 0.36 });
  const sh = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };

  pod.add(sh(new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.20, 0.78), darkMat)).translateY(0.10));
  pod.add(sh(new THREE.Mesh(new THREE.BoxGeometry(0.10, 4.05, 0.60), frameMat)).translateX(-0.42).translateY(2.22));
  pod.add(sh(new THREE.Mesh(new THREE.BoxGeometry(0.10, 4.05, 0.60), frameMat)).translateX(0.42).translateY(2.22));
  pod.add(sh(new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.16, 0.64), frameMat)).translateY(4.32));
  pod.add(sh(new THREE.Mesh(new THREE.BoxGeometry(0.72, 3.95, 0.30), darkMat)).translateZ(-0.12).translateY(2.20));

  const bladeMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 0.75, metalness: 0.45, roughness: 0.22 });
  for (let b = 0; b < 8; b++) {
    const by = 0.58 + b * 0.44;
    pod.add(new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.20, 0.32), darkMat).translateY(by).translateZ(0.05));
    pod.add(new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.09, 0.04), bladeMat).translateY(by).translateZ(0.22));
  }
  return { pod, frameMat, bladeMat };
}

// Natural green 3D grass blades — CLEARED along LIA's walking lane so her paws are ALWAYS 100% visible!
function buildInstanced3DGrass(count = 10000) {
  const bladeGeo = new THREE.BufferGeometry();
  const verts = new Float32Array([
    -0.016, 0.0, 0.0,  0.016, 0.0, 0.0,  -0.010, 0.06, 0.01,
     0.016, 0.0, 0.0,  0.010, 0.06, 0.01, -0.010, 0.06, 0.01,
    -0.010, 0.06, 0.01, 0.010, 0.06, 0.01,  0.000, 0.13, 0.03,
  ]);
  const cols = new Float32Array([
    0.15, 0.34, 0.12,  0.15, 0.34, 0.12,  0.28, 0.54, 0.20,
    0.15, 0.34, 0.12,  0.28, 0.54, 0.20,  0.28, 0.54, 0.20,
    0.28, 0.54, 0.20,  0.28, 0.54, 0.20,  0.40, 0.66, 0.28,
  ]);
  bladeGeo.setAttribute("position", new THREE.BufferAttribute(verts, 3));
  bladeGeo.setAttribute("color", new THREE.BufferAttribute(cols, 3));
  bladeGeo.computeVertexNormals();

  const mesh = new THREE.InstancedMesh(
    bladeGeo,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.0, side: THREE.DoubleSide }),
    count
  );
  mesh.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const rand = mulberry32(2026);
  let idx = 0;
  for (let i = 0; i < count; i++) {
    const r = Math.sqrt(rand()) * 14.0;
    const theta = rand() * Math.PI * 2;
    const x = Math.cos(theta) * r;
    const z = Math.sin(theta) * r;
    // Keep LIA's walking stage & Router base clean so paws are 100% unobstructed!
    if (Math.hypot(x - 0.62, z) < 1.05) continue;
    if (x > -2.5 && x < 0.2 && z > 0.1 && z < 1.9) continue;

    dummy.position.set(x, 0.0, z);
    dummy.rotation.set((rand() - 0.5) * 0.22, rand() * Math.PI * 2, (rand() - 0.5) * 0.22);
    const s = 0.65 + rand() * 0.75;
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    mesh.setMatrixAt(idx++, dummy.matrix);
  }
  mesh.count = idx;
  mesh.instanceMatrix.needsUpdate = true;
  return mesh;
}

async function init() {
  const container = document.getElementById("app");
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(WIDTH, HEIGHT, false);
  renderer.setPixelRatio(1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  container.insertBefore(renderer.domElement, container.firstChild);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2("#9EB6C0", 0.0055);
  const camera = new THREE.PerspectiveCamera(42, WIDTH / HEIGHT, 0.1, 220);

  const hdr = await new RGBELoader().loadAsync("/assets/sky_4k.hdr");
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  scene.environment = hdr;
  scene.background = hdr;
  scene.backgroundIntensity = 0.78;
  scene.environmentIntensity = 0.88;

  const sunLight = new THREE.DirectionalLight(0xfff4e0, 3.3);
  sunLight.position.set(14, 24, 16);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  const d = 18;
  sunLight.shadow.camera.left = -d; sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d; sunLight.shadow.camera.bottom = -d;
  sunLight.shadow.bias = -0.0004;
  scene.add(sunLight);
  scene.add(new THREE.HemisphereLight(0x8ec4de, 0x2c6025, 0.35));

  const texLoader = new THREE.TextureLoader();
  const [grassDiff, grassNor, grassArm] = await Promise.all([
    texLoader.loadAsync("/assets/grass_diff.jpg"),
    texLoader.loadAsync("/assets/grass_nor.jpg"),
    texLoader.loadAsync("/assets/grass_arm.jpg"),
  ]);
  grassDiff.colorSpace = THREE.SRGBColorSpace;
  for (const tx of [grassDiff, grassNor, grassArm]) {
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
    tx.repeat.set(36, 36);
  }
  const groundGeo = new THREE.PlaneGeometry(160, 160, 64, 64);
  groundGeo.rotateX(-Math.PI / 2);
  groundGeo.setAttribute("uv2", groundGeo.attributes.uv);
  const ground = new THREE.Mesh(
    groundGeo,
    new THREE.MeshStandardMaterial({ color: 0x6ca254, map: grassDiff, normalMap: grassNor, aoMap: grassArm, roughnessMap: grassArm, roughness: 0.94 })
  );
  ground.receiveShadow = true;
  scene.add(ground);
  scene.add(buildInstanced3DGrass(10000));

  const brushedTex = createBrushedMetalTex();
  const router = buildDetailedRouterCore(brushedTex);
  router.group.position.set(0.62, 0.0, 0.0);
  scene.add(router.group);

  // 20 Detailed Expert Monoliths + Curved Optical Fiber Cables
  const NUM_EXPERTS = 20;
  const HERO = 9;
  const experts = [];
  const podR = 10.6;
  const arcStart = -Math.PI * 0.90;
  const arcEnd = -Math.PI * 0.10;

  for (let i = 0; i < NUM_EXPERTS; i++) {
    const a = arcStart + (i / (NUM_EXPERTS - 1)) * (arcEnd - arcStart);
    const px = Math.cos(a) * podR;
    const pz = Math.sin(a) * podR - 1.2;
    const m = buildDetailedMonolith(brushedTex);
    m.pod.position.set(px, 0, pz);
    m.pod.lookAt(0.62, 0, 0);
    scene.add(m.pod);

    const cCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.62 + Math.cos(a) * 0.92, 0.07, Math.sin(a) * 0.92),
      new THREE.Vector3(0.62 + Math.cos(a) * 3.8, 0.03, Math.sin(a) * 3.8),
      new THREE.Vector3(px, 0.07, pz),
    ]);
    const cableMat = new THREE.MeshStandardMaterial({ color: 0x1e2834, emissive: 0x165577, emissiveIntensity: 0.3, metalness: 0.6, roughness: 0.25 });
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(cCurve, 20, 0.028, 8, false), cableMat));

    experts.push({ ...m, cableMat, px, pz });
  }

  // 3D World-space measurement arc & glowing counters
  const arcPts = [];
  for (let i = 0; i <= 40; i++) {
    const a = arcStart + (i / 40) * (arcEnd - arcStart);
    arcPts.push(new THREE.Vector3(Math.cos(a) * podR, 5.1, Math.sin(a) * podR - 1.2));
  }
  const arcMat = new THREE.MeshBasicMaterial({ color: 0x7de0ff, transparent: true, opacity: 0.0, toneMapped: false });
  scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arcPts), 48, 0.04, 8, false), arcMat));

  const counterWide = createWorldTextPlane(13.5, 4.2, 1280, 400);
  counterWide.mesh.position.set(0, 7.6, -10.8);
  scene.add(counterWide.mesh);

  const counterHero = createWorldTextPlane(10.5, 3.4, 1024, 340);
  counterHero.mesh.position.set(0, 7.2, -10.2);
  scene.add(counterHero.mesh);

  // ============================================================================
  // LOAD ALL 8 OFFICIAL LIA MOVEMENT CLIPS (sampled cleanly for fast memory load!)
  // ============================================================================
  const CLIPS = {
    wave: 60,
    walk_right: 60,
    walk_left: 60,
    talk: 60,
    spin: 94,
    shocked_gasp: 50,
    laser_explain: 60,
    jump_joy: 60,
    thumbs_right: 50,
  };
  const clipTextures = {};
  const allPromises = [];
  for (const [name, count] of Object.entries(CLIPS)) {
    clipTextures[name] = new Array(count);
    for (let i = 1; i <= count; i++) {
      allPromises.push(
        texLoader.loadAsync(`/lia-seq/${name}/f_${pad2(i)}.png`).then((tx) => {
          tx.colorSpace = THREE.SRGBColorSpace;
          clipTextures[name][i - 1] = tx;
        })
      );
    }
  }
  await Promise.all(allPromises);

  // LIA Full-Body 2.5D Actor + Real Silhouette Shadow Caster!
  const liaH = 1.82;
  const liaW = liaH * (574 / 780);
  const liaMat = new THREE.MeshStandardMaterial({
    map: clipTextures.wave[0],
    emissiveMap: clipTextures.wave[0],
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.65,
    roughness: 0.55,
    metalness: 0.02,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
  });
  const liaDepthMat = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map: clipTextures.wave[0],
    alphaTest: 0.42,
  });
  const liaMesh = new THREE.Mesh(new THREE.PlaneGeometry(liaW, liaH), liaMat);
  liaMesh.castShadow = true;
  liaMesh.customDepthMaterial = liaDepthMat;
  scene.add(liaMesh);

  // Post-processing
  const composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: 4 });
  composer.addPass(new RenderPass(scene, camera));
  const radialBlur = new RadialBlurEffect();
  composer.addPass(new EffectPass(
    camera,
    radialBlur,
    new BloomEffect({ mipmapBlur: true, luminanceThreshold: 0.94, intensity: 0.34 }),
    new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC }),
    new VignetteEffect({ offset: 0.36, darkness: 0.28 })
  ));

  window.__ERGO_READY__ = false;
  window.renderFrame = (f) => {
    const t = f / FPS;

    // Captions
    let cap = CAPTIONS[CAPTIONS.length - 1].text;
    for (const c of CAPTIONS) if (t >= c.start && t < c.end) { cap = c.text; break; }
    captionEl.textContent = cap;

    // =========================================================================
    // 1. LIA POSITION & MOVEMENT CHOREOGRAPHY (ALWAYS FULL BODY, PAWS ON GRASS!)
    // =========================================================================
    let liaX = -1.65;
    let liaZ = 0.85;
    let tex = clipTextures.wave[0];

    if (t < 0.90) {
      // Greeting wave on left
      liaX = -1.65; liaZ = 0.85;
      tex = clipTextures.wave[Math.floor(f * 0.9) % CLIPS.wave];
    } else if (t < 1.85) {
      // Walking RIGHT across the grass to Router Core!
      const u = smoothstep(0.90, 1.85, t);
      liaX = THREE.MathUtils.lerp(-1.65, -0.72, u);
      liaZ = THREE.MathUtils.lerp(0.85, 0.55, u);
      tex = clipTextures.walk_right[Math.floor((f - 27) * 1.1) % CLIPS.walk_right];
    } else if (t < 4.50) {
      // 2.5D Camera-locked SPIN turnaround while camera orbits around her!
      liaX = -0.72; liaZ = 0.55;
      // Set below after camera position is computed
    } else if (t < 7.45) {
      // Talking next to Router Core in wide 1.1T reveal
      liaX = -0.72; liaZ = 0.55;
      tex = clipTextures.talk[Math.floor((f - 135) * 0.85) % CLIPS.talk];
    } else if (t < 8.55) {
      // Shocked reaction to 1.1 trillion!
      liaX = -0.72; liaZ = 0.55;
      tex = clipTextures.shocked_gasp[Math.floor((f - 223) * 0.9) % CLIPS.shocked_gasp];
    } else if (t < 10.20) {
      // Walking LEFT across the grass stage!
      const u = smoothstep(8.55, 10.20, t);
      liaX = THREE.MathUtils.lerp(-0.72, -2.05, u);
      liaZ = THREE.MathUtils.lerp(0.55, 0.95, u);
      tex = clipTextures.walk_left[Math.floor((f - 256) * 1.0) % CLIPS.walk_left];
    } else if (t < 13.15) {
      // Laser-pointing at the 1 active 5% Expert Monolith!
      liaX = -2.05; liaZ = 0.95;
      tex = clipTextures.laser_explain[Math.floor((f - 306) * 0.85) % CLIPS.laser_explain];
    } else if (t < 14.15) {
      // Jumping for joy!
      liaX = -2.05; liaZ = 0.95;
      tex = clipTextures.jump_joy[Math.floor((f - 394) * 1.0) % CLIPS.jump_joy];
    } else {
      // Confident thumbs up finale!
      liaX = -2.05; liaZ = 0.95;
      tex = clipTextures.thumbs_right[Math.floor((f - 424) * 0.9) % CLIPS.thumbs_right];
    }

    liaMesh.position.set(liaX, liaH * 0.5 + 0.02, liaZ);

    // =========================================================================
    // 2. CAMERA CHOREOGRAPHY — FULL-BODY SAFE FRAMING (PAWS NEVER CROPPED!)
    // =========================================================================
    // Station A (0.00 - 1.85s): Tracks LIA waving & walking right, plenty of room below paws!
    const sAd = clamp01(t / 1.85);
    const sAPos = new THREE.Vector3(THREE.MathUtils.lerp(-1.45, -0.55, sAd), 1.38, THREE.MathUtils.lerp(5.85, 5.45, sAd));
    const sATgt = new THREE.Vector3(THREE.MathUtils.lerp(-1.15, -0.18, sAd), 0.95, 0.45);

    // Station B (1.85 - 4.45s): 105-degree 3D orbit around LIA + Router (full body visible!)
    const sBd = easeInOutCubic((t - 1.85) / 2.60);
    const orbitPivot = new THREE.Vector3(-0.08, 0.96, 0.32);
    const orbitAng = THREE.MathUtils.lerp(-0.10, 1.35, sBd);
    const orbitR = 5.35;
    const sBPos = new THREE.Vector3(orbitPivot.x + Math.sin(orbitAng) * orbitR, 1.42, orbitPivot.z + Math.cos(orbitAng) * orbitR);
    const sBTgt = orbitPivot.clone();

    // Station C (4.78 - 9.05s): Wide reveal of LIA + Router + all 20 Monoliths + 1,1 TRILHÃO
    const sCd = clamp01((t - 4.78) / 4.27);
    const sCPos = new THREE.Vector3(THREE.MathUtils.lerp(1.4, -1.6, sCd), THREE.MathUtils.lerp(5.2, 6.2, sCd), THREE.MathUtils.lerp(15.2, 16.8, sCd));
    const sCTgt = new THREE.Vector3(0.0, 2.8, -4.5);

    // Station D (9.38 - 13.15s): Medium-wide tracking LIA walking left -> laser explaining 5% active monolith!
    const sDd = clamp01((t - 9.38) / 3.77);
    const sDPos = new THREE.Vector3(THREE.MathUtils.lerp(-1.2, -0.4, sDd), THREE.MathUtils.lerp(3.6, 3.2, sDd), THREE.MathUtils.lerp(11.4, 10.6, sDd));
    const sDTgt = new THREE.Vector3(THREE.MathUtils.lerp(-1.0, -0.8, sDd), 2.1, -2.6);

    // Station E (13.15 - 15.00s): Full-body hero push-in on LIA celebrating (jump_joy -> thumbs_right)
    const sEd = smoothstep(13.15, 15.00, t);
    const sEPos = new THREE.Vector3(THREE.MathUtils.lerp(-0.4, -1.65, sEd), THREE.MathUtils.lerp(3.2, 1.42, sEd), THREE.MathUtils.lerp(10.6, 5.75, sEd));
    const sETgt = new THREE.Vector3(THREE.MathUtils.lerp(-0.8, -1.85, sEd), THREE.MathUtils.lerp(2.1, 0.96, sEd), THREE.MathUtils.lerp(-2.6, 0.85, sEd));

    let blur = 0;
    if (t < 1.85) {
      camera.position.copy(sAPos); camera.lookAt(sATgt);
    } else if (t < 4.45) {
      camera.position.copy(sBPos); camera.lookAt(sBTgt);
    } else if (t < 4.78) {
      const u = (t - 4.45) / 0.33; const e = easeInOutCubic(u);
      camera.position.lerpVectors(sBPos, sCPos, e);
      camera.lookAt(sBTgt.clone().lerp(sCTgt, e));
      blur = Math.sin(u * Math.PI) ** 2 * 0.16;
    } else if (t < 9.05) {
      camera.position.copy(sCPos); camera.lookAt(sCTgt);
    } else if (t < 9.38) {
      const u = (t - 9.05) / 0.33; const e = easeInOutCubic(u);
      camera.position.lerpVectors(sCPos, sDPos, e);
      camera.lookAt(sCTgt.clone().lerp(sDTgt, e));
      blur = Math.sin(u * Math.PI) ** 2 * 0.15;
    } else if (t < 13.15) {
      camera.position.copy(sDPos); camera.lookAt(sDTgt);
    } else {
      camera.position.copy(sEPos); camera.lookAt(sETgt);
    }
    radialBlur.setStrength(blur);

    // Orient LIA plane horizontally toward camera + lock spin angle during Station B!
    const dx = camera.position.x - liaMesh.position.x;
    const dz = camera.position.z - liaMesh.position.z;
    liaMesh.rotation.y = Math.atan2(dx, dz);

    if (t >= 1.85 && t < 4.50) {
      const camAz = Math.atan2(dx, dz);
      const normA = (((-camAz + 0.35) / (Math.PI * 2)) % 1 + 1) % 1;
      tex = clipTextures.spin[Math.floor(normA * CLIPS.spin) % CLIPS.spin];
    }
    liaMat.map = tex;
    liaMat.emissiveMap = tex;
    liaDepthMat.map = tex;

    // Animate Router Core
    router.innerCrystal.rotation.y = t * 2.1;
    router.cage.rotation.y = -t * 1.4;
    router.ring1.rotation.x = 0.7 + t * 1.8;
    router.ring2.rotation.y = -t * 2.2;

    // Selective 5% Expert Activation (from 10.2s onward)
    const sel = smoothstep(10.2, 11.2, t);
    for (let i = 0; i < NUM_EXPERTS; i++) {
      const ex = experts[i];
      if (i === HERO) {
        ex.bladeMat.emissive.setRGB(THREE.MathUtils.lerp(0.22, 1.0, sel), THREE.MathUtils.lerp(0.75, 0.62, sel), THREE.MathUtils.lerp(0.98, 0.12, sel));
        ex.bladeMat.emissiveIntensity = 0.75 + sel * 2.8;
        ex.cableMat.emissive.setRGB(THREE.MathUtils.lerp(0.08, 1.0, sel), THREE.MathUtils.lerp(0.35, 0.58, sel), THREE.MathUtils.lerp(0.5, 0.08, sel));
        ex.cableMat.emissiveIntensity = 0.3 + sel * 2.6;
      } else {
        const dim = 1.0 - sel * 0.95;
        ex.frameMat.color.setRGB(THREE.MathUtils.lerp(0.16, 0.82, dim), THREE.MathUtils.lerp(0.19, 0.85, dim), THREE.MathUtils.lerp(0.24, 0.89, dim));
        ex.bladeMat.emissiveIntensity = 0.70 * dim;
        ex.cableMat.emissiveIntensity = 0.25 * dim;
      }
    }

    // 3D World Counter 1: "1,1 TRILHÃO" (4.9s - 9.0s)
    const wVis = smoothstep(4.85, 5.2, t) * (1.0 - smoothstep(8.7, 9.05, t));
    arcMat.opacity = wVis * 0.9;
    counterWide.mat.opacity = wVis;
    counterWide.mesh.lookAt(camera.position);
    if (wVis > 0.01) {
      const val = (1.1 * easeOutCubic(clamp01((t - 5.2) / 1.5))).toFixed(1).replace(".", ",");
      const ctx = counterWide.ctx;
      ctx.clearRect(0, 0, 1280, 400);
      ctx.shadowColor = "rgba(80,210,255,0.8)"; ctx.shadowBlur = 20;
      ctx.fillStyle = "#FFFFFF"; ctx.font = "300 156px Inter, Segoe UI, Arial, sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(`${val} TRILHÃO`, 640, 165);
      ctx.fillStyle = "#B8EEFF"; ctx.font = "600 54px Inter, Segoe UI, Arial, sans-serif";
      ctx.fillText("DE PARÂMETROS  •  20 ESPECIALISTAS", 640, 295);
      counterWide.tex.needsUpdate = true;
    }

    // 3D World Counter 2: "5% ATIVO / 55 BILHÕES" (10.5s - 13.6s)
    const hVis = smoothstep(10.5, 10.9, t) * (1.0 - smoothstep(13.2, 13.6, t));
    counterHero.mat.opacity = hVis;
    counterHero.mesh.lookAt(camera.position);
    if (hVis > 0.01) {
      const pct = Math.round(5 * easeOutCubic(clamp01((t - 10.8) / 1.0)));
      const ctx = counterHero.ctx;
      ctx.clearRect(0, 0, 1024, 340);
      ctx.shadowColor = "rgba(255,165,40,0.85)"; ctx.shadowBlur = 20;
      ctx.fillStyle = "#FFFFFF"; ctx.font = "300 154px Inter, Segoe UI, Arial, sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(`${pct}% ATIVO`, 512, 135);
      ctx.fillStyle = "#FFE0A8"; ctx.font = "600 56px Inter, Segoe UI, Arial, sans-serif";
      ctx.fillText("55 BILHÕES POR PALAVRA", 512, 260);
      counterHero.tex.needsUpdate = true;
    }

    composer.render(1 / FPS);
    return true;
  };

  window.renderFrame(0);
  window.__ERGO_READY__ = true;
}

init().catch((err) => { window.__ERGO_ERROR__ = String(err); });
