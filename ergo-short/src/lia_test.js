import * as THREE from "three";
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader.js";
import { createLia3D } from "./lia3d.js";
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

const WIDTH = 360;
const HEIGHT = 640;
const FPS = 30;
const TOTAL_FRAMES = 120; // exact 4.0s

const motionBlurFragment = /* glsl */ `
uniform float uRadialStrength;
void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  if (uRadialStrength < 0.0005) { outputColor = inputColor; return; }
  vec2 velocity = (uv - vec2(0.5)) * uRadialStrength;
  vec4 acc = vec4(0.0);
  const int SAMPLES = 10;
  for (int i = 0; i < SAMPLES; i++) {
    float t = (float(i) / float(SAMPLES - 1)) - 0.5;
    acc += texture2D(inputBuffer, clamp(uv + velocity * t, vec2(0.001), vec2(0.999)));
  }
  outputColor = acc / float(SAMPLES);
}
`;
class RadialBlurEffect extends Effect {
  constructor() {
    super("RadialBlurEffect", motionBlurFragment, {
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

const CAPTIONS = [
  { start: 0.0, end: 0.9, text: "Olha o Ergo" },
  { start: 0.9, end: 1.75, text: "da Amazon" },
  { start: 1.75, end: 2.65, text: "De 1 trilhão" },
  { start: 2.65, end: 4.1, text: "ativa só 5%" },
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

function pad2(n) { return String(n).padStart(2, "0"); }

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

  // HDRI Sky
  const hdr = await new RGBELoader().loadAsync("/assets/sky_4k.hdr");
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  scene.environment = hdr;
  scene.background = hdr;
  scene.backgroundIntensity = 0.78;
  scene.environmentIntensity = 0.85;

  const sunLight = new THREE.DirectionalLight(0xfff5e4, 3.2);
  sunLight.position.set(16, 26, 18);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  const d = 18;
  sunLight.shadow.camera.left = -d; sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d; sunLight.shadow.camera.bottom = -d;
  sunLight.shadow.bias = -0.0004;
  scene.add(sunLight);
  scene.add(new THREE.HemisphereLight(0x8ec4de, 0x2c6025, 0.36));

  // PBR Grass Ground
  const texLoader = new THREE.TextureLoader();
  const [grassDiff, grassNor, grassArm] = await Promise.all([
    texLoader.loadAsync("/assets/grass_diff.jpg"),
    texLoader.loadAsync("/assets/grass_nor.jpg"),
    texLoader.loadAsync("/assets/grass_arm.jpg"),
  ]);
  grassDiff.colorSpace = THREE.SRGBColorSpace;
  for (const tx of [grassDiff, grassNor, grassArm]) {
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
    tx.repeat.set(32, 32);
  }
  const groundGeo = new THREE.PlaneGeometry(140, 140, 64, 64);
  groundGeo.rotateX(-Math.PI / 2);
  groundGeo.setAttribute("uv2", groundGeo.attributes.uv);
  const ground = new THREE.Mesh(
    groundGeo,
    new THREE.MeshStandardMaterial({
      color: 0x76a762, map: grassDiff, normalMap: grassNor,
      aoMap: grassArm, roughnessMap: grassArm, roughness: 0.92,
    })
  );
  ground.receiveShadow = true;
  scene.add(ground);

  // Router Core
  const brushed = new THREE.MeshStandardMaterial({ color: 0xd8dee6, metalness: 0.86, roughness: 0.25 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e2530, metalness: 0.8, roughness: 0.34 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xeaf6ff, roughness: 0.08, transmission: 0.82, thickness: 0.35, ior: 1.48, transparent: true,
  });

  const routerGroup = new THREE.Group();
  routerGroup.position.set(0.45, 0, 0.0);
  scene.add(routerGroup);

  const basePad = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.96, 0.14, 32), darkMat);
  basePad.position.y = 0.07; basePad.receiveShadow = true; routerGroup.add(basePad);
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.38, 0.82, 28), brushed);
  ped.position.y = 0.54; ped.castShadow = true; routerGroup.add(ped);
  const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.40, 0.40, 0.68, 28), glassMat);
  dome.position.y = 1.32; routerGroup.add(dome);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.07, 28), brushed);
  cap.position.y = 1.68; routerGroup.add(cap);

  const coreMat = new THREE.MeshStandardMaterial({ color: 0xffa733, emissive: 0xff8800, emissiveIntensity: 2.3, roughness: 0.15 });
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.19, 1), coreMat);
  core.position.y = 1.32; routerGroup.add(core);
  const ringMat = new THREE.MeshStandardMaterial({ color: 0x38d9ff, emissive: 0x22ccff, emissiveIntensity: 1.8 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.015, 12, 36), ringMat);
  ring.position.y = 1.32; routerGroup.add(ring);

  // 20 Expert Monoliths (Hero #9 in center)
  const experts = [];
  const HERO = 9;
  const podR = 10.2;
  for (let i = 0; i < 20; i++) {
    const a = -Math.PI * 0.9 + (i / 19) * (Math.PI * 0.8);
    const px = Math.cos(a) * podR;
    const pz = Math.sin(a) * podR - 1.0;
    const pod = new THREE.Group();
    pod.position.set(px, 0, pz);
    pod.lookAt(0, 0, 0.5);
    scene.add(pod);

    const fMat = brushed.clone();
    const lp = new THREE.Mesh(new THREE.BoxGeometry(0.1, 4.0, 0.52), fMat);
    lp.position.set(-0.38, 2.0, 0); lp.castShadow = true; pod.add(lp);
    const rp = new THREE.Mesh(new THREE.BoxGeometry(0.1, 4.0, 0.52), fMat);
    rp.position.set(0.38, 2.0, 0); rp.castShadow = true; pod.add(rp);
    const topB = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.15, 0.56), fMat);
    topB.position.set(0, 4.08, 0); pod.add(topB);
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.64, 3.8, 0.2), darkMat);
    spine.position.set(0, 2.0, -0.14); pod.add(spine);

    const bMat = new THREE.MeshStandardMaterial({ color: 0x4cc9ff, emissive: 0x38bdf8, emissiveIntensity: 0.7 });
    for (let b = 0; b < 7; b++) {
      const bl = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.16, 0.24), bMat);
      bl.position.set(0, 0.55 + b * 0.48, 0.02);
      pod.add(bl);
    }
    experts.push({ pod, fMat, bMat, px, pz });
  }

  // ============================================================================
  // TRUE VOLUMETRIC 3D LIA (built with Three.js physical geometry & shadows!)
  // ============================================================================
  const lia = createLia3D();
  lia.group.position.set(-0.82, 0.0, 0.62);
  lia.group.scale.setScalar(1.08);
  scene.add(lia.group);

  const heroPod = experts[HERO];
  const heroLaserTarget = new THREE.Vector3(heroPod.px, 2.35, heroPod.pz + 0.35);

  // 3D World-space counter above active monolith
  const counter3D = createWorldTextPlane(9.5, 3.1, 1024, 340);
  counter3D.mesh.position.set(0, 6.6, -9.8);
  scene.add(counter3D.mesh);

  // Post-processing
  const composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: 4 });
  composer.addPass(new RenderPass(scene, camera));
  const radialBlur = new RadialBlurEffect();
  composer.addPass(new EffectPass(
    camera,
    radialBlur,
    new BloomEffect({ mipmapBlur: true, luminanceThreshold: 0.94, intensity: 0.32 }),
    new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC }),
    new VignetteEffect({ offset: 0.38, darkness: 0.28 })
  ));

  window.__ERGO_READY__ = false;
  window.renderFrame = (f) => {
    const t = f / FPS;

    // Captions
    let cap = CAPTIONS[CAPTIONS.length - 1].text;
    for (const c of CAPTIONS) if (t >= c.start && t < c.end) { cap = c.text; break; }
    captionEl.textContent = cap;

    // Camera: Station 1 orbits noticeably in 3D around LIA + Router so her true 3D volume shines!
    const pushIn = easeOutCubic(t / 0.22);
    const s1d = clamp01((t - 0.2) / 1.65);
    const s1Pos = new THREE.Vector3(
      THREE.MathUtils.lerp(-1.95, 0.55, s1d),
      THREE.MathUtils.lerp(1.42, 1.32, s1d),
      THREE.MathUtils.lerp(4.45, 3.55, pushIn) - Math.sin(s1d * Math.PI) * 0.25
    );
    const s1Tgt = new THREE.Vector3(
      THREE.MathUtils.lerp(-0.48, -0.25, s1d),
      1.18,
      0.38
    );

    const s2d = clamp01((t - 2.15) / 1.85);
    const s2Pos = new THREE.Vector3(THREE.MathUtils.lerp(0.8, -1.2, s2d), THREE.MathUtils.lerp(4.2, 5.1, s2d), THREE.MathUtils.lerp(12.6, 14.0, s2d));
    const s2Tgt = new THREE.Vector3(0.0, 2.6, -4.5);

    if (t < 1.85) {
      camera.position.copy(s1Pos);
      camera.lookAt(s1Tgt);
      radialBlur.setStrength(t < 0.2 ? Math.sin((t / 0.2) * Math.PI) * 0.04 : 0);
    } else if (t < 2.15) {
      const u = (t - 1.85) / 0.3;
      const e = easeInOutCubic(u);
      camera.position.lerpVectors(s1Pos, s2Pos, e);
      camera.lookAt(s1Tgt.clone().lerp(s2Tgt, e));
      const b = Math.sin(u * Math.PI);
      radialBlur.setStrength(b * b * 0.16);
    } else {
      camera.position.copy(s2Pos);
      camera.lookAt(s2Tgt);
      radialBlur.setStrength(0);
    }

    // Rotate 3D LIA smoothly: faces front-right in Station 1 -> turns toward Hero Monolith in Station 2!
    const turnToMonolith = smoothstep(1.9, 2.4, t);
    lia.group.rotation.y = THREE.MathUtils.lerp(0.35, 2.55, turnToMonolith);
    const isSpeaking = t >= 0.08 && t <= 3.60;
    lia.update(t, isSpeaking, t >= 2.25 ? heroLaserTarget : null);

    // Router Core motion
    core.rotation.y = t * 1.8;
    ring.rotation.x = 0.8 + t * 1.5;
    ring.rotation.y = -t * 1.2;

    // Selective 5% Expert Activation in Station 2
    const sel = smoothstep(2.25, 2.85, t);
    for (let i = 0; i < 20; i++) {
      const ex = experts[i];
      if (i === HERO) {
        ex.bMat.emissive.setRGB(THREE.MathUtils.lerp(0.22, 1.0, sel), THREE.MathUtils.lerp(0.75, 0.62, sel), THREE.MathUtils.lerp(0.98, 0.12, sel));
        ex.bMat.emissiveIntensity = 0.8 + sel * 2.8;
      } else {
        const dim = 1.0 - sel * 0.95;
        ex.fMat.color.setRGB(THREE.MathUtils.lerp(0.16, 0.84, dim), THREE.MathUtils.lerp(0.19, 0.87, dim), THREE.MathUtils.lerp(0.24, 0.90, dim));
        ex.bMat.emissiveIntensity = 0.6 * dim;
      }
    }

    // 3D World Counter
    const vis = smoothstep(2.15, 2.45, t);
    counter3D.mat.opacity = vis;
    counter3D.mesh.lookAt(camera.position);
    if (vis > 0.01) {
      const p = Math.round(5 * easeOutCubic(clamp01((t - 2.3) / 0.85)));
      const ctx = counter3D.ctx;
      ctx.clearRect(0, 0, 1024, 340);
      ctx.shadowColor = "rgba(255, 165, 40, 0.85)";
      ctx.shadowBlur = 18;
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "300 148px Inter, Segoe UI, Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`${p}% ATIVO`, 512, 130);
      ctx.fillStyle = "#B8EEFF";
      ctx.font = "600 54px Inter, Segoe UI, Arial, sans-serif";
      ctx.fillText("55 BILHÕES DE 1,1 TRILHÃO", 512, 255);
      counter3D.tex.needsUpdate = true;
    }

    composer.render(1 / FPS);
    return true;
  };

  window.renderFrame(0);
  window.__ERGO_READY__ = true;
}

init().catch((err) => { window.__ERGO_ERROR__ = String(err); });
