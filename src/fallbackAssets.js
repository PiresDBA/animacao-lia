import * as THREE from "three";
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

async function assetExists(url) {
  try {
    const res = await fetch(url, { method: "HEAD" });
    const ct = res.headers.get("content-type") || "";
    return res.ok && !ct.includes("text/html");
  } catch {
    return false;
  }
}

function createProceduralSkyHDR() {
  const w = 256;
  const h = 128;
  const data = new Float32Array(w * h * 4);
  // Sun direction in upper front-left hemisphere
  const sunU = 0.68;
  const sunV = 0.74;

  for (let y = 0; y < h; y++) {
    const v = y / (h - 1); // 0 = bottom (nadir), 1 = top (zenith)
    for (let x = 0; x < w; x++) {
      const u = x / (w - 1);
      let r, g, b;

      if (v >= 0.48) {
        const skyT = Math.min(1, (v - 0.48) / 0.52);
        // Horizon haze -> sunlit cerulean zenith
        r = THREE.MathUtils.lerp(0.76, 0.24, Math.pow(skyT, 0.75));
        g = THREE.MathUtils.lerp(0.86, 0.55, Math.pow(skyT, 0.75));
        b = THREE.MathUtils.lerp(0.94, 0.88, Math.pow(skyT, 0.75));

        // Soft drifting clouds
        const c1 = Math.sin(u * Math.PI * 6 + v * 5) * Math.cos(u * Math.PI * 4 - v * 8);
        const c2 = Math.sin(u * Math.PI * 14 + 1.3) * Math.sin(v * Math.PI * 9);
        const cloudBand = Math.exp(-Math.pow((v - 0.64) / 0.14, 2));
        const cloud = Math.max(0, (c1 * 0.6 + c2 * 0.4 - 0.15) * cloudBand);
        r += cloud * 0.45;
        g += cloud * 0.46;
        b += cloud * 0.48;

        // Warm HDR sun disk & halo
        const du = Math.min(Math.abs(u - sunU), 1 - Math.abs(u - sunU)) * 2.0;
        const dv = v - sunV;
        const d2 = du * du + dv * dv;
        const halo = Math.exp(-d2 * 32) * 1.4;
        const disk = Math.exp(-d2 * 650) * 14.0;
        r += halo * 1.0 + disk * 1.1;
        g += halo * 0.92 + disk * 1.0;
        b += halo * 0.78 + disk * 0.85;
      } else {
        const gT = Math.min(1, (0.48 - v) / 0.48);
        r = THREE.MathUtils.lerp(0.55, 0.18, gT);
        g = THREE.MathUtils.lerp(0.66, 0.30, gT);
        b = THREE.MathUtils.lerp(0.58, 0.16, gT);
      }

      const idx = (y * w + x) * 4;
      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = 1.0;
    }
  }

  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.FloatType);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

const REMOTE_ASSETS = {
  hdr: "https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/2k/kloofendal_48d_partly_cloudy_puresky_2k.hdr",
  grass: [
    "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/leafy_grass/leafy_grass_diff_2k.jpg",
    "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/leafy_grass/leafy_grass_nor_gl_2k.jpg",
    "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/leafy_grass/leafy_grass_arm_2k.jpg",
  ],
  person: "https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/models/gltf/Michelle.glb",
  liaBaseCandidates: [
    "/lia-seq",
    "https://raw.githubusercontent.com/PiresDBA/animacao-lia/main/ergo-short/public/lia-seq",
    "https://raw.githubusercontent.com/PiresDBA/animacao-lia/main/public/lia-seq",
    "https://raw.githubusercontent.com/PiresDBA/animacao-lia/main/lia-seq",
  ],
};

export async function loadHdrOrFallback(url = "/assets/sky_4k.hdr") {
  const candidates = [url, REMOTE_ASSETS.hdr];
  for (const candidate of candidates) {
    if (await assetExists(candidate)) {
      try {
        const loader = new RGBELoader();
        loader.setCrossOrigin("anonymous");
        const hdr = await loader.loadAsync(candidate);
        hdr.mapping = THREE.EquirectangularReflectionMapping;
        return hdr;
      } catch {
        // Try next candidate
      }
    }
  }
  return createProceduralSkyHDR();
}

