import * as THREE from "three";
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import {
  EffectComposer,
  RenderPass,
  EffectPass,
  DepthOfFieldEffect,
  BloomEffect,
  ToneMappingEffect,
  ToneMappingMode,
  VignetteEffect,
  NoiseEffect,
  Effect,
  BlendFunction,
} from "postprocessing";

const WIDTH = 1080;
const HEIGHT = 1920;
const FPS = 30;
const TOTAL_FRAMES = 240; // exact 8.0s

// ============================================================================
// 1. Custom Directional + Radial Camera Motion Blur Effect (for whip-pans)
// ============================================================================
const motionBlurFragment = /* glsl */ `
uniform float uRadialStrength;
uniform vec2 uLinearDir;

void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  float mag = uRadialStrength + length(uLinearDir);
  if (mag < 0.0005) {
    outputColor = inputColor;
    return;
  }
  vec2 centerOffset = uv - vec2(0.5);
  vec2 velocity = centerOffset * uRadialStrength + uLinearDir;

  vec4 acc = vec4(0.0);
  const int SAMPLES = 12;
  for (int i = 0; i < SAMPLES; i++) {
    float t = (float(i) / float(SAMPLES - 1)) - 0.5;
    vec2 sampleUV = clamp(uv + velocity * t, vec2(0.001), vec2(0.999));
    acc += texture2D(inputBuffer, sampleUV);
  }
  outputColor = acc / float(SAMPLES);
}
`;

class CameraMotionBlurEffect extends Effect {
  constructor() {
    super("CameraMotionBlurEffect", motionBlurFragment, {
      blendFunction: BlendFunction.NORMAL,
      uniforms: new Map([
        ["uRadialStrength", new THREE.Uniform(0.0)],
        ["uLinearDir", new THREE.Uniform(new THREE.Vector2(0, 0))],
      ]),
    });
  }
  setBlur(radial, lx, ly) {
    this.uniforms.get("uRadialStrength").value = radial;
    this.uniforms.get("uLinearDir").value.set(lx, ly);
  }
}

// ============================================================================
// 2. Deterministic Math Helpers
// ============================================================================
function clamp01(x) {
  return Math.max(0, Math.min(1, x));
}
function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}
function easeInOutCubic(t) {
  t = clamp01(t);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}
function easeOutCubic(t) {
  t = clamp01(t);
  return 1 - Math.pow(1 - t, 3);
}

// Deterministic seeded PRNG
function mulberry32(seed) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ============================================================================
// 3. Captions (exact word-boundary sync from edge-tts, frame 0 active)
// ============================================================================
const CAPTIONS = [
  { start: 0.0, end: 0.77, text: "Como o Ergo" },
  { start: 0.77, end: 1.29, text: "da Amazon" },
  { start: 1.29, end: 2.95, text: "pensa rápido?" },
  { start: 2.95, end: 3.89, text: "São 1,1" },
  { start: 3.89, end: 5.21, text: "trilhão de parâmetros" },
  { start: 5.21, end: 6.14, text: "Mas ele ativa só" },
  { start: 6.14, end: 7.03, text: "cinco por cento" },
  { start: 7.03, end: 8.05, text: "por palavra" },
];

const captionEl = document.getElementById("caption-text");

// ============================================================================
// 4. Find Sun Direction from HDRI equirectangular data
// ============================================================================
function findSunDirectionFromHDRI(hdrTexture) {
  const img = hdrTexture.image;
  const data = img.data;
  const w = img.width;
  const h = img.height;
  let maxLum = -1;
  let bestX = 0;
  let bestY = 0;
  // Scan upper hemisphere (y in top half -> Three.js DataTexture flips Y so check both)
  const stride = 4;
  for (let y = 0; y < h; y += 2) {
    for (let x = 0; x < w; x += 2) {
      const idx = (y * w + x) * stride;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      if (lum > maxLum) {
        maxLum = lum;
        bestX = x;
        bestY = y;
      }
    }
  }
  const u = bestX / w;
  const v = bestY / h;
  // Equirectangular -> Three.js direction
  const phi = (u - 0.5) * Math.PI * 2;
  const theta = (1.0 - v) * Math.PI; // DataTexture origin is bottom-left
  const dir = new THREE.Vector3(
    Math.sin(theta) * Math.cos(phi),
    Math.max(0.55, Math.abs(Math.cos(theta))), // keep sun high (45-60 deg)
    Math.sin(theta) * Math.sin(phi)
  ).normalize();
  return dir;
}

