import * as THREE from 'three';

export type HeroModelArchetype =
  | 'laptop'
  | 'phone'
  | 'tower-pc'
  | 'tablet'
  | 'smartwatch'
  | 'console'
  | 'gpu'
  | 'headphones'
  | 'monitor'
  | 'earbuds';

export interface HeroModelContext {
  isSoftwareGl: boolean;
  maxAniso: number;
  prefersReducedMotion: boolean;
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  trackMat: <T extends THREE.Material>(m: T) => T;
  trackTex: <T extends THREE.Texture>(t: T) => T;
}

export interface BuiltHeroModel {
  group: THREE.Group;
  baseYaw: number;
  basePitch: number;
  baseRoll: number;
  floatBaseY: number;
  shadowScale: [number, number];
  animate: (elapsed: number, dt: number) => void;
}

function roundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  const rad = Math.min(r, hw, hh);
  s.moveTo(-hw + rad, -hh);
  s.lineTo(hw - rad, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + rad);
  s.lineTo(hw, hh - rad);
  s.quadraticCurveTo(hw, hh, hw - rad, hh);
  s.lineTo(-hw + rad, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - rad);
  s.lineTo(-hw, -hh + rad);
  s.quadraticCurveTo(-hw, -hh, -hw + rad, -hh);
  return s;
}

function drawSilkOled(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  hueA: string,
  hueB: string,
  accentLine: string,
  labelTop?: string,
  labelMain?: string
) {
  ctx.fillStyle = '#03040a';
  ctx.fillRect(0, 0, w, h);

  const g1 = ctx.createRadialGradient(w * 0.28, h * 0.72, 10, w * 0.34, h * 0.65, w * 0.65);
  g1.addColorStop(0, hueA);
  g1.addColorStop(0.55, 'rgba(20, 14, 48, 0.24)');
  g1.addColorStop(1, 'rgba(3,4,10,0)');
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, w, h);

  const g2 = ctx.createRadialGradient(w * 0.74, h * 0.3, 10, w * 0.72, h * 0.34, w * 0.56);
  g2.addColorStop(0, hueB);
  g2.addColorStop(0.55, 'rgba(6, 36, 56, 0.16)');
  g2.addColorStop(1, 'rgba(3,4,10,0)');
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, w, h);

  // Flowing sculpted silk wave
  ctx.beginPath();
  ctx.moveTo(-20, h * 0.64);
  ctx.bezierCurveTo(w * 0.24, h * 0.2, w * 0.54, h * 0.9, w + 20, h * 0.42);
  ctx.lineTo(w + 20, h + 20);
  ctx.lineTo(-20, h + 20);
  ctx.closePath();
  const rib = ctx.createLinearGradient(0, h * 0.2, w, h * 0.95);
  rib.addColorStop(0, 'rgba(12,16,28,0.88)');
  rib.addColorStop(0.32, hueA);
  rib.addColorStop(0.56, 'rgba(8,10,20,0.92)');
  rib.addColorStop(0.84, hueB);
  rib.addColorStop(1, 'rgba(5,6,12,0.98)');
  ctx.fillStyle = rib;
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(-10, h * 0.58);
  ctx.bezierCurveTo(w * 0.28, h * 0.18, w * 0.55, h * 0.88, w + 10, h * 0.38);
  ctx.strokeStyle = accentLine;
  ctx.lineWidth = Math.max(2, w * 0.0045);
  ctx.stroke();

  if (labelMain) {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(241, 245, 249, 0.95)';
    ctx.font = `700 ${Math.round(w * 0.16)}px "Space Grotesk", Inter, sans-serif`;
    ctx.fillText(labelMain, w / 2, h * 0.26);
  }
  if (labelTop) {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0, 240, 255, 0.85)';
    ctx.font = `600 ${Math.round(w * 0.04)}px Inter, sans-serif`;
    ctx.fillText(labelTop, w / 2, h * 0.15);
  }
}

function drawWatchFace(ctx: CanvasRenderingContext2D, size: number, elapsed: number) {
  const c = size / 2;
  ctx.fillStyle = '#04050a';
  ctx.fillRect(0, 0, size, size);

  // Subtle concentric dark dial rings
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(c, c, size * 0.41, 0, Math.PI * 2);
  ctx.stroke();

  // Activity progress arc (cyan)
  ctx.strokeStyle = '#00f0ff';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(c, c, size * 0.37, -Math.PI / 2, -Math.PI / 2 + Math.PI * 1.48);
  ctx.stroke();

  // Secondary arc (violet)
  ctx.strokeStyle = '#8b5cf6';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(c, c, size * 0.32, -Math.PI / 2, -Math.PI / 2 + Math.PI * 1.18);
  ctx.stroke();

  // Hour ticks
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    const r0 = size * (i % 3 === 0 ? 0.24 : 0.26);
    const r1 = size * 0.28;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(255,255,255,0.85)' : 'rgba(148,163,184,0.45)';
    ctx.lineWidth = i % 3 === 0 ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(c + Math.cos(a) * r0, c + Math.sin(a) * r0);
    ctx.lineTo(c + Math.cos(a) * r1, c + Math.sin(a) * r1);
    ctx.stroke();
  }

  // Digital crisp time
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 84px "Space Grotesk", Inter, sans-serif';
  ctx.fillText('10:09', c, c + 14);
  ctx.fillStyle = '#00f0ff';
  ctx.font = '600 24px Inter, sans-serif';
  ctx.fillText('72 BPM · 100%', c, c + 64);

  // Sweeping second marker dot
  const secAngle = elapsed * 0.9 - Math.PI / 2;
  ctx.fillStyle = '#fb923c';
  ctx.beginPath();
  ctx.arc(c + Math.cos(secAngle) * size * 0.41, c + Math.sin(secAngle) * size * 0.41, 8, 0, Math.PI * 2);
  ctx.fill();
}