function createProceduralGrassTextures() {
  const size = 256;

  // Diffuse
  const cDiff = document.createElement("canvas");
  cDiff.width = size;
  cDiff.height = size;
  const ctxD = cDiff.getContext("2d");
  ctxD.fillStyle = "#5c8c42";
  ctxD.fillRect(0, 0, size, size);
  let s = 1337;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let i = 0; i < 3200; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const len = 4 + rnd() * 10;
    const ang = (rnd() - 0.5) * 0.9;
    const gVal = Math.floor(110 + rnd() * 65);
    const rVal = Math.floor(65 + rnd() * 45);
    const bVal = Math.floor(40 + rnd() * 28);
    ctxD.strokeStyle = `rgb(${rVal},${gVal},${bVal})`;
    ctxD.lineWidth = 1.2;
    ctxD.beginPath();
    ctxD.moveTo(x, y);
    ctxD.lineTo(x + Math.sin(ang) * len, y - Math.cos(ang) * len);
    ctxD.stroke();
  }
  const diff = new THREE.CanvasTexture(cDiff);
  diff.colorSpace = THREE.SRGBColorSpace;

  // Normal
  const cNor = document.createElement("canvas");
  cNor.width = size;
  cNor.height = size;
  const ctxN = cNor.getContext("2d");
  ctxN.fillStyle = "rgb(128,128,255)";
  ctxN.fillRect(0, 0, size, size);
  for (let i = 0; i < 1400; i++) {
    const nx = Math.floor(110 + rnd() * 36);
    const ny = Math.floor(110 + rnd() * 36);
    ctxN.fillStyle = `rgb(${nx},${ny},248)`;
    ctxN.fillRect(rnd() * size, rnd() * size, 3, 6);
  }
  const nor = new THREE.CanvasTexture(cNor);

  // ARM (R=AO, G=Roughness, B=Metalness)
  const cArm = document.createElement("canvas");
  cArm.width = size;
  cArm.height = size;
  const ctxA = cArm.getContext("2d");
  ctxA.fillStyle = "rgb(225,236,0)";
  ctxA.fillRect(0, 0, size, size);
  for (let i = 0; i < 1000; i++) {
    const ao = Math.floor(175 + rnd() * 65);
    const rough = Math.floor(215 + rnd() * 35);
    ctxA.fillStyle = `rgb(${ao},${rough},0)`;
    ctxA.fillRect(rnd() * size, rnd() * size, 4, 4);
  }
  const arm = new THREE.CanvasTexture(cArm);

  return [diff, nor, arm];
}

export async function loadGrassOrFallback(prefix = "/assets/grass") {
  const localUrls = ["diff", "nor", "arm"].map((k) => `${prefix}_${k}.jpg`);
  const sets = [localUrls, REMOTE_ASSETS.grass];
  const loader = new THREE.TextureLoader();
  loader.setCrossOrigin("anonymous");
  for (const urls of sets) {
    if (await assetExists(urls[0])) {
      try {
        return await Promise.all(urls.map((u) => loader.loadAsync(u)));
      } catch {
        // Try next set
      }
    }
  }
  return createProceduralGrassTextures();
}

function createProceduralPerson() {
  const root = new THREE.Group();
  root.name = "ProceduralPresenter";

  const shirtMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.65, metalness: 0.05 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.78, metalness: 0.05 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.55, metalness: 0.05 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xdca583, roughness: 0.55, metalness: 0.02 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x1e1815, roughness: 0.72, metalness: 0.05 });

  // Legs
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.68, 8, 12), pantsMat);
    leg.position.set(side * 0.11, 0.44, 0);
    root.add(leg);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.24), shoeMat);
    shoe.position.set(side * 0.11, 0.04, 0.04);
    root.add(shoe);
  }

  // Torso
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.40, 10, 16), shirtMat);
  torso.position.set(0, 1.08, 0);
  root.add(torso);

  // Neck + Head bones (compatible with bone search in main.js)
  const neck = new THREE.Group();
  neck.name = "mixamorigNeck";
  neck.isBone = true;
  neck.position.set(0, 1.40, 0);
  const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.10, 12), skinMat);
  neckMesh.position.y = 0.04;
  neck.add(neckMesh);

  const head = new THREE.Group();
  head.name = "mixamorigHead";
  head.isBone = true;
  head.position.set(0, 0.12, 0);
  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.125, 18, 18), skinMat);
  headMesh.position.y = 0.08;
  head.add(headMesh);
  const hairMesh = new THREE.Mesh(new THREE.SphereGeometry(0.13, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
  hairMesh.position.set(0, 0.095, -0.015);
  head.add(hairMesh);
  neck.add(head);
  root.add(neck);

  // Left arm (relaxed)
  const leftArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.50, 8, 10), shirtMat);
  leftArm.position.set(0.24, 1.06, 0);
  leftArm.rotation.z = 0.12;
  root.add(leftArm);

  // Right arm + forearm bones
  const rightArm = new THREE.Group();
  rightArm.name = "mixamorigRightArm";
  rightArm.isBone = true;
  rightArm.position.set(-0.22, 1.30, 0);
  const upperArmMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.24, 8, 10), shirtMat);
  upperArmMesh.position.set(0, -0.15, 0);
  rightArm.add(upperArmMesh);

  const rightForeArm = new THREE.Group();
  rightForeArm.name = "mixamorigRightForeArm";
  rightForeArm.isBone = true;
  rightForeArm.position.set(0, -0.30, 0);
  const foreArmMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.24, 8, 10), skinMat);
  foreArmMesh.position.set(0, -0.15, 0);
  rightForeArm.add(foreArmMesh);
  rightArm.add(rightForeArm);
  root.add(rightArm);

  return { scene: root, animations: [] };
}