// ============================================================================
// 5. World-Space 3D Canvas Texture Helper (crisp thin white glowing numbers)
// ============================================================================
function createWorldTextPlane(widthWorld, heightWorld, canvasW = 1024, canvasH = 384) {
  const canvas = document.createElement("canvas");
  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext("2d");
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;

  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(widthWorld, heightWorld), mat);
  return { mesh, canvas, ctx, tex, mat };
}

// ============================================================================
// 6. Main Async Init
// ============================================================================
async function init() {
  const container = document.getElementById("app");

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: "high-performance",
    preserveDrawingBuffer: true,
  });
  renderer.setSize(WIDTH, HEIGHT, false);
  renderer.setPixelRatio(1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping; // Handled by postprocessing ACES pass
  container.insertBefore(renderer.domElement, container.firstChild);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2("#9EB6C0", 0.0052);

  const camera = new THREE.PerspectiveCamera(42, WIDTH / HEIGHT, 0.1, 300);

  // --- Load HDRI 4K Sky ---
  const rgbeLoader = new RGBELoader();
  const hdrTexture = await rgbeLoader.loadAsync("/assets/sky_4k.hdr");
  hdrTexture.mapping = THREE.EquirectangularReflectionMapping;
  scene.environment = hdrTexture;
  scene.background = hdrTexture;
  scene.backgroundIntensity = 0.78; // Hold cloud whites below clipping (#B5C6CF)
  scene.environmentIntensity = 0.85;
  scene.backgroundBlurriness = 0.015;

  // --- Align DirectionalLight with HDRI Sun ---
  const sunDir = findSunDirectionFromHDRI(hdrTexture);
  // Rotate HDRI slightly if needed so sun illuminates the front-left of our hero setup
  const sunLight = new THREE.DirectionalLight(0xfff5e4, 3.35);
  sunLight.position.copy(sunDir).multiplyScalar(38);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(4096, 4096);
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 90;
  const d = 20;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  sunLight.shadow.bias = -0.00035;
  sunLight.shadow.normalBias = 0.025;
  scene.add(sunLight);

  // Subtle sky-ground bounce fill (keeps shadows lush & realistic like Zack D. Films)
  const hemiLight = new THREE.HemisphereLight(0x8ec4de, 0x2c6025, 0.34);
  scene.add(hemiLight);

  // --- PBR Sunlit Rolling Meadow Ground (Poly Haven CC0 leafy_grass) ---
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
    tx.anisotropy = 8;
  }

  const groundGeo = new THREE.PlaneGeometry(180, 180, 140, 140);
  groundGeo.rotateX(-Math.PI / 2);
  const posAttr = groundGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);
  const cSun = new THREE.Color("#76A762");
  const cDeep = new THREE.Color("#456333");
  const cTmp = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const dist = Math.hypot(x, z);
    // Flat central lawn (r < 12m), gentle rolling hills beyond
    const hillMask = smoothstep(11, 34, dist);
    const y =
      hillMask *
      (Math.sin(x * 0.065) * Math.cos(z * 0.055) * 2.4 +
        Math.sin(x * 0.14 + z * 0.11) * 0.8 +
        1.1);
    posAttr.setY(i, y);

    // Macro color variation to prevent visible texture tiling
    const macro =
      0.5 +
      0.3 * Math.sin(x * 0.13 + z * 0.09) +
      0.2 * Math.cos(x * 0.27 - z * 0.21);
    const farMix = smoothstep(18, 65, dist) * 0.45;
    cTmp.copy(cSun).lerp(cDeep, clamp01(macro * 0.35 + farMix));
    colors[i * 3] = cTmp.r;
    colors[i * 3 + 1] = cTmp.g;
    colors[i * 3 + 2] = cTmp.b;
  }
  groundGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  groundGeo.computeVertexNormals();

  // Add second UV for aoMap
  groundGeo.setAttribute("uv2", groundGeo.attributes.uv);

  const groundMat = new THREE.MeshStandardMaterial({
    map: grassDiff,
    normalMap: grassNor,
    normalScale: new THREE.Vector2(1.1, 1.1),
    aoMap: grassArm,
    roughnessMap: grassArm,
    metalnessMap: grassArm,
    roughness: 0.92,
    metalness: 0.0,
    vertexColors: true,
  });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.receiveShadow = true;
  scene.add(ground);

  // ============================================================================
  // 7. Physicalized Amazon Ergo Architecture
  // ============================================================================
  const brushedAluminum = new THREE.MeshStandardMaterial({
    color: 0xd8dee6,
    metalness: 0.88,
    roughness: 0.24,
  });
  const darkAnodized = new THREE.MeshStandardMaterial({
    color: 0x1e2530,
    metalness: 0.82,
    roughness: 0.34,
  });
  const clearGlass = new THREE.MeshPhysicalMaterial({
    color: 0xeaf6ff,
    metalness: 0.05,
    roughness: 0.08,
    transmission: 0.84,
    thickness: 0.4,
    ior: 1.48,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    transparent: true,
  });

  // --- A. Central Amazon Ergo Router Core at (0, 0, 0) ---
  const routerGroup = new THREE.Group();
  scene.add(routerGroup);

  // Sleek circular base pad
  const basePad = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 1.08, 0.14, 48),
    darkAnodized
  );
  basePad.position.y = 0.07;
  basePad.castShadow = true;
  basePad.receiveShadow = true;
  routerGroup.add(basePad);

  const pedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.42, 0.86, 36),
    brushedAluminum
  );
  pedestal.position.y = 0.56;
  pedestal.castShadow = true;
  pedestal.receiveShadow = true;
  routerGroup.add(pedestal);

  const collar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.36, 0.14, 36),
    darkAnodized
  );
  collar.position.y = 1.03;
  collar.castShadow = true;
  routerGroup.add(collar);

  // Glass containment dome/cylinder around the floating Ergo Core
  const routerGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.44, 0.44, 0.72, 36),
    clearGlass
  );
  routerGlass.position.y = 1.45;
  routerGroup.add(routerGlass);

  const topCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.46, 0.07, 36),
    brushedAluminum
  );
  topCap.position.y = 1.84;
  topCap.castShadow = true;
  routerGroup.add(topCap);

  // Glowing inner neural octahedron + orbiting rings
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xffa733,
    emissive: 0xff8800,
    emissiveIntensity: 2.2,
    metalness: 0.3,
    roughness: 0.15,
  });
  const routerCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.21, 1), coreMat);
  routerCore.position.y = 1.45;
  routerGroup.add(routerCore);

  const ringMat = new THREE.MeshStandardMaterial({
    color: 0x38d9ff,
    emissive: 0x22ccff,
    emissiveIntensity: 1.8,
    metalness: 0.5,
    roughness: 0.2,
  });
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.016, 16, 48), ringMat);
  ring1.position.y = 1.45;
  routerGroup.add(ring1);

  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.012, 16, 48), ringMat);
  ring2.position.y = 1.45;
  routerGroup.add(ring2);

  // Subtle warm point light inside Router Core
  const routerPointLight = new THREE.PointLight(0xffaa44, 2.2, 5.5);
  routerPointLight.position.set(0, 1.45, 0);
  routerGroup.add(routerPointLight);

  // Floating 3D label "ERGO" etched onto pedestal front
  const ergoBadge = createWorldTextPlane(0.62, 0.22, 512, 180);
  ergoBadge.ctx.clearRect(0, 0, 512, 180);
  ergoBadge.ctx.fillStyle = "#FF9900";
  ergoBadge.ctx.font = "800 96px Inter, Segoe UI, Arial, sans-serif";
  ergoBadge.ctx.textAlign = "center";
  ergoBadge.ctx.textBaseline = "middle";
  ergoBadge.ctx.fillText("ERGO", 256, 78);
  ergoBadge.ctx.fillStyle = "#D8EEFF";
  ergoBadge.ctx.font = "600 32px Inter, Segoe UI, Arial, sans-serif";
  ergoBadge.ctx.fillText("ROUTER MoE", 256, 140);
  ergoBadge.tex.needsUpdate = true;
  ergoBadge.mesh.position.set(0, 0.62, 0.39);
  routerGroup.add(ergoBadge.mesh);

  // --- B. 20 Expert Monoliths (each = 55B params -> 20 x 55B = 1.1 Trillion!) ---
  const NUM_EXPERTS = 20;
  const HERO_INDEX = 9; // Front-center hero monolith
  const experts = [];
  const conduits = [];

  const podRadius = 10.6;
  const arcStart = -Math.PI * 0.90;
  const arcEnd = -Math.PI * 0.10;

  for (let i = 0; i < NUM_EXPERTS; i++) {
    const frac = i / (NUM_EXPERTS - 1);
    const angle = arcStart + frac * (arcEnd - arcStart);
    const px = Math.cos(angle) * podRadius;
    const pz = Math.sin(angle) * podRadius - 1.2;

    const pod = new THREE.Group();
    pod.position.set(px, 0, pz);
    pod.lookAt(0, 0, 0.5);
    scene.add(pod);

    const frameMat = brushedAluminum.clone();

    // Base plinth
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 0.22, 0.68),
      darkAnodized
    );
    plinth.position.y = 0.11;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    pod.add(plinth);

    // Outer architectural brushed aluminum side pillars
    const pillarGeo = new THREE.BoxGeometry(0.10, 4.1, 0.58);
    const leftPillar = new THREE.Mesh(pillarGeo, frameMat);
    leftPillar.position.set(-0.39, 2.25, 0);
    leftPillar.castShadow = true;
    leftPillar.receiveShadow = true;
    pod.add(leftPillar);

    const rightPillar = new THREE.Mesh(pillarGeo, frameMat);
    rightPillar.position.set(0.39, 2.25, 0);
    rightPillar.castShadow = true;
    rightPillar.receiveShadow = true;
    pod.add(rightPillar);

    const topBridge = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 0.16, 0.62),
      frameMat
    );
    topBridge.position.set(0, 4.35, 0);
    topBridge.castShadow = true;
    pod.add(topBridge);

    // Inner dark spine
    const spine = new THREE.Mesh(
      new THREE.BoxGeometry(0.66, 3.85, 0.22),
      darkAnodized
    );
    spine.position.set(0, 2.22, -0.14);
    spine.castShadow = true;
    pod.add(spine);

    // Emissive internal neural blades (8 glowing horizontal slices per monolith)
    const bladeMat = new THREE.MeshStandardMaterial({
      color: 0x4cc9ff,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.7,
      metalness: 0.35,
      roughness: 0.2,
    });
    const blades = [];
    for (let b = 0; b < 8; b++) {
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(0.58, 0.16, 0.28),
        bladeMat
      );
      blade.position.set(0, 0.65 + b * 0.44, 0.02);
      pod.add(blade);
      blades.push(blade);
    }

    // Front clear physical glass pane
    const glassMat = clearGlass.clone();
    const glassPane = new THREE.Mesh(
      new THREE.BoxGeometry(0.70, 3.96, 0.06),
      glassMat
    );
    glassPane.position.set(0, 2.22, 0.24);
    pod.add(glassPane);

    // Floor fiber-optic conduit from Router Core to this monolith
    const startPt = new THREE.Vector3(0, 0.05, 0);
    const endPt = new THREE.Vector3(px, 0.05, pz);
    const midPt = startPt.clone().lerp(endPt, 0.5);
    const len = startPt.distanceTo(endPt);
    const conduitMat = new THREE.MeshStandardMaterial({
      color: 0x263442,
      emissive: 0x22aaff,
      emissiveIntensity: 0.25,
      metalness: 0.7,
      roughness: 0.25,
    });
    const conduit = new THREE.Mesh(
      new THREE.BoxGeometry(0.065, 0.035, len),
      conduitMat
    );
    conduit.position.copy(midPt);
    conduit.lookAt(endPt);
    conduit.receiveShadow = true;
    scene.add(conduit);

    experts.push({ pod, frameMat, bladeMat, glassMat, conduitMat, blades, px, pz, angle });
    conduits.push(conduit);
  }

  // Hero point light for the 1 active monolith
  const heroPod = experts[HERO_INDEX];
  const heroLight = new THREE.PointLight(0xffa030, 0.0, 9.0);
  heroLight.position.set(heroPod.px, 2.3, heroPod.pz + 1.1);
  scene.add(heroLight);

  // Glowing data pulse orb traveling from Router Core -> Hero Monolith #10
  const pulseMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffaa22,
    emissiveIntensity: 4.0,
    roughness: 0.1,
  });
  const dataPulse = new THREE.Mesh(new THREE.SphereGeometry(0.14, 24, 24), pulseMat);
  dataPulse.visible = false;
  scene.add(dataPulse);

  // ============================================================================
  // 8. Articulated 3D Person (Michelle.glb)
  // ============================================================================
  const gltfLoader = new GLTFLoader();
  const personGltf = await gltfLoader.loadAsync("/assets/person.glb");
  const person = personGltf.scene;
  person.scale.setScalar(1.0);
  person.position.set(-1.12, 0.0, 0.45);
  person.rotation.y = 0.72; // Facing Router Core initially

  let headBone = null;
  let neckBone = null;
  let rightArmBone = null;
  let rightForeArmBone = null;

  person.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      if (obj.material) {
        obj.material.envMapIntensity = 0.9;
      }
    }
    if (obj.isBone) {
      const n = obj.name.toLowerCase();
      if (n.includes("head") && !n.includes("end") && !headBone) headBone = obj;
      if (n.includes("neck") && !neckBone) neckBone = obj;
      if (n.includes("rightarm") && !rightArmBone) rightArmBone = obj;
      if (n.includes("rightforearm") && !rightForeArmBone) rightForeArmBone = obj;
    }
  });
  scene.add(person);

  const mixer = new THREE.AnimationMixer(person);
  let personAction = null;
  if (personGltf.animations && personGltf.animations.length > 0) {
    personAction = mixer.clipAction(personGltf.animations[0]);
    personAction.play();
  }

  // ============================================================================
  // 9. 3D World-Space Graphics (Measurement Line + Glowing Counters)
  // ============================================================================
  // A. Wide-shot measurement arc & "1,1 TRILHÃO" counter above the 20 monoliths
  const arcPoints = [];
  for (let i = 0; i <= 48; i++) {
    const f = i / 48;
    const a = arcStart + f * (arcEnd - arcStart);
    arcPoints.push(new THREE.Vector3(Math.cos(a) * podRadius, 5.25, Math.sin(a) * podRadius - 1.2));
  }
  const arcCurve = new THREE.CatmullRomCurve3(arcPoints);
  const measureLineMat = new THREE.MeshBasicMaterial({
    color: 0x7de0ff,
    transparent: true,
    opacity: 0.0,
    toneMapped: false,
  });
  const measureArcMesh = new THREE.Mesh(
    new THREE.TubeGeometry(arcCurve, 64, 0.038, 8, false),
    measureLineMat
  );
  scene.add(measureArcMesh);

  // End ticks on the measurement arc
  const tickGeo = new THREE.BoxGeometry(0.08, 0.65, 0.08);
  const leftTick = new THREE.Mesh(tickGeo, measureLineMat);
  leftTick.position.copy(arcPoints[0]);
  scene.add(leftTick);
  const rightTick = new THREE.Mesh(tickGeo, measureLineMat);
  rightTick.position.copy(arcPoints[arcPoints.length - 1]);
  scene.add(rightTick);

  // 3D World-space big counter: "1,1 TRILHÃO"
  const counterWide = createWorldTextPlane(13.0, 4.0, 1280, 400);
  counterWide.mesh.position.set(0, 7.6, -10.8);
  scene.add(counterWide.mesh);

  // B. Hero close-up callout line & "5% ATIVO / 55 BILHÕES" beside Monolith #10
  const calloutMat = new THREE.MeshBasicMaterial({
    color: 0x7de0ff,
    transparent: true,
    opacity: 0.0,
    toneMapped: false,
  });
  const calloutBar = new THREE.Mesh(new THREE.BoxGeometry(0.035, 3.9, 0.035), calloutMat);
  calloutBar.position.set(heroPod.px + 0.85, 2.25, heroPod.pz + 0.35);
  scene.add(calloutBar);

  const calloutTopTick = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.035, 0.035), calloutMat);
  calloutTopTick.position.set(heroPod.px + 0.85, 4.2, heroPod.pz + 0.35);
  scene.add(calloutTopTick);

  const calloutBotTick = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.035, 0.035), calloutMat);
  calloutBotTick.position.set(heroPod.px + 0.85, 0.3, heroPod.pz + 0.35);
  scene.add(calloutBotTick);

  const counterHero = createWorldTextPlane(3.6, 1.5, 1024, 420);
  counterHero.mesh.position.set(heroPod.px + 0.0, 5.25, heroPod.pz + 0.45);
  scene.add(counterHero.mesh);

  // ============================================================================
  // 10. Post-Processing Pipeline (HDR HalfFloat, 4x MSAA, DOF, MotionBlur, Bloom, ACES, Vignette, Grain)
  // ============================================================================
  const composer = new EffectComposer(renderer, {
    frameBufferType: THREE.HalfFloatType,
    multisampling: 4,
  });
  composer.addPass(new RenderPass(scene, camera));

  const dofEffect = new DepthOfFieldEffect(camera, {
    worldFocusDistance: 3.2,
    worldFocusRange: 2.2,
    bokehScale: 3.0,
    resolutionScale: 0.75,
  });

  const motionBlurEffect = new CameraMotionBlurEffect();

  const bloomEffect = new BloomEffect({
    mipmapBlur: true,
    luminanceThreshold: 0.92,
    luminanceSmoothing: 0.25,
    intensity: 0.38,
  });

  const toneMappingEffect = new ToneMappingEffect({
    mode: ToneMappingMode.ACES_FILMIC,
  });

  const vignetteEffect = new VignetteEffect({
    eskil: false,
    offset: 0.38,
    darkness: 0.30,
  });

  const noiseEffect = new NoiseEffect({
    premultiply: true,
  });
  noiseEffect.blendMode.opacity.value = 0.032;

  const effectPass = new EffectPass(
    camera,
    dofEffect,
    motionBlurEffect,
    bloomEffect,
    toneMappingEffect,
    vignetteEffect,
    noiseEffect
  );
  composer.addPass(effectPass);

  // ============================================================================
  // 11. Camera Stations & Continuous Motion (ZERO hard cuts, ZERO frozen frames)
  // ============================================================================
  function getCameraState(t) {
    // Station 1 (0.00 - 2.40s): Person + Router Core close-up (both cleanly framed!)
    // Fast 6-frame push-in (0.00 - 0.20s), then slow continuous drift
    const pushIn = easeOutCubic(t / 0.22);
    const s1Drift = clamp01((t - 0.2) / 2.2);
    const s1Pos = new THREE.Vector3(
      THREE.MathUtils.lerp(-0.92, -0.32, s1Drift),
      THREE.MathUtils.lerp(1.48, 1.42, s1Drift),
      THREE.MathUtils.lerp(5.25, 4.15, pushIn) - s1Drift * 0.35
    );
    const s1Target = new THREE.Vector3(
      THREE.MathUtils.lerp(-0.56, -0.44, s1Drift),
      THREE.MathUtils.lerp(1.24, 1.28, s1Drift),
      0.18
    );
    const s1Fov = 40;
    const s1FocusDist = s1Pos.distanceTo(s1Target);
    const s1FocusRange = 2.0;
    const s1Bokeh = 2.8;

    // Station 2 (2.70 - 5.05s): Wide scale reveal of Person + Router + 20 Expert Monoliths
    const s2Drift = clamp01((t - 2.7) / 2.35);
    const s2Pos = new THREE.Vector3(
      THREE.MathUtils.lerp(0.9, -1.6, s2Drift),
      THREE.MathUtils.lerp(5.8, 7.0, s2Drift),
      THREE.MathUtils.lerp(16.2, 18.0, s2Drift)
    );
    const s2Target = new THREE.Vector3(
      0.0,
      THREE.MathUtils.lerp(3.2, 3.8, s2Drift),
      -5.4
    );
    const s2Fov = 46;
    const s2FocusDist = s2Pos.distanceTo(s2Target);
    const s2FocusRange = 18.0;
    const s2Bokeh = 1.0;

    // Station 3 (5.35 - 8.00s): Hero close-up on the 1 active Expert Monolith (#10) + 5% ATIVO header + dark neighbors
    const s3Drift = clamp01((t - 5.35) / 2.65);
    const hp = new THREE.Vector3(heroPod.px, 2.8, heroPod.pz);
    const s3Pos = new THREE.Vector3(
      hp.x + THREE.MathUtils.lerp(2.2, 0.75, s3Drift),
      THREE.MathUtils.lerp(3.05, 3.35, s3Drift),
      hp.z + THREE.MathUtils.lerp(8.4, 7.1, s3Drift)
    );
    const s3Target = new THREE.Vector3(
      hp.x + THREE.MathUtils.lerp(0.15, 0.0, s3Drift),
      THREE.MathUtils.lerp(3.05, 3.25, s3Drift),
      hp.z
    );
    const s3Fov = 44;
    const s3FocusDist = s3Pos.distanceTo(s3Target);
    const s3FocusRange = 2.8;
    const s3Bokeh = 2.8;

    let pos, target, fov, focusDist, focusRange, bokeh;
    let radialBlur = 0.0;
    let linearX = 0.0;
    let linearY = 0.0;

    if (t < 2.4) {
      pos = s1Pos;
      target = s1Target;
      fov = s1Fov;
      focusDist = s1FocusDist;
      focusRange = s1FocusRange;
      bokeh = s1Bokeh;
      // Subtle push-in radial blur in first 6 frames
      if (t < 0.2) {
        radialBlur = Math.sin((t / 0.2) * Math.PI) * 0.04;
      }
    } else if (t < 2.7) {
      // Whip-Zoom Pullback (9 frames)
      const u = (t - 2.4) / 0.3;
      const e = easeInOutCubic(u);
      pos = s1Pos.clone().lerp(s2Pos, e);
      target = s1Target.clone().lerp(s2Target, e);
      fov = THREE.MathUtils.lerp(s1Fov, s2Fov, e);
      focusDist = THREE.MathUtils.lerp(s1FocusDist, s2FocusDist, e);
      focusRange = THREE.MathUtils.lerp(s1FocusRange, s2FocusRange, e);
      bokeh = THREE.MathUtils.lerp(s1Bokeh, s2Bokeh, e);
      const bell = Math.sin(u * Math.PI);
      radialBlur = bell * bell * 0.16;
      linearY = bell * bell * 0.035;
    } else if (t < 5.05) {
      pos = s2Pos;
      target = s2Target;
      fov = s2Fov;
      focusDist = s2FocusDist;
      focusRange = s2FocusRange;
      bokeh = s2Bokeh;
    } else if (t < 5.35) {
      // Whip-Pan Dive-In to Hero Monolith (9 frames)
      const u = (t - 5.05) / 0.3;
      const e = easeInOutCubic(u);
      pos = s2Pos.clone().lerp(s3Pos, e);
      target = s2Target.clone().lerp(s3Target, e);
      fov = THREE.MathUtils.lerp(s2Fov, s3Fov, e);
      focusDist = THREE.MathUtils.lerp(s2FocusDist, s3FocusDist, e);
      focusRange = THREE.MathUtils.lerp(s2FocusRange, s3FocusRange, e);
      bokeh = THREE.MathUtils.lerp(s2Bokeh, s3Bokeh, e);
      const bell = Math.sin(u * Math.PI);
      radialBlur = bell * bell * 0.14;
      linearX = bell * bell * -0.055;
    } else {
      pos = s3Pos;
      target = s3Target;
      fov = s3Fov;
      focusDist = s3FocusDist;
      focusRange = s3FocusRange;
      bokeh = s3Bokeh;
    }

    return { pos, target, fov, focusDist, focusRange, bokeh, radialBlur, linearX, linearY };
  }

  // ============================================================================
  // 12. Deterministic Frame Update Function
  // ============================================================================
  function updateScene(t) {
    // 1. Caption update
    let capText = "";
    for (const c of CAPTIONS) {
      if (t >= c.start && t < c.end) {
        capText = c.text;
        break;
      }
    }
    if (!capText) capText = CAPTIONS[CAPTIONS.length - 1].text;
    captionEl.textContent = capText;

    // 2. Camera & DOF & Motion Blur
    const cam = getCameraState(t);
    camera.position.copy(cam.pos);
    camera.fov = cam.fov;
    camera.updateProjectionMatrix();
    camera.lookAt(cam.target);

    dofEffect.cocMaterial.uniforms.focusDistance.value =
      (cam.focusDist - camera.near) / (camera.far - camera.near);
    dofEffect.cocMaterial.uniforms.focalLength.value =
      cam.focusRange / (camera.far - camera.near);
    dofEffect.bokehScale = cam.bokeh;
    motionBlurEffect.setBlur(cam.radialBlur, cam.linearX, cam.linearY);

    // 3. Router Core Animation
    routerCore.rotation.y = t * 1.65;
    routerCore.rotation.x = Math.sin(t * 2.1) * 0.35;
    routerCore.position.y = 1.45 + Math.sin(t * 3.2) * 0.035;
    ring1.rotation.x = Math.PI * 0.35 + t * 1.4;
    ring1.rotation.y = t * 0.9;
    ring2.rotation.y = -t * 1.8;
    ring2.rotation.z = Math.PI * 0.25 + t * 0.7;
    coreMat.emissiveIntensity = 2.0 + 0.55 * Math.sin(t * 6.0);

    // 4. Articulated Person Animation + Deterministic Bone Pose
    if (personAction) {
      mixer.setTime((t * 0.38) % 2.5);
    }
    // Turn body gently toward monoliths in Station 2/3
    const lookBack = smoothstep(2.4, 3.2, t);
    person.rotation.y = THREE.MathUtils.lerp(0.78, 2.35, lookBack);
    if (headBone) {
      headBone.rotation.y = Math.sin(t * 1.2) * 0.12;
      headBone.rotation.x = THREE.MathUtils.lerp(0.05, -0.18, smoothstep(2.8, 3.8, t));
    }

    // 5. Expert Monoliths State (All gently lit in Station 1/2 -> ONLY 1 active in Station 3!)
    const selectivePhase = smoothstep(5.15, 5.75, t);
    const pulseProgress = clamp01((t - 5.15) / 0.48);

    // Data pulse traveling from Router Core to Hero Monolith #10
    if (t >= 5.15 && t <= 5.72) {
      dataPulse.visible = true;
      const p0 = new THREE.Vector3(0, 0.15, 0);
      const p1 = new THREE.Vector3(heroPod.px, 0.15, heroPod.pz);
      dataPulse.position.lerpVectors(p0, p1, easeOutCubic(pulseProgress));
      dataPulse.scale.setScalar(1.0 + 0.35 * Math.sin(pulseProgress * Math.PI));
    } else {
      dataPulse.visible = false;
    }

    for (let i = 0; i < NUM_EXPERTS; i++) {
      const ex = experts[i];
      const isHero = i === HERO_INDEX;

      if (isHero) {
        const heroIgnite = smoothstep(5.45, 5.95, t);
        const r = THREE.MathUtils.lerp(0.22, 1.0, heroIgnite);
        const g = THREE.MathUtils.lerp(0.75, 0.62, heroIgnite);
        const b = THREE.MathUtils.lerp(0.98, 0.12, heroIgnite);
        ex.bladeMat.emissive.setRGB(r, g, b);
        ex.bladeMat.color.setRGB(r, g, b);
        ex.bladeMat.emissiveIntensity =
          0.85 + heroIgnite * (2.65 + 0.35 * Math.sin(t * 10.0));
        ex.conduitMat.emissive.setRGB(r, g, b);
        ex.conduitMat.emissiveIntensity = 0.35 + heroIgnite * 2.8;
        heroLight.intensity = heroIgnite * 5.5;
      } else {
        // Dormant pods dim cleanly to dark smoked slate when selectivePhase activates
        const dim = 1.0 - selectivePhase * 0.97;
        const wave = 0.55 + 0.25 * Math.sin(t * 2.5 + i * 0.45);
        ex.frameMat.color.setRGB(
          THREE.MathUtils.lerp(0.16, 0.84, dim),
          THREE.MathUtils.lerp(0.19, 0.87, dim),
          THREE.MathUtils.lerp(0.24, 0.90, dim)
        );
        ex.bladeMat.emissive.setRGB(0.2, 0.68, 0.95);
        ex.bladeMat.color.setRGB(
          THREE.MathUtils.lerp(0.08, 0.3, dim),
          THREE.MathUtils.lerp(0.10, 0.72, dim),
          THREE.MathUtils.lerp(0.14, 0.95, dim)
        );
        ex.bladeMat.emissiveIntensity = wave * dim;
        ex.conduitMat.emissiveIntensity = 0.22 * dim;
      }
    }

    // 6. 3D World-Space Measurement Arc & "1,1 TRILHÃO" Counter (Station 2)
    const wideVis = smoothstep(2.75, 3.05, t) * (1.0 - smoothstep(4.95, 5.18, t));
    measureLineMat.opacity = wideVis * 0.92;
    counterWide.mat.opacity = wideVis;
    counterWide.mesh.lookAt(camera.position);

    if (wideVis > 0.01) {
      const countT = easeOutCubic(clamp01((t - 2.9) / 1.35));
      const val = (1.1 * countT).toFixed(1).replace(".", ",");
      const ctx = counterWide.ctx;
      ctx.clearRect(0, 0, 1280, 400);
      ctx.shadowColor = "rgba(80, 210, 255, 0.75)";
      ctx.shadowBlur = 22;
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "300 156px Inter, Segoe UI, Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`${val} TRILHÃO`, 640, 165);
      ctx.shadowBlur = 12;
      ctx.fillStyle = "#B8EEFF";
      ctx.font = "600 54px Inter, Segoe UI, Arial, sans-serif";
      ctx.fillText("DE PARÂMETROS  •  20 ESPECIALISTAS", 640, 295);
      counterWide.tex.needsUpdate = true;
    }

    // 7. 3D World-Space Hero Callout & "5% ATIVO / 55 BILHÕES" Counter (Station 3)
    const heroVis = smoothstep(5.5, 5.85, t);
    calloutMat.opacity = heroVis * 0.92;
    counterHero.mat.opacity = heroVis;
    counterHero.mesh.lookAt(camera.position);

    if (heroVis > 0.01) {
      const cT = easeOutCubic(clamp01((t - 5.55) / 0.85));
      const pct = Math.round(5 * cT);
      const bil = Math.round(55 * cT);
      const ctx = counterHero.ctx;
      ctx.clearRect(0, 0, 1024, 420);
      ctx.shadowColor = "rgba(255, 165, 40, 0.85)";
      ctx.shadowBlur = 22;
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "300 164px Inter, Segoe UI, Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`${pct}% ATIVO`, 512, 155);
      ctx.shadowColor = "rgba(90, 215, 255, 0.75)";
      ctx.shadowBlur = 12;
      ctx.fillStyle = "#FFE0A8";
      ctx.font = "600 62px Inter, Segoe UI, Arial, sans-serif";
      ctx.fillText(`${bil} BILHÕES POR PALAVRA`, 512, 305);
      counterHero.tex.needsUpdate = true;
    }
  }

  // Expose deterministic frame renderer for Playwright capture
  window.__ERGO_READY__ = false;
  window.renderFrame = (frameIndex) => {
    const t = frameIndex / FPS;
    updateScene(t);
    composer.render(1 / FPS);
    return true;
  };

  // Render initial frame 0
  window.renderFrame(0);
  window.__ERGO_READY__ = true;

  // Interactive preview loop when opened normally in browser (disabled during headless capture)
  if (!window.__CAPTURE_MODE__) {
    let f = 0;
    function previewLoop() {
      window.renderFrame(f % TOTAL_FRAMES);
      f++;
      requestAnimationFrame(previewLoop);
    }
    requestAnimationFrame(previewLoop);
  }
}

init().catch((err) => {
  console.error("INIT ERROR:", err);
  window.__ERGO_ERROR__ = String(err);
});