function createFanAssembly(
  ctx: HeroModelContext,
  radius: number,
  ringColor: string,
  bladeCount = 9
): { group: THREE.Group; rotor: THREE.Group } {
  const group = new THREE.Group();

  const housingMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({ color: '#0c0f16', metalness: 0.72, roughness: 0.35 })
  );
  const ringMat = ctx.trackMat(
    new THREE.MeshBasicMaterial({ color: ringColor })
  );
  const bladeMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({ color: '#1b202b', metalness: 0.55, roughness: 0.28 })
  );
  const hubMat = ctx.trackMat(
    new THREE.MeshPhysicalMaterial({ color: '#3b4252', metalness: 0.94, roughness: 0.14 })
  );

  // Outer shroud ring
  const shroud = new THREE.Mesh(
    ctx.trackGeo(new THREE.TorusGeometry(radius, radius * 0.085, 10, 32)),
    housingMat
  );
  group.add(shroud);

  // Subtle LED rim ring
  const ledRing = new THREE.Mesh(
    ctx.trackGeo(new THREE.TorusGeometry(radius * 0.91, radius * 0.032, 8, 32)),
    ringMat
  );
  ledRing.position.z = 0.015;
  group.add(ledRing);

  const rotor = new THREE.Group();
  group.add(rotor);

  const hub = new THREE.Mesh(
    ctx.trackGeo(new THREE.CylinderGeometry(radius * 0.28, radius * 0.28, 0.055, 20)),
    hubMat
  );
  hub.rotation.x = Math.PI / 2;
  rotor.add(hub);

  const bladeGeo = ctx.trackGeo(new THREE.BoxGeometry(radius * 0.19, radius * 0.62, 0.018));
  for (let i = 0; i < bladeCount; i++) {
    const a = (i / bladeCount) * Math.PI * 2;
    const pivot = new THREE.Group();
    pivot.rotation.z = a;
    const blade = new THREE.Mesh(bladeGeo, bladeMat);
    blade.position.y = radius * 0.52;
    blade.rotation.y = 0.42;
    pivot.add(blade);
    rotor.add(pivot);
  }

  return { group, rotor };
}

function buildPhoneModel(ctx: HeroModelContext): BuiltHeroModel {
  const group = new THREE.Group();

  const titaniumMat = ctx.trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#4f5666',
      metalness: 0.94,
      roughness: 0.22,
      clearcoat: 0.3,
      envMapIntensity: 0.85,
    })
  );
  const backGlassMat = ctx.trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#181c26',
      metalness: 0.28,
      roughness: 0.26,
      clearcoat: 0.72,
      clearcoatRoughness: 0.16,
      envMapIntensity: 0.55,
    })
  );
  const darkMetalMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({ color: '#090b10', metalness: 0.85, roughness: 0.28 })
  );
  const lensGlassMat = ctx.trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#061224',
      metalness: 0.2,
      roughness: 0.06,
      clearcoat: 1.0,
      reflectivity: 1.0,
    })
  );

  // Main rounded body
  const w = 1.48;
  const h = 3.06;
  const d = 0.18;
  const bodyGeo = ctx.trackGeo(
    new THREE.ExtrudeGeometry(roundedRectShape(w, h, 0.24), {
      depth: d,
      bevelEnabled: true,
      bevelSegments: 4,
      bevelSize: 0.025,
      bevelThickness: 0.022,
    })
  );
  bodyGeo.center();
  const body = new THREE.Mesh(bodyGeo, titaniumMat);
  body.castShadow = !ctx.isSoftwareGl;
  group.add(body);

  // Back matte glass inset
  const backGeo = ctx.trackGeo(
    new THREE.ExtrudeGeometry(roundedRectShape(w - 0.07, h - 0.07, 0.21), {
      depth: 0.015,
      bevelEnabled: false,
    })
  );
  backGeo.center();
  const backGlass = new THREE.Mesh(backGeo, backGlassMat);
  backGlass.position.z = -d / 2 - 0.018;
  group.add(backGlass);

  // Front OLED display canvas
  const screenCanvas = document.createElement('canvas');
  screenCanvas.width = 512;
  screenCanvas.height = 1024;
  const sCtx = screenCanvas.getContext('2d')!;
  drawSilkOled(
    sCtx,
    512,
    1024,
    'rgba(124, 58, 237, 0.62)',
    'rgba(0, 240, 255, 0.56)',
    'rgba(186, 230, 253, 0.85)',
    'AETHER TITANIUM',
    '10:09'
  );
  const screenTex = ctx.trackTex(new THREE.CanvasTexture(screenCanvas));
  screenTex.colorSpace = THREE.SRGBColorSpace;
  screenTex.anisotropy = ctx.maxAniso;

  const bezelMesh = new THREE.Mesh(
    ctx.trackGeo(new THREE.PlaneGeometry(w - 0.06, h - 0.06)),
    ctx.trackMat(new THREE.MeshBasicMaterial({ color: '#020306' }))
  );
  bezelMesh.position.z = d / 2 + 0.024;
  group.add(bezelMesh);

  const screenGeo = ctx.trackGeo(new THREE.PlaneGeometry(w - 0.14, h - 0.14));
  const screen = new THREE.Mesh(
    screenGeo,
    ctx.trackMat(new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false }))
  );
  screen.position.z = d / 2 + 0.027;
  group.add(screen);

  // Dynamic Island pill
  const island = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(0.42, 0.085, 0.01)),
    ctx.trackMat(new THREE.MeshBasicMaterial({ color: '#030407' }))
  );
  island.position.set(0, h / 2 - 0.22, d / 2 + 0.032);
  group.add(island);

  // Rear triple camera island
  const bumpGeo = ctx.trackGeo(
    new THREE.ExtrudeGeometry(roundedRectShape(0.68, 0.72, 0.14), {
      depth: 0.055,
      bevelEnabled: true,
      bevelSegments: 3,
      bevelSize: 0.018,
      bevelThickness: 0.014,
    })
  );
  bumpGeo.center();
  const camBump = new THREE.Mesh(bumpGeo, backGlassMat);
  camBump.position.set(-0.31, h / 2 - 0.48, -d / 2 - 0.05);
  group.add(camBump);

  const lensRingGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.145, 0.155, 0.048, 28));
  lensRingGeo.rotateX(Math.PI / 2);
  const lensCoreGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.105, 0.105, 0.056, 24));
  lensCoreGeo.rotateX(Math.PI / 2);
  const lensPositions: [number, number][] = [
    [-0.45, h / 2 - 0.34],
    [-0.45, h / 2 - 0.63],
    [-0.17, h / 2 - 0.48],
  ];
  lensPositions.forEach(([lx, ly]) => {
    const ring = new THREE.Mesh(lensRingGeo, titaniumMat);
    ring.position.set(lx, ly, -d / 2 - 0.088);
    group.add(ring);
    const core = new THREE.Mesh(lensCoreGeo, lensGlassMat);
    core.position.set(lx, ly, -d / 2 - 0.09);
    group.add(core);
  });

  // Flash LED + LiDAR
  const flash = new THREE.Mesh(
    ctx.trackGeo(new THREE.CylinderGeometry(0.042, 0.042, 0.02, 16)),
    ctx.trackMat(new THREE.MeshBasicMaterial({ color: '#fde68a' }))
  );
  flash.rotation.x = Math.PI / 2;
  flash.position.set(-0.17, h / 2 - 0.28, -d / 2 - 0.08);
  group.add(flash);

  // Side buttons (titanium machined)
  const btnGeo = ctx.trackGeo(new THREE.BoxGeometry(0.032, 0.36, 0.065));
  const powerBtn = new THREE.Mesh(btnGeo, titaniumMat);
  powerBtn.position.set(w / 2 + 0.026, 0.42, 0);
  group.add(powerBtn);
  [-0.08, 0.32].forEach((by) => {
    const vBtn = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(0.032, 0.24, 0.065)), titaniumMat);
    vBtn.position.set(-w / 2 - 0.026, 0.56 - by, 0);
    group.add(vBtn);
  });

  // USB-C port at bottom
  const usbc = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(0.24, 0.02, 0.065)), darkMetalMat);
  usbc.position.set(0, -h / 2 - 0.022, 0);
  group.add(usbc);

  return {
    group,
    baseYaw: -0.45,
    basePitch: 0.06,
    baseRoll: 0.14,
    floatBaseY: 0.65,
    shadowScale: [0.55, 0.45],
    animate: () => {},
  };
}