export async function loadPersonOrFallback(url = "/assets/person.glb") {
  const candidates = [url, REMOTE_ASSETS.person];
  for (const candidate of candidates) {
    if (await assetExists(candidate)) {
      try {
        const loader = new GLTFLoader();
        loader.setCrossOrigin("anonymous");
        return await loader.loadAsync(candidate);
      } catch {
        // Try next candidate
      }
    }
  }
  return createProceduralPerson();
}

export async function checkLiaSeqAvailable(samplePath) {
  return assetExists(samplePath);
}

export async function resolveLiaClipBaseUrl(clip, firstFile) {
  if (!firstFile) return null;
  for (const base of REMOTE_ASSETS.liaBaseCandidates) {
    if (await assetExists(`${base}/${clip}/${firstFile}`)) {
      return base;
    }
  }
  return null;
}

const liaFallbackCache = new Map();

export function getLiaFallbackTexture(clip, idx, meta, mouthLevel = 0) {
  const phaseBucket = Math.floor(idx % 12);
  const mouthBucket = mouthLevel > 0.22 ? 2 : mouthLevel > 0.01 ? 1 : 0;
  const cacheKey = `${clip}:${phaseBucket}:${mouthBucket}`;
  if (liaFallbackCache.has(cacheKey)) return liaFallbackCache.get(cacheKey);

  const cw = 384;
  const ch = 512;
  const canvas = document.createElement("canvas");
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext("2d");

  const scaleX = cw / (meta?.w || 1080);
  const scaleY = ch / (meta?.h || 1920);
  const cx = (meta?.cx || (meta?.w || 1080) * 0.5) * scaleX;
  const bottomY = ch - (meta?.gap || 80) * scaleY;
  const bodyH = Math.max(180, (meta?.bh || 740) * scaleY);
  const unit = bodyH / 260;

  const t = (phaseBucket / 12) * Math.PI * 2;
  const isWalk = clip.includes("walk") || clip.includes("run");
  const isWave = clip === "wave";
  const isDance = clip === "dance";
  const isSit = clip === "sit_idle";
  const isGlitch = clip === "glitch_anim";
  const isSpin = clip === "spin";

  ctx.save();
  ctx.translate(cx + (isGlitch ? Math.sin(t * 5) * 6 : 0), bottomY);
  if (isSpin) {
    const spinSquash = Math.cos(t);
    ctx.scale(Math.max(0.28, Math.abs(spinSquash)) * Math.sign(spinSquash || 1), 1);
  }
  const bounce = isWalk ? Math.abs(Math.sin(t)) * 8 * unit : isDance ? Math.sin(t * 2) * 7 * unit : 0;
  const sitDrop = isSit ? 36 * unit : 0;
  ctx.translate(0, -bounce + sitDrop);

  // Subtle holographic cyan aura behind LIA
  const grad = ctx.createRadialGradient(0, -135 * unit, 10 * unit, 0, -135 * unit, 105 * unit);
  grad.addColorStop(0, "rgba(56, 232, 255, 0.28)");
  grad.addColorStop(1, "rgba(56, 232, 255, 0)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, -135 * unit, 105 * unit, 0, Math.PI * 2);
  ctx.fill();

  // Legs
  const stride = isWalk ? Math.sin(t) * 18 * unit : isDance ? Math.sin(t) * 10 * unit : 0;
  ctx.strokeStyle = "#142235";
  ctx.lineCap = "round";
  ctx.lineWidth = 17 * unit;
  ctx.beginPath();
  ctx.moveTo(-16 * unit, -88 * unit);
  ctx.lineTo(-18 * unit - stride, -10 * unit);
  ctx.moveTo(16 * unit, -88 * unit);
  ctx.lineTo(18 * unit + stride, -10 * unit);
  ctx.stroke();

  // Sneakers with cyan trim
  ctx.fillStyle = "#e8f6ff";
  ctx.beginPath();
  ctx.ellipse(-18 * unit - stride, -6 * unit, 15 * unit, 7 * unit, 0, 0, Math.PI * 2);
  ctx.ellipse(18 * unit + stride, -6 * unit, 15 * unit, 7 * unit, 0, 0, Math.PI * 2);
  ctx.fill();

  // Jacket / torso
  const torsoGrad = ctx.createLinearGradient(0, -172 * unit, 0, -82 * unit);
  torsoGrad.addColorStop(0, "#102840");
  torsoGrad.addColorStop(1, "#0b1a2a");
  ctx.fillStyle = torsoGrad;
  ctx.strokeStyle = "#38e8ff";
  ctx.lineWidth = 3.5 * unit;
  ctx.beginPath();
  ctx.roundRect(-34 * unit, -170 * unit, 68 * unit, 86 * unit, 22 * unit);
  ctx.fill();
  ctx.stroke();

  // Glowing core badge
  ctx.fillStyle = "#38e8ff";
  ctx.beginPath();
  ctx.arc(0, -130 * unit, 11 * unit, 0, Math.PI * 2);
  ctx.fill();

  // Arms
  const waveAngle = isWave ? -2.2 + Math.sin(t * 2) * 0.45 : isDance ? -1.4 + Math.sin(t) * 0.7 : -0.35;
  ctx.strokeStyle = "#163552";
  ctx.lineWidth = 15 * unit;
  ctx.beginPath();
  ctx.moveTo(-34 * unit, -152 * unit);
  ctx.lineTo(-56 * unit, -110 * unit - (isDance ? Math.cos(t) * 20 * unit : 0));
  ctx.moveTo(34 * unit, -152 * unit);
  ctx.lineTo(
    34 * unit + Math.cos(waveAngle) * 46 * unit,
    -152 * unit + Math.sin(waveAngle) * 46 * unit
  );
  ctx.stroke();

  // Head
  ctx.fillStyle = "#f2fbff";
  ctx.strokeStyle = "#38e8ff";
  ctx.lineWidth = 4 * unit;
  ctx.beginPath();
  ctx.arc(0, -214 * unit, 40 * unit, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Visor face
  ctx.fillStyle = "#0a1726";
  ctx.beginPath();
  ctx.roundRect(-28 * unit, -228 * unit, 56 * unit, 32 * unit, 12 * unit);
  ctx.fill();

  // Glowing cyan eyes
  ctx.fillStyle = isGlitch ? "#ff4d6d" : "#5de9ff";
  ctx.beginPath();
  ctx.ellipse(-12 * unit, -214 * unit, 5 * unit, 6.5 * unit, 0, 0, Math.PI * 2);
  ctx.ellipse(12 * unit, -214 * unit, 5 * unit, 6.5 * unit, 0, 0, Math.PI * 2);
  ctx.fill();

  // Lip-synced mouth
  ctx.strokeStyle = "#5de9ff";
  ctx.fillStyle = "#5de9ff";
  ctx.lineWidth = 3 * unit;
  if (mouthBucket === 2) {
    ctx.beginPath();
    ctx.ellipse(0, -202 * unit, 8 * unit, 5 * unit, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (mouthBucket === 1) {
    ctx.beginPath();
    ctx.ellipse(0, -202 * unit, 6 * unit, 2.5 * unit, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(0, -205 * unit, 7 * unit, 0.2 * Math.PI, 0.8 * Math.PI);
    ctx.stroke();
  }

  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  if (liaFallbackCache.size > 48) {
    const first = liaFallbackCache.keys().next().value;
    liaFallbackCache.get(first).dispose();
    liaFallbackCache.delete(first);
  }
  liaFallbackCache.set(cacheKey, tex);
  return tex;
}

export function setupViewportFit(stageWidth = 1080, stageHeight = 1920) {
  if (window.__CAPTURE_MODE__) return;
  const app = document.getElementById("app");
  if (!app) return;

  const fit = () => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (vw === stageWidth && vh === stageHeight) {
      document.body.style.width = `${stageWidth}px`;
      document.body.style.height = `${stageHeight}px`;
      document.body.style.display = "block";
      app.style.transform = "none";
      return;
    }
    const scale = Math.min(vw / stageWidth, vh / stageHeight);
    document.documentElement.style.width = "100%";
    document.documentElement.style.height = "100%";
    document.body.style.width = "100%";
    document.body.style.height = "100%";
    document.body.style.display = "flex";
    document.body.style.alignItems = "center";
    document.body.style.justifyContent = "center";
    document.body.style.background = "#091118";
    app.style.transformOrigin = "center center";
    app.style.transform = `scale(${scale})`;
    app.style.flexShrink = "0";
  };

  fit();
  window.addEventListener("resize", fit);
}
