import * as THREE from "three";
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader.js";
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
} from "postprocessing";

const WIDTH = 540;
const HEIGHT = 960;
const FPS = 30;
const TOTAL_FRAMES = 60; // exact 2.0s

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const smoothstep = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const easeInOutCubic = (t) => { t = clamp01(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };

function mulberry32(seed) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pad2(n) { return String(n).padStart(2, "0"); }

// Procedural brushed-metal micro-bump + roughness canvas texture
function createBrushedMetalTex() {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 512;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#888888";
  ctx.fillRect(0, 0, 512, 512);
  const rand = mulberry32(101);
  for (let y = 0; y < 512; y++) {
    const v = Math.floor(110 + rand() * 48);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(0, y, 512, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

// High-detail machined Amazon Ergo Router Core (bolts, heatsinks, glass, gyro, LEDs, braided cables)
function buildDetailedRouterCore(brushedTex) {
  const g = new THREE.Group();

  const titanium = new THREE.MeshStandardMaterial({
    color: 0xd0d8e2, metalness: 0.90, roughness: 0.24, roughnessMap: brushedTex, bumpMap: brushedTex, bumpScale: 0.008,
  });
  const darkSlate = new THREE.MeshStandardMaterial({
    color: 0x1b212b, metalness: 0.84, roughness: 0.32, roughnessMap: brushedTex,
  });
  const copperAccent = new THREE.MeshStandardMaterial({
    color: 0xd98a36, metalness: 0.92, roughness: 0.22,
  });
  const glassOptic = new THREE.MeshPhysicalMaterial({
    color: 0xeaf7ff, metalness: 0.0, roughness: 0.04, transmission: 0.88, thickness: 0.35, ior: 1.52,
    clearcoat: 1.0, clearcoatRoughness: 0.04, transparent: true,
  });
  const amberEmissive = new THREE.MeshStandardMaterial({
    color: 0xffaa33, emissive: 0xff8c00, emissiveIntensity: 2.6, roughness: 0.15,
  });
  const cyanEmissive = new THREE.MeshStandardMaterial({
    color: 0x38e8ff, emissive: 0x22d3ee, emissiveIntensity: 2.2, roughness: 0.15,
  });

  const sh = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };

  // Tiered beveled architectural base
  g.add(sh(new THREE.Mesh(new THREE.CylinderGeometry(0.92, 1.04, 0.08, 48), darkSlate)).translateY(0.04));
  g.add(sh(new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.84, 0.07, 48), titanium)).translateY(0.115));

  // Recessed glowing base status ring
  const baseRing = new THREE.Mesh(new THREE.TorusGeometry(0.79, 0.012, 12, 64), cyanEmissive);
  baseRing.rotation.x = Math.PI / 2;
  baseRing.position.y = 0.155;
  g.add(baseRing);

  // 12 Machined Hex Bolts around base perimeter
  const boltGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.025, 6);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const bolt = sh(new THREE.Mesh(boltGeo, copperAccent));
    bolt.position.set(Math.cos(a) * 0.86, 0.09, Math.sin(a) * 0.86);
    g.add(bolt);
  }

  // Central pedestal column + 16 vertical cooling heatsink fins
  g.add(sh(new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.40, 0.78, 36), darkSlate)).translateY(0.54));
  const finGeo = new THREE.BoxGeometry(0.022, 0.66, 0.11);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const fin = sh(new THREE.Mesh(finGeo, titanium));
    fin.position.set(Math.cos(a) * 0.37, 0.54, Math.sin(a) * 0.37);
    fin.rotation.y = -a + Math.PI / 2;
    g.add(fin);
  }

  // Upper machined collar with amber LED ring
  g.add(sh(new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.38, 0.11, 48), titanium)).translateY(0.98));
  const collarLed = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.014, 12, 48), amberEmissive);
  collarLed.rotation.x = Math.PI / 2;
  collarLed.position.y = 1.04;
  g.add(collarLed);

  // 4 Vertical structural titanium struts holding the optical glass chamber
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const strut = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.76, 12), titanium));
    strut.position.set(Math.cos(a) * 0.43, 1.42, Math.sin(a) * 0.43);
    g.add(strut);
  }

  // Optical glass chamber
  const chamber = new THREE.Mesh(new THREE.CylinderGeometry(0.40, 0.40, 0.72, 40), glassOptic);
  chamber.position.y = 1.42;
  g.add(chamber);

  // Top precision cap + mini telemetry antenna ring
  g.add(sh(new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.45, 0.08, 48), titanium)).translateY(1.82));
  g.add(sh(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.05, 36), darkSlate)).translateY(1.885));

  // Inner multi-layered Gyroscopic Neural Core
  const corePivot = new THREE.Group();
  corePivot.position.y = 1.42;
  g.add(corePivot);

  const innerCrystal = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 1), amberEmissive);
  corePivot.add(innerCrystal);
  const cage = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.21, 0),
    new THREE.MeshStandardMaterial({ color: 0xe6f6ff, metalness: 0.95, roughness: 0.15, wireframe: true })
  );
  corePivot.add(cage);
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.013, 14, 48), cyanEmissive);
  corePivot.add(ring1);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.010, 14, 48), amberEmissive);
  corePivot.add(ring2);

  // Floating micro-data particles orbiting inside the glass chamber
  const pCount = 28;
  const pGeo = new THREE.SphereGeometry(0.012, 8, 8);
  const particles = [];
  const rand = mulberry32(77);
  for (let i = 0; i < pCount; i++) {
    const pm = new THREE.Mesh(pGeo, i % 2 === 0 ? cyanEmissive : amberEmissive);
    const r = 0.22 + rand() * 0.12;
    const ang = rand() * Math.PI * 2;
    const y = (rand() - 0.5) * 0.45;
    pm.position.set(Math.cos(ang) * r, y, Math.sin(ang) * r);
    corePivot.add(pm);
    particles.push({ pm, r, ang, y, spd: 1.2 + rand() * 2.0 });
  }

  const coreLight = new THREE.PointLight(0xffa030, 3.2, 6.0);
  coreLight.position.set(0, 1.42, 0);
  g.add(coreLight);

  return { group: g, corePivot, innerCrystal, cage, ring1, ring2, particles };
}