function buildTowerPcModel(ctx: HeroModelContext): BuiltHeroModel {
  const group = new THREE.Group();
  const rotors: THREE.Group[] = [];

  const chassisMat = ctx.trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#11141d',
      metalness: 0.82,
      roughness: 0.32,
      clearcoat: 0.2,
      envMapIntensity: 0.55,
    })
  );
  const trimMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({ color: '#272e3f', metalness: 0.88, roughness: 0.22 })
  );
  const glassMat = ctx.trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#93c5fd',
      transparent: true,
      opacity: 0.16,
      metalness: 0.05,
      roughness: 0.06,
      clearcoat: 1.0,
      depthWrite: false,
    })
  );

  const cw = 1.48;
  const ch = 2.86;
  const cd = 2.38;

  // Back, bottom, top, right solid panels (leaving front & left window open!)
  const backPanel = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(cw, ch, 0.12)), chassisMat);
  backPanel.position.set(0, 0, -cd / 2 + 0.06);
  group.add(backPanel);

  const rightPanel = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(0.12, ch, cd)), chassisMat);
  rightPanel.position.set(cw / 2 - 0.06, 0, 0);
  group.add(rightPanel);

  const topPanel = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(cw, 0.14, cd)), chassisMat);
  topPanel.position.set(0, ch / 2 - 0.07, 0);
  group.add(topPanel);

  const botPanel = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(cw, 0.14, cd)), chassisMat);
  botPanel.position.set(0, -ch / 2 + 0.07, 0);
  group.add(botPanel);

  // PSU shroud chamber at bottom interior
  const psuShroud = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(cw - 0.16, 0.56, cd - 0.18)), trimMat);
  psuShroud.position.set(0.04, -ch / 2 + 0.42, 0);
  group.add(psuShroud);

  // Machined aluminum feet
  const footGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.14, 0.16, 0.12, 18));
  [
    [-0.54, -0.92],
    [0.54, -0.92],
    [-0.54, 0.92],
    [0.54, 0.92],
  ].forEach(([fx, fz]) => {
    const foot = new THREE.Mesh(footGeo, trimMat);
    foot.position.set(fx, -ch / 2 - 0.06, fz);
    group.add(foot);
  });

  // Interior motherboard
  const mobo = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(0.08, 1.85, 1.56)),
    ctx.trackMat(new THREE.MeshStandardMaterial({ color: '#1b1f29', metalness: 0.45, roughness: 0.65 }))
  );
  mobo.position.set(cw / 2 - 0.24, 0.28, -0.22);
  group.add(mobo);

  // Glowing horizontal GPU inside case
  const gpuBox = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(0.68, 0.24, 1.38)),
    ctx.trackMat(new THREE.MeshPhysicalMaterial({ color: '#181d28', metalness: 0.85, roughness: 0.25 }))
  );
  gpuBox.position.set(0.12, -0.18, -0.12);
  group.add(gpuBox);

  const gpuStrip = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(0.04, 0.04, 1.24)),
    ctx.trackMat(new THREE.MeshBasicMaterial({ color: '#00f0ff' }))
  );
  gpuStrip.position.set(-0.23, -0.12, -0.12);
  group.add(gpuStrip);

  // CPU liquid cooler pump block with glowing cyan ring
  const pump = new THREE.Mesh(
    ctx.trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.16, 24)),
    trimMat
  );
  pump.rotation.z = Math.PI / 2;
  pump.position.set(cw / 2 - 0.36, 0.56, -0.22);
  group.add(pump);

  const pumpRing = new THREE.Mesh(
    ctx.trackGeo(new THREE.TorusGeometry(0.15, 0.018, 10, 28)),
    ctx.trackMat(new THREE.MeshBasicMaterial({ color: '#8b5cf6' }))
  );
  pumpRing.rotation.y = Math.PI / 2;
  pumpRing.position.set(cw / 2 - 0.45, 0.56, -0.22);
  group.add(pumpRing);

  // 4 glowing DDR5 RAM sticks
  const ramMat = ctx.trackMat(new THREE.MeshBasicMaterial({ color: '#a855f7' }));
  for (let i = 0; i < 4; i++) {
    const stick = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(0.14, 0.46, 0.03)), ramMat);
    stick.position.set(cw / 2 - 0.32, 0.56, 0.14 + i * 0.075);
    group.add(stick);
  }

  // 3 Front spinning intake fans (cyan/violet glow)
  [-0.74, 0.04, 0.82].forEach((fy, idx) => {
    const fan = createFanAssembly(ctx, 0.35, idx === 1 ? '#8b5cf6' : '#00f0ff', 7);
    fan.group.position.set(-0.02, fy, cd / 2 - 0.16);
    group.add(fan.group);
    rotors.push(fan.rotor);
  });

  // Top exhaust rail accent
  const topVent = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(0.92, 0.03, 1.8)),
    ctx.trackMat(new THREE.MeshStandardMaterial({ color: '#050609', metalness: 0.4, roughness: 0.8 }))
  );
  topVent.position.set(0, ch / 2 + 0.005, 0);
  group.add(topVent);

  // Subtle tempered glass left side + front window
  const leftGlass = new THREE.Mesh(ctx.trackGeo(new THREE.PlaneGeometry(cd - 0.12, ch - 0.16)), glassMat);
  leftGlass.rotation.y = -Math.PI / 2;
  leftGlass.position.set(-cw / 2 + 0.02, 0, 0);
  group.add(leftGlass);

  const frontGlass = new THREE.Mesh(ctx.trackGeo(new THREE.PlaneGeometry(cw - 0.12, ch - 0.16)), glassMat);
  frontGlass.position.set(0, 0, cd / 2 - 0.02);
  group.add(frontGlass);

  // Corner structural frame bars
  const pillarGeo = ctx.trackGeo(new THREE.BoxGeometry(0.08, ch, 0.08));
  [
    [-cw / 2 + 0.04, cd / 2 - 0.04],
    [cw / 2 - 0.04, cd / 2 - 0.04],
    [-cw / 2 + 0.04, -cd / 2 + 0.04],
  ].forEach(([px, pz]) => {
    const pillar = new THREE.Mesh(pillarGeo, chassisMat);
    pillar.position.set(px, 0, pz);
    group.add(pillar);
  });

  return {
    group,
    baseYaw: 0.56,
    basePitch: 0.06,
    baseRoll: 0,
    floatBaseY: 0.68,
    shadowScale: [0.85, 0.92],
    animate: (_elapsed, dt) => {
      for (let i = 0; i < rotors.length; i++) {
        rotors[i].rotation.z -= dt * (4.2 + i * 0.4);
      }
    },
  };
}

