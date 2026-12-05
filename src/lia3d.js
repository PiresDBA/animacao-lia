import * as THREE from "three";

/**
 * Creates a true volumetric, articulated 3D LIA (Dachshund Nerd Mascot)
 * using physical Three.js materials (MeshStandardMaterial / MeshPhysicalMaterial)
 * with real 3D shadows, glossy glasses, hoodie texture, blinking eyes, talking jaw,
 * wagging tail, and animated arms (talking + laser pointer).
 */
export function createLia3D() {
  const root = new THREE.Group();

  // --- Physical Materials ---
  const furBrown = new THREE.MeshStandardMaterial({
    color: 0x8b4d24,
    roughness: 0.78,
    metalness: 0.02,
  });
  const furDark = new THREE.MeshStandardMaterial({
    color: 0x4b2610,
    roughness: 0.82,
    metalness: 0.02,
  });
  const furLight = new THREE.MeshStandardMaterial({
    color: 0xb9723c,
    roughness: 0.76,
    metalness: 0.02,
  });
  const noseMat = new THREE.MeshPhysicalMaterial({
    color: 0x111318,
    roughness: 0.18,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.12,
  });
  const mouthInsideMat = new THREE.MeshStandardMaterial({
    color: 0x5c1820,
    roughness: 0.6,
  });
  const tongueMat = new THREE.MeshStandardMaterial({
    color: 0xe25b6e,
    roughness: 0.45,
  });
  const capMat = new THREE.MeshStandardMaterial({
    color: 0x7c8691,
    roughness: 0.86,
    metalness: 0.02,
  });
  const capBrimMat = new THREE.MeshStandardMaterial({
    color: 0x5e6772,
    roughness: 0.84,
    metalness: 0.03,
  });
  const glassesFrameMat = new THREE.MeshPhysicalMaterial({
    color: 0x14171d,
    roughness: 0.22,
    metalness: 0.1,
    clearcoat: 0.85,
  });
  const tapeMat = new THREE.MeshStandardMaterial({
    color: 0xf4f5f7,
    roughness: 0.7,
  });
  const lensMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6f7ff,
    roughness: 0.05,
    metalness: 0.0,
    transmission: 0.78,
    ior: 1.5,
    thickness: 0.06,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.42,
  });
  const scleraMat = new THREE.MeshPhysicalMaterial({
    color: 0xfafcff,
    roughness: 0.12,
    clearcoat: 0.9,
  });
  const irisMat = new THREE.MeshStandardMaterial({
    color: 0x2ea8e6,
    roughness: 0.15,
    emissive: 0x0c4c70,
    emissiveIntensity: 0.25,
  });
  const pupilMat = new THREE.MeshStandardMaterial({
    color: 0x090b10,
    roughness: 0.1,
  });

  // Hoodie Canvas Texture ("NERD LIFE" + binary + cyan atom)
  const hoodieCanvas = document.createElement("canvas");
  hoodieCanvas.width = 512;
  hoodieCanvas.height = 512;
  const hctx = hoodieCanvas.getContext("2d");
  hctx.fillStyle = "#b7bec7";
  hctx.fillRect(0, 0, 512, 512);
  // Subtle fabric weave noise
  hctx.fillStyle = "rgba(0,0,0,0.03)";
  for (let y = 0; y < 512; y += 4) {
    hctx.fillRect(0, y, 512, 2);
  }
  // Pocket outline on front center (u ~ 0.5)
  hctx.strokeStyle = "#7a828c";
  hctx.lineWidth = 4;
  hctx.strokeRect(182, 315, 148, 95);
  // "NERD LIFE" badge
  hctx.fillStyle = "#1a202c";
  hctx.font = "900 34px Inter, Segoe UI, Arial, sans-serif";
  hctx.textAlign = "center";
  hctx.fillText("NERD", 256, 358);
  hctx.fillStyle = "#d97706";
  hctx.fillText("LIFE", 256, 394);
  // Binary print on upper left chest
  hctx.fillStyle = "#2d3748";
  hctx.font = "700 18px monospace";
  hctx.fillText("01101110", 205, 250);
  hctx.fillText("01101011", 205, 272);
  // Cyan atom icon on right chest
  hctx.strokeStyle = "#22d3ee";
  hctx.lineWidth = 3;
  for (let a = 0; a < 3; a++) {
    hctx.save();
    hctx.translate(308, 258);
    hctx.rotate((a * Math.PI) / 3);
    hctx.beginPath();
    hctx.ellipse(0, 0, 22, 9, 0, 0, Math.PI * 2);
    hctx.stroke();
    hctx.restore();
  }
  hctx.fillStyle = "#38e8ff";
  hctx.beginPath();
  hctx.arc(308, 258, 5, 0, Math.PI * 2);
  hctx.fill();

  const hoodieTex = new THREE.CanvasTexture(hoodieCanvas);
  hoodieTex.colorSpace = THREE.SRGBColorSpace;
  const hoodieMat = new THREE.MeshStandardMaterial({
    map: hoodieTex,
    roughness: 0.88,
    metalness: 0.02,
  });
  const hoodiePlainMat = new THREE.MeshStandardMaterial({
    color: 0xb7bec7,
    roughness: 0.88,
    metalness: 0.02,
  });
  const cuffMat = new THREE.MeshStandardMaterial({
    color: 0x9aa2ac,
    roughness: 0.9,
  });
  const stringMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.75,
  });

  // Helper to enable shadows
  const shadow = (m) => {
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  };

  // =========================================================================
  // 1. BODY GROUP (allows gentle breathing / bounce)
  // =========================================================================
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Legs & Paws (short cute dachshund stance)
  for (const side of [-1, 1]) {
    const leg = shadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.16, 8, 16), furBrown));
    leg.position.set(side * 0.16, 0.22, 0.0);
    bodyGroup.add(leg);

    const foot = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 12), furBrown));
    foot.scale.set(0.95, 0.55, 1.45);
    foot.position.set(side * 0.16, 0.065, 0.07);
    bodyGroup.add(foot);
  }

  // Cute Dachshund Tail (wagging in back!)
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.36, -0.25);
  bodyGroup.add(tailPivot);
  const tailMesh = shadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.26, 8, 12), furDark));
  tailMesh.rotation.x = -0.95;
  tailMesh.position.set(0, 0.08, -0.14);
  tailPivot.add(tailMesh);

  // Torso (Hoodie) — slightly pear-shaped rounded cylinder
  const torsoGeo = new THREE.CylinderGeometry(0.24, 0.31, 0.68, 28);
  // Rotate UVs so front text aligns with +Z
  const torso = shadow(new THREE.Mesh(torsoGeo, hoodieMat));
  torso.position.set(0, 0.66, 0);
  torso.rotation.y = -Math.PI / 2;
  bodyGroup.add(torso);

  // Rounded bottom hem of hoodie
  const hem = shadow(new THREE.Mesh(new THREE.TorusGeometry(0.295, 0.045, 12, 28), cuffMat));
  hem.rotation.x = Math.PI / 2;
  hem.position.set(0, 0.34, 0);
  bodyGroup.add(hem);

  // Rounded shoulders cap
  const shoulders = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.245, 24, 16), hoodiePlainMat));
  shoulders.scale.set(1.12, 0.58, 0.96);
  shoulders.position.set(0, 0.99, 0);
  bodyGroup.add(shoulders);

  // Thick hoodie collar / bunched hood behind neck
  const hoodCollar = shadow(new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.068, 14, 28), hoodiePlainMat));
  hoodCollar.rotation.x = Math.PI / 2 + 0.18;
  hoodCollar.position.set(0, 1.05, -0.02);
  bodyGroup.add(hoodCollar);

  // Drawstrings
  for (const side of [-1, 1]) {
    const ds = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.22, 8), stringMat));
    ds.position.set(side * 0.075, 0.89, 0.24);
    ds.rotation.z = side * 0.08;
    bodyGroup.add(ds);
  }

  // =========================================================================
  // 2. HEAD GROUP (Dachshund Head + Long Snout + Articulated Jaw + Glasses + Cap)
  // =========================================================================
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.15, 0.03);
  bodyGroup.add(headGroup);

  // Neck
  const neck = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.18, 18), furBrown));
  neck.position.set(0, -0.02, 0);
  headGroup.add(neck);

  // Cranium
  const skull = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.25, 28, 22), furBrown));
  skull.scale.set(0.95, 1.02, 1.04);
  skull.position.set(0, 0.22, 0.0);
  headGroup.add(skull);

  // Long Dachshund Upper Snout (iconic silhouette!)
  const snout = shadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.28, 12, 20), furBrown));
  snout.rotation.x = Math.PI / 2 + 0.12;
  snout.scale.set(1.05, 1.0, 0.82);
  snout.position.set(0, 0.16, 0.26);
  headGroup.add(snout);

  // Warm lighter muzzle cheek highlight
  const cheek = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.105, 18, 14), furLight));
  cheek.scale.set(1.12, 0.72, 1.15);
  cheek.position.set(0, 0.14, 0.34);
  headGroup.add(cheek);

  // Glossy Black Nose at snout tip
  const nose = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.068, 20, 16), noseMat));
  nose.scale.set(1.18, 0.82, 0.92);
  nose.position.set(0, 0.165, 0.455);
  headGroup.add(nose);

  // Articulated Lower Jaw (opens/closes when LIA speaks!)
  const jawPivot = new THREE.Group();
  jawPivot.position.set(0, 0.09, 0.15);
  headGroup.add(jawPivot);

  const lowerJaw = shadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.20, 10, 16), furDark));
  lowerJaw.rotation.x = Math.PI / 2;
  lowerJaw.scale.set(1.05, 1.0, 0.62);
  lowerJaw.position.set(0, -0.02, 0.13);
  jawPivot.add(lowerJaw);

  const mouthInterior = new THREE.Mesh(new THREE.SphereGeometry(0.072, 14, 10), mouthInsideMat);
  mouthInterior.scale.set(1.0, 0.55, 1.3);
  mouthInterior.position.set(0, 0.005, 0.12);
  jawPivot.add(mouthInterior);

  const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.052, 14, 10), tongueMat);
  tongue.scale.set(0.95, 0.35, 1.25);
  tongue.position.set(0, -0.005, 0.16);
  jawPivot.add(tongue);

  // Floppy Dachshund Ears (left & right, bouncy pivots!)
  const earPivots = [];
  for (const side of [-1, 1]) {
    const ep = new THREE.Group();
    ep.position.set(side * 0.22, 0.27, -0.03);
    headGroup.add(ep);
    const ear = shadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.078, 0.28, 10, 16), furDark));
    ear.scale.set(0.55, 1.0, 1.15);
    ear.position.set(side * 0.04, -0.17, -0.02);
    ear.rotation.z = side * 0.18;
    ep.add(ear);
    earPivots.push(ep);
  }

  // Big Expressive Eyes + Blinking Eyelids
  const eyelids = [];
  for (const side of [-1, 1]) {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * 0.105, 0.285, 0.215);
    headGroup.add(eyeGroup);

    const eyeball = new THREE.Mesh(new THREE.SphereGeometry(0.088, 22, 18), scleraMat);
    eyeGroup.add(eyeball);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.048, 18, 14), irisMat);
    iris.scale.set(1, 1, 0.45);
    iris.position.set(0, 0, 0.075);
    eyeGroup.add(iris);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.026, 14, 12), pupilMat);
    pupil.scale.set(1, 1, 0.45);
    pupil.position.set(0, 0, 0.086);
    eyeGroup.add(pupil);

    // Eyelid hemisphere that rotates down to blink
    const lid = new THREE.Mesh(
      new THREE.SphereGeometry(0.094, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
      furBrown
    );
    lid.rotation.x = -Math.PI * 0.48; // open
    eyeGroup.add(lid);
    eyelids.push(lid);
  }

  // Iconic Thick Black Nerd Glasses + White Tape Bridge + Physical Glass Lenses
  const glassesGroup = new THREE.Group();
  glassesGroup.position.set(0, 0.285, 0.285);
  headGroup.add(glassesGroup);

  for (const side of [-1, 1]) {
    const rim = shadow(new THREE.Mesh(new THREE.TorusGeometry(0.108, 0.021, 14, 28), glassesFrameMat));
    rim.position.set(side * 0.115, 0, 0);
    glassesGroup.add(rim);

    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.098, 24), lensMat);
    lens.position.set(side * 0.115, 0, 0.003);
    glassesGroup.add(lens);

    // Temple arm going back over ear
    const temple = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.022, 0.28), glassesFrameMat));
    temple.position.set(side * 0.22, 0.01, -0.14);
    glassesGroup.add(temple);
  }
  // White nerd tape on bridge
  const bridgeTape = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.044, 0.042), tapeMat));
  bridgeTape.position.set(0, 0.012, 0.005);
  glassesGroup.add(bridgeTape);

  // Cool Grey Baseball Cap + Hair Tuft
  const capGroup = new THREE.Group();
  capGroup.position.set(0, 0.37, -0.02);
  capGroup.rotation.x = -0.22; // casually tilted back
  headGroup.add(capGroup);

  const capDome = shadow(
    new THREE.Mesh(new THREE.SphereGeometry(0.255, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.54), capMat)
  );
  capGroup.add(capDome);

  const capButton = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 10), capBrimMat));
  capButton.position.set(0, 0.258, 0);
  capGroup.add(capButton);

  const capBrim = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.23, 0.022, 24, 1, false, -0.8, 1.6), capBrimMat));
  capBrim.scale.set(1.05, 1.0, 1.35);
  capBrim.position.set(0, 0.01, 0.16);
  capBrim.rotation.x = 0.08;
  capGroup.add(capBrim);

  // Messy hair tuft peeking out front
  for (let t = -1; t <= 1; t++) {
    const tuft = shadow(new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.12, 8), furDark));
    tuft.position.set(t * 0.045, 0.01, 0.23);
    tuft.rotation.x = 0.65;
    tuft.rotation.z = -t * 0.25;
    capGroup.add(tuft);
  }

  // =========================================================================
  // 3. ARTICULATED 3D ARMS + HOLOGRAM + LASER POINTER
  // =========================================================================
  // Left Arm (holds mini cyan holographic display)
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.29, 0.92, 0.02);
  bodyGroup.add(leftArmPivot);

  const lSleeve = shadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.28, 10, 14), hoodiePlainMat));
  lSleeve.position.set(-0.05, -0.15, 0.08);
  lSleeve.rotation.x = -0.65;
  lSleeve.rotation.z = 0.25;
  leftArmPivot.add(lSleeve);

  const lPaw = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.072, 14, 12), furBrown));
  lPaw.position.set(-0.10, -0.26, 0.24);
  leftArmPivot.add(lPaw);

  // Mini glowing 3D cyan hologram floating above left paw
  const holoMat = new THREE.MeshBasicMaterial({
    color: 0x38e8ff,
    transparent: true,
    opacity: 0.65,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const holoCard = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.18), holoMat);
  holoCard.position.set(-0.12, -0.10, 0.34);
  holoCard.rotation.y = 0.35;
  leftArmPivot.add(holoCard);

  // Right Arm (gestures while talking -> aims glowing laser pointer in Station 2!)
  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.29, 0.92, 0.02);
  bodyGroup.add(rightArmPivot);

  const rSleeve = shadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.30, 10, 14), hoodiePlainMat));
  rSleeve.position.set(0.05, -0.14, 0.10);
  rSleeve.rotation.x = -0.85;
  rSleeve.rotation.z = -0.22;
  rightArmPivot.add(rSleeve);

  const rPaw = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.072, 14, 12), furBrown));
  rPaw.position.set(0.11, -0.22, 0.28);
  rightArmPivot.add(rPaw);

  // 3D Laser Pointer + Glowing Laser Beam (visible in laser_explain mode!)
  const pointerBody = shadow(
    new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.14, 12), glassesFrameMat)
  );
  pointerBody.rotation.x = Math.PI / 2;
  pointerBody.position.set(0.11, -0.21, 0.35);
  rightArmPivot.add(pointerBody);

  const laserBeamMat = new THREE.MeshBasicMaterial({
    color: 0x3feba8,
    transparent: true,
    opacity: 0.0,
    toneMapped: false,
  });
  const laserBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, 1.0, 10), laserBeamMat);
  // Pivot from tip of pointer
  laserBeam.visible = false;
  root.add(laserBeam);

  // =========================================================================
  // 4. DETERMINISTIC ANIMATION UPDATE (t in seconds, mode: 'talk' | 'laser')
  // =========================================================================
  function update(t, isTalking, laserTargetWorld = null) {
    // Subtle lively body breathing + bounce
    bodyGroup.position.y = Math.abs(Math.sin(t * 4.5)) * 0.018;
    bodyGroup.rotation.z = Math.sin(t * 2.2) * 0.025;

    // Wagging dachshund tail!
    tailPivot.rotation.y = Math.sin(t * 14.0) * 0.42;

    // Floppy ears gentle bounce
    const earBounce = Math.sin(t * 6.0) * 0.06;
    earPivots[0].rotation.z = earBounce;
    earPivots[1].rotation.z = -earBounce;

    // Talking jaw lip-sync
    if (isTalking) {
      const talkOpen =
        0.10 +
        0.22 * Math.abs(Math.sin(t * 19.5)) * (0.65 + 0.35 * Math.cos(t * 7.3));
      jawPivot.rotation.x = talkOpen;
    } else {
      jawPivot.rotation.x = 0.04;
    }

    // Periodic natural blink
    const blinkCycle = t % 2.4;
    const blinkAmt = blinkCycle > 2.22 && blinkCycle < 2.36
      ? Math.sin(((blinkCycle - 2.22) / 0.14) * Math.PI)
      : 0;
    for (const lid of eyelids) {
      lid.rotation.x = THREE.MathUtils.lerp(-Math.PI * 0.48, 0.05, blinkAmt);
    }

    // Head expressive nod & glance
    headGroup.rotation.y = Math.sin(t * 2.6) * 0.14;
    headGroup.rotation.x = Math.sin(t * 4.1) * 0.05;

    // Arms & Hologram
    holoCard.position.y = -0.10 + Math.sin(t * 5.0) * 0.02;
    leftArmPivot.rotation.x = Math.sin(t * 3.2) * 0.08;

    if (laserTargetWorld) {
      // Raise right arm to point at the target monolith!
      rightArmPivot.rotation.x = -0.58 + Math.sin(t * 3.0) * 0.04;
      rightArmPivot.rotation.y = -0.25;
      pointerBody.visible = true;

      // Compute world-space laser beam from pointer tip to target
      root.updateMatrixWorld(true);
      const startLocal = new THREE.Vector3(0.11, -0.21, 0.42);
      const startWorld = rightArmPivot.localToWorld(startLocal.clone());
      const dist = startWorld.distanceTo(laserTargetWorld);

      // Position laserBeam in root's local space
      const pStart = root.worldToLocal(startWorld.clone());
      const pEnd = root.worldToLocal(laserTargetWorld.clone());
      const mid = pStart.clone().lerp(pEnd, 0.5);
      laserBeam.visible = true;
      laserBeam.position.copy(mid);
      laserBeam.scale.set(1, dist, 1);
      laserBeam.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        pEnd.clone().sub(pStart).normalize()
      );
      laserBeamMat.opacity = 0.85;
    } else {
      // Expressive talking hand gesture
      rightArmPivot.rotation.x = -0.15 + Math.sin(t * 7.5) * 0.18;
      rightArmPivot.rotation.y = Math.cos(t * 4.2) * 0.14;
      pointerBody.visible = false;
      laserBeam.visible = false;
    }
  }

  return { group: root, headGroup, update };
}