// High-detail Expert Server Rack Monolith (recessed server blades, cooling louvers, LEDs, glass door)
function buildDetailedMonolith(brushedTex, isHero) {
  const pod = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({
    color: isHero ? 0xe0e6ee : 0x3b4452,
    metalness: 0.88,
    roughness: 0.26,
    roughnessMap: brushedTex,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x161b22, metalness: 0.82, roughness: 0.36 });
  const sh = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };

  // Heavy concrete/titanium plinth
  pod.add(sh(new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.20, 0.82), darkMat)).translateY(0.10));
  pod.add(sh(new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.08, 0.74), frameMat)).translateY(0.24));

  // Beveled outer chassis columns + top hood
  pod.add(sh(new THREE.Mesh(new THREE.BoxGeometry(0.11, 4.15, 0.64), frameMat)).translateX(-0.44).translateY(2.35));
  pod.add(sh(new THREE.Mesh(new THREE.BoxGeometry(0.11, 4.15, 0.64), frameMat)).translateX(0.44).translateY(2.35));
  pod.add(sh(new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.18, 0.68), frameMat)).translateY(4.48));
  pod.add(sh(new THREE.Mesh(new THREE.BoxGeometry(0.76, 4.05, 0.32), darkMat)).translateZ(-0.12).translateY(2.32));

  // 10 Detailed Server Compute Blades + micro status LEDs
  const bladeMat = new THREE.MeshStandardMaterial({
    color: isHero ? 0xffaa33 : 0x263240,
    emissive: isHero ? 0xff8c1a : 0x1e6088,
    emissiveIntensity: isHero ? 2.4 : 0.25,
    metalness: 0.45,
    roughness: 0.22,
  });
  const ledMat = new THREE.MeshStandardMaterial({
    color: isHero ? 0x38e8ff : 0x226688,
    emissive: isHero ? 0x38e8ff : 0x185577,
    emissiveIntensity: isHero ? 2.8 : 0.4,
  });

  for (let b = 0; b < 10; b++) {
    const by = 0.56 + b * 0.37;
    // Recessed server tray
    pod.add(sh(new THREE.Mesh(new THREE.BoxGeometry(0.70, 0.22, 0.36), darkMat)).translateY(by).translateZ(0.06));
    // Glowing optical core strip inside tray
    pod.add(new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.08, 0.04), bladeMat).translateY(by).translateZ(0.24));
    // Micro status LED dot on right edge of each blade
    pod.add(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.04), ledMat).translateX(0.30).translateY(by).translateZ(0.25));
  }

  // Clear smoked glass front door
  const doorGlass = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 4.08, 0.03),
    new THREE.MeshPhysicalMaterial({
      color: isHero ? 0xfff4e0 : 0xa0b8cc,
      roughness: 0.06,
      transmission: 0.78,
      ior: 1.5,
      clearcoat: 1.0,
      transparent: true,
    })
  );
  doorGlass.position.set(0, 2.34, 0.29);
  pod.add(doorGlass);

  return pod;
}