function buildTabletModel(ctx: HeroModelContext): BuiltHeroModel {
  const group = new THREE.Group();

  const aluMat = ctx.trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#202634',
      metalness: 0.92,
      roughness: 0.24,
      clearcoat: 0.22,
      envMapIntensity: 0.72,
    })
  );

  const w = 3.24;
  const h = 2.28;
  const d = 0.09;
  const bodyGeo = ctx.trackGeo(
    new THREE.ExtrudeGeometry(roundedRectShape(w, h, 0.14), {
      depth: d,
      bevelEnabled: true,
      bevelSegments: 3,
      bevelSize: 0.018,
      bevelThickness: 0.016,
    })
  );
  bodyGeo.center();
  const body = new THREE.Mesh(bodyGeo, aluMat);
  body.castShadow = !ctx.isSoftwareGl;
  group.add(body);

  // Living OLED display
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 720;
  const cCtx = canvas.getContext('2d')!;
  drawSilkOled(
    cCtx,
    1024,
    720,
    'rgba(0, 240, 255, 0.48)',
    'rgba(139, 92, 246, 0.56)',
    'rgba(226, 232, 240, 0.8)',
    'TANDEM OLED STUDIO',
    'CANVAS'
  );
  const screenTex = ctx.trackTex(new THREE.CanvasTexture(canvas));
  screenTex.colorSpace = THREE.SRGBColorSpace;
  screenTex.anisotropy = ctx.maxAniso;

  const bezel = new THREE.Mesh(
    ctx.trackGeo(new THREE.PlaneGeometry(w - 0.06, h - 0.06)),
    ctx.trackMat(new THREE.MeshBasicMaterial({ color: '#030407' }))
  );
  bezel.position.z = d / 2 + 0.017;
  group.add(bezel);

  const screen = new THREE.Mesh(
    ctx.trackGeo(new THREE.PlaneGeometry(w - 0.22, h - 0.22)),
    ctx.trackMat(new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false }))
  );
  screen.position.z = d / 2 + 0.02;
  group.add(screen);

  // Rear dual-lens camera square
  const bump = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(0.46, 0.46, 0.055)),
    ctx.trackMat(new THREE.MeshStandardMaterial({ color: '#11151e', metalness: 0.8, roughness: 0.28 }))
  );
  bump.position.set(-w / 2 + 0.42, h / 2 - 0.42, -d / 2 - 0.032);
  group.add(bump);

  const lensGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.085, 0.09, 0.04, 20));
  lensGeo.rotateX(Math.PI / 2);
  const lensMat = ctx.trackMat(
    new THREE.MeshPhysicalMaterial({ color: '#071426', metalness: 0.25, roughness: 0.08, clearcoat: 1 })
  );
  [
    [-w / 2 + 0.34, h / 2 - 0.34],
    [-w / 2 + 0.5, h / 2 - 0.5],
  ].forEach(([lx, ly]) => {
    const lens = new THREE.Mesh(lensGeo, lensMat);
    lens.position.set(lx, ly, -d / 2 - 0.055);
    group.add(lens);
  });

  // Floating magnetic stylus pen hovering beside tablet
  const stylus = new THREE.Group();
  const penMat = ctx.trackMat(
    new THREE.MeshPhysicalMaterial({ color: '#dce3f0', metalness: 0.35, roughness: 0.26, clearcoat: 0.55 })
  );
  const penShaft = new THREE.Mesh(ctx.trackGeo(new THREE.CylinderGeometry(0.048, 0.048, 2.35, 20)), penMat);
  stylus.add(penShaft);
  const penTip = new THREE.Mesh(
    ctx.trackGeo(new THREE.ConeGeometry(0.048, 0.24, 20)),
    ctx.trackMat(new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.4 }))
  );
  penTip.position.y = -1.29;
  penTip.rotation.x = Math.PI;
  stylus.add(penTip);
  const penRing = new THREE.Mesh(
    ctx.trackGeo(new THREE.TorusGeometry(0.05, 0.012, 8, 20)),
    ctx.trackMat(new THREE.MeshBasicMaterial({ color: '#00f0ff' }))
  );
  penRing.rotation.x = Math.PI / 2;
  penRing.position.y = 0.94;
  stylus.add(penRing);
  stylus.position.set(1.98, 0.14, 0.22);
  stylus.rotation.set(0.12, 0, -0.22);
  group.add(stylus);

  return {
    group,
    baseYaw: -0.32,
    basePitch: -0.06,
    baseRoll: 0.05,
    floatBaseY: 0.56,
    shadowScale: [0.95, 0.5],
    animate: (elapsed) => {
      if (ctx.prefersReducedMotion) return;
      stylus.position.y = 0.14 + Math.sin(elapsed * 1.9) * 0.11;
      stylus.rotation.z = -0.22 + Math.cos(elapsed * 1.2) * 0.04;
    },
  };
}

