import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

interface HeroLaptop3DProps {
  theme?: 'dark' | 'light';
  interactive?: boolean;
  onInspect?: () => void;
  className?: string;
  rotationOverride?: { x: number; y: number } | null;
  zoom?: number;
}

const _tmpColor = new THREE.Color();

function detectSoftwareGl(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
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

function drawWallpaperFrame(ctx: CanvasRenderingContext2D, w: number, h: number, phase: number) {
  // Deep pure OLED black foundation
  ctx.fillStyle = '#030306';
  ctx.fillRect(0, 0, w, h);

  // Subtle deep violet + cool cyan underglow behind silk ribbons
  const bgViolet = ctx.createRadialGradient(
    w * (0.28 + Math.sin(phase * 0.4) * 0.03),
    h * (0.76 + Math.cos(phase * 0.35) * 0.03),
    w * 0.02,
    w * 0.34,
    h * 0.72,
    w * 0.56
  );
  bgViolet.addColorStop(0, 'rgba(92, 42, 168, 0.28)');
  bgViolet.addColorStop(0.5, 'rgba(32, 18, 64, 0.12)');
  bgViolet.addColorStop(1, 'rgba(3, 3, 6, 0)');
  ctx.fillStyle = bgViolet;
  ctx.fillRect(0, 0, w, h);

  const bgCyan = ctx.createRadialGradient(
    w * (0.74 + Math.cos(phase * 0.3) * 0.025),
    h * 0.34,
    w * 0.01,
    w * 0.72,
    h * 0.34,
    w * 0.44
  );
  bgCyan.addColorStop(0, 'rgba(84, 118, 152, 0.18)');
  bgCyan.addColorStop(0.55, 'rgba(18, 64, 88, 0.06)');
  bgCyan.addColorStop(1, 'rgba(3, 3, 6, 0)');
  ctx.fillStyle = bgCyan;
  ctx.fillRect(0, 0, w, h);

  const shift = Math.sin(phase * 0.65) * 14;
  const shift2 = Math.cos(phase * 0.52) * 11;

  // Back sculpted obsidian wave fold
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-40, h * 0.48 + shift2);
  ctx.bezierCurveTo(
    w * 0.2,
    h * 0.16 - shift,
    w * 0.48,
    h * 0.86 + shift2,
    w + 40,
    h * 0.38 - shift
  );
  ctx.lineTo(w + 40, h + 40);
  ctx.lineTo(-40, h + 40);
  ctx.closePath();
  const ribbonBack = ctx.createLinearGradient(0, h * 0.18, w, h * 0.88);
  ribbonBack.addColorStop(0, 'rgba(6, 7, 12, 0.96)');
  ribbonBack.addColorStop(0.24, 'rgba(42, 42, 58, 0.85)');
  ribbonBack.addColorStop(0.46, 'rgba(5, 6, 10, 0.98)');
  ribbonBack.addColorStop(0.72, 'rgba(52, 58, 78, 0.78)');
  ribbonBack.addColorStop(1, 'rgba(4, 5, 8, 0.96)');
  ctx.fillStyle = ribbonBack;
  ctx.fill();
  ctx.restore();

  // Mid flowing chrome-obsidian silk ribbon
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-40, h * 0.68 - shift2);
  ctx.bezierCurveTo(
    w * 0.28,
    h * 0.24 + shift,
    w * 0.5,
    h * 0.96 - shift2,
    w + 40,
    h * 0.56 + shift
  );
  ctx.lineTo(w + 40, h * 0.82);
  ctx.bezierCurveTo(
    w * 0.6,
    h * 1.06,
    w * 0.28,
    h * 0.44 + shift,
    -40,
    h * 0.92
  );
  ctx.closePath();
  const ribbonMid = ctx.createLinearGradient(w * 0.05, h * 0.24, w * 0.95, h * 0.88);
  ribbonMid.addColorStop(0, 'rgba(4, 5, 9, 0.96)');
  ribbonMid.addColorStop(0.24, 'rgba(135, 142, 168, 0.52)');
  ribbonMid.addColorStop(0.44, 'rgba(8, 8, 14, 0.96)');
  ribbonMid.addColorStop(0.68, 'rgba(72, 56, 128, 0.46)');
  ribbonMid.addColorStop(0.84, 'rgba(132, 148, 178, 0.34)');
  ribbonMid.addColorStop(1, 'rgba(4, 5, 8, 0.98)');
  ctx.fillStyle = ribbonMid;
  ctx.fill();
  ctx.restore();

  // Crisp bright liquid-silver ridge line
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-20, h * 0.62 - shift2 * 0.8);
  ctx.bezierCurveTo(
    w * 0.26,
    h * 0.24 + shift,
    w * 0.52,
    h * 0.9 - shift2,
    w + 20,
    h * 0.48 + shift * 0.8
  );
  const edgeGrad = ctx.createLinearGradient(0, 0, w, 0);
  edgeGrad.addColorStop(0, 'rgba(255,255,255,0)');
  edgeGrad.addColorStop(0.26, 'rgba(210, 218, 238, 0.82)');
  edgeGrad.addColorStop(0.48, 'rgba(102, 88, 168, 0.36)');
  edgeGrad.addColorStop(0.76, 'rgba(155, 185, 215, 0.45)');
  edgeGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.strokeStyle = edgeGrad;
  ctx.lineWidth = 3.2;
  ctx.stroke();
  ctx.restore();

  // Secondary lower whisper violet-silver ridge
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-20, h * 0.82 + shift * 0.35);
  ctx.bezierCurveTo(
    w * 0.32,
    h * 0.42 - shift2,
    w * 0.58,
    h * 1.02 + shift * 0.35,
    w + 20,
    h * 0.66 - shift2 * 0.6
  );
  const subEdge = ctx.createLinearGradient(0, 0, w, 0);
  subEdge.addColorStop(0, 'rgba(255,255,255,0)');
  subEdge.addColorStop(0.32, 'rgba(130, 112, 198, 0.34)');
  subEdge.addColorStop(0.68, 'rgba(182, 196, 224, 0.42)');
  subEdge.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.strokeStyle = subEdge;
  ctx.lineWidth = 2.0;
  ctx.stroke();
  ctx.restore();

  // Subtle dark outer OLED vignette
  const vignette = ctx.createRadialGradient(w * 0.5, h * 0.52, w * 0.15, w * 0.5, h * 0.52, w * 0.65);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, w, h);
}

function createKeyboardTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 640;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Deep matte space-black anodized aluminum deck (zero glowing washout)
  const deckGrad = ctx.createLinearGradient(0, 0, 0, h);
  deckGrad.addColorStop(0, '#181b22');
  deckGrad.addColorStop(0.55, '#1d2028');
  deckGrad.addColorStop(1, '#12141a');
  ctx.fillStyle = deckGrad;
  ctx.fillRect(0, 0, w, h);

  // Faint machined grain
  ctx.globalAlpha = 0.025;
  for (let y = 0; y < h; y += 2) {
    ctx.fillStyle = y % 4 === 0 ? '#ffffff' : '#000000';
    ctx.fillRect(0, y, w, 1);
  }
  ctx.globalAlpha = 1;

  // Side speaker grilles
  const drawSpeakerGrille = (sx: number, sy: number, sw: number, sh: number) => {
    ctx.fillStyle = 'rgba(0,0,0,0.68)';
    const cols = 7;
    const rows = 34;
    const gx = sw / cols;
    const gy = sh / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.beginPath();
        ctx.arc(sx + gx * (c + 0.5), sy + gy * (r + 0.5), 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  };
  drawSpeakerGrille(34, 62, 54, 290);
  drawSpeakerGrille(w - 88, 62, 54, 290);

  // Keyboard recessed well
  const kx = 112;
  const ky = 52;
  const kw = w - 224;
  const kh = 304;
  ctx.fillStyle = '#040507';
  ctx.beginPath();
  ctx.roundRect(kx, ky, kw, kh, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.035)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Key rows
  const rowLabels = [
    ['esc', 'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10', 'F11', 'F12', ''],
    ['`', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '=', 'del'],
    ['tab', 'Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', '[', ']', '\\'],
    ['caps', 'A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', ';', "'", 'return'],
    ['shift', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', ',', '.', '/', 'shift'],
    ['fn', 'ctrl', 'opt', 'cmd', '', 'cmd', 'opt', '←', '↕', '→'],
  ];

  const rowWidths: number[][] = [
    [1.3, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.5],
    [1.5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    [1.8, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.8],
    [2.3, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2.3],
    [1, 1, 1, 1.25, 5.1, 1.25, 1, 1, 1, 1],
  ];

  const padX = 12;
  const padY = 12;
  const gap = 6;
  const rowHeights = [0.68, 1, 1, 1, 1, 1];
  const totalHeightUnits = rowHeights.reduce((a, b) => a + b, 0);
  const availH = kh - padY * 2 - gap * (rowHeights.length - 1);

  let curY = ky + padY;
  rowLabels.forEach((row, rIdx) => {
    const rH = (rowHeights[rIdx] / totalHeightUnits) * availH;
    const widths = rowWidths[rIdx];
    const totalWUnits = widths.reduce((a, b) => a + b, 0);
    const availW = kw - padX * 2 - gap * (row.length - 1);
    let curX = kx + padX;

    row.forEach((label, cIdx) => {
      const kW = (widths[cIdx] / totalWUnits) * availW;

      ctx.fillStyle = '#07080b';
      ctx.beginPath();
      ctx.roundRect(curX, curY, kW, rH, 5);
      ctx.fill();

      // Matte anodized keycap (no bright backlight rim glow)
      const keyGrad = ctx.createLinearGradient(curX, curY, curX, curY + rH);
      keyGrad.addColorStop(0, '#1a1d24');
      keyGrad.addColorStop(1, '#0d0f14');
      ctx.fillStyle = keyGrad;
      ctx.beginPath();
      ctx.roundRect(curX + 1, curY + 1, kW - 2, rH - 2, 4);
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.lineWidth = 0.7;
      ctx.stroke();

      if (label) {
        ctx.fillStyle = 'rgba(226, 232, 240, 0.68)';
        ctx.font = label.length > 2 ? '500 10px Inter, sans-serif' : '600 12px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, curX + kW / 2, curY + rH / 2 + 0.5);
      }

      curX += kW + gap;
    });
    curY += rH + gap;
  });

  // Subtle matte charcoal glass Force Touch trackpad
  const tpW = 352;
  const tpH = 212;
  const tpX = (w - tpW) / 2;
  const tpY = ky + kh + 24;
  const tpGrad = ctx.createLinearGradient(tpX, tpY, tpX + tpW, tpY + tpH);
  tpGrad.addColorStop(0, '#22252e');
  tpGrad.addColorStop(0.5, '#191c24');
  tpGrad.addColorStop(1, '#12151b');
  ctx.fillStyle = tpGrad;
  ctx.beginPath();
  ctx.roundRect(tpX, tpY, tpW, tpH, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.11)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.08, size / 2, size / 2, size * 0.5);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.45, 'rgba(0, 0, 0, 0.34)');
  grad.addColorStop(0.8, 'rgba(0, 0, 0, 0.08)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPedestalTopTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(size * 0.42, size * 0.34, 16, size * 0.5, size * 0.5, size * 0.52);
  grad.addColorStop(0, '#1d222e');
  grad.addColorStop(0.48, '#0c0e14');
  grad.addColorStop(0.84, '#05060a');
  grad.addColorStop(1, '#030306');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle cool studio cyan-violet bounce across pedestal rim
  const sheen = ctx.createLinearGradient(0, 0, size, size);
  sheen.addColorStop(0, 'rgba(112, 0, 255, 0.08)');
  sheen.addColorStop(0.5, 'rgba(255, 255, 255, 0.01)');
  sheen.addColorStop(1, 'rgba(0, 240, 255, 0.10)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function HeroLaptop3D({
  theme = 'dark',
  interactive = false,
  onInspect,
  className = '',
  rotationOverride = null,
  zoom = 1,
}: HeroLaptop3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const onInspectRef = useRef(onInspect);
  const themeRef = useRef(theme);
  const overrideRef = useRef(rotationOverride);
  const zoomRef = useRef(zoom);

  onInspectRef.current = onInspect;
  themeRef.current = theme;
  overrideRef.current = rotationOverride;
  zoomRef.current = zoom;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 300);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(31, width / height, 0.1, 40);
    camera.position.set(0.18, 1.62, interactive ? 7.35 : 8.25);
    camera.lookAt(0, interactive ? 0.35 : 0.08, 0);

    // Studio RoomEnvironment reflection map
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    // Moody obsidian studio lighting rig (eliminates glare on keyboard deck)
    const hemi = new THREE.HemisphereLight('#5c729e', '#07060c', 0.34);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#fff4eb', 1.25);
    keyLight.position.set(5.2, 4.8, 3.6);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 20;
      keyLight.shadow.camera.left = -4;
      keyLight.shadow.camera.right = 4;
      keyLight.shadow.camera.top = 4;
      keyLight.shadow.camera.bottom = -4;
    }
    scene.add(keyLight);

    const violetRim = new THREE.DirectionalLight('#8b5cf6', 3.6);
    violetRim.position.set(-5.6, 3.2, -2.5);
    scene.add(violetRim);

    const cyanRim = new THREE.DirectionalLight('#00f0ff', 3.3);
    cyanRim.position.set(5.6, 2.8, -2.0);
    scene.add(cyanRim);

    const frontFill = new THREE.DirectionalLight('#8da3cf', 0.14);
    frontFill.position.set(-2.5, 1.0, 5.5);
    scene.add(frontFill);

    // Shared disposables tracker
    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];
    const textures: THREE.Texture[] = [];

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      geometries.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      materials.push(m);
      return m;
    };
    const trackTex = <T extends THREE.Texture>(t: T): T => {
      textures.push(t);
      return t;
    };

    // PBR Materials tuned for deep space-black aluminum & zero keyboard light washout
    const chassisMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: '#12141a',
        metalness: 0.86,
        roughness: 0.32,
        clearcoat: 0.18,
        clearcoatRoughness: 0.42,
        envMapIntensity: 0.34,
      })
    );

    const bezelMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: '#030305',
        metalness: 0.1,
        roughness: 0.45,
        clearcoat: 0.12,
        clearcoatRoughness: 0.35,
        envMapIntensity: 0.1,
      })
    );

    const hingeMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#0a0b10',
        metalness: 0.7,
        roughness: 0.55,
        envMapIntensity: 0.3,
      })
    );

    const portMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#030406',
        metalness: 0.3,
        roughness: 0.8,
        envMapIntensity: 0.18,
      })
    );

    // Procedural wallpaper canvas (updated gently inside loop for living OLED wave)
    const wallCanvas = document.createElement('canvas');
    wallCanvas.width = 1024;
    wallCanvas.height = 640;
    const wallCtx = wallCanvas.getContext('2d')!;
    drawWallpaperFrame(wallCtx, wallCanvas.width, wallCanvas.height, 0);
    const wallpaperTex = trackTex(new THREE.CanvasTexture(wallCanvas));
    wallpaperTex.colorSpace = THREE.SRGBColorSpace;
    wallpaperTex.anisotropy = maxAniso;

    // Self-emissive OLED display panel — deep true black with zero specular spotlight blowout when rotating 360°
    const screenMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: wallpaperTex,
        toneMapped: false,
      })
    );

    const keyboardTex = trackTex(createKeyboardTexture(maxAniso));
    const keyboardMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: keyboardTex,
        color: new THREE.Color('#d4d8e2'),
        roughness: 0.96,
        metalness: 0.0,
        envMapIntensity: 0.0,
      })
    );

    // --- Composite Procedural Laptop Group ---
    const laptopGroup = new THREE.Group();
    scene.add(laptopGroup);

    const baseW = 3.22;
    const baseD = 2.18;
    const baseH = 0.095;

    // 1. Extruded beveled unibody base
    const baseShape = createRoundedRectShape(baseW, baseD, 0.14);
    const baseGeo = trackGeo(
      new THREE.ExtrudeGeometry(baseShape, {
        depth: baseH,
        bevelEnabled: true,
        bevelSegments: 4,
        steps: 1,
        bevelSize: 0.028,
        bevelThickness: 0.02,
      })
    );
    baseGeo.rotateX(Math.PI / 2);
    const baseMesh = new THREE.Mesh(baseGeo, chassisMat);
    baseMesh.position.y = baseH;
    baseMesh.castShadow = !isSoftwareGl;
    baseMesh.receiveShadow = !isSoftwareGl;
    laptopGroup.add(baseMesh);

    // 2. Top keyboard & trackpad deck inlay
    const deckGeo = trackGeo(new THREE.PlaneGeometry(baseW - 0.06, baseD - 0.06));
    const deckMesh = new THREE.Mesh(deckGeo, keyboardMat);
    deckMesh.rotation.x = -Math.PI / 2;
    deckMesh.position.set(0, baseH + 0.021, 0);
    laptopGroup.add(deckMesh);

    // 3. Thumb-opening chamfer lip on front center
    const notchLipGeo = trackGeo(new THREE.BoxGeometry(0.46, 0.036, 0.03));
    const notchLip = new THREE.Mesh(notchLipGeo, portMat);
    notchLip.position.set(0, baseH * 0.85, baseD / 2 + 0.02);
    laptopGroup.add(notchLip);

    // 4. Recessed side I/O ports (MagSafe + dual USB-C on left, HDMI/SD/USB-C on right)
    const portGeo = trackGeo(new THREE.BoxGeometry(0.025, 0.024, 0.11));
    [-0.68, -0.44, -0.22].forEach((zPos) => {
      const pLeft = new THREE.Mesh(portGeo, portMat);
      pLeft.position.set(-baseW / 2 - 0.022, baseH * 0.55, zPos);
      laptopGroup.add(pLeft);
    });
    [-0.62, -0.36].forEach((zPos) => {
      const pRight = new THREE.Mesh(portGeo, portMat);
      pRight.position.set(baseW / 2 + 0.022, baseH * 0.55, zPos);
      laptopGroup.add(pRight);
    });

    // 5. Rubber feet underneath chassis
    const footGeo = trackGeo(new THREE.CylinderGeometry(0.09, 0.095, 0.02, 16));
    const footOffsets: [number, number][] = [
      [-baseW * 0.38, -baseD * 0.36],
      [baseW * 0.38, -baseD * 0.36],
      [-baseW * 0.38, baseD * 0.36],
      [baseW * 0.38, baseD * 0.36],
    ];
    footOffsets.forEach(([fx, fz]) => {
      const foot = new THREE.Mesh(footGeo, portMat);
      foot.position.set(fx, -0.02, fz);
      laptopGroup.add(foot);
    });

    // 6. Hinge bar connecting base and lid
    const hingeGeo = trackGeo(new THREE.CylinderGeometry(0.044, 0.044, baseW * 0.72, 18));
    hingeGeo.rotateZ(Math.PI / 2);
    const hingeMesh = new THREE.Mesh(hingeGeo, hingeMat);
    hingeMesh.position.set(0, baseH + 0.022, -baseD / 2 + 0.04);
    laptopGroup.add(hingeMesh);

    // 7. Articulated Display Lid Pivot Group
    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, baseH + 0.032, -baseD / 2 + 0.035);
    lidPivot.rotation.x = -0.26; // Open crisp ~105 deg studio angle
    laptopGroup.add(lidPivot);

    const lidH = 2.08;
    const lidT = 0.044;
    const lidShape = createRoundedRectShape(baseW, lidH, 0.13);
    const lidGeo = trackGeo(
      new THREE.ExtrudeGeometry(lidShape, {
        depth: lidT,
        bevelEnabled: true,
        bevelSegments: 3,
        steps: 1,
        bevelSize: 0.02,
        bevelThickness: 0.015,
      })
    );
    const lidShell = new THREE.Mesh(lidGeo, chassisMat);
    lidShell.position.set(0, lidH / 2 + 0.01, -lidT / 2 - 0.015);
    lidShell.castShadow = !isSoftwareGl;
    lidPivot.add(lidShell);

    // 8. Front glass bezel face
    const bezelGeo = trackGeo(new THREE.PlaneGeometry(baseW - 0.05, lidH - 0.05));
    const bezelMesh = new THREE.Mesh(bezelGeo, bezelMat);
    bezelMesh.position.set(0, lidH / 2 + 0.01, lidT / 2 + 0.002);
    lidPivot.add(bezelMesh);

    // 9. Illuminated OLED Display Panel
    const screenGeo = trackGeo(new THREE.PlaneGeometry(baseW - 0.18, lidH - 0.19));
    const screenMesh = new THREE.Mesh(screenGeo, screenMat);
    screenMesh.position.set(0, lidH / 2 + 0.02, lidT / 2 + 0.0045);
    lidPivot.add(screenMesh);

    // 10. Top camera notch accent
    const notchGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.075, 0.008));
    const notchMesh = new THREE.Mesh(notchGeo, bezelMat);
    notchMesh.position.set(0, lidH - 0.095, lidT / 2 + 0.007);
    lidPivot.add(notchMesh);

    // Subtle green/cyan camera lens dot
    const camGeo = trackGeo(new THREE.CircleGeometry(0.012, 12));
    const camMat = trackMat(new THREE.MeshBasicMaterial({ color: '#1e293b' }));
    const camMesh = new THREE.Mesh(camGeo, camMat);
    camMesh.position.set(0, lidH - 0.095, lidT / 2 + 0.012);
    lidPivot.add(camMesh);

    // Sleek dark anodized diamond emblem on back lid (looks sharp when rotated 360°)
    const rearGlowGeo = trackGeo(new THREE.PlaneGeometry(0.46, 0.46));
    const rearGlowMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: '#1b1f2a',
        metalness: 0.96,
        roughness: 0.1,
        envMapIntensity: 0.9,
      })
    );
    const rearEmblem = new THREE.Mesh(rearGlowGeo, rearGlowMat);
    rearEmblem.rotation.y = Math.PI;
    rearEmblem.rotation.z = Math.PI / 4;
    rearEmblem.position.set(0, lidH / 2 + 0.01, -lidT / 2 - 0.032);
    lidPivot.add(rearEmblem);

    // --- Sculpted Obsidian Cylindrical Studio Pedestal ---
    const pedestalGroup = new THREE.Group();
    scene.add(pedestalGroup);

    const pedTopTex = trackTex(createPedestalTopTexture(maxAniso));
    const pedBodyMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: '#06070b',
        metalness: 0.78,
        roughness: 0.22,
        clearcoat: 0.55,
        clearcoatRoughness: 0.18,
        envMapIntensity: 0.26,
      })
    );
    const pedTopMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        map: pedTopTex,
        color: '#181a22',
        metalness: 0.35,
        roughness: 0.46,
        clearcoat: 0.22,
        envMapIntensity: 0.14,
      })
    );
    const pedRimMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: '#343b4d',
        metalness: 0.92,
        roughness: 0.16,
        envMapIntensity: 0.62,
      })
    );

    const pedRadius = 2.24;
    const pedHeight = 2.25;
    const pedY = interactive ? -1.9 : -1.78;

    const pedBodyGeo = trackGeo(new THREE.CylinderGeometry(pedRadius, pedRadius * 1.01, pedHeight, 64));
    const pedBody = new THREE.Mesh(pedBodyGeo, pedBodyMat);
    pedBody.position.y = pedY;
    pedBody.receiveShadow = !isSoftwareGl;
    pedestalGroup.add(pedBody);

    const pedTopGeo = trackGeo(new THREE.CylinderGeometry(pedRadius - 0.03, pedRadius - 0.03, 0.04, 64));
    const pedTop = new THREE.Mesh(pedTopGeo, pedTopMat);
    pedTop.position.y = pedY + pedHeight / 2;
    pedTop.receiveShadow = !isSoftwareGl;
    pedestalGroup.add(pedTop);

    const pedRimGeo = trackGeo(new THREE.TorusGeometry(pedRadius - 0.015, 0.022, 16, 72));
    pedRimGeo.rotateX(Math.PI / 2);
    const pedRim = new THREE.Mesh(pedRimGeo, pedRimMat);
    pedRim.position.y = pedY + pedHeight / 2 + 0.01;
    pedestalGroup.add(pedRim);

    // Contact shadow plane on top of pedestal
    const shadowTex = trackTex(createContactShadowTexture());
    const shadowGeo = trackGeo(new THREE.PlaneGeometry(4.1, 3.0));
    const shadowMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.58,
      })
    );
    const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.set(0.05, pedY + pedHeight / 2 + 0.028, 0.08);
    pedestalGroup.add(shadowPlane);

    // Subtle floating ambient studio particles (InstancedMesh, zero GC)
    const particleCount = 24;
    const pGeo = trackGeo(new THREE.OctahedronGeometry(0.022, 0));
    const pMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: '#00f0ff',
        transparent: true,
        opacity: 0.55,
      })
    );
    const particles = new THREE.InstancedMesh(pGeo, pMat, particleCount);
    const dummy = new THREE.Object3D();
    const pSeeds = Array.from({ length: particleCount }, (_, i) => ({
      angle: (i / particleCount) * Math.PI * 2,
      radius: 2.3 + (i % 5) * 0.38,
      y: -0.3 + ((i * 0.37) % 2.9),
      speed: 0.14 + (i % 4) * 0.05,
      scale: 0.65 + (i % 3) * 0.45,
      phase: i * 1.1,
    }));
    pSeeds.forEach((s, i) => {
      dummy.position.set(Math.cos(s.angle) * s.radius, s.y, Math.sin(s.angle) * s.radius * 0.55 - 0.8);
      dummy.scale.setScalar(s.scale);
      dummy.updateMatrix();
      particles.setMatrixAt(i, dummy.matrix);
      _tmpColor.set(i % 2 === 0 ? '#00f0ff' : '#8b5cf6');
      particles.setColorAt(i, _tmpColor);
    });
    particles.instanceMatrix.needsUpdate = true;
    if (particles.instanceColor) particles.instanceColor.needsUpdate = true;
    particles.computeBoundingSphere();
    particles.frustumCulled = false;
    scene.add(particles);

    // Pointer drag rotation (direct 360° orbit on hero stage) + hover parallax
    let targetPtrX = 0;
    let targetPtrY = 0;
    let ptrX = 0;
    let ptrY = 0;
    let isDragging = false;
    let dragStartX = 0;
    let dragStartY = 0;
    let dragYawOffset = 0;
    let dragPitchOffset = 0;

    const handlePointerDown = (e: PointerEvent) => {
      if (interactive) return;
      isDragging = true;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      container.style.cursor = 'grabbing';
      try {
        container.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (interactive) return;
      if (isDragging) {
        const dx = e.clientX - dragStartX;
        const dy = e.clientY - dragStartY;
        dragStartX = e.clientX;
        dragStartY = e.clientY;
        dragYawOffset += dx * 0.0085;
        dragPitchOffset = Math.max(-0.48, Math.min(0.48, dragPitchOffset + dy * 0.0055));
        return;
      }
      const rect = container.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      targetPtrX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      targetPtrY = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    };

    const handlePointerUp = () => {
      isDragging = false;
      container.style.cursor = 'grab';
    };

    const handlePointerLeave = () => {
      targetPtrX = 0;
      targetPtrY = 0;
      if (!isDragging) {
        container.style.cursor = 'grab';
      }
    };

    const handleDoubleClick = () => {
      dragYawOffset = 0;
      dragPitchOffset = 0;
    };

    if (!interactive) {
      container.style.cursor = 'grab';
      container.addEventListener('pointerdown', handlePointerDown);
      container.addEventListener('pointermove', handlePointerMove);
      container.addEventListener('pointerup', handlePointerUp);
      container.addEventListener('pointercancel', handlePointerUp);
      container.addEventListener('pointerleave', handlePointerLeave);
      container.addEventListener('dblclick', handleDoubleClick);
    }

    // ResizeObserver
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(Math.round(entry.contentRect.width), 240);
      const h = Math.max(Math.round(entry.contentRect.height), 240);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    // Laptop initial pose matching reference screenshot closely
    const baseYaw = -0.34;
    const basePitch = 0.08;
    const baseRoll = 0.085;
    const floatBaseY = interactive ? -0.18 : 0.02;

    laptopGroup.rotation.set(basePitch, baseYaw, baseRoll);
    laptopGroup.position.set(0.0, floatBaseY, 0.18);

    // Respect reduced motion
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let disposed = false;
    let frameId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let lastWallUpdate = -1;

    function afterDraw(cb: () => void) {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    }

    function tick() {
      if (disposed) return;

      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      if (!prefersReducedMotion) {
        elapsed += dt;
      }

      // Adapt pedestal color softly to light/dark theme
      const isLight = themeRef.current === 'light';
      _tmpColor.set(isLight ? '#94a3b8' : '#06070b');
      pedBodyMat.color.lerp(_tmpColor, 0.1);
      _tmpColor.set(isLight ? '#cbd5e1' : '#343b4d');
      pedRimMat.color.lerp(_tmpColor, 0.1);
      _tmpColor.set(isLight ? '#e2e8f0' : '#181a22');
      pedTopMat.color.lerp(_tmpColor, 0.1);
      shadowMat.opacity = isLight ? 0.34 : 0.72;

      // Update silky OLED wave periodically (~15fps on CPU canvas to keep WebGL snappy)
      if (!prefersReducedMotion && elapsed - lastWallUpdate > (isSoftwareGl ? 0.45 : 0.065)) {
        lastWallUpdate = elapsed;
        drawWallpaperFrame(wallCtx, wallCanvas.width, wallCanvas.height, elapsed);
        wallpaperTex.needsUpdate = true;
      }

      // Smooth pointer damping
      ptrX = THREE.MathUtils.damp(ptrX, targetPtrX, 4.5, dt);
      ptrY = THREE.MathUtils.damp(ptrY, targetPtrY, 4.5, dt);

      const bob = prefersReducedMotion ? 0 : Math.sin(elapsed * 1.15) * 0.075;
      const swayYaw = prefersReducedMotion ? 0 : Math.sin(elapsed * 0.65) * 0.05;
      const swayRoll = prefersReducedMotion ? 0 : Math.cos(elapsed * 0.8) * 0.02;

      const override = overrideRef.current;
      const desiredYaw = override
        ? THREE.MathUtils.degToRad(override.y)
        : baseYaw + dragYawOffset + swayYaw + (isDragging ? 0 : ptrX * 0.14);
      const desiredPitch = override
        ? THREE.MathUtils.degToRad(override.x)
        : basePitch + dragPitchOffset + (isDragging ? 0 : ptrY * 0.08);
      const desiredRoll = override ? 0 : baseRoll + swayRoll - (isDragging ? 0 : ptrX * 0.025);

      laptopGroup.rotation.y = THREE.MathUtils.damp(laptopGroup.rotation.y, desiredYaw, 6, dt);
      laptopGroup.rotation.x = THREE.MathUtils.damp(laptopGroup.rotation.x, desiredPitch, 6, dt);
      laptopGroup.rotation.z = THREE.MathUtils.damp(laptopGroup.rotation.z, desiredRoll, 6, dt);
      laptopGroup.position.y = floatBaseY + bob;

      const desiredScale = zoomRef.current;
      const nextScale = THREE.MathUtils.damp(laptopGroup.scale.x, desiredScale, 7, dt);
      laptopGroup.scale.setScalar(nextScale);

      // Gentle pedestal rim lighting shadow pulsing with hover height
      const shadowScale = 1 - bob * 0.65;
      shadowPlane.scale.set(shadowScale, shadowScale, 1);

      // Ambient drifting particles
      for (let i = 0; i < particleCount; i++) {
        const s = pSeeds[i];
        const a = s.angle + elapsed * s.speed * 0.45;
        dummy.position.set(
          Math.cos(a) * s.radius,
          s.y + Math.sin(elapsed * 0.9 + s.phase) * 0.16,
          Math.sin(a) * s.radius * 0.5 - 0.85
        );
        dummy.rotation.set(elapsed * 0.4 + s.phase, elapsed * 0.5, 0);
        dummy.scale.setScalar(s.scale);
        dummy.updateMatrix();
        particles.setMatrixAt(i, dummy.matrix);
      }
      particles.instanceMatrix.needsUpdate = true;

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      if (!interactive) {
        container.removeEventListener('pointerdown', handlePointerDown);
        container.removeEventListener('pointermove', handlePointerMove);
        container.removeEventListener('pointerup', handlePointerUp);
        container.removeEventListener('pointercancel', handlePointerUp);
        container.removeEventListener('pointerleave', handlePointerLeave);
        container.removeEventListener('dblclick', handleDoubleClick);
      }
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [interactive]);

  if (interactive) {
    return (
      <div
        ref={mountRef}
        className={`w-full h-full relative ${className}`}
        aria-label="Interactive 3D Zenith Aero X16 Studio model"
      />
    );
  }

  return (
    <div
      className={`group relative w-full h-[340px] sm:h-[440px] lg:h-[520px] select-none ${className}`}
    >
      <div
        ref={mountRef}
        role="img"
        aria-label="Interactive 3D Zenith Aero X16 Studio laptop — drag to rotate 360 degrees"
        className="w-full h-full touch-none focus:outline-none"
      />
      <div className="pointer-events-none absolute bottom-3 right-3 sm:right-6 flex items-center gap-2 opacity-80 group-hover:opacity-100 transition-opacity">
        <span className="text-[11px] font-medium text-slate-300 bg-[#08090F]/85 border border-white/10 rounded-lg px-2.5 py-1.5">
          Drag to rotate · Double-click to reset
        </span>
        {onInspect && (
          <button
            type="button"
            onClick={() => onInspectRef.current?.()}
            aria-label="Open full 3D inspector"
            className="pointer-events-auto text-[11px] font-semibold text-[#00F0FF] bg-[#08090F]/90 border border-[#00F0FF]/35 hover:border-[#00F0FF] rounded-lg px-2.5 py-1.5 transition-colors cursor-pointer"
          >
            Inspect
          </button>
        )}
      </div>
    </div>
  );
}