// 18,000+ Instanced 3D Swaying Grass Blades around LIA & Router Core!
function buildInstanced3DGrass(count = 18000) {
  // Single tapering 3D grass blade geometry (3 segments curved)
  const bladeGeo = new THREE.BufferGeometry();
  const verts = new Float32Array([
    -0.018, 0.0, 0.0,   0.018, 0.0, 0.0,   -0.012, 0.09, 0.01,
     0.018, 0.0, 0.0,   0.012, 0.09, 0.01, -0.012, 0.09, 0.01,
    -0.012, 0.09, 0.01, 0.012, 0.09, 0.01,  0.000, 0.21, 0.045,
  ]);
  const cols = new Float32Array([
    0.16, 0.35, 0.13,   0.16, 0.35, 0.13,   0.36, 0.62, 0.25,
    0.16, 0.35, 0.13,   0.36, 0.62, 0.25,   0.36, 0.62, 0.25,
    0.36, 0.62, 0.25,   0.36, 0.62, 0.25,   0.52, 0.78, 0.36,
  ]);
  bladeGeo.setAttribute("position", new THREE.BufferAttribute(verts, 3));
  bladeGeo.setAttribute("color", new THREE.BufferAttribute(cols, 3));
  bladeGeo.computeVertexNormals();

  const bladeMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.72,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.InstancedMesh(bladeGeo, bladeMat, count);
  mesh.receiveShadow = true;
  mesh.castShadow = false;

  const dummy = new THREE.Object3D();
  const rand = mulberry32(2026);
  let idx = 0;
  for (let i = 0; i < count; i++) {
    // Concentrate dense 3D grass blades within 14m radius around LIA & Router
    const r = Math.sqrt(rand()) * 14.5;
    const theta = rand() * Math.PI * 2;
    const x = Math.cos(theta) * r;
    const z = Math.sin(theta) * r;
    // Skip right under the Router base pad (r < 0.95 around x=0.55, z=0)
    if (Math.hypot(x - 0.55, z) < 1.02) continue;

    dummy.position.set(x, 0.0, z);
    dummy.rotation.set((rand() - 0.5) * 0.25, rand() * Math.PI * 2, (rand() - 0.5) * 0.25);
    const s = 0.65 + rand() * 0.95;
    dummy.scale.set(s, s * (0.75 + rand() * 0.6), s);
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
  scene.fog = new THREE.FogExp2("#9EB6C0", 0.0065);
  const camera = new THREE.PerspectiveCamera(40, WIDTH / HEIGHT, 0.1, 220);

  // 4K Poly Haven Sky HDRI
  const hdr = await new RGBELoader().loadAsync("/assets/sky_4k.hdr");
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  scene.environment = hdr;
  scene.background = hdr;
  scene.backgroundIntensity = 0.78;
  scene.environmentIntensity = 0.90;

  // Aligned High-Res Directional Sun (4096x4096 soft shadow)
  const sunLight = new THREE.DirectionalLight(0xfff4e0, 3.4);
  sunLight.position.set(14, 24, 16);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(4096, 4096);
  const d = 16;
  sunLight.shadow.camera.left = -d; sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d; sunLight.shadow.camera.bottom = -d;
  sunLight.shadow.bias = -0.00035;
  sunLight.shadow.normalBias = 0.02;
  scene.add(sunLight);
  scene.add(new THREE.HemisphereLight(0x8ec4de, 0x2c6025, 0.35));

  // PBR Grass Ground + 18,000 Real 3D Grass Blades!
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
  const groundGeo = new THREE.PlaneGeometry(160, 160, 80, 80);
  groundGeo.rotateX(-Math.PI / 2);
  groundGeo.setAttribute("uv2", groundGeo.attributes.uv);
  const ground = new THREE.Mesh(
    groundGeo,
    new THREE.MeshStandardMaterial({
      color: 0x6ba054, map: grassDiff, normalMap: grassNor, aoMap: grassArm, roughnessMap: grassArm, roughness: 0.94,
    })
  );
  ground.receiveShadow = true;
  scene.add(ground);

  const grass3D = buildInstanced3DGrass(18000);
  scene.add(grass3D);

  // High-Detail Amazon Ergo Router Core
  const brushedTex = createBrushedMetalTex();
  const router = buildDetailedRouterCore(brushedTex);
  router.group.position.set(0.62, 0.0, 0.0);
  scene.add(router.group);

  // Braided Glowing Optical Fiber Cables radiating from Router Core to Monoliths
  const podR = 9.8;
  for (let i = 0; i < 12; i++) {
    const a = -Math.PI * 0.84 + (i / 11) * (Math.PI * 0.68);
    const px = Math.cos(a) * podR;
    const pz = Math.sin(a) * podR - 1.2;
    const isHero = i === 5;
    const pod = buildDetailedMonolith(brushedTex, isHero);
    pod.position.set(px, 0, pz);
    pod.lookAt(0.62, 0, 0);
    scene.add(pod);

    // Curved 3D optical cable along the grass
    const cCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.62 + Math.cos(a) * 0.95, 0.08, Math.sin(a) * 0.95),
      new THREE.Vector3(0.62 + Math.cos(a) * 3.5, 0.03, Math.sin(a) * 3.5),
      new THREE.Vector3(px, 0.08, pz),
    ]);
    const cable = new THREE.Mesh(
      new THREE.TubeGeometry(cCurve, 24, isHero ? 0.038 : 0.026, 8, false),
      new THREE.MeshStandardMaterial({
        color: isHero ? 0xffaa33 : 0x1e2834,
        emissive: isHero ? 0xff8c00 : 0x165577,
        emissiveIntensity: isHero ? 2.4 : 0.3,
        metalness: 0.6,
        roughness: 0.25,
      })
    );
    cable.castShadow = true;
    cable.receiveShadow = true;
    scene.add(cable);
  }

  // ==========================================================================
  // CAMERA-ANGLE-LOCKED 360° 2.5D LIA (EXACT ORIGINAL ART + REAL 3D SHADOW!)
  // ==========================================================================
  const SPIN_COUNT = 94;
  const spinTextures = new Array(SPIN_COUNT);
  const loadBatch = async () => {
    const promises = [];
    for (let i = 1; i <= SPIN_COUNT; i++) {
      promises.push(
        texLoader.loadAsync(`/lia-seq/spin/f_${pad2(i)}.png`).then((tx) => {
          tx.colorSpace = THREE.SRGBColorSpace;
          tx.anisotropy = 8;
          spinTextures[i - 1] = tx;
        })
      );
    }
    await Promise.all(promises);
  };
  await loadBatch();

  const liaH = 1.82;
  const liaW = liaH * (574 / 780);
  const liaPos = new THREE.Vector3(-0.68, liaH * 0.5 + 0.01, 0.42);

  // Use MeshStandardMaterial with subtle emissive + real alphaTest so sunlight & shadows interact naturally!
  const liaMat = new THREE.MeshStandardMaterial({
    map: spinTextures[0],
    emissiveMap: spinTextures[0],
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.62, // Preserves exact crisp original colors while letting 3D sunlight shade her!
    roughness: 0.58,
    metalness: 0.02,
    transparent: false,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
  });

  // Real alpha-cutout depth material so LIA's EXACT silhouette casts a real 3D shadow on the grass!
  const liaDepthMat = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map: spinTextures[0],
    alphaTest: 0.42,
  });

  const liaMesh = new THREE.Mesh(new THREE.PlaneGeometry(liaW, liaH), liaMat);
  liaMesh.position.copy(liaPos);
  liaMesh.castShadow = true;
  liaMesh.receiveShadow = false;
  liaMesh.customDepthMaterial = liaDepthMat;
  scene.add(liaMesh);

  // Post-processing: HDR HalfFloat + 4x MSAA + Cinematic DOF + Subtle Bloom + ACES + Vignette + Film Grain
  const composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: 4 });
  composer.addPass(new RenderPass(scene, camera));

  const dofEffect = new DepthOfFieldEffect(camera, {
    worldFocusDistance: 3.4,
    worldFocusRange: 1.8,
    bokehScale: 3.2,
    resolutionScale: 0.75,
  });

  const noiseEffect = new NoiseEffect({ premultiply: true });
  noiseEffect.blendMode.opacity.value = 0.028;

  composer.addPass(new EffectPass(
    camera,
    dofEffect,
    new BloomEffect({ mipmapBlur: true, luminanceThreshold: 0.94, intensity: 0.34 }),
    new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC }),
    new VignetteEffect({ offset: 0.36, darkness: 0.30 }),
    noiseEffect
  ));

  const captionEl = document.getElementById("caption-text");

  window.__ERGO_READY__ = false;
  window.renderFrame = (f) => {
    const t = f / FPS;
    const u = easeInOutCubic(t / 2.0);

    captionEl.textContent = t < 1.0 ? "LIA em 2.5D + 3D" : "Detalhe Realista";

    // Dramatic 140-degree 3D camera orbit around LIA + Detailed Router Core!
    const pivot = new THREE.Vector3(-0.08, 1.05, 0.22);
    const orbitAngle = THREE.MathUtils.lerp(-0.95, 1.45, u); // ~138 degrees smooth 3D orbit!
    const orbitRadius = THREE.MathUtils.lerp(3.85, 3.05, u);
    const camY = THREE.MathUtils.lerp(1.48, 1.26, u);

    camera.position.set(
      pivot.x + Math.sin(orbitAngle) * orbitRadius,
      camY,
      pivot.z + Math.cos(orbitAngle) * orbitRadius
    );
    camera.lookAt(pivot);

    // Lock DOF right onto LIA + Router Core so background monoliths & foreground grass blades have creamy bokeh!
    const focusDist = camera.position.distanceTo(liaPos);
    dofEffect.cocMaterial.uniforms.focusDistance.value = (focusDist - camera.near) / (camera.far - camera.near);
    dofEffect.cocMaterial.uniforms.focalLength.value = 2.0 / (camera.far - camera.near);

    // =========================================================================
    // CAMERA-ANGLE-LOCKED 360° 2.5D TURNTABLE MAPPING!
    // LIA faces +Z in world space; as camera orbits by azimuth, pick the exact spin frame!
    // =========================================================================
    const dx = camera.position.x - liaPos.x;
    const dz = camera.position.z - liaPos.z;
    // Keep plane facing camera horizontally so zero skew/flat edge!
    liaMesh.rotation.y = Math.atan2(dx, dz);

    // Compute relative azimuth (0 = front, +PI/2 = right profile, PI = back, -PI/2 = left profile)
    const camAzimuth = Math.atan2(dx, dz);
    // In spin sequence: f_01 is ~-25 deg (front-right 3/4), increasing frames rotate LIA clockwise (camera sees right -> back -> left -> front)
    const normAngle = (((-camAzimuth + 0.35) / (Math.PI * 2)) % 1 + 1) % 1;
    const spinIdx = Math.floor(normAngle * SPIN_COUNT) % SPIN_COUNT;
    const tex = spinTextures[spinIdx];
    liaMat.map = tex;
    liaMat.emissiveMap = tex;
    liaDepthMat.map = tex;

    // Animate detailed Router Core gyro & micro-particles
    router.innerCrystal.rotation.y = t * 2.2;
    router.innerCrystal.rotation.x = t * 1.4;
    router.cage.rotation.y = -t * 1.5;
    router.ring1.rotation.x = 0.7 + t * 2.0;
    router.ring1.rotation.y = t * 1.1;
    router.ring2.rotation.y = -t * 2.4;
    router.ring2.rotation.z = 0.5 + t * 1.3;
    for (const p of router.particles) {
      const a = p.ang + t * p.spd;
      p.pm.position.set(Math.cos(a) * p.r, p.y + Math.sin(t * 3 + p.ang) * 0.04, Math.sin(a) * p.r);
    }

    composer.render(1 / FPS);
    return true;
  };

  window.renderFrame(0);
  window.__ERGO_READY__ = true;
}

init().catch((err) => { window.__ERGO_ERROR__ = String(err); });