function buildSmartwatchModel(ctx: HeroModelContext): BuiltHeroModel {
  const group = new THREE.Group();

  const titaniumMat = ctx.trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#6b7280',
      metalness: 0.94,
      roughness: 0.22,
      clearcoat: 0.28,
      envMapIntensity: 0.95,
    })
  );
  const strapMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({ color: '#171b24', metalness: 0.06, roughness: 0.86 })
  );
  const orangeMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({ color: '#f97316', metalness: 0.45, roughness: 0.3 })
  );

  // Curved upper & lower strap loops using TubeGeometry on CatmullRomCurve3
  const strapCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(0, 0.72, 0.02),
      new THREE.Vector3(0, 1.38, -0.36),
      new THREE.Vector3(0, 1.28, -1.25),
      new THREE.Vector3(0, 0.0, -1.68),
      new THREE.Vector3(0, -1.28, -1.25),
      new THREE.Vector3(0, -1.38, -0.36),
      new THREE.Vector3(0, -0.72, 0.02),
    ],
    false
  );
  const strapGeo = ctx.trackGeo(new THREE.TubeGeometry(strapCurve, 44, 0.26, 14, false));
  strapGeo.scale(1.65, 1, 0.42);
  const strap = new THREE.Mesh(strapGeo, strapMat);
  group.add(strap);

  // Titanium rugged case
  const caseGeo = ctx.trackGeo(
    new THREE.ExtrudeGeometry(roundedRectShape(1.42, 1.72, 0.32), {
      depth: 0.42,
      bevelEnabled: true,
      bevelSegments: 4,
      bevelSize: 0.06,
      bevelThickness: 0.05,
    })
  );
  caseGeo.center();
  const watchCase = new THREE.Mesh(caseGeo, titaniumMat);
  watchCase.castShadow = !ctx.isSoftwareGl;
  group.add(watchCase);

  // Watch dial live CanvasTexture
  const faceCanvas = document.createElement('canvas');
  faceCanvas.width = 512;
  faceCanvas.height = 512;
  const fCtx = faceCanvas.getContext('2d')!;
  drawWatchFace(fCtx, 512, 0);
  const faceTex = ctx.trackTex(new THREE.CanvasTexture(faceCanvas));
  faceTex.colorSpace = THREE.SRGBColorSpace;
  faceTex.anisotropy = ctx.maxAniso;

  const faceGeo = ctx.trackGeo(new THREE.PlaneGeometry(1.16, 1.44));
  const faceMesh = new THREE.Mesh(
    faceGeo,
    ctx.trackMat(new THREE.MeshBasicMaterial({ map: faceTex, toneMapped: false }))
  );
  faceMesh.position.z = 0.265;
  group.add(faceMesh);

  // Knurled digital crown + side button (right)
  const crown = new THREE.Mesh(
    ctx.trackGeo(new THREE.CylinderGeometry(0.15, 0.15, 0.18, 22)),
    titaniumMat
  );
  crown.rotation.z = Math.PI / 2;
  crown.position.set(0.82, 0.28, 0.02);
  group.add(crown);

  const crownAccent = new THREE.Mesh(
    ctx.trackGeo(new THREE.TorusGeometry(0.15, 0.018, 8, 22)),
    orangeMat
  );
  crownAccent.rotation.y = Math.PI / 2;
  crownAccent.position.set(0.89, 0.28, 0.02);
  group.add(crownAccent);

  const sideBtn = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(0.08, 0.42, 0.16)), titaniumMat);
  sideBtn.position.set(0.79, -0.24, 0.02);
  group.add(sideBtn);

  // Action button (left, signature orange)
  const actionBtn = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(0.085, 0.44, 0.18)), orangeMat);
  actionBtn.position.set(-0.79, 0.06, 0.02);
  group.add(actionBtn);

  let lastFaceDraw = -1;

  return {
    group,
    baseYaw: -0.44,
    basePitch: 0.05,
    baseRoll: 0.08,
    floatBaseY: 0.52,
    shadowScale: [0.58, 0.62],
    animate: (elapsed) => {
      if (!ctx.prefersReducedMotion && elapsed - lastFaceDraw > (ctx.isSoftwareGl ? 0.6 : 0.12)) {
        lastFaceDraw = elapsed;
        drawWatchFace(fCtx, 512, elapsed);
        faceTex.needsUpdate = true;
      }
    },
  };
}

function buildConsoleModel(ctx: HeroModelContext): BuiltHeroModel {
  const group = new THREE.Group();

  const shellMat = ctx.trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#151923',
      metalness: 0.42,
      roughness: 0.34,
      clearcoat: 0.35,
      envMapIntensity: 0.6,
    })
  );
  const coreMat = ctx.trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#05060b',
      metalness: 0.22,
      roughness: 0.12,
      clearcoat: 0.9,
      envMapIntensity: 0.85,
    })
  );
  const cyanMat = ctx.trackMat(new THREE.MeshBasicMaterial({ color: '#00f0ff' }));

  // Console group shifted slightly left so controller floats beside it
  const tower = new THREE.Group();
  tower.position.set(-0.56, 0, -0.05);
  group.add(tower);

  // Inner glossy dark spine
  const core = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(0.68, 2.74, 1.86)), coreMat);
  core.castShadow = !ctx.isSoftwareGl;
  tower.add(core);

  // Sculpted matte side wings flanking the glossy core
  const wingGeo = ctx.trackGeo(
    new THREE.ExtrudeGeometry(roundedRectShape(1.98, 2.94, 0.18), {
      depth: 0.085,
      bevelEnabled: true,
      bevelSegments: 3,
      bevelSize: 0.02,
      bevelThickness: 0.02,
    })
  );
  wingGeo.center();
  wingGeo.rotateY(Math.PI / 2);

  const leftWing = new THREE.Mesh(wingGeo, shellMat);
  leftWing.position.set(-0.4, 0.04, 0.04);
  leftWing.rotation.z = 0.035;
  tower.add(leftWing);

  const rightWing = new THREE.Mesh(wingGeo, shellMat);
  rightWing.position.set(0.4, 0.04, 0.04);
  rightWing.rotation.z = -0.035;
  tower.add(rightWing);

  // Signature twin cyan vertical LED slits
  [-0.31, 0.31].forEach((lx) => {
    const strip = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(0.028, 1.56, 0.032)), cyanMat);
    strip.position.set(lx, 0.56, 0.94);
    tower.add(strip);
  });

  // Disc drive slot + front USB-C ports
  const slot = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(0.03, 0.72, 0.04)),
    ctx.trackMat(new THREE.MeshBasicMaterial({ color: '#020305' }))
  );
  slot.position.set(0.42, -0.58, 0.95);
  tower.add(slot);

  // Base stand disc
  const stand = new THREE.Mesh(
    ctx.trackGeo(new THREE.CylinderGeometry(0.76, 0.82, 0.1, 36)),
    ctx.trackMat(new THREE.MeshStandardMaterial({ color: '#0a0d14', metalness: 0.65, roughness: 0.3 }))
  );
  stand.position.set(0, -1.44, 0);
  tower.add(stand);

  // Floating wireless dual-stick controller beside console
  const pad = new THREE.Group();
  const padBody = new THREE.Mesh(
    ctx.trackGeo(
      new THREE.ExtrudeGeometry(roundedRectShape(1.06, 0.6, 0.22), {
        depth: 0.18,
        bevelEnabled: true,
        bevelSegments: 3,
        bevelSize: 0.04,
        bevelThickness: 0.04,
      })
    ),
    shellMat
  );
  padBody.geometry.center();
  pad.add(padBody);

  // Grips
  const gripGeo = ctx.trackGeo(new THREE.CapsuleGeometry(0.14, 0.42, 8, 16));
  [-0.46, 0.46].forEach((gx, idx) => {
    const grip = new THREE.Mesh(gripGeo, shellMat);
    grip.position.set(gx, -0.34, -0.02);
    grip.rotation.z = idx === 0 ? -0.38 : 0.38;
    grip.rotation.x = 0.2;
    pad.add(grip);
  });

  // Analog thumbsticks
  const stickGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.09, 0.07, 0.1, 16));
  const stickMat = ctx.trackMat(new THREE.MeshStandardMaterial({ color: '#090b10', roughness: 0.72 }));
  [-0.22, 0.22].forEach((sx) => {
    const stick = new THREE.Mesh(stickGeo, stickMat);
    stick.rotation.x = Math.PI / 2;
    stick.position.set(sx, -0.06, 0.16);
    pad.add(stick);
  });

  // Glowing lightbar across touchpad
  const lightBar = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(0.42, 0.025, 0.03)), cyanMat);
  lightBar.position.set(0, 0.22, 0.14);
  pad.add(lightBar);

  pad.position.set(1.05, -0.45, 0.56);
  pad.rotation.set(-0.24, -0.42, 0.08);
  group.add(pad);

  return {
    group,
    baseYaw: -0.34,
    basePitch: 0.05,
    baseRoll: 0,
    floatBaseY: 0.65,
    shadowScale: [1.0, 0.72],
    animate: (elapsed) => {
      if (ctx.prefersReducedMotion) return;
      pad.position.y = -0.45 + Math.sin(elapsed * 1.55 + 0.8) * 0.09;
      pad.rotation.x = -0.24 + Math.cos(elapsed * 1.1) * 0.05;
    },
  };
}

function buildGpuModel(ctx: HeroModelContext): BuiltHeroModel {
  const group = new THREE.Group();
  const rotors: THREE.Group[] = [];

  const shroudMat = ctx.trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#171b24',
      metalness: 0.88,
      roughness: 0.26,
      clearcoat: 0.28,
      envMapIntensity: 0.78,
    })
  );
  const finMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({ color: '#64748b', metalness: 0.86, roughness: 0.34 })
  );
  const copperMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({ color: '#c87547', metalness: 0.92, roughness: 0.24 })
  );
  const goldMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({ color: '#eab308', metalness: 0.95, roughness: 0.2 })
  );

  const gw = 3.56;
  const gh = 1.38;
  const gd = 0.58;

  // Main aluminum shroud shell
  const shroudGeo = ctx.trackGeo(
    new THREE.ExtrudeGeometry(roundedRectShape(gw, gh, 0.08), {
      depth: gd,
      bevelEnabled: true,
      bevelSegments: 3,
      bevelSize: 0.03,
      bevelThickness: 0.028,
    })
  );
  shroudGeo.center();
  const shroud = new THREE.Mesh(shroudGeo, shroudMat);
  shroud.castShadow = !ctx.isSoftwareGl;
  group.add(shroud);

  // Heatsink fin array visible along top & bottom edges
  const finGeo = ctx.trackGeo(new THREE.BoxGeometry(0.025, gh + 0.02, gd - 0.14));
  for (let i = -18; i <= 18; i++) {
    const fin = new THREE.Mesh(finGeo, finMat);
    fin.position.set(i * 0.09, 0, -0.02);
    group.add(fin);
  }

  // 4 gleaming copper heatpipes running horizontally across sides
  const pipeGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.036, 0.036, gw - 0.24, 14));
  pipeGeo.rotateZ(Math.PI / 2);
  [-0.22, -0.06, 0.1, 0.26].forEach((py) => {
    const pipe = new THREE.Mesh(pipeGeo, copperMat);
    pipe.position.set(0.06, gh / 2 - 0.02, py - 0.02);
    group.add(pipe);
  });

  // 3 spinning triple-axial cooling fans recessed on the front face
  [-1.12, 0, 1.12].forEach((fx, idx) => {
    const fan = createFanAssembly(ctx, 0.49, idx === 1 ? '#8b5cf6' : '#00f0ff', 9);
    fan.group.position.set(fx, 0, gd / 2 + 0.035);
    group.add(fan.group);
    rotors.push(fan.rotor);
  });

  // Glowing cyan edge LED strip on top edge
  const ledStrip = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(1.75, 0.04, 0.045)),
    ctx.trackMat(new THREE.MeshBasicMaterial({ color: '#00f0ff' }))
  );
  ledStrip.position.set(0.25, gh / 2 + 0.04, gd / 2 - 0.06);
  group.add(ledStrip);

  // Gold PCIe x16 connector edge
  const pcie = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(1.48, 0.12, 0.04)), goldMat);
  pcie.position.set(-0.68, -gh / 2 - 0.075, -0.08);
  group.add(pcie);

  // Rear stainless I/O bracket plate
  const ioBracket = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(0.08, gh + 0.34, gd + 0.04)),
    finMat
  );
  ioBracket.position.set(-gw / 2 - 0.055, -0.1, 0);
  group.add(ioBracket);

  return {
    group,
    baseYaw: -0.34,
    basePitch: 0.12,
    baseRoll: 0.06,
    floatBaseY: 0.38,
    shadowScale: [1.1, 0.46],
    animate: (_elapsed, dt) => {
      for (let i = 0; i < rotors.length; i++) {
        rotors[i].rotation.z += dt * (i === 1 ? -6.2 : 6.2);
      }
    },
  };
}

function buildHeadphonesModel(ctx: HeroModelContext): BuiltHeroModel {
  const group = new THREE.Group();

  const leatherMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({ color: '#141720', metalness: 0.08, roughness: 0.78 })
  );
  const metalMat = ctx.trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#4b5563',
      metalness: 0.94,
      roughness: 0.2,
      clearcoat: 0.24,
      envMapIntensity: 0.9,
    })
  );
  const cupShellMat = ctx.trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#191d28',
      metalness: 0.85,
      roughness: 0.28,
      clearcoat: 0.42,
      envMapIntensity: 0.72,
    })
  );
  const cyanMat = ctx.trackMat(new THREE.MeshBasicMaterial({ color: '#00f0ff' }));

  // Sculpted padded arch headband
  const archCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.12, 0.16, 0),
    new THREE.Vector3(-1.02, 1.15, 0),
    new THREE.Vector3(0, 1.62, 0),
    new THREE.Vector3(1.02, 1.15, 0),
    new THREE.Vector3(1.12, 0.16, 0),
  ]);
  const band = new THREE.Mesh(
    ctx.trackGeo(new THREE.TubeGeometry(archCurve, 44, 0.135, 16, false)),
    leatherMat
  );
  band.castShadow = !ctx.isSoftwareGl;
  group.add(band);

  // Inner brushed metal headband core
  const innerCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.08, 0.12, 0),
    new THREE.Vector3(-0.98, 1.09, 0),
    new THREE.Vector3(0, 1.54, 0),
    new THREE.Vector3(0.98, 1.09, 0),
    new THREE.Vector3(1.08, 0.12, 0),
  ]);
  const innerBand = new THREE.Mesh(
    ctx.trackGeo(new THREE.TubeGeometry(innerCurve, 40, 0.055, 12, false)),
    metalMat
  );
  group.add(innerBand);

  // Left & Right earcup assemblies
  [-1, 1].forEach((side) => {
    const cupGroup = new THREE.Group();
    cupGroup.position.set(side * 1.02, -0.34, 0);
    cupGroup.rotation.z = side * 0.18;
    group.add(cupGroup);

    // Telescoping metal slider arm
    const arm = new THREE.Mesh(ctx.trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 0.62, 16)), metalMat);
    arm.position.set(side * 0.1, 0.56, 0);
    cupGroup.add(arm);

    // Outer acoustic chamber shell (elongated sphere)
    const shell = new THREE.Mesh(ctx.trackGeo(new THREE.CylinderGeometry(0.56, 0.44, 0.34, 36)), cupShellMat);
    shell.rotation.z = side * (Math.PI / 2);
    shell.scale.set(1.18, 1, 0.92);
    shell.position.set(side * 0.12, 0, 0);
    shell.castShadow = !ctx.isSoftwareGl;
    cupGroup.add(shell);

    // Brushed metallic outer accent ring
    const ring = new THREE.Mesh(ctx.trackGeo(new THREE.TorusGeometry(0.46, 0.025, 12, 36)), metalMat);
    ring.rotation.y = Math.PI / 2;
    ring.scale.set(0.92, 1.18, 1);
    ring.position.set(side * 0.3, 0, 0);
    cupGroup.add(ring);

    // Tiny subtle cyan ANC indicator dot
    const dot = new THREE.Mesh(ctx.trackGeo(new THREE.SphereGeometry(0.026, 12, 12)), cyanMat);
    dot.position.set(side * 0.31, -0.32, 0.12);
    cupGroup.add(dot);

    // Plush memory foam earpad cushion
    const pad = new THREE.Mesh(ctx.trackGeo(new THREE.TorusGeometry(0.42, 0.17, 16, 36)), leatherMat);
    pad.rotation.y = Math.PI / 2;
    pad.scale.set(0.88, 1.15, 1);
    pad.position.set(-side * 0.11, 0, 0);
    cupGroup.add(pad);
  });

  return {
    group,
    baseYaw: -0.46,
    basePitch: 0.08,
    baseRoll: 0.06,
    floatBaseY: 0.46,
    shadowScale: [0.85, 0.52],
    animate: () => {},
  };
}

function buildMonitorModel(ctx: HeroModelContext): BuiltHeroModel {
  const group = new THREE.Group();

  const aluMat = ctx.trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#252b38',
      metalness: 0.9,
      roughness: 0.25,
      clearcoat: 0.22,
      envMapIntensity: 0.8,
    })
  );
  const darkMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({ color: '#090b10', metalness: 0.4, roughness: 0.52 })
  );

  // Curved ultrawide OLED canvas
  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 540;
  const cCtx = canvas.getContext('2d')!;
  drawSilkOled(
    cCtx,
    1280,
    540,
    'rgba(0, 240, 255, 0.48)',
    'rgba(124, 58, 237, 0.56)',
    'rgba(224, 242, 254, 0.85)',
    '34" CURVED QD-OLED · 240HZ',
    'HORIZON'
  );
  const screenTex = ctx.trackTex(new THREE.CanvasTexture(canvas));
  screenTex.colorSpace = THREE.SRGBColorSpace;
  screenTex.anisotropy = ctx.maxAniso;

  const arcRadius = 5.4;
  const thetaLen = 0.72;
  const panelH = 1.62;

  // Curved outer rear chassis shell
  const backGeo = ctx.trackGeo(
    new THREE.CylinderGeometry(arcRadius + 0.055, arcRadius + 0.055, panelH + 0.08, 48, 1, true, -thetaLen / 2, thetaLen)
  );
  backGeo.rotateY(Math.PI);
  const backShell = new THREE.Mesh(backGeo, darkMat);
  backShell.position.set(0, 0.34, arcRadius - 0.14);
  group.add(backShell);

  // Curved front glowing OLED display surface (inner cylinder side facing camera)
  const screenGeo = ctx.trackGeo(
    new THREE.CylinderGeometry(arcRadius, arcRadius, panelH - 0.02, 48, 1, true, -thetaLen / 2 + 0.015, thetaLen - 0.03)
  );
  screenGeo.scale(-1, 1, 1);
  screenGeo.rotateY(Math.PI);
  const screenMat = ctx.trackMat(
    new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false, side: THREE.DoubleSide })
  );
  const screenMesh = new THREE.Mesh(screenGeo, screenMat);
  screenMesh.position.set(0, 0.34, arcRadius - 0.135);
  group.add(screenMesh);

  // Rear circular mounting hub + subtle cyan ambient halo ring
  const hub = new THREE.Mesh(ctx.trackGeo(new THREE.CylinderGeometry(0.46, 0.56, 0.16, 32)), darkMat);
  hub.rotation.x = Math.PI / 2;
  hub.position.set(0, 0.3, -0.26);
  group.add(hub);

  const halo = new THREE.Mesh(
    ctx.trackGeo(new THREE.TorusGeometry(0.42, 0.02, 10, 36)),
    ctx.trackMat(new THREE.MeshBasicMaterial({ color: '#00f0ff' }))
  );
  halo.position.set(0, 0.3, -0.35);
  group.add(halo);

  // Machined aluminum stand neck + Y-foot base
  const neck = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(0.18, 1.38, 0.12)), aluMat);
  neck.position.set(0, -0.32, -0.42);
  neck.rotation.x = 0.08;
  group.add(neck);

  const footGeo = ctx.trackGeo(new THREE.BoxGeometry(1.18, 0.055, 0.16));
  [-1, 1].forEach((s) => {
    const leg = new THREE.Mesh(footGeo, aluMat);
    leg.position.set(s * 0.44, -1.0, -0.14);
    leg.rotation.y = s * -0.5;
    group.add(leg);
  });

  return {
    group,
    baseYaw: -0.26,
    basePitch: 0.04,
    baseRoll: 0,
    floatBaseY: 0.42,
    shadowScale: [1.1, 0.62],
    animate: () => {},
  };
}

function buildEarbudsModel(ctx: HeroModelContext): BuiltHeroModel {
  const group = new THREE.Group();

  const caseMat = ctx.trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#181c26',
      metalness: 0.32,
      roughness: 0.14,
      clearcoat: 0.92,
      clearcoatRoughness: 0.08,
      envMapIntensity: 0.9,
    })
  );
  const budMat = ctx.trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#e5e9f0',
      metalness: 0.25,
      roughness: 0.18,
      clearcoat: 0.72,
      envMapIntensity: 0.75,
    })
  );
  const tipMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({ color: '#0e1118', metalness: 0.05, roughness: 0.85 })
  );
  const cyanMat = ctx.trackMat(new THREE.MeshBasicMaterial({ color: '#00f0ff' }));

  // Lower sculpted charging case base
  const caseGroup = new THREE.Group();
  caseGroup.position.set(0, -0.56, 0);
  group.add(caseGroup);

  const lowerGeo = ctx.trackGeo(
    new THREE.ExtrudeGeometry(roundedRectShape(1.96, 1.02, 0.42), {
      depth: 0.72,
      bevelEnabled: true,
      bevelSegments: 4,
      bevelSize: 0.08,
      bevelThickness: 0.08,
    })
  );
  lowerGeo.center();
  lowerGeo.rotateX(Math.PI / 2);
  const lower = new THREE.Mesh(lowerGeo, caseMat);
  lower.castShadow = !ctx.isSoftwareGl;
  caseGroup.add(lower);

  // Dark inner charging cavity + LED status dot
  const well = new THREE.Mesh(
    ctx.trackGeo(new THREE.BoxGeometry(1.52, 0.05, 0.64)),
    ctx.trackMat(new THREE.MeshStandardMaterial({ color: '#040508', roughness: 0.5 }))
  );
  well.position.set(0, 0.43, 0);
  caseGroup.add(well);

  const led = new THREE.Mesh(ctx.trackGeo(new THREE.SphereGeometry(0.036, 12, 12)), cyanMat);
  led.position.set(0, 0.14, 0.59);
  caseGroup.add(led);

  // Articulated open hinged lid
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.39, -0.48);
  lidPivot.rotation.x = -1.28;
  caseGroup.add(lidPivot);

  const lidGeo = ctx.trackGeo(
    new THREE.ExtrudeGeometry(roundedRectShape(1.94, 0.98, 0.4), {
      depth: 0.32,
      bevelEnabled: true,
      bevelSegments: 4,
      bevelSize: 0.075,
      bevelThickness: 0.07,
    })
  );
  lidGeo.center();
  lidGeo.rotateX(Math.PI / 2);
  const lid = new THREE.Mesh(lidGeo, caseMat);
  lid.position.set(0, 0.16, 0.48);
  lidPivot.add(lid);

  // Two floating wireless earbuds hovering above open case
  const buildSingleBud = (side: -1 | 1) => {
    const bud = new THREE.Group();
    const head = new THREE.Mesh(ctx.trackGeo(new THREE.SphereGeometry(0.28, 24, 24)), budMat);
    head.scale.set(1.12, 0.92, 0.9);
    bud.add(head);

    const tip = new THREE.Mesh(ctx.trackGeo(new THREE.SphereGeometry(0.16, 18, 18)), tipMat);
    tip.position.set(-side * 0.24, -0.02, 0.12);
    tip.scale.set(1.1, 0.88, 0.88);
    bud.add(tip);

    const stem = new THREE.Mesh(ctx.trackGeo(new THREE.CylinderGeometry(0.078, 0.068, 0.78, 18)), budMat);
    stem.position.set(side * 0.12, -0.38, -0.04);
    stem.rotation.z = side * -0.14;
    bud.add(stem);

    const accent = new THREE.Mesh(ctx.trackGeo(new THREE.TorusGeometry(0.072, 0.014, 8, 18)), cyanMat);
    accent.rotation.x = Math.PI / 2;
    accent.position.set(side * 0.15, -0.68, -0.04);
    bud.add(accent);

    bud.position.set(side * 0.62, 0.68, 0.18);
    bud.rotation.set(0.12, side * -0.45, side * 0.2);
    return bud;
  };

  const budL = buildSingleBud(-1);
  const budR = buildSingleBud(1);
  group.add(budL);
  group.add(budR);

  return {
    group,
    baseYaw: -0.3,
    basePitch: 0.16,
    baseRoll: 0,
    floatBaseY: 0.36,
    shadowScale: [0.85, 0.54],
    animate: (elapsed) => {
      if (ctx.prefersReducedMotion) return;
      budL.position.y = 0.68 + Math.sin(elapsed * 1.8) * 0.12;
      budR.position.y = 0.74 + Math.sin(elapsed * 1.8 + 1.4) * 0.12;
      budL.rotation.y = 0.45 + Math.sin(elapsed * 0.8) * 0.14;
      budR.rotation.y = -0.45 - Math.sin(elapsed * 0.8) * 0.14;
    },
  };
}

export function buildHeroProductModel(
  archetype: Exclude<HeroModelArchetype, 'laptop'>,
  ctx: HeroModelContext
): BuiltHeroModel {
  switch (archetype) {
    case 'phone':
      return buildPhoneModel(ctx);
    case 'tower-pc':
      return buildTowerPcModel(ctx);
    case 'tablet':
      return buildTabletModel(ctx);
    case 'smartwatch':
      return buildSmartwatchModel(ctx);
    case 'console':
      return buildConsoleModel(ctx);
    case 'gpu':
      return buildGpuModel(ctx);
    case 'headphones':
      return buildHeadphonesModel(ctx);
    case 'monitor':
      return buildMonitorModel(ctx);
    case 'earbuds':
      return buildEarbudsModel(ctx);
  }
}
